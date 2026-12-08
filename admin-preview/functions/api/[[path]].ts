interface Env {
  AUTH_DB: D1Database;
  ORDERS_DB: D1Database;
  ADMIN_PASSWORD: string;
  MAIL_ATTACHMENTS?: R2Bucket;
  RESEND_API_PREVIEW?: string;
}

const COOKIE = "__Host-dolma_admin";
const SESSION_SECONDS = 8 * 60 * 60;
const json = (data: unknown, status = 200, extra: HeadersInit = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer", "permissions-policy": "camera=(), microphone=(), geolocation=()", "strict-transport-security": "max-age=31536000; includeSubDomains", ...extra },
  });

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (value: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const fromHex = (value: string) => Uint8Array.from(value.match(/.{1,2}/g) || [], (part) => parseInt(part, 16));
const pbkdf2 = async (password: string, saltHex: string) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: fromHex(saltHex), iterations: 100000, hash: "SHA-256" }, key, 256);
  return hex(bits);
};
const randomToken = () => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return hex(bytes);
};
const safeEqual = async (a: string, b: string) => {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
};
const cookieValue = (request: Request) => {
  const raw = request.headers.get("cookie") || "";
  const pair = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(COOKIE + "="));
  return pair ? decodeURIComponent(pair.slice(COOKIE.length + 1)) : "";
};
const cookieHeader = (value: string, maxAge: number) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const now = () => Math.floor(Date.now() / 1000);
const isProductionHost = (host: string) => host === "admin.dolma.cc" || host === "dolma-admin.pages.dev" || host.endsWith(".dolma-admin.pages.dev");
const arabicSlugMap: Record<string,string> = {
  "ا":"a","أ":"a","إ":"a","آ":"a","ٱ":"a","ء":"a","ؤ":"w","ئ":"y","ب":"b","ت":"t","ث":"th","ج":"j","ح":"h","خ":"kh","د":"d","ذ":"dh","ر":"r","ز":"z","س":"s","ش":"sh","ص":"s","ض":"d","ط":"t","ظ":"z","ع":"a","غ":"gh","ف":"f","ق":"q","ك":"k","ل":"l","م":"m","ن":"n","ه":"h","ة":"h","و":"w","ي":"y","ى":"a",
  "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9"
};
const isAllowedImageKitUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "ik.imagekit.io" && url.pathname.startsWith("/fxkqibl4l/") && url.pathname.length > 14;
  } catch { return false; }
};
const productSlug = (value: string, maxLength = 42) => Array.from(value.normalize("NFKD").toLowerCase())
  .map(char => arabicSlugMap[char] ?? (/[a-z0-9]/.test(char) ? char : " "))
  .join("").replace(/\s+/g,"-").replace(/-+/g,"-").replace(/^-|-$/g,"").slice(0,maxLength) || "item";


async function audit(db: D1Database, action: string, targetType: string, targetId: string | null, metadata: Record<string, unknown> = {}, actor = "المالك") {
  const stamp = now();
  const statements = [db.prepare("INSERT INTO admin_audit_log(actor,action,target_type,target_id,metadata_json,created_at) VALUES(?,?,?,?,?,?)").bind(actor,action,targetType,targetId,JSON.stringify(metadata),stamp)];
  if (!["تسجيل دخول المالك","تسجيل خروج المالك","تسجيل دخول الإدارة","تسجيل خروج الإدارة"].includes(action)) statements.push(db.prepare("INSERT INTO admin_notifications(kind,title,body,target_type,target_id,created_at) VALUES(?,?,?,?,?,?)").bind("admin_action",action,targetId ? targetType+": "+targetId : "تم تنفيذ عملية إدارية",targetType,targetId,stamp));
  await db.batch(statements);
}

async function requireSession(request: Request, env: Env) {
  const token = cookieValue(request);
  if (!token || token.length !== 64) return null;
  const tokenHash = await sha256(token);
  return env.AUTH_DB.prepare(
    "SELECT token_hash,actor_id,role,label FROM admin_sessions WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?"
  ).bind(tokenHash, now()).first<{token_hash:string;actor_id:string;role:string;label:string}>();
}

export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  let diagnosticStage = "request:init";
  try {
  diagnosticStage = "request:route";
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
  if (!env.AUTH_DB || !env.ORDERS_DB) return json({ error: "Admin API is not configured" }, 503);

  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    const origin = request.headers.get("origin");
    if (origin !== url.origin) return json({ error: "Origin rejected" }, 403);
    if (request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Cross-site request rejected" }, 403);
    if (!/^(application\/json|multipart\/form-data)(;|$)/i.test(request.headers.get("content-type") || "")) return json({ error: "JSON or multipart form required" }, 415);
  }

  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/login" && method === "POST") {
    diagnosticStage = "login:parse-body";
    let body: { password?: unknown; username?: unknown };
    try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
    const password = typeof body.password === "string" ? body.password : "";
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "owner";
    if (username !== "owner" || !password || password.length > 256) return json({ error: "بيانات دخول المالك غير صحيحة" }, 401);
    diagnosticStage = "login:hash-client-ip";
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const ipHash = await sha256(ip), cutoff = now() - 900;
    diagnosticStage = "login:read-rate-limit";
    const attempts = await env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM admin_login_attempts WHERE ip_hash=? AND created_at>?").bind(ipHash, cutoff).first<{n:number}>();
    if ((attempts?.n || 0) >= 8) return json({ error: "محاولات كثيرة. حاول بعد 15 دقيقة." }, 429);
    let actorId = "owner-root", role = "owner", label = "المالك", valid = false;
    diagnosticStage = "login:read-owner";
    const owner = await env.AUTH_DB.prepare("SELECT id,password_salt,password_hash FROM admin_users WHERE username='owner' AND role='owner' AND enabled=1").first<{id:string;password_salt:string;password_hash:string}>();
    if (!owner && !env.ADMIN_PASSWORD) return json({ error: "إعداد كلمة مرور المالك غير مكتمل. أضف ADMIN_PASSWORD كـ Secret في إعدادات Pages لهذا المشروع." }, 503);
    diagnosticStage = "login:verify-password";
    valid = owner ? await safeEqual(await pbkdf2(password,owner.password_salt),owner.password_hash) : await safeEqual(password,env.ADMIN_PASSWORD);
    if (!valid) {
      await env.AUTH_DB.prepare("INSERT INTO admin_login_attempts(ip_hash,created_at) VALUES(?,?)").bind(ipHash, now()).run();
      return json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" }, 401);
    }
    if (!owner) {
      diagnosticStage = "login:derive-owner-salt";
      const salt = randomToken().slice(0,32);
      diagnosticStage = "login:derive-owner-password-hash";
      const hash = await pbkdf2(password,salt);
      const stamp = now();
      diagnosticStage = "login:insert-owner-row";
      await env.AUTH_DB.prepare("INSERT INTO admin_users(id,username,display_name,role,password_salt,password_hash,enabled,created_at,updated_at) VALUES('owner-root','owner','المالك','owner',?,?,1,?,?)").bind(salt,hash,stamp,stamp).run();
    }
    diagnosticStage = "login:clear-rate-limit";
    await env.AUTH_DB.prepare("DELETE FROM admin_login_attempts WHERE ip_hash=?").bind(ipHash).run();
    diagnosticStage = "login:create-session-token";
    const token = randomToken(), stamp = now(), tokenHash = await sha256(token);
    diagnosticStage = "login:insert-session";
    await env.AUTH_DB.prepare("INSERT INTO admin_sessions(token_hash,created_at,expires_at,revoked_at,actor_id,role,label) VALUES(?,?,?,NULL,?,?,?)").bind(tokenHash, stamp, stamp + SESSION_SECONDS, actorId, role, label).run();
    diagnosticStage = "login:write-audit";
    await audit(env.AUTH_DB, "تسجيل دخول الإدارة", "admin_session", null, { role }, label);
    diagnosticStage = "login:complete";
    return json({ ok: true, user: { id: actorId, role, label } }, 200, { "set-cookie": cookieHeader(token, SESSION_SECONDS) });
  }

  if (path === "/api/logout" && method === "POST") {
    const session = await requireSession(request, env);
    if (session) {
      await env.AUTH_DB.prepare("UPDATE admin_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL").bind(now(), session.token_hash).run();
      await audit(env.AUTH_DB, "تسجيل خروج الإدارة", "admin_session", null, { role: session.role }, session.label);
    }
    return json({ ok: true }, 200, { "set-cookie": cookieHeader("", 0) });
  }

  const session = await requireSession(request, env);
  if (!session) return json({ error: "Unauthorized" }, 401);
  if (session.role !== "owner" || session.actor_id !== "owner-root") return json({ error: "هذه اللوحة مخصصة لحساب المالك فقط" }, 403);
  const ownerOnly = () => session.role === "owner" ? null : json({ error: "هذه العملية متاحة للمالك فقط" }, 403);
  const ordersAllowed = () => session.role === "owner" ? null : json({ error: "لا تملك صلاحية إدارة الطلبات" }, 403);
  const rolesAllowed = (...roles: string[]) => roles.includes(session.role) ? null : json({ error: "لا تملك صلاحية الوصول إلى هذا القسم" }, 403);


  // Private email inbox: owner-only access through the existing HttpOnly admin session.
  const mailboxNames = ["support@dolma.cc","info@dolma.cc","mail-test@dolma.cc"];

  if (path === "/api/mail/storage" && method === "GET") {
    if (isProductionHost(url.hostname)) return json({error:"مؤشرات مخزن البريد متاحة في المعاينة فقط حالياً."},403);
    if (!env.MAIL_ATTACHMENTS) return json({error:"مخزن مرفقات البريد غير مربوط ببيئة المعاينة"},503);
    let cursor: string | undefined;
    let pages = 0;
    let objectCount = 0;
    let payloadBytes = 0;
    let truncated = false;
    const maxPages = 20;
    do {
      const page = await env.MAIL_ATTACHMENTS.list({limit:1000,...(cursor ? {cursor} : {})});
      pages++;
      objectCount += page.objects.length;
      for (const object of page.objects) payloadBytes += Number(object.size || 0);
      truncated = page.truncated;
      cursor = page.cursor;
    } while (truncated && pages < maxPages);
    const attachments = await env.AUTH_DB.prepare(
      "SELECT COUNT(*) AS count,COALESCE(SUM(size_bytes),0) AS bytes FROM inbox_attachments"
    ).first<{count:number;bytes:number}>();
    const freeTierBytes = 10_000_000_000;
    return json({
      ok:true,
      bucket:"dolma-mailbox-attachments-preview",
      storageClass:"Standard",
      objectCount,
      payloadBytes,
      attachmentRows:Number(attachments?.count || 0),
      attachmentBytes:Number(attachments?.bytes || 0),
      freeTierBytes,
      remainingBytes:Math.max(0,freeTierBytes-payloadBytes),
      usedPercent:Math.min(100,payloadBytes/freeTierBytes*100),
      complete:!truncated,
      pagesScanned:pages,
      updatedAt:now()
    });
  }

  if (path === "/api/mail/summary" && method === "GET") {
    const rows = await env.AUTH_DB.prepare(
      "SELECT mailbox,COUNT(*) AS total,SUM(CASE WHEN status='unread' THEN 1 ELSE 0 END) AS unread,SUM(CASE WHEN status='archived' THEN 1 ELSE 0 END) AS archived FROM inbox_threads GROUP BY mailbox"
    ).all<{mailbox:string;total:number;unread:number;archived:number}>();
    const summary: Record<string,{total:number;unread:number;archived:number}> = Object.fromEntries(mailboxNames.map(name => [name,{total:0,unread:0,archived:0}]));
    for (const row of rows.results || []) if (summary[row.mailbox]) summary[row.mailbox] = {total:Number(row.total||0),unread:Number(row.unread||0),archived:Number(row.archived||0)};
    return json({ok:true,summary,send_ready:!!env.RESEND_API_PREVIEW,send_provider:"Resend"});
  }

  if (path === "/api/mail/threads" && method === "GET") {
    const mailbox = (url.searchParams.get("mailbox") || "support@dolma.cc").trim().toLowerCase();
    if (!mailboxNames.includes(mailbox) || (isProductionHost(url.hostname) && mailbox === "mail-test@dolma.cc")) return json({error:"صندوق البريد غير متاح"},404);
    const folder = url.searchParams.get("folder") || "inbox";
    if (!["inbox","unread","archived","all"].includes(folder)) return json({error:"تصنيف البريد غير صالح"},400);
    const search = (url.searchParams.get("search") || "").trim().slice(0,120);
    const limit = Math.min(50,Math.max(1,Number(url.searchParams.get("limit") || 30) || 30));
    const cursorRaw = url.searchParams.get("cursor") || "";
    let cursorTime = 0, cursorId = "";
    if (cursorRaw) {
      const split = cursorRaw.indexOf("|");
      if (split < 1 || !/^\d+$/.test(cursorRaw.slice(0,split)) || !/^[a-f0-9]{32}$/.test(cursorRaw.slice(split+1))) return json({error:"مؤشر الصفحة غير صالح"},400);
      cursorTime = Number(cursorRaw.slice(0,split)); cursorId = cursorRaw.slice(split+1);
    }
    const conditions = ["t.mailbox=?"];
    const params: (string|number)[] = [mailbox];
    if (folder === "inbox") conditions.push("t.status<>'archived'");
    if (folder === "unread") conditions.push("t.status='unread'");
    if (folder === "archived") conditions.push("t.status='archived'");
    if (search) {
      conditions.push("(instr(lower(t.sender_email),lower(?))>0 OR instr(lower(t.sender_name),lower(?))>0 OR instr(lower(t.subject),lower(?))>0 OR EXISTS(SELECT 1 FROM inbox_messages sm WHERE sm.thread_id=t.id AND instr(lower(sm.text_body),lower(?))>0))");
      params.push(search,search,search,search);
    }
    const baseWhere = conditions.join(" AND ");
    const count = await env.AUTH_DB.prepare("SELECT COUNT(*) AS total FROM inbox_threads t WHERE "+baseWhere).bind(...params).first<{total:number}>();
    let pageWhere = baseWhere;
    const pageParams = params.slice();
    if (cursorRaw) {
      pageWhere += " AND (t.last_message_at<? OR (t.last_message_at=? AND t.id<?))";
      pageParams.push(cursorTime,cursorTime,cursorId);
    }
    const rows = await env.AUTH_DB.prepare(
      "SELECT t.id,t.mailbox,t.sender_email,t.sender_name,t.subject,t.status,t.created_at,t.updated_at,t.last_message_at,t.message_count," +
      "(SELECT m.text_body FROM inbox_messages m WHERE m.thread_id=t.id ORDER BY m.created_at DESC,m.rowid DESC LIMIT 1) AS snippet," +
      "(SELECT m.direction FROM inbox_messages m WHERE m.thread_id=t.id ORDER BY m.created_at DESC,m.rowid DESC LIMIT 1) AS last_direction," +
       "(SELECT COUNT(*) FROM inbox_attachments a JOIN inbox_messages am ON am.id=a.message_id WHERE am.thread_id=t.id) AS attachment_count " +
      "FROM inbox_threads t WHERE "+pageWhere+" ORDER BY t.last_message_at DESC,t.id DESC LIMIT ?"
    ).bind(...pageParams,limit).all();
    const items = rows.results || [];
    const last = items[items.length-1] as {last_message_at?:number;id?:string}|undefined;
    const nextCursor = items.length === limit && last?.id ? String(last.last_message_at)+"|"+String(last.id) : null;
    return json({ok:true,items,total:Number(count?.total||0),next_cursor:nextCursor});
  }

  const mailThreadMatch = path.match(/^\/api\/mail\/threads\/([a-f0-9]{32})$/);
  if (mailThreadMatch && method === "GET") {
    const thread = await env.AUTH_DB.prepare(
      "SELECT id,mailbox,sender_email,sender_name,subject,status,created_at,updated_at,last_message_at,message_count FROM inbox_threads WHERE id=?"
    ).bind(mailThreadMatch[1]).first<{id:string;mailbox:string}>();
    if (!thread || !mailboxNames.includes(thread.mailbox) || (isProductionHost(url.hostname) && thread.mailbox==="mail-test@dolma.cc")) return json({error:"المحادثة غير موجودة"},404);
    const messages = await env.AUTH_DB.prepare(
      "SELECT id,thread_id,direction,from_email,to_email,subject,text_body,message_id,in_reply_to,references_header,delivery_status,provider_message_id,forward_status,forward_error,created_at FROM inbox_messages WHERE thread_id=? ORDER BY created_at ASC,rowid ASC"
    ).bind(thread.id).all();
    const attachmentRows = await env.AUTH_DB.prepare(
      "SELECT a.id,a.message_id,a.filename,a.content_type,a.size_bytes FROM inbox_attachments a JOIN inbox_messages m ON m.id=a.message_id WHERE m.thread_id=? ORDER BY m.created_at ASC,a.rowid ASC"
    ).bind(thread.id).all<{id:string;message_id:string;filename:string;content_type:string;size_bytes:number}>();
    const attachmentsByMessage: Record<string,unknown[]> = {};
    for (const item of attachmentRows.results || []) {
      (attachmentsByMessage[item.message_id] ||= []).push({id:item.id,filename:item.filename,content_type:item.content_type,size_bytes:item.size_bytes});
    }
    return json({ok:true,thread,messages:(messages.results||[]).map((message:any)=>({...message,attachments:attachmentsByMessage[message.id]||[]}))});
  }

  const mailThreadAction = path.match(/^\/api\/mail\/threads\/([a-f0-9]{32})\/(read|unread|archive|restore)$/);
  if (mailThreadAction && method === "POST") {
    const thread = await env.AUTH_DB.prepare("SELECT id,mailbox,status FROM inbox_threads WHERE id=?").bind(mailThreadAction[1]).first<{id:string;mailbox:string;status:string}>();
    if (!thread || !mailboxNames.includes(thread.mailbox) || (isProductionHost(url.hostname) && thread.mailbox==="mail-test@dolma.cc")) return json({error:"المحادثة غير موجودة"},404);
    const action = mailThreadAction[2];
    const nextStatus = action === "unread" ? "unread" : action === "archive" ? "archived" : "read";
    await env.AUTH_DB.prepare("UPDATE inbox_threads SET status=?,updated_at=? WHERE id=?").bind(nextStatus,now(),thread.id).run();
    if (action === "archive" || action === "restore") await audit(env.AUTH_DB,action === "archive" ? "أرشفة رسالة بريدية" : "استعادة رسالة بريدية","mail_thread",thread.id,{mailbox:thread.mailbox},session.label);
    return json({ok:true,status:nextStatus});
  }


  const mailThreadDeleteMatch = path.match(/^\/api\/mail\/threads\/([a-f0-9]{32})\/delete$/);
  if (mailThreadDeleteMatch && method === "POST") {
    if (isProductionHost(url.hostname)) return json({error:"الحذف النهائي مفعّل في المعاينة فقط حالياً."},403);
    const thread = await env.AUTH_DB.prepare(
      "SELECT id,mailbox,message_count FROM inbox_threads WHERE id=?"
    ).bind(mailThreadDeleteMatch[1]).first<{id:string;mailbox:string;message_count:number}>();
    if (!thread || !mailboxNames.includes(thread.mailbox)) return json({error:"المحادثة غير موجودة"},404);
    if (!env.MAIL_ATTACHMENTS) return json({error:"مخزن R2 غير مربوط؛ لم يتم حذف أي سجل"},503);
    const attachmentRows = await env.AUTH_DB.prepare(
      "SELECT object_key,size_bytes FROM inbox_attachments WHERE message_id IN (SELECT id FROM inbox_messages WHERE thread_id=?)"
    ).bind(thread.id).all<{object_key:string;size_bytes:number}>();
    const keys = (attachmentRows.results || []).map(item => item.object_key);
    const deletedBytes = (attachmentRows.results || []).reduce((sum,item) => sum + Number(item.size_bytes || 0),0);
    try {
      for (let index=0; index<keys.length; index+=1000) await env.MAIL_ATTACHMENTS.delete(keys.slice(index,index+1000));
    } catch (error) {
      console.error("Mailbox R2 thread deletion failed",{threadId:thread.id,error});
      return json({error:"تعذر حذف ملفات المحادثة من R2؛ لم تُحذف سجلات D1. أعد المحاولة بعد التحقق من الاتصال."},502);
    }
    try {
      await env.AUTH_DB.prepare("DELETE FROM inbox_threads WHERE id=?").bind(thread.id).run();
    } catch (error) {
      console.error("Mailbox D1 thread deletion failed after R2 deletion",{threadId:thread.id,error});
      return json({error:"حُذفت ملفات R2 لكن تعذر حذف سجل D1. السجل ما زال موجوداً؛ أعد تنفيذ الحذف لمعالجة المتبقي."},500);
    }
    let auditSaved = true;
    try {
      await audit(env.AUTH_DB,"حذف محادثة بريدية نهائياً","mail_thread",thread.id,{
        mailbox:thread.mailbox,
        messages:Number(thread.message_count || 0),
        attachments:keys.length,
        bytes:deletedBytes,
        r2ObjectsDeleted:keys.length
      },session.label);
    } catch (error) {
      auditSaved = false;
      console.error("Mailbox deletion audit write failed",{threadId:thread.id,error});
    }
    return json({ok:true,deletedMessages:Number(thread.message_count || 0),deletedAttachments:keys.length,deletedBytes,auditSaved});
  }

  const mailMessageDeleteMatch = path.match(/^\/api\/mail\/messages\/([a-f0-9]{32})\/delete$/);
  if (mailMessageDeleteMatch && method === "POST") {
    if (isProductionHost(url.hostname)) return json({error:"الحذف النهائي مفعّل في المعاينة فقط حالياً."},403);
    const message = await env.AUTH_DB.prepare(
      "SELECT m.id,m.thread_id,m.direction,t.mailbox,t.sender_email,t.sender_name,t.subject,t.original_message_id,t.status " +
      "FROM inbox_messages m JOIN inbox_threads t ON t.id=m.thread_id WHERE m.id=?"
    ).bind(mailMessageDeleteMatch[1]).first<{
      id:string;thread_id:string;direction:string;mailbox:string;sender_email:string;
      sender_name:string;subject:string;original_message_id:string|null;status:string
    }>();
    if (!message || !mailboxNames.includes(message.mailbox)) return json({error:"الرسالة غير موجودة"},404);
    if (!env.MAIL_ATTACHMENTS) return json({error:"مخزن R2 غير مربوط؛ لم يتم حذف أي سجل"},503);
    const attachmentRows = await env.AUTH_DB.prepare(
      "SELECT object_key,size_bytes FROM inbox_attachments WHERE message_id=?"
    ).bind(message.id).all<{object_key:string;size_bytes:number}>();
    const keys = (attachmentRows.results || []).map(item => item.object_key);
    const deletedBytes = (attachmentRows.results || []).reduce((sum,item) => sum + Number(item.size_bytes || 0),0);
    try {
      for (let index=0; index<keys.length; index+=1000) await env.MAIL_ATTACHMENTS.delete(keys.slice(index,index+1000));
    } catch (error) {
      console.error("Mailbox R2 message deletion failed",{messageId:message.id,error});
      return json({error:"تعذر حذف مرفقات الرسالة من R2؛ لم تُحذف سجلات D1. أعد المحاولة بعد التحقق من الاتصال."},502);
    }
    try {
      await env.AUTH_DB.batch([
        env.AUTH_DB.prepare("DELETE FROM inbox_attachments WHERE message_id=?").bind(message.id),
        env.AUTH_DB.prepare("DELETE FROM inbox_messages WHERE id=?").bind(message.id)
      ]);
    } catch (error) {
      console.error("Mailbox D1 message deletion failed after R2 deletion",{messageId:message.id,error});
      return json({error:"حُذفت ملفات R2 لكن تعذر حذف سجل الرسالة من D1. أعد المحاولة لمعالجة المتبقي."},500);
    }
    const remaining = await env.AUTH_DB.prepare(
      "SELECT id,direction,from_email,to_email,subject,message_id,created_at FROM inbox_messages WHERE thread_id=? ORDER BY created_at ASC,rowid ASC"
    ).bind(message.thread_id).all<{
      id:string;direction:string;from_email:string;to_email:string;subject:string;
      message_id:string|null;created_at:number
    }>();
    const rows = remaining.results || [];
    const threadDeleted = rows.length === 0;
    if (threadDeleted) {
      await env.AUTH_DB.prepare("DELETE FROM inbox_threads WHERE id=?").bind(message.thread_id).run();
    } else {
      const firstInbound = rows.find(item => item.direction === "inbound") || rows[0];
      const last = rows[rows.length-1];
      const senderEmail = firstInbound.direction === "inbound" ? firstInbound.from_email : firstInbound.to_email;
      const subject = firstInbound.subject || message.subject || "(بدون عنوان)";
      const originalMessageId = firstInbound.direction === "inbound" ? firstInbound.message_id : null;
      await env.AUTH_DB.prepare(
        "UPDATE inbox_threads SET original_message_id=?,sender_email=?,subject=?,created_at=?,updated_at=?,last_message_at=?,message_count=? WHERE id=?"
      ).bind(
        originalMessageId,senderEmail,subject,rows[0].created_at,now(),last.created_at,rows.length,message.thread_id
      ).run();
    }
    let auditSaved = true;
    try {
      await audit(env.AUTH_DB,"حذف رسالة بريدية نهائياً","mail_message",message.id,{
        mailbox:message.mailbox,
        threadId:message.thread_id,
        attachments:keys.length,
        bytes:deletedBytes,
        threadDeleted
      },session.label);
    } catch (error) {
      auditSaved = false;
      console.error("Mailbox message deletion audit write failed",{messageId:message.id,error});
    }
    return json({ok:true,deletedAttachments:keys.length,deletedBytes,threadDeleted,remainingMessages:rows.length,auditSaved});
  }


  const mailAttachmentDeleteMatch = path.match(/^\/api\/mail\/attachments\/([a-f0-9]{32})\/delete$/);
  if (mailAttachmentDeleteMatch && method === "POST") {
    if (isProductionHost(url.hostname)) return json({error:"الحذف النهائي للمرفقات مفعّل في المعاينة فقط حالياً."},403);
    const attachment = await env.AUTH_DB.prepare(
      "SELECT a.id,a.message_id,a.object_key,a.size_bytes,t.id AS thread_id,t.mailbox FROM inbox_attachments a " +
      "JOIN inbox_messages m ON m.id=a.message_id JOIN inbox_threads t ON t.id=m.thread_id WHERE a.id=?"
    ).bind(mailAttachmentDeleteMatch[1]).first<{
      id:string;message_id:string;object_key:string;size_bytes:number;thread_id:string;mailbox:string
    }>();
    if (!attachment || !mailboxNames.includes(attachment.mailbox)) return json({error:"المرفق غير موجود"},404);
    if (!env.MAIL_ATTACHMENTS) return json({error:"مخزن R2 غير مربوط؛ لم يتم حذف أي سجل"},503);
    try {
      await env.MAIL_ATTACHMENTS.delete(attachment.object_key);
    } catch (error) {
      console.error("Mailbox R2 attachment deletion failed",{attachmentId:attachment.id,error});
      return json({error:"تعذر حذف الملف من R2؛ بقي سجل المرفق كما هو. أعد المحاولة بعد التحقق من الاتصال."},502);
    }
    try {
      await env.AUTH_DB.prepare("DELETE FROM inbox_attachments WHERE id=?").bind(attachment.id).run();
    } catch (error) {
      console.error("Mailbox D1 attachment deletion failed after R2 deletion",{attachmentId:attachment.id,error});
      return json({error:"حُذف الملف من R2 لكن تعذر حذف سجل المرفق من D1. أعد المحاولة لمعالجة السجل المتبقي."},500);
    }
    let auditSaved = true;
    try {
      await audit(env.AUTH_DB,"حذف مرفق بريد نهائياً","mail_attachment",attachment.id,{
        mailbox:attachment.mailbox,
        threadId:attachment.thread_id,
        messageId:attachment.message_id,
        bytes:Number(attachment.size_bytes || 0),
        r2ObjectsDeleted:1
      },session.label);
    } catch (error) {
      auditSaved = false;
      console.error("Mailbox attachment deletion audit write failed",{attachmentId:attachment.id,error});
    }
    return json({ok:true,deletedBytes:Number(attachment.size_bytes || 0),auditSaved});
  }

  const mailAttachmentMatch = path.match(/^\/api\/mail\/attachments\/([a-f0-9]{32})$/);
  if (mailAttachmentMatch && method === "GET") {
    if (!env.MAIL_ATTACHMENTS) return json({error:"مخزن مرفقات البريد غير مربوط ببيئة المعاينة"},503);
    const attachment = await env.AUTH_DB.prepare(
      "SELECT a.id,a.filename,a.content_type,a.object_key,t.mailbox FROM inbox_attachments a JOIN inbox_messages m ON m.id=a.message_id JOIN inbox_threads t ON t.id=m.thread_id WHERE a.id=?"
    ).bind(mailAttachmentMatch[1]).first<{id:string;filename:string;content_type:string;object_key:string;mailbox:string}>();
    if (!attachment || (isProductionHost(url.hostname) && attachment.mailbox==="mail-test@dolma.cc")) return json({error:"المرفق غير موجود"},404);
    const object = await env.MAIL_ATTACHMENTS.get(attachment.object_key);
    if (!object) return json({error:"ملف المرفق غير موجود في التخزين"},404);
    const safeName = attachment.filename.replace(/[\r\n"\\]/g,"_").slice(0,150) || "attachment";
    const isSafeImage = ["image/jpeg","image/png","image/webp","image/gif"].includes(attachment.content_type.toLowerCase());
    const inline = url.searchParams.get("view")==="1" && isSafeImage;
    const fallbackName = safeName.replace(/[^\x20-\x7E]/g,"_");
    const encodedName = encodeURIComponent(safeName).replace(/'/g,"%27");
    return new Response(object.body,{headers:{
      "content-type":inline?attachment.content_type:"application/octet-stream",
      "content-disposition":(inline?"inline":"attachment")+"; filename=\""+fallbackName+"\"; filename*=UTF-8''"+encodedName,
      "content-length":String(object.size),
      "cache-control":"private, no-store, max-age=0",
      "x-content-type-options":"nosniff",
      "referrer-policy":"no-referrer"
    }});
  }

  const mailReplyMatch = path.match(/^\/api\/mail\/threads\/([a-f0-9]{32})\/reply$/);
  if (((mailReplyMatch && method === "POST") || (path === "/api/mail/send" && method === "POST"))) {
    if (isProductionHost(url.hostname)) return json({error:"إرسال البريد مفعّل في المعاينة فقط حالياً."},403);
    if (!env.RESEND_API_PREVIEW) return json({error:"مفتاح Resend غير مربوط ببيئة المعاينة."},503);
    let body: {text?:unknown;to?:unknown;subject?:unknown;mailbox?:unknown};
    let uploadedFiles: File[] = [];
    try {
      if ((request.headers.get("content-type") || "").toLowerCase().startsWith("multipart/form-data")) {
        const form = await request.formData();
        body = {text:form.get("text"),to:form.get("to"),subject:form.get("subject"),mailbox:form.get("mailbox")};
        uploadedFiles = form.getAll("attachments").filter((item): item is File => item instanceof File && item.size > 0);
      } else body = await request.json();
    } catch { return json({error:"بيانات الإرسال أو المرفقات غير صالحة."},400); }
    if (uploadedFiles.length > 5) return json({error:"الحد الأعلى 5 مرفقات."},400);
    const totalUploadBytes = uploadedFiles.reduce((sum,file)=>sum+file.size,0);
    if (totalUploadBytes > 20*1024*1024 || uploadedFiles.some(file=>file.size>10*1024*1024)) return json({error:"الحد 10 MB للملف و20 MB إجمالي."},413);
    if (uploadedFiles.some(file=>!file.name || file.name.length>180 || file.name.includes("/") || file.name.includes("\\\\") || file.name.includes("\\r") || file.name.includes("\\n"))) return json({error:"اسم أحد المرفقات غير صالح."},400);
    if (uploadedFiles.length && !env.MAIL_ATTACHMENTS) return json({error:"مخزن R2 غير مربوط."},503);
    const textBody = typeof body.text === "string" ? body.text.trim() : "";
    if ((!textBody && !uploadedFiles.length) || textBody.length > 100000) return json({error:"اكتب نصاً أو أرفق ملفاً (حتى 100 ألف حرف)."},400);
    const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
    let thread: {id:string;mailbox:string;sender_email:string;sender_name:string;subject:string;original_message_id:string|null}|null = null;
    let toEmail = "";
    let subject = "";
    let inReplyTo: string|null = null;
    let referencesHeader = "";
    if (mailReplyMatch) {
      thread = await env.AUTH_DB.prepare("SELECT id,mailbox,sender_email,sender_name,subject,original_message_id FROM inbox_threads WHERE id=?")
        .bind(mailReplyMatch[1]).first<{id:string;mailbox:string;sender_email:string;sender_name:string;subject:string;original_message_id:string|null}>();
      if (!thread || !mailboxNames.includes(thread.mailbox)) return json({error:"المحادثة غير موجودة."},404);
      toEmail = thread.sender_email.trim().toLowerCase();
      subject = thread.subject.toLowerCase().startsWith("re:") ? thread.subject : "Re: " + thread.subject;
      const lastInbound = await env.AUTH_DB.prepare("SELECT message_id,references_header FROM inbox_messages WHERE thread_id=? AND direction='inbound' ORDER BY created_at DESC,rowid DESC LIMIT 1")
        .bind(thread.id).first<{message_id:string|null;references_header:string|null}>();
      inReplyTo = lastInbound?.message_id || thread.original_message_id || null;
      referencesHeader = [lastInbound?.references_header || "",inReplyTo || ""].join(" ").trim().slice(0,4000);
    } else {
      toEmail = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
      subject = typeof body.subject === "string" ? body.subject.trim().slice(0,500) : "";
      const requestedMailbox = typeof body.mailbox === "string" ? body.mailbox.trim().toLowerCase() : "mail-test@dolma.cc";
      if (requestedMailbox !== "mail-test@dolma.cc") return json({error:"الإرسال الجديد مسموح من صندوق الاختبار فقط."},400);
      if (!emailPattern.test(toEmail) || toEmail.length > 254) return json({error:"أدخل بريداً إلكترونياً صحيحاً."},400);
      if (!subject) return json({error:"اكتب عنوان الرسالة."},400);
      thread = {id:randomToken().slice(0,32),mailbox:requestedMailbox,sender_email:toEmail,sender_name:"",subject,original_message_id:null};
      await env.AUTH_DB.prepare("INSERT INTO inbox_threads(id,mailbox,original_message_id,sender_email,sender_name,subject,status,created_at,updated_at,last_message_at,message_count) VALUES(?,?,NULL,?,'',?,'read',?,?,?,0)")
        .bind(thread.id,thread.mailbox,toEmail,subject,now(),now(),now()).run();
    }
    if (!emailPattern.test(toEmail) || toEmail.length > 254) return json({error:"عنوان المستلم غير صالح."},400);
    const messageId = randomToken().slice(0,32);
    const rfcMessageId = "<" + messageId + "@dolma.cc>";
    const stamp = now();
    await env.AUTH_DB.prepare("INSERT INTO inbox_messages(id,thread_id,direction,from_email,to_email,subject,text_body,message_id,in_reply_to,references_header,delivery_status,provider_message_id,forward_status,created_at,created_by) VALUES(?,?,'outbound',?,?,?,?,?,?,?,'pending',NULL,'not_applicable',?,?)")
      .bind(messageId,thread.id,thread.mailbox,toEmail,subject,textBody,rfcMessageId,inReplyTo,referencesHeader,stamp,session.label).run();
    try {
      const headers: Record<string,string> = {"X-Entity-Ref-ID":messageId};
      if (inReplyTo) headers["In-Reply-To"] = inReplyTo;
      if (referencesHeader) headers["References"] = referencesHeader;
      const resendAttachments: {filename:string;content:string;content_type:string}[] = [];
      for (const file of uploadedFiles) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (let offset=0; offset<bytes.length; offset+=32768) binary += String.fromCharCode(...bytes.subarray(offset,Math.min(offset+32768,bytes.length)));
        const attachmentId = randomToken().slice(0,32);
        const objectKey = "mail-outbound/"+thread.id+"/"+messageId+"/"+attachmentId;
        await env.MAIL_ATTACHMENTS!.put(objectKey,bytes,{httpMetadata:{contentType:file.type || "application/octet-stream"}});
        try {
          await env.AUTH_DB.prepare("INSERT INTO inbox_attachments(id,message_id,filename,content_type,size_bytes,object_key) VALUES(?,?,?,?,?,?)")
            .bind(attachmentId,messageId,file.name,file.type || "application/octet-stream",file.size,objectKey).run();
        } catch (error) {
          await env.MAIL_ATTACHMENTS!.delete(objectKey);
          throw error;
        }
        resendAttachments.push({filename:file.name,content:btoa(binary),content_type:file.type || "application/octet-stream"});
      }
      const sent = await fetch("https://api.resend.com/emails",{
        method:"POST",
        headers:{"authorization":"Bearer "+env.RESEND_API_PREVIEW,"content-type":"application/json"},
        body:JSON.stringify({from:"Dolma Support <"+thread.mailbox+">",to:[toEmail],subject,text:textBody,headers,...(resendAttachments.length?{attachments:resendAttachments}:{})})
      });
      const payload = await sent.json().catch(()=>({})) as {id?:unknown;message?:unknown;error?:unknown};
      if (!sent.ok || typeof payload.id !== "string") {
        await env.AUTH_DB.prepare("UPDATE inbox_messages SET delivery_status='failed',forward_error=? WHERE id=?")
          .bind(("Resend: "+String(payload.message || payload.error || "send failed")).slice(0,500),messageId).run();
        return json({error:"Resend رفض الإرسال: "+String(payload.message || payload.error || "تحقق من نطاق الإرسال.").slice(0,300)},502);
      }
      await env.AUTH_DB.prepare("UPDATE inbox_messages SET delivery_status='sent',provider_message_id=? WHERE id=?")
        .bind(payload.id,messageId).run();
      await env.AUTH_DB.prepare("UPDATE inbox_threads SET updated_at=?,last_message_at=?,message_count=message_count+1,status='read' WHERE id=?")
        .bind(stamp,stamp,thread.id).run();
      await audit(env.AUTH_DB,mailReplyMatch?"إرسال رد بريدي":"إرسال رسالة بريدية","mail_message",messageId,{mailbox:thread.mailbox,to:toEmail,provider:"Resend",attachments:uploadedFiles.length,attachmentBytes:totalUploadBytes},session.label);
      return json({ok:true,threadId:thread.id,messageId,providerMessageId:payload.id});
    } catch (error) {
      await env.AUTH_DB.prepare("UPDATE inbox_messages SET delivery_status='failed',forward_error=? WHERE id=?")
        .bind((error instanceof Error?error.message:"تعذر الاتصال بـResend").slice(0,500),messageId).run().catch(()=>{});
      return json({error:"تعذر الاتصال بخدمة Resend. سُجلت محاولة الإرسال كفاشلة."},502);
    }
  }

  if (path === "/api/me" && method === "GET") return json({ ok: true, user: { id: session.actor_id, role: session.role, label: session.label } });

  if (path === "/api/password" && method === "POST") {
    const denied = ownerOnly(); if (denied) return denied;
    let body:{currentPassword?:unknown;newPassword?:unknown};
    try{body=await request.json();}catch{return json({error:"Invalid request"},400);}
    const currentPassword=typeof body.currentPassword==="string"?body.currentPassword:"";
    const newPassword=typeof body.newPassword==="string"?body.newPassword:"";
    if(newPassword.length<14||newPassword.length>128)return json({error:"كلمة المرور الجديدة يجب ألا تقل عن 14 خانة"},400);
    const owner=await env.AUTH_DB.prepare("SELECT id,password_salt,password_hash FROM admin_users WHERE username='owner' AND role='owner'").first<{id:string;password_salt:string;password_hash:string}>();
    const currentValid=owner?await safeEqual(await pbkdf2(currentPassword,owner.password_salt),owner.password_hash):!!env.ADMIN_PASSWORD&&await safeEqual(currentPassword,env.ADMIN_PASSWORD);
    if(!currentValid)return json({error:"كلمة المرور الحالية غير صحيحة"},403);
    const salt=randomToken().slice(0,32),hash=await pbkdf2(newPassword,salt),stamp=now();
    await env.AUTH_DB.prepare("INSERT INTO admin_users(id,username,display_name,role,password_salt,password_hash,enabled,created_at,updated_at) VALUES('owner-root','owner','المالك','owner',?,?,1,?,?) ON CONFLICT(username) DO UPDATE SET password_salt=excluded.password_salt,password_hash=excluded.password_hash,enabled=1,updated_at=excluded.updated_at").bind(salt,hash,stamp,stamp).run();
    await env.AUTH_DB.prepare("UPDATE admin_sessions SET revoked_at=? WHERE actor_id='owner-root' AND token_hash<>? AND revoked_at IS NULL").bind(stamp,session.token_hash).run();
    await audit(env.AUTH_DB,"تغيير كلمة مرور المالك","admin_user","owner-root",{},session.label);
    return json({ok:true,message:"تم تغيير كلمة المرور. الجلسات الأخرى أُغلقت."});
  }

  if (path === "/api/dashboard" && method === "GET") {
    const [customers, banned, sessions, notifications, orders, newOrders, products] = await Promise.all([
      env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM customers").first<{ n: number }>(),
      env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM customer_access_controls WHERE status='banned'").first<{ n: number }>(),
      env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM customer_sessions WHERE revoked_at IS NULL AND expires_at>?").bind(now()).first<{ n: number }>(),
      env.AUTH_DB.prepare("SELECT COUNT(*) AS n FROM admin_notifications WHERE read_at IS NULL").first<{ n: number }>(),
      env.ORDERS_DB.prepare("SELECT COUNT(*) AS n FROM orders").first<{ n: number }>(),
      env.ORDERS_DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status='new'").first<{ n: number }>(),
      env.ORDERS_DB.prepare("SELECT COUNT(*) AS n FROM products WHERE active=1").first<{ n: number }>(),
    ]);
    return json({ customers: customers?.n || 0, banned: banned?.n || 0, activeSessions: sessions?.n || 0, unreadNotifications: notifications?.n || 0, orders: orders?.n || 0, newOrders: newOrders?.n || 0, activeProducts: products?.n || 0, source: "shared-d1" });
  }

  if (path === "/api/customers" && method === "GET") {
    const denied = rolesAllowed("owner","support"); if (denied) return denied;
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const rows = await env.AUTH_DB.prepare(`
      SELECT c.id,c.full_name,c.email,c.phone,c.email_verified_at,c.created_at,
        COALESCE(a.status,'active') AS access_status,a.reason,
        (SELECT MAX(s.created_at) FROM customer_sessions s WHERE s.customer_id=c.id) AS last_login
      FROM customers c
      LEFT JOIN customer_access_controls a ON a.customer_id=c.id
      WHERE (?='' OR c.full_name LIKE '%'||?||'%' OR c.email LIKE '%'||?||'%' OR c.phone LIKE '%'||?||'%' OR c.id LIKE '%'||?||'%')
      ORDER BY c.created_at DESC LIMIT 200
    `).bind(q,q,q,q,q).all();
    return json({ customers: rows.results || [] });
  }

  const banMatch = path.match(/^\/api\/customers\/([A-Za-z0-9_-]{1,80})\/(ban|unban)$/);
  if (banMatch && method === "POST") {
    const denied = ownerOnly(); if (denied) return denied;
    const customerId = banMatch[1];
    const action = banMatch[2];
    const customer = await env.AUTH_DB.prepare("SELECT id FROM customers WHERE id=?").bind(customerId).first();
    if (!customer) return json({ error: "الحساب غير موجود" }, 404);
    if (action === "ban") {
      let body: { reason?: unknown };
      try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
      if (reason.length < 5) return json({ error: "اكتب سبباً واضحاً للحظر" }, 400);
      const stamp = now();
      await env.AUTH_DB.batch([
        env.AUTH_DB.prepare(`INSERT INTO customer_access_controls(customer_id,status,reason,actor,created_at,updated_at)
          VALUES(?,'banned',?,'owner',?,?)
          ON CONFLICT(customer_id) DO UPDATE SET status='banned',reason=excluded.reason,actor='owner',updated_at=excluded.updated_at`)
          .bind(customerId, reason, stamp, stamp),
        env.AUTH_DB.prepare("UPDATE customer_sessions SET revoked_at=? WHERE customer_id=? AND revoked_at IS NULL").bind(stamp, customerId),
      ]);
      await audit(env.AUTH_DB, "حظر حساب زبون", "customer", customerId, { reason });
      return json({ ok: true, status: "banned", sessionsRevoked: true });
    }
    await env.AUTH_DB.prepare("DELETE FROM customer_access_controls WHERE customer_id=?").bind(customerId).run();
    await audit(env.AUTH_DB, "رفع حظر حساب زبون", "customer", customerId);
    return json({ ok: true, status: "active" });
  }

  if (path === "/api/sessions" && method === "GET") {
    const denied = rolesAllowed("owner","support"); if (denied) return denied;
    const rows = await env.AUTH_DB.prepare(`
      SELECT s.id,s.customer_id,s.created_at,s.expires_at,s.revoked_at,c.full_name,c.email
      FROM customer_sessions s JOIN customers c ON c.id=s.customer_id
      ORDER BY s.created_at DESC LIMIT 200
    `).all();
    return json({ sessions: rows.results || [] });
  }

  const revokeMatch = path.match(/^\/api\/sessions\/([A-Za-z0-9_-]{1,100})\/revoke$/);
  if (revokeMatch && method === "POST") {
    const denied = ownerOnly(); if (denied) return denied;
    const stamp = now();
    const result = await env.AUTH_DB.prepare("UPDATE customer_sessions SET revoked_at=? WHERE id=? AND revoked_at IS NULL")
      .bind(stamp, revokeMatch[1]).run();
    if (!result.meta.changes) return json({ error: "الجلسة غير موجودة أو منتهية" }, 404);
    await audit(env.AUTH_DB, "إنهاء جلسة زبون", "customer_session", revokeMatch[1]);
    return json({ ok: true });
  }


  if (path === "/api/orders" && method === "GET") {
    const denied = rolesAllowed("owner","orders","support"); if (denied) return denied;
    const status = (url.searchParams.get("status") || "").trim();
    const q = (url.searchParams.get("q") || "").trim().slice(0, 80);
    const allowed = ["new", "accepted", "rejected", "preparing", "ready", "delivered"];
    if (status && !allowed.includes(status)) return json({ error: "حالة الطلب غير صالحة" }, 400);
    const rows = await env.ORDERS_DB.prepare("SELECT id,customer_id,status,customer_name,customer_phone,customer_address,area,lines_json,subtotal,delivery_fee,total,created_at,updated_at FROM orders WHERE (?='' OR status=?) AND (?='' OR id LIKE '%'||?||'%' OR customer_name LIKE '%'||?||'%' OR customer_phone LIKE '%'||?||'%') ORDER BY created_at DESC LIMIT 200").bind(status,status,q,q,q,q).all();
    return json({ orders: rows.results || [] });
  }

  const orderStatusMatch = path.match(/^\/api\/orders\/([A-Za-z0-9_-]{1,80})\/status$/);
  if (orderStatusMatch && method === "POST") {
    const denied = ordersAllowed(); if (denied) return denied;
    let body: { status?: unknown; reason?: unknown };
    try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
    const allowed = ["new", "accepted", "rejected", "preparing", "ready", "delivered"];
    const nextStatus = typeof body.status === "string" ? body.status : "";
    if (!allowed.includes(nextStatus)) return json({ error: "حالة الطلب غير صالحة" }, 400);
    const order = await env.ORDERS_DB.prepare("SELECT id,status FROM orders WHERE id=?").bind(orderStatusMatch[1]).first<{id:string;status:string}>();
    if (!order) return json({ error: "الطلب غير موجود" }, 404);
    const transitions: Record<string,string[]> = { new:["accepted","rejected"], accepted:["preparing","rejected"], preparing:["ready"], ready:["delivered"], rejected:[], delivered:[] };
    if (order.status !== nextStatus && !(transitions[order.status] || []).includes(nextStatus)) return json({ error: "انتقال حالة الطلب غير مسموح" }, 409);
    const stamp = new Date().toISOString();
    const changed = await env.ORDERS_DB.prepare("UPDATE orders SET status=?,updated_at=? WHERE id=? AND status=?").bind(nextStatus,stamp,order.id,order.status).run();
    if (changed.meta.changes !== 1) return json({ error: "تغيرت حالة الطلب من جلسة أخرى. حدّث الصفحة." }, 409);
    await audit(env.AUTH_DB, "تغيير حالة طلب", "order", order.id, { from: order.status, to: nextStatus, reason: typeof body.reason === "string" ? body.reason.slice(0,200) : "" }, session.label);
    return json({ ok:true, id:order.id, status:nextStatus });
  }

  if (path === "/api/categories" && method === "GET") {
    const denied = rolesAllowed("owner","orders"); if (denied) return denied;
    const rows = await env.ORDERS_DB.prepare(
      "SELECT c.id,c.label,c.title,c.description,c.image_url,c.image_alt,c.ingredients_json,c.active,c.sort_order,c.created_at,c.updated_at,COUNT(p.product_id) AS product_count " +
      "FROM categories c LEFT JOIN products p ON p.category=c.id " +
      "GROUP BY c.id ORDER BY c.sort_order,c.id"
    ).all();
    return json({ categories: rows.results || [] });
  }

  if (path === "/api/categories" && method === "POST") {
    const denied = ownerOnly(); if (denied) return denied;
    let body: {name?:unknown;label?:unknown;image_url?:unknown};
    try { body = await request.json(); } catch { return json({error:"بيانات القسم غير صالحة"},400); }
    const label = typeof body.name === "string" ? body.name.trim() : typeof body.label === "string" ? body.label.trim() : "";
    if (!label || label.length > 80) return json({error:"اكتب اسم القسم بحد أقصى 80 حرفاً"},400);
    const imageUrl = typeof body.image_url === "string" ? body.image_url.trim() : "";
    if (imageUrl && !isAllowedImageKitUrl(imageUrl)) return json({error:"رابط الصورة لازم يكون HTTPS من ImageKit الخاص بالمتجر"},400);
    const baseId = productSlug(label,24);
    const existingRows = await env.ORDERS_DB.prepare("SELECT id FROM categories WHERE id LIKE ?").bind(baseId + "%").all<{id:string}>();
    const existingIds = new Set((existingRows.results || []).map(row => row.id));
    let id = baseId, suffix = 2;
    while (existingIds.has(id) && suffix < 10000) {
      const ending = "-" + suffix++;
      id = baseId.slice(0,24-ending.length) + ending;
    }
    if (existingIds.has(id)) return json({error:"تعذر توليد معرّف فريد للقسم"},409);
    const stamp = new Date().toISOString();
    try {
      await env.ORDERS_DB.prepare(
        "INSERT INTO categories(id,label,title,description,image_url,image_alt,ingredients_json,active,sort_order,created_at,updated_at) " +
        "VALUES(?,?,?,?,?,?,?,1,(SELECT COALESCE(MAX(sort_order),0)+10 FROM categories),?,?)"
      ).bind(id,label,"أسعار " + label,"أنواع " + label,imageUrl,label,"[]",stamp,stamp).run();
    } catch { return json({error:"تعذر إضافة القسم. قد يكون الاسم مستخدماً بالفعل."},409); }
    const saved = await env.ORDERS_DB.prepare("SELECT sort_order FROM categories WHERE id=?").bind(id).first<{sort_order:number}>();
    await audit(env.AUTH_DB,"إضافة قسم","category",id,{label,sort_order:saved?.sort_order || 0},session.label);
    return json({ok:true,id,sort_order:saved?.sort_order || 0},201);
  }
  const categoryMatch = path.match(/^\/api\/categories\/([a-z0-9-]+)$/);
  if (categoryMatch && method === "PATCH") {
    const denied = ownerOnly(); if (denied) return denied;
    let body: {label?:unknown;title?:unknown;description?:unknown;sort_order?:unknown;active?:unknown};
    try { body = await request.json(); } catch { return json({error:"بيانات القسم غير صالحة"},400); }
    const current = await env.ORDERS_DB.prepare("SELECT id,label,title,description,sort_order,active FROM categories WHERE id=?")
      .bind(categoryMatch[1]).first<{id:string;label:string;title:string;description:string;sort_order:number;active:number}>();
    if (!current) return json({error:"القسم غير موجود"},404);
    const label = body.label === undefined ? current.label : typeof body.label === "string" ? body.label.trim() : "";
    const title = body.title === undefined ? current.title : typeof body.title === "string" ? body.title.trim() : "";
    const description = body.description === undefined ? current.description : typeof body.description === "string" ? body.description.trim() : "";
    const sortOrder = body.sort_order === undefined ? current.sort_order : Number(body.sort_order);
    const active = body.active === undefined ? current.active : body.active === true ? 1 : body.active === false ? 0 : -1;
    if (!label || label.length > 80 || title.length > 120 || description.length > 300) return json({error:"تحقق من اسم القسم والعنوان والوصف"},400);
    if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000 || ![0,1].includes(active)) return json({error:"حالة القسم أو ترتيبه غير صالح"},400);
    const stamp = new Date().toISOString();
    await env.ORDERS_DB.prepare("UPDATE categories SET label=?,title=?,description=?,sort_order=?,active=?,updated_at=? WHERE id=?")
      .bind(label,title,description,sortOrder,active,stamp,current.id).run();
    await audit(env.AUTH_DB, "تعديل بيانات قسم", "category", current.id, {label,title,description,sort_order:sortOrder,active}, session.label);
    return json({ok:true,id:current.id});
  }

  const categoryImageMatch = path.match(/^\/api\/categories\/([a-z0-9-]+)\/image$/);
  if (categoryImageMatch && method === "PATCH") {
    const denied = ownerOnly(); if (denied) return denied;
    let body: {image_url?:unknown};
    try { body = await request.json(); } catch { return json({error:"بيانات الصورة غير صالحة"},400); }
    const imageUrl = typeof body.image_url === "string" ? body.image_url.trim() : "";
    if (!isAllowedImageKitUrl(imageUrl)) return json({error:"أدخل رابط HTTPS صحيحاً من ImageKit الخاص بالمتجر"},400);
    const categoryId = categoryImageMatch[1];
    const changed = await env.ORDERS_DB.prepare("UPDATE categories SET image_url=?,image_alt=label,updated_at=? WHERE id=?")
      .bind(imageUrl,new Date().toISOString(),categoryId).run();
    if (changed.meta.changes !== 1) return json({error:"القسم غير موجود"},404);
    await audit(env.AUTH_DB,"تحديث صورة قسم","category",categoryId,{image_url:imageUrl},session.label);
    return json({ok:true,id:categoryId,image_url:imageUrl});
  }

  if (path === "/api/products" && method === "GET") {
    const denied = rolesAllowed("owner","orders"); if (denied) return denied;
    const rows = await env.ORDERS_DB.prepare(
      "SELECT p.product_id,p.name,p.detail,p.category,p.price,p.image_url,p.active,p.sort_order,p.updated_at " +
      "FROM products p LEFT JOIN categories c ON c.id=p.category " +
      "ORDER BY COALESCE(c.sort_order,999999),p.sort_order,p.name"
    ).all();
    return json({ products: rows.results || [] });
  }

  if (path === "/api/products" && method === "POST") {
    const denied = ownerOnly(); if (denied) return denied;
    let body: {name?:unknown;detail?:unknown;category?:unknown;price?:unknown;image_url?:unknown;sort_order?:unknown};
    try { body = await request.json(); } catch { return json({error:"بيانات المنتج غير صالحة"},400); }
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const detail = typeof body.detail === "string" ? body.detail.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const price = Number(body.price);
    const imageUrl = typeof body.image_url === 'string' ? body.image_url.trim() : '';
    if (body.image_url !== undefined && imageUrl && !isAllowedImageKitUrl(imageUrl)) return json({error:'رابط الصورة لازم يكون HTTPS من ImageKit الخاص بالمتجر'},400);
    if (!name || name.length > 100 || detail.length > 500) return json({error:"تحقق من اسم المنتج وتفاصيله"},400);
    const categoryRow = await env.ORDERS_DB.prepare("SELECT id FROM categories WHERE id=? AND active=1").bind(category).first<{id:string}>();
    if (!categoryRow) return json({error:"اختر قسماً نشطاً من الأقسام الموجودة بالمتجر"},400);
    if (!Number.isSafeInteger(price) || price < 100 || price > 10000000) return json({error:"السعر يجب أن يكون بين 100 و10,000,000 دينار"},400);
    const baseId = category + "-" + productSlug(name,24);
    const existingRows = await env.ORDERS_DB.prepare("SELECT product_id FROM products WHERE product_id LIKE ?").bind(category + "-%").all<{product_id:string}>();
    const existingIds = new Set((existingRows.results || []).map(row => row.product_id));
    let id = baseId, suffix = 2;
    while (existingIds.has(id) && suffix < 10000) id = baseId + "-" + suffix++;
    if (existingIds.has(id)) return json({error:"تعذر توليد رابط فريد لهذا المنتج"},409);
    const orderRow = await env.ORDERS_DB.prepare("SELECT COALESCE(MAX(sort_order),0)+10 AS next_order FROM products WHERE category=?").bind(category).first<{next_order:number}>();
    const requestedSort = body.sort_order === undefined ? null : Number(body.sort_order);
    if (requestedSort !== null && (!Number.isSafeInteger(requestedSort) || requestedSort < 0 || requestedSort > 100000)) return json({error:"ترتيب المنتج غير صالح"},400);
    const sortOrder = requestedSort === null ? Math.max(10, Number(orderRow?.next_order || 10)) : requestedSort;
    if (sortOrder > 100000) return json({error:"وصل القسم إلى الحد الأعلى لترتيب الأصناف"},409);
    const stamp = new Date().toISOString();
    try {
      await env.ORDERS_DB.prepare("INSERT INTO products(product_id,name,detail,category,price,image_url,active,sort_order,updated_at) VALUES(?,?,?,?,?,?,1,?,?)").bind(id,name,detail,category,price,imageUrl,sortOrder,stamp).run();
    } catch { return json({error:"تعذر إضافة المنتج. قد يكون الرابط مستخدماً بالفعل."},409); }
    await audit(env.AUTH_DB,"إضافة منتج","product",id,{name,category,price},session.label);
    return json({ok:true,product_id:id,sort_order:sortOrder},201);
  }

  const productMatch = path.match(/^\/api\/products\/([a-z0-9][a-z0-9_-]{1,59})$/);
  if (productMatch && method === "PATCH") {
    const denied = ownerOnly(); if (denied) return denied;
    let body: {name?:unknown;detail?:unknown;category?:unknown;price?:unknown;image_url?:unknown;active?:unknown;sort_order?:unknown};
    try { body = await request.json(); } catch { return json({error:"بيانات التعديل غير صالحة"},400); }
    const current = await env.ORDERS_DB.prepare("SELECT product_id,name,detail,category,price,image_url,active,sort_order FROM products WHERE product_id=?").bind(productMatch[1]).first<{product_id:string;name:string;detail:string;category:string;price:number;image_url:string;active:number;sort_order:number}>();
    if (!current) return json({error:"المنتج غير موجود"},404);
    const name = body.name === undefined ? current.name : typeof body.name === "string" ? body.name.trim() : "";
    const detail = body.detail === undefined ? current.detail : typeof body.detail === "string" ? body.detail.trim() : "";
    const category = body.category === undefined ? current.category : typeof body.category === "string" ? body.category.trim() : "";
    const price = body.price === undefined ? current.price : Number(body.price);
    const imageUrl = body.image_url === undefined ? current.image_url : typeof body.image_url === 'string' ? body.image_url.trim() : '';
    if (body.image_url !== undefined && imageUrl && !isAllowedImageKitUrl(imageUrl)) return json({error:'رابط الصورة لازم يكون HTTPS من ImageKit الخاص بالمتجر'},400);
    const active = body.active === undefined ? current.active : body.active === true ? 1 : body.active === false ? 0 : -1;
    const sortOrder = body.sort_order === undefined ? current.sort_order : Number(body.sort_order);
    if (!name || name.length > 100 || !category || category.length > 60 || detail.length > 500) return json({error:"تحقق من الاسم والتصنيف والتفاصيل"},400);
    if (body.category !== undefined) {
      const categoryRow = await env.ORDERS_DB.prepare("SELECT id FROM categories WHERE id=? AND active=1").bind(category).first<{id:string}>();
      if (!categoryRow) return json({error:"اختر قسماً نشطاً من الأقسام الموجودة بالمتجر"},400);
    }
    if (!Number.isSafeInteger(price) || price < 100 || price > 10000000) return json({error:"السعر يجب أن يكون بين 100 و10,000,000 دينار"},400);
    if (![0,1].includes(active) || !Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 100000) return json({error:"حالة المنتج أو ترتيبه غير صالح"},400);
    const stamp = new Date().toISOString();
    await env.ORDERS_DB.prepare("UPDATE products SET name=?,detail=?,category=?,price=?,image_url=?,active=?,sort_order=?,updated_at=? WHERE product_id=?").bind(name,detail,category,price,imageUrl,active,sortOrder,stamp,current.product_id).run();
    await audit(env.AUTH_DB,active!==current.active?(active?"تفعيل منتج":"إيقاف منتج"):"تعديل منتج","product",current.product_id,{name,category,price,active},session.label);
    return json({ok:true,product_id:current.product_id});
  }

  if (productMatch && method === "DELETE") {
    const denied = ownerOnly(); if (denied) return denied;
    const current = await env.ORDERS_DB.prepare("SELECT product_id,name FROM products WHERE product_id=?")
      .bind(productMatch[1]).first<{product_id:string;name:string}>();
    if (!current) return json({error:"المنتج غير موجود"},404);
    // Order rows retain their item snapshots in lines_json; remove only the catalog item and stale favorites.
    await env.ORDERS_DB.prepare("DELETE FROM products WHERE product_id=?").bind(current.product_id).run();
    await env.AUTH_DB.prepare("DELETE FROM customer_favorites WHERE product_id=?").bind(current.product_id).run();
    await audit(env.AUTH_DB,"حذف منتج","product",current.product_id,{name:current.name},session.label);
    return json({ok:true,product_id:current.product_id});
  }

  if (path === "/api/otp/resend-audit" && method === "POST") {
    const denied = ownerOnly(); if (denied) return denied;
    let body:{customerId?:unknown};
    try { body = await request.json(); } catch { return json({error:"بيانات غير صالحة"},400); }
    const customerId = typeof body.customerId === "string" ? body.customerId.slice(0,80) : "";
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(customerId)) return json({error:"معرّف الحساب غير صالح"},400);
    const customer = await env.AUTH_DB.prepare("SELECT id FROM customers WHERE id=?").bind(customerId).first<{id:string}>();
    if (!customer) return json({error:"الحساب غير موجود"},404);
    await audit(env.AUTH_DB,"إعادة إرسال رمز تحقق للزبون","customer",customerId,{channel:"email"},session.label);
    return json({ok:true});
  }

  if (path === "/api/verification" && method === "GET") {
    const denied = ownerOnly(); if (denied) return denied;
    const rows = await env.AUTH_DB.prepare("SELECT id,substr(email,1,2)||'***@'||substr(email,instr(email,'@')+1) AS destination,purpose,expires_at,attempts,consumed_at,created_at,CASE WHEN consumed_at IS NOT NULL THEN 'consumed' WHEN expires_at<=? THEN 'expired' ELSE 'pending' END AS status FROM otp_challenges ORDER BY created_at DESC LIMIT 100").bind(now()).all();
    return json({ verifications: rows.results || [] });
  }

  const customerOrdersMatch = path.match(/^\/api\/customers\/([A-Za-z0-9_-]{1,80})\/orders$/);
  if (customerOrdersMatch && method === "GET") {
    const denied = rolesAllowed("owner","support"); if (denied) return denied;
    const customer = await env.AUTH_DB.prepare("SELECT id FROM customers WHERE id=?").bind(customerOrdersMatch[1]).first<{id:string}>();
    if (!customer) return json({ error: "الحساب غير موجود" }, 404);
    const rows = await env.ORDERS_DB.prepare("SELECT id,status,lines_json,total,created_at FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 50").bind(customer.id).all();
    return json({ orders: rows.results || [] });
  }


  if (path === "/api/notifications" && method === "GET") {
    const denied = ownerOnly(); if (denied) return denied;
    const rows = await env.AUTH_DB.prepare(
      "SELECT id,kind,title,body,target_type,target_id,read_at,created_at FROM admin_notifications ORDER BY created_at DESC LIMIT 100"
    ).all();
    return json({ notifications: rows.results || [] });
  }

  const readMatch = path.match(/^\/api\/notifications\/(\d+)\/read$/);
  if (readMatch && method === "POST") {
    const denied = ownerOnly(); if (denied) return denied;
    await env.AUTH_DB.prepare("UPDATE admin_notifications SET read_at=? WHERE id=? AND read_at IS NULL")
      .bind(now(), Number(readMatch[1])).run();
    return json({ ok: true });
  }

  if (path === "/api/audit" && method === "GET") {
    const denied = ownerOnly(); if (denied) return denied;
    const rows = await env.AUTH_DB.prepare(
      "SELECT id,actor,action,target_type,target_id,metadata_json,created_at FROM admin_audit_log ORDER BY created_at DESC LIMIT 100"
    ).all();
    return json({ audit: rows.results || [] });
  }

  return json({ error: "Not found" }, 404);
  } catch (error) {
    const incident = crypto.randomUUID();
    const errorName = error instanceof Error ? error.name : "UnknownError";
    const safeDetail = diagnosticStage === "login:derive-owner-password-hash" && error instanceof Error ? error.message.slice(0, 180) : undefined;
    console.error("Admin API request failed", { incident, stage: diagnosticStage, errorName, error });
    return json({ error: "تعذر تنفيذ طلب الإدارة. رمز التشخيص: " + incident, stage: diagnosticStage, ...(safeDetail ? { detail: safeDetail, errorName } : {}) }, 500);
  }
};
