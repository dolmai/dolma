const cors = (origin, env) => {
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") return "";
    const host = url.hostname.toLowerCase();
    const allowed = host === "dolma.cc" || host === "www.dolma.cc" ||
      host === "dollma.pages.dev" || host.endsWith(".dollma.pages.dev") ||
      (env.ALLOWED_ORIGIN && origin === env.ALLOWED_ORIGIN);
    return allowed ? origin : "";
  } catch {
    return "";
  }
};
const json = (data, status = 200, origin = "", env = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
    "access-control-allow-origin": origin, "access-control-allow-headers": "content-type,authorization",
    "access-control-allow-methods": "GET,POST,OPTIONS", "vary": "Origin" }
});
const bytes = n => crypto.getRandomValues(new Uint8Array(n));
const generateOtp = () => {
  const limit = 0x100000000 - (0x100000000 % 1000000);
  const value = new Uint32Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= limit);
  return String(value[0] % 1000000).padStart(6, "0");
};
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,"0")).join("");
const hash = async value => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const hmac = async (pepper, value) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pepper), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
};
const normalizeEmail = value => String(value || "").trim().toLowerCase();
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
const rateLimit = async (db, key, max, windowSeconds) => {
  const now = Math.floor(Date.now()/1000), start = now - windowSeconds;
  await db.prepare("INSERT INTO auth_rate_limits(rate_key,window_start,request_count) VALUES(?,?,1) ON CONFLICT(rate_key) DO UPDATE SET request_count=CASE WHEN window_start < ? THEN 1 ELSE request_count+1 END, window_start=CASE WHEN window_start < ? THEN excluded.window_start ELSE window_start END").bind(key,start,start,start).run();
  const row = await db.prepare("SELECT request_count FROM auth_rate_limits WHERE rate_key=?").bind(key).first();
  return (row?.request_count || 0) <= max;
};
export default {
 async fetch(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowedOrigin = cors(origin, env);
  if (request.method === "OPTIONS") return new Response(null,{status:204,headers:{
    "access-control-allow-origin":allowedOrigin,"access-control-allow-methods":"GET,POST,OPTIONS",
    "access-control-allow-headers":"content-type,authorization","access-control-max-age":"86400","vary":"Origin"}});
  if (!allowedOrigin) return json({error:"Origin not allowed"},403);
  if (request.method !== "POST") return json({error:"Method not allowed"},405,allowedOrigin,env);
  if (!env.DB || !env.RESEND_API_KEY || !env.AUTH_PEPPER) return json({error:"الخدمة قيد الإعداد حالياً."},503,allowedOrigin,env);
  let body; try { body = await request.json(); } catch { return json({error:"بيانات غير صالحة."},400,allowedOrigin,env); }
  const path = new URL(request.url).pathname;
  try {
   if (path === "/api/auth/request-code") {
    const email = normalizeEmail(body.email), purpose = body.purpose === "signup" ? "signup" : "login";
    const name = String(body.name || "").trim().slice(0,70);
    if (!validEmail(email) || (purpose === "signup" && name.length < 2)) return json({error:"تحقق من البريد والاسم."},400,allowedOrigin,env);
    if (!(await rateLimit(env.DB,"ip:"+((request.headers.get("CF-Connecting-IP")||"unknown")),12,3600)) ||
        !(await rateLimit(env.DB,"email:"+await hash(email),5,3600))) return json({error:"محاولات كثيرة. حاول بعد ساعة."},429,allowedOrigin,env);
    const customer = await env.DB.prepare("SELECT id FROM customers WHERE email=?").bind(email).first();
    if (purpose === "signup" && customer) return json({message:"إذا كان البريد مؤهلاً، سيصلك رمز التحقق."},200,allowedOrigin,env);
    if (purpose === "login" && !customer) return json({error:"ماكو حساب بهذا البريد. اختَر إنشاء حساب أولاً."},404,allowedOrigin,env);
    const latest = await env.DB.prepare("SELECT created_at FROM otp_challenges WHERE email=? ORDER BY created_at DESC LIMIT 1").bind(email).first();
    const now = Math.floor(Date.now()/1000);
    if (latest && now - latest.created_at < 30) return json({error:"انتظر 30 ثانية قبل طلب رمز جديد."},429,allowedOrigin,env);
    const code = generateOtp();
    const id = hex(bytes(16)), codeHash = await hmac(env.AUTH_PEPPER,email+":"+code);
    await env.DB.prepare("UPDATE otp_challenges SET consumed_at=? WHERE email=? AND consumed_at IS NULL").bind(now,email).run();
    await env.DB.prepare("INSERT INTO otp_challenges(id,email,purpose,full_name,code_hash,expires_at,created_at) VALUES(?,?,?,?,?,?,?)")
      .bind(id,email,purpose,purpose==="signup"?name:null,codeHash,now+600,now).run();
    const sent = await fetch("https://api.resend.com/emails",{method:"POST",headers:{"authorization":"Bearer "+env.RESEND_API_KEY,"content-type":"application/json"},body:JSON.stringify({
      from: env.MAIL_FROM || "Dolma Support <support@dolma.cc>",to:[email],subject:"رمز التحقق لحسابك في دولمة",
      text:`أهلاً بيك في دولمة. رمز التحقق الخاص بحسابك هو: ${code}\nالرمز صالح لمدة 10 دقائق، ولا تشاركه ويا أي شخص. إذا ما طلبت هذا الرمز، تجاهل الرسالة.`,
      html:`<div dir="rtl" style="font-family:Arial,sans-serif;color:#203b2c;max-width:520px;margin:auto;padding:28px"><h2>أهلاً بيك في دولمة</h2><p>هذا رمز التحقق الخاص بحسابك:</p><div style="font-size:34px;font-weight:bold;letter-spacing:10px;background:#f3f6ef;padding:18px;text-align:center;border-radius:14px">${code}</div><p>الرمز صالح لمدة 10 دقائق، ولا تشاركه ويا أي شخص.</p></div>`
    })});
    if (!sent.ok) { await env.DB.prepare("UPDATE otp_challenges SET consumed_at=? WHERE id=?").bind(now,id).run(); return json({error:"تعذر إرسال البريد حالياً. حاول لاحقاً."},502,allowedOrigin,env); }
    return json({message:"إذا كان البريد مؤهلاً، تم إرسال رمز التحقق."},200,allowedOrigin,env);
   }
   if (path === "/api/auth/verify-code") {
    const email=normalizeEmail(body.email), code=String(body.code||"").replace(/\D/g,"");
    if (!validEmail(email) || !/^\d{6}$/.test(code)) return json({error:"أدخل البريد والرمز الصحيح."},400,allowedOrigin,env);
    const challenge=await env.DB.prepare("SELECT * FROM otp_challenges WHERE email=? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(email).first();
    const now=Math.floor(Date.now()/1000);
    if (!challenge || challenge.expires_at<now || challenge.attempts>=5) return json({error:"الرمز منتهي أو غير صحيح. اطلب رمزاً جديداً."},400,allowedOrigin,env);
    const supplied=await hmac(env.AUTH_PEPPER,email+":"+code);
    if (supplied !== challenge.code_hash) {
      await env.DB.prepare("UPDATE otp_challenges SET attempts=attempts+1 WHERE id=? AND consumed_at IS NULL AND attempts<5").bind(challenge.id).run();
      return json({error:"الرمز غير صحيح."},400,allowedOrigin,env);
    }
    const consumed = await env.DB.prepare("UPDATE otp_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL AND expires_at>=? AND attempts<5")
      .bind(now,challenge.id,now).run();
    if ((consumed.meta?.changes ?? 0) !== 1) return json({error:"الرمز مستخدم أو منتهي. اطلب رمزاً جديداً."},400,allowedOrigin,env);
    let customer=await env.DB.prepare("SELECT id,email,full_name FROM customers WHERE email=?").bind(email).first();
    if (challenge.purpose==="signup") {
      if (customer) return json({error:"الحساب موجود مسبقاً. سجّل دخولك."},409,allowedOrigin,env);
      const id=hex(bytes(16));
      await env.DB.prepare("INSERT INTO customers(id,email,full_name,email_verified_at) VALUES(?,?,?,?)").bind(id,email,challenge.full_name||"زبون دولمة",new Date().toISOString()).run();
      customer={id,email,full_name:challenge.full_name||"زبون دولمة"};
    }
    if (!customer) return json({error:"الحساب غير موجود."},404,allowedOrigin,env);
    const token=hex(bytes(32)), tokenHash=await hash(token), sessionId=hex(bytes(16));
    await env.DB.prepare("INSERT INTO customer_sessions(id,customer_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)")
      .bind(sessionId,customer.id,tokenHash,now+2592000,now).run();
    return json({message:"تم التحقق بنجاح.",token,expiresIn:2592000,customer:{id:customer.id,email:customer.email,name:customer.full_name}},200,allowedOrigin,env);
   }
   if (path === "/api/auth/me") {
    const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if (!token) return json({error:"يلزم تسجيل الدخول."},401,allowedOrigin,env);
    const customer=await env.DB.prepare("SELECT c.id,c.email,c.full_name AS name FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>?").bind(await hash(token),Math.floor(Date.now()/1000)).first();
    if (!customer) return json({error:"انتهت الجلسة. سجّل دخولك من جديد."},401,allowedOrigin,env);
    return json({customer},200,allowedOrigin,env);
   }
   if (path === "/api/auth/logout") {
    const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if (token) await env.DB.prepare("UPDATE customer_sessions SET revoked_at=? WHERE token_hash=?").bind(Math.floor(Date.now()/1000),await hash(token)).run();
    return json({message:"تم تسجيل الخروج."},200,allowedOrigin,env);
   }
   return json({error:"Not found"},404,allowedOrigin,env);
  } catch (error) {
   console.error("Customer auth worker error", error);
   return json({error:"حدث خطأ داخلي. حاول لاحقاً."},500,allowedOrigin,env);
  }
 }
};