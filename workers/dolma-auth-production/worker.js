const cors = (origin, env) => {
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") return "";
    const host = url.hostname.toLowerCase();
    const allowed = host === "dolma.cc" || host === "www.dolma.cc" || host === "admin.dolma.cc" ||
      (host === "dolma-react-preview.pages.dev" || host.endsWith(".dolma-react-preview.pages.dev")) || host === "dollma.pages.dev" || host.endsWith(".dollma.pages.dev") ||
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

const getCustomer = async (request, env) => {
  const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
  if (!/^[a-f0-9]{64}$/i.test(token)) return null;
  return env.DB.prepare("SELECT c.id,c.email,c.full_name AS name,c.phone,c.gender FROM customer_sessions s JOIN customers c ON c.id=s.customer_id LEFT JOIN customer_access_controls ac ON ac.customer_id=c.id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND COALESCE(ac.status,'active')<>'banned'").bind(await hash(token),Math.floor(Date.now()/1000)).first();
};
const normalizePhone = value => String(value||"").replace(/[^0-9]/g,"");
const validPhone = value => /^07[0-9]{9}$/.test(normalizePhone(value)) || /^9647[0-9]{9}$/.test(normalizePhone(value));
const validProductId = value => /^[a-z0-9][a-z0-9_-]{1,59}$/.test(String(value || ""));
const verifyTurnstile = async (token, action, request, env) => {
  if (!env.TURNSTILE_SECRET || typeof token !== "string" || !token || token.length > 2048) return false;
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) form.set("remoteip", ip);
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form
    });
    if (!response.ok) return false;
    const result = await response.json();
    return result.success === true && result.action === action &&
      (result.hostname === "dolma.cc" || result.hostname === "www.dolma.cc");
  } catch { return false; }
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
    if (!(await verifyTurnstile(body.turnstileToken, "customer_otp", request, env))) return json({error:"تعذر التحقق الأمني. حدّث الصفحة وحاول مرة ثانية."},403,allowedOrigin,env);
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
    const access = await env.DB.prepare("SELECT status FROM customer_access_controls WHERE customer_id=?").bind(customer.id).first();
    if (access?.status === "banned") return json({error:"هذا الحساب موقوف. تواصل مع خدمة الزبائن."},403,allowedOrigin,env);
    const token=hex(bytes(32)), tokenHash=await hash(token), sessionId=hex(bytes(16));
    await env.DB.prepare("INSERT INTO customer_sessions(id,customer_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)")
      .bind(sessionId,customer.id,tokenHash,now+2592000,now).run();
    return json({message:"تم التحقق بنجاح.",token,expiresIn:2592000,customer:{id:customer.id,email:customer.email,name:customer.full_name}},200,allowedOrigin,env);
   }
   if (path === "/api/auth/me") {
    const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if (!token) return json({error:"يلزم تسجيل الدخول."},401,allowedOrigin,env);
    const customer=await env.DB.prepare("SELECT c.id,c.email,c.full_name AS name FROM customer_sessions s JOIN customers c ON c.id=s.customer_id LEFT JOIN customer_access_controls ac ON ac.customer_id=c.id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND COALESCE(ac.status,'active')<>'banned'").bind(await hash(token),Math.floor(Date.now()/1000)).first();
    if (!customer) return json({error:"انتهت الجلسة أو تم إيقاف الحساب. سجّل الدخول أو تواصل مع الدعم."},401,allowedOrigin,env);
    return json({customer},200,allowedOrigin,env);
   }
   if (path === "/api/auth/logout") {
    const token=(request.headers.get("Authorization")||"").replace(/^Bearer\s+/i,"");
    if (token) await env.DB.prepare("UPDATE customer_sessions SET revoked_at=? WHERE token_hash=?").bind(Math.floor(Date.now()/1000),await hash(token)).run();
    return json({message:"تم تسجيل الخروج."},200,allowedOrigin,env);
   }

   if (path === "/api/customer/email-change/request") {
    const customer=await getCustomer(request,env); if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    const email=normalizeEmail(body.email),now=Math.floor(Date.now()/1000);
    if(!validEmail(email))return json({error:"أدخل بريداً إلكترونياً صحيحاً."},400,allowedOrigin,env);
    if(email===customer.email)return json({error:"هذا هو بريدك الحالي بالفعل."},400,allowedOrigin,env);
    const exists=await env.DB.prepare("SELECT id FROM customers WHERE email=? AND id<>?").bind(email,customer.id).first();
    if(exists)return json({error:"هذا البريد مرتبط بحساب آخر."},409,allowedOrigin,env);
    if(!(await rateLimit(env.DB,"email-change-customer:"+customer.id,6,3600))||!(await rateLimit(env.DB,"email-change-target:"+await hash(email),4,3600)))return json({error:"طلبات كثيرة. حاول لاحقاً."},429,allowedOrigin,env);
    const latest=await env.DB.prepare("SELECT created_at FROM customer_email_change_challenges WHERE customer_id=? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(customer.id).first();
    if(latest&&now-latest.created_at<30)return json({error:"انتظر 30 ثانية قبل طلب رمز جديد."},429,allowedOrigin,env);
    const code=generateOtp(),id=hex(bytes(16)),codeHash=await hmac(env.AUTH_PEPPER,customer.id+":"+email+":"+code);
    await env.DB.prepare("UPDATE customer_email_change_challenges SET consumed_at=? WHERE customer_id=? AND consumed_at IS NULL").bind(now,customer.id).run();
    await env.DB.prepare("INSERT INTO customer_email_change_challenges(id,customer_id,new_email,code_hash,expires_at,created_at) VALUES(?,?,?,?,?,?)").bind(id,customer.id,email,codeHash,now+600,now).run();
    const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"authorization":"Bearer "+env.RESEND_API_KEY,"content-type":"application/json"},body:JSON.stringify({from:env.MAIL_FROM||"Dolma Support <support@dolma.cc>",to:[email],subject:"تأكيد تغيير البريد الإلكتروني في دولمة",text:"طلبت تغيير البريد الإلكتروني لحسابك في دولمة. رمز التحقق: "+code+"\nصالح لمدة 10 دقائق. لا تشارك الرمز مع أي شخص. إذا لم تطلب التغيير، تجاهل الرسالة."})});
    if(!sent.ok){await env.DB.prepare("UPDATE customer_email_change_challenges SET consumed_at=? WHERE id=?").bind(now,id).run();return json({error:"تعذر إرسال رمز التحقق إلى البريد الجديد."},502,allowedOrigin,env);}
    return json({message:"أرسلنا رمز التحقق إلى البريد الجديد."},200,allowedOrigin,env);
   }
   if (path === "/api/customer/email-change/confirm") {
    const customer=await getCustomer(request,env); if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    const code=String(body.code||"").replace(/\D/g,""),now=Math.floor(Date.now()/1000);
    if(!/^\d{6}$/.test(code))return json({error:"أدخل رمز التحقق المكوّن من 6 أرقام."},400,allowedOrigin,env);
    const challenge=await env.DB.prepare("SELECT * FROM customer_email_change_challenges WHERE customer_id=? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(customer.id).first();
    if(!challenge||challenge.expires_at<now||challenge.attempts>=5)return json({error:"الرمز منتهي أو غير صالح. اطلب رمزاً جديداً."},400,allowedOrigin,env);
    const existing=await env.DB.prepare("SELECT id FROM customers WHERE email=? AND id<>?").bind(challenge.new_email,customer.id).first();
    if(existing)return json({error:"هذا البريد أصبح مرتبطاً بحساب آخر. اطلب رمزاً لبريد مختلف."},409,allowedOrigin,env);
    const supplied=await hmac(env.AUTH_PEPPER,customer.id+":"+challenge.new_email+":"+code);
    if(supplied!==challenge.code_hash){await env.DB.prepare("UPDATE customer_email_change_challenges SET attempts=attempts+1 WHERE id=? AND consumed_at IS NULL AND attempts<5").bind(challenge.id).run();return json({error:"رمز التحقق غير صحيح."},400,allowedOrigin,env);}
    const consumed=await env.DB.prepare("UPDATE customer_email_change_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL AND expires_at>=? AND attempts<5").bind(now,challenge.id,now).run();
    if((consumed.meta?.changes??0)!==1)return json({error:"الرمز مستخدم أو منتهي."},400,allowedOrigin,env);
    const updatedAt=new Date().toISOString();
    await env.DB.prepare("UPDATE customers SET email=?,email_verified_at=?,updated_at=? WHERE id=?").bind(challenge.new_email,updatedAt,updatedAt,customer.id).run();
    return json({message:"تم تغيير البريد الإلكتروني والتحقق منه.",email:challenge.new_email,customer:{...customer,email:challenge.new_email}},200,allowedOrigin,env);
   }
   if (path === "/api/customer/account") {
    const customer=await getCustomer(request,env); if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    const [a,f,p]=await Promise.all([
      env.DB.prepare("SELECT id,label,recipient_name AS recipientName,phone,area_fee AS areaFee,address,is_default AS isDefault FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,created_at DESC").bind(customer.id).all(),
      env.DB.prepare("SELECT product_id AS productId,created_at AS createdAt FROM customer_favorites WHERE customer_id=? ORDER BY created_at DESC").bind(customer.id).all(),
      env.DB.prepare("SELECT acidity,spice,avoid_ingredients AS avoidIngredients,preparation_notes AS preparationNotes FROM customer_preferences WHERE customer_id=?").bind(customer.id).first()
    ]);
    return json({customer,addresses:a.results||[],favorites:f.results||[],preferences:p||{acidity:"normal",spice:"normal",avoidIngredients:"",preparationNotes:""}},200,allowedOrigin,env);
   }
   if (path === "/api/customer/profile") {
    const customer=await getCustomer(request,env); if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    if(body.action==="get")return json({customer},200,allowedOrigin,env);
    if(!(await rateLimit(env.DB,"customer-write:"+customer.id,40,3600)))return json({error:"وصلت للحد المؤقت من التعديلات. حاول لاحقاً."},429,allowedOrigin,env);
    const now=new Date().toISOString();
    if(body.action==="profile"){
      const name=String(body.name||"").trim().slice(0,70),gender=body.gender==="male"||body.gender==="female"?body.gender:null;
      if(name.length<2)return json({error:"اكتب الاسم الكامل بشكل صحيح."},400,allowedOrigin,env);
      await env.DB.prepare("UPDATE customers SET full_name=?,gender=?,updated_at=? WHERE id=?").bind(name,gender,now,customer.id).run();
      return json({message:"تم حفظ بيانات الحساب.",customer:{...customer,name,gender}},200,allowedOrigin,env);
    }
    if(body.action==="phone"){
      const rawPhone=String(body.phone||"").trim(),phone=normalizePhone(rawPhone);
      if(rawPhone&&!validPhone(phone))return json({error:"أدخل رقم هاتف عراقي صحيح أو اترك الحقل فارغاً."},400,allowedOrigin,env);
      await env.DB.prepare("UPDATE customers SET phone=?,updated_at=? WHERE id=?").bind(phone||null,now,customer.id).run();
      return json({message:"تم حفظ رقم الهاتف.",customer:{...customer,phone:phone||null}},200,allowedOrigin,env);
    }
    if(body.action==="save"){
      const name=String(body.name||"").trim(),phone=normalizePhone(body.phone);
      if(name.length<2||name.length>70||!validPhone(phone))return json({error:"تأكد من الاسم ورقم الهاتف العراقي."},400,allowedOrigin,env);
      await env.DB.prepare("UPDATE customers SET full_name=?,phone=?,updated_at=? WHERE id=?").bind(name,phone,now,customer.id).run();
      return json({message:"تم حفظ بياناتك.",customer:{...customer,name,phone}},200,allowedOrigin,env);
    }
    return json({error:"العملية غير معروفة."},400,allowedOrigin,env);
   }
   if (path === "/api/customer/addresses") {
    const customer=await getCustomer(request,env); if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    if(body.action==="list"){
      const rows=await env.DB.prepare("SELECT id,label,recipient_name AS recipientName,phone,area_fee AS areaFee,address,is_default AS isDefault FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,created_at DESC").bind(customer.id).all();
      return json({addresses:rows.results||[]},200,allowedOrigin,env);
    }
    if(!(await rateLimit(env.DB,"customer-write:"+customer.id,40,3600)))return json({error:"وصلت للحد المؤقت من التعديلات. حاول لاحقاً."},429,allowedOrigin,env);
    if(body.action==="delete"){
      const id=String(body.id||"");
      if(!/^[a-f0-9]{32}$/.test(id))return json({error:"العنوان غير صالح."},400,allowedOrigin,env);
      const old=await env.DB.prepare("SELECT id FROM customer_addresses WHERE id=? AND customer_id=?").bind(id,customer.id).first();
      if(!old)return json({error:"العنوان غير موجود."},404,allowedOrigin,env);
      const now=new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare("DELETE FROM customer_addresses WHERE id=? AND customer_id=?").bind(id,customer.id),
        env.DB.prepare("UPDATE customer_addresses SET is_default=CASE WHEN id=(SELECT id FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,created_at DESC LIMIT 1) THEN 1 ELSE 0 END,updated_at=? WHERE customer_id=?").bind(customer.id,now,customer.id)
      ]);
      return json({message:"تم حذف العنوان."},200,allowedOrigin,env);
    }
    if(body.action==="default"){
      const id=String(body.id||"");
      const found=await env.DB.prepare("SELECT id FROM customer_addresses WHERE id=? AND customer_id=?").bind(id,customer.id).first();
      if(!found)return json({error:"العنوان غير موجود."},404,allowedOrigin,env);
      const now=new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare("UPDATE customer_addresses SET is_default=0 WHERE customer_id=?").bind(customer.id),
        env.DB.prepare("UPDATE customer_addresses SET is_default=1,updated_at=? WHERE id=? AND customer_id=?").bind(now,id,customer.id)
      ]);
      return json({message:"تم تعيين العنوان الافتراضي."},200,allowedOrigin,env);
    }
    if(body.action==="save"){
      const id=String(body.id||""),label=String(body.label||"").trim().slice(0,30),recipientName=String(body.recipientName||"").trim().slice(0,70);
      const phone=normalizePhone(body.phone),areaFee=Number(body.areaFee),address=String(body.address||"").trim().slice(0,300);
      let isDefault=body.isDefault===true;
      if(!label||recipientName.length<2||!validPhone(phone)||![3000,5000].includes(areaFee)||address.length<8)return json({error:"أكمل اسم العنوان والاسم ورقم الهاتف والمنطقة والعنوان بشكل صحيح."},400,allowedOrigin,env);
      if(id&&!/^[a-f0-9]{32}$/.test(id))return json({error:"العنوان غير صالح."},400,allowedOrigin,env);
      const total=await env.DB.prepare("SELECT COUNT(*) AS n FROM customer_addresses WHERE customer_id=?").bind(customer.id).first();
      if(!id&&Number(total?.n||0)>=8)return json({error:"تگدر تحفظ 8 عناوين كحد أقصى."},400,allowedOrigin,env);
      if(id){const owned=await env.DB.prepare("SELECT id,is_default AS isDefault FROM customer_addresses WHERE id=? AND customer_id=?").bind(id,customer.id).first();if(!owned)return json({error:"العنوان غير موجود."},404,allowedOrigin,env);if(Number(owned.isDefault)===1)isDefault=true;}
      if(!total?.n)isDefault=true;
      const addressId=id||hex(bytes(16)),now=new Date().toISOString();
      const statements=[];
      if(isDefault)statements.push(env.DB.prepare("UPDATE customer_addresses SET is_default=0 WHERE customer_id=?").bind(customer.id));
      if(id)statements.push(env.DB.prepare("UPDATE customer_addresses SET label=?,recipient_name=?,phone=?,area_fee=?,address=?,is_default=?,updated_at=? WHERE id=? AND customer_id=?").bind(label,recipientName,phone,areaFee,address,isDefault?1:0,now,addressId,customer.id));
      else statements.push(env.DB.prepare("INSERT INTO customer_addresses(id,customer_id,label,recipient_name,phone,area_fee,address,is_default,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(addressId,customer.id,label,recipientName,phone,areaFee,address,isDefault?1:0,now,now));
      await env.DB.batch(statements);
      return json({message:"تم حفظ العنوان.",id:addressId},200,allowedOrigin,env);
    }
    return json({error:"العملية غير معروفة."},400,allowedOrigin,env);
   }
   if (path === "/api/customer/favorites") {
    const customer=await getCustomer(request,env);if(!customer)return json({error:"سجّل دخولك حتى تحفظ مفضلتك على كل أجهزتك."},401,allowedOrigin,env);
    if(body.action==="list"){const rows=await env.DB.prepare("SELECT product_id AS productId,created_at AS createdAt FROM customer_favorites WHERE customer_id=? ORDER BY created_at DESC").bind(customer.id).all();return json({favorites:rows.results||[]},200,allowedOrigin,env);}
    if(!(await rateLimit(env.DB,"customer-write:"+customer.id,60,3600)))return json({error:"وصلت للحد المؤقت من التعديلات. حاول لاحقاً."},429,allowedOrigin,env);
    const productId=String(body.productId||"");if(!validProductId(productId))return json({error:"معرّف الصنف غير صالح."},400,allowedOrigin,env);
    if(body.action==="add"){
      if(!env.PRODUCTS_DB)return json({error:"كتالوج المنتجات غير متاح حالياً."},503,allowedOrigin,env);
      const product=await env.PRODUCTS_DB.prepare("SELECT p.product_id FROM products p INNER JOIN categories c ON c.id=p.category WHERE p.product_id=? AND p.active=1 AND c.active=1").bind(productId).first();
      if(!product)return json({error:"هذا المنتج غير متاح حالياً."},404,allowedOrigin,env);
      await env.DB.prepare("INSERT OR IGNORE INTO customer_favorites(customer_id,product_id) VALUES(?,?)").bind(customer.id,productId).run();
      return json({message:"انضاف إلى مفضلتك."},200,allowedOrigin,env);
    }
    if(body.action==="remove"){await env.DB.prepare("DELETE FROM customer_favorites WHERE customer_id=? AND product_id=?").bind(customer.id,productId).run();return json({message:"انحذف من مفضلتك."},200,allowedOrigin,env);}
    return json({error:"العملية غير معروفة."},400,allowedOrigin,env);
   }
   if (path === "/api/customer/preferences") {
    const customer=await getCustomer(request,env);if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    if(body.action==="get"){const p=await env.DB.prepare("SELECT acidity,spice,avoid_ingredients AS avoidIngredients,preparation_notes AS preparationNotes FROM customer_preferences WHERE customer_id=?").bind(customer.id).first();return json({preferences:p||{acidity:"normal",spice:"normal",avoidIngredients:"",preparationNotes:""}},200,allowedOrigin,env);}
    if(!(await rateLimit(env.DB,"customer-write:"+customer.id,40,3600)))return json({error:"وصلت للحد المؤقت من التعديلات. حاول لاحقاً."},429,allowedOrigin,env);
    const acidity=["light","normal","extra"].includes(body.acidity)?body.acidity:"normal",spice=["mild","normal","hot"].includes(body.spice)?body.spice:"normal";
    const avoid=String(body.avoidIngredients||"").trim().slice(0,300),notes=String(body.preparationNotes||"").trim().slice(0,300),now=new Date().toISOString();
    await env.DB.prepare("INSERT INTO customer_preferences(customer_id,acidity,spice,avoid_ingredients,preparation_notes,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(customer_id) DO UPDATE SET acidity=excluded.acidity,spice=excluded.spice,avoid_ingredients=excluded.avoid_ingredients,preparation_notes=excluded.preparation_notes,updated_at=excluded.updated_at").bind(customer.id,acidity,spice,avoid,notes,now).run();
    return json({message:"تم حفظ تفضيلاتك.",preferences:{acidity,spice,avoidIngredients:avoid,preparationNotes:notes}},200,allowedOrigin,env);
   }
   if (path === "/api/customer/orders") {
    const customer=await getCustomer(request,env);
    if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    if(!env.PRODUCTS_DB || typeof env.PRODUCTS_DB.prepare!=="function")return json({error:"خدمة الطلبات غير متاحة حالياً."},503,allowedOrigin,env);
    const ip=request.headers.get("CF-Connecting-IP")||"unknown";
    if(!(await rateLimit(env.DB,"customer-orders:"+customer.id,30,3600)) ||
       !(await rateLimit(env.DB,"customer-orders-ip:"+ip,60,3600)))return json({error:"محاولات كثيرة. حاول لاحقاً."},429,allowedOrigin,env);
    const presentOrder=(row)=>{
      let items=[];
      try{const parsed=JSON.parse(row.lines_json||"[]");if(Array.isArray(parsed))items=parsed.filter(line=>typeof line==="string").slice(0,25);}catch{}
      return {id:String(row.id||""),status:String(row.status||"new"),items,total:Number(row.total||0),deliveryFee:Number(row.delivery_fee||0),createdAt:String(row.created_at||"")};
    };
    if(body.action==="list"){
      const result=await env.PRODUCTS_DB.prepare("SELECT id,status,lines_json,total,delivery_fee,created_at FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 25").bind(customer.id).all();
      return json({orders:(result.results||[]).map(presentOrder)},200,allowedOrigin,env);
    }
    if(body.action==="claim"){
      const orderCode=String(body.orderCode||"").trim().toUpperCase();
      const trackingToken=String(body.trackingToken||"").trim();
      if(!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(orderCode))return json({error:"رقم الطلب لازم يتكوّن من 6 خانات صحيحة."},400,allowedOrigin,env);
      if(!/^[A-Za-z0-9_-]{43}$/.test(trackingToken))return json({error:"رمز إثبات الملكية غير صالح."},400,allowedOrigin,env);
      const tokenHash=await hash(trackingToken),now=Math.floor(Date.now()/1000);
      const existing=await env.PRODUCTS_DB.prepare("SELECT id,customer_id,status,lines_json,total,delivery_fee,created_at FROM orders WHERE id=? AND tracking_token_hash=? AND tracking_token_expires_at>=?")
        .bind(orderCode,tokenHash,now).first();
      if(!existing)return json({error:"رمز إثبات الملكية غير صحيح أو انتهت صلاحيته. رقم الطلب وحده لا يكفي."},404,allowedOrigin,env);
      if(existing.customer_id && String(existing.customer_id)!==String(customer.id))return json({error:"هذا الطلب مربوط بحساب ثاني وما يمكن تتبعه من حسابك."},409,allowedOrigin,env);
      if(!existing.customer_id){
        const claimed=await env.PRODUCTS_DB.prepare("UPDATE orders SET customer_id=? WHERE id=? AND customer_id IS NULL AND tracking_token_hash=? AND tracking_token_expires_at>=?")
          .bind(customer.id,orderCode,tokenHash,now).run();
        if((claimed.meta?.changes??0)!==1){
          const latest=await env.PRODUCTS_DB.prepare("SELECT id,customer_id,status,lines_json,total,delivery_fee,created_at FROM orders WHERE id=? AND tracking_token_hash=? AND tracking_token_expires_at>=?")
            .bind(orderCode,tokenHash,now).first();
          if(!latest || String(latest.customer_id||"")!==String(customer.id))return json({error:"هذا الطلب تم ربطه بحساب آخر أو انتهت صلاحيته."},409,allowedOrigin,env);
          return json({message:"هذا الطلب محفوظ بحسابك من قبل.",order:presentOrder(latest)},200,allowedOrigin,env);
        }
      }
      const claimedOrder={...existing,customer_id:customer.id};
      return json({message:"تم إثبات ملكية الطلب وحفظه بحسابك.",order:presentOrder(claimedOrder)},200,allowedOrigin,env);
    }
    return json({error:"العملية غير معروفة."},400,allowedOrigin,env);
   }
   if (path === "/api/customer/delete-code") {
    const customer=await getCustomer(request,env);if(!customer)return json({error:"يلزم تسجيل الدخول أولاً."},401,allowedOrigin,env);
    if(!(await rateLimit(env.DB,"delete-ip:"+(request.headers.get("CF-Connecting-IP")||"unknown"),3,3600))||!(await rateLimit(env.DB,"delete-customer:"+customer.id,2,3600)))return json({error:"تعذر طلب رمز حذف آخر حالياً. حاول لاحقاً."},429,allowedOrigin,env);
    const latest=await env.DB.prepare("SELECT created_at FROM customer_delete_challenges WHERE customer_id=? ORDER BY created_at DESC LIMIT 1").bind(customer.id).first(),now=Math.floor(Date.now()/1000);
    if(latest&&now-latest.created_at<60)return json({error:"انتظر دقيقة قبل طلب رمز جديد."},429,allowedOrigin,env);
    const code=generateOtp(),id=hex(bytes(16)),codeHash=await hmac(env.AUTH_PEPPER,customer.id+":"+code);
    await env.DB.prepare("UPDATE customer_delete_challenges SET consumed_at=? WHERE customer_id=? AND consumed_at IS NULL").bind(now,customer.id).run();
    await env.DB.prepare("INSERT INTO customer_delete_challenges(id,customer_id,code_hash,expires_at,created_at) VALUES(?,?,?,?,?)").bind(id,customer.id,codeHash,now+600,now).run();
    const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"authorization":"Bearer "+env.RESEND_API_KEY,"content-type":"application/json"},body:JSON.stringify({from:env.MAIL_FROM||"Dolma Support <support@dolma.cc>",to:[customer.email],subject:"تأكيد طلب حذف حساب دولمة",text:"طلبت حذف حسابك في دولمة. رمز التأكيد: "+code+"\nصالح لمدة 10 دقائق. إذا لم تطلب الحذف، تجاهل الرسالة ولا تشارك الرمز.",html:"<div dir=\"rtl\" style=\"font-family:Arial,sans-serif;color:#203b2c;max-width:520px;margin:auto;padding:28px\"><h2>تأكيد حذف الحساب</h2><p>رمز تأكيد حذف حسابك:</p><div style=\"font-size:32px;font-weight:bold;letter-spacing:9px;background:#f3f6ef;padding:18px;text-align:center;border-radius:14px\">"+code+"</div><p>صالح لمدة 10 دقائق. إذا لم تطلب الحذف، تجاهل الرسالة.</p></div>"})});
    if(!sent.ok){await env.DB.prepare("UPDATE customer_delete_challenges SET consumed_at=? WHERE id=?").bind(now,id).run();return json({error:"تعذر إرسال رمز الحذف. حاول لاحقاً."},502,allowedOrigin,env);}
    return json({message:"أرسلنا رمز تأكيد الحذف إلى بريدك المسجل."},200,allowedOrigin,env);
   }
   if (path === "/api/customer/delete-account") {
    const customer=await getCustomer(request,env);if(!customer)return json({error:"انتهت الجلسة. سجّل دخولك مجدداً."},401,allowedOrigin,env);
    const code=String(body.code||"").replace(/\D/g,"");if(!/^\d{6}$/.test(code))return json({error:"أدخل رمز الحذف المكوّن من 6 أرقام."},400,allowedOrigin,env);
    const challenge=await env.DB.prepare("SELECT * FROM customer_delete_challenges WHERE customer_id=? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(customer.id).first(),now=Math.floor(Date.now()/1000);
    if(!challenge||challenge.expires_at<now||challenge.attempts>=5)return json({error:"الرمز منتهي أو غير صالح. اطلب رمزاً جديداً."},400,allowedOrigin,env);
    const supplied=await hmac(env.AUTH_PEPPER,customer.id+":"+code);
    if(supplied!==challenge.code_hash){await env.DB.prepare("UPDATE customer_delete_challenges SET attempts=attempts+1 WHERE id=? AND consumed_at IS NULL AND attempts<5").bind(challenge.id).run();return json({error:"رمز الحذف غير صحيح."},400,allowedOrigin,env);}
    const consumed=await env.DB.prepare("UPDATE customer_delete_challenges SET consumed_at=? WHERE id=? AND consumed_at IS NULL AND expires_at>=? AND attempts<5").bind(now,challenge.id,now).run();
    if((consumed.meta?.changes??0)!==1)return json({error:"الرمز مستخدم أو منتهي."},400,allowedOrigin,env);
    if(env.PRODUCTS_DB && typeof env.PRODUCTS_DB.prepare==="function")await env.PRODUCTS_DB.prepare("UPDATE orders SET customer_id=NULL WHERE customer_id=?").bind(customer.id).run();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM customer_favorites WHERE customer_id=?").bind(customer.id),
      env.DB.prepare("DELETE FROM customer_addresses WHERE customer_id=?").bind(customer.id),
      env.DB.prepare("DELETE FROM customer_preferences WHERE customer_id=?").bind(customer.id),
      env.DB.prepare("DELETE FROM customer_sessions WHERE customer_id=?").bind(customer.id),
      env.DB.prepare("DELETE FROM customer_delete_challenges WHERE customer_id=?").bind(customer.id),
      env.DB.prepare("DELETE FROM customers WHERE id=?").bind(customer.id)
    ]);
    return json({message:"تم حذف حسابك وجميع بياناته الشخصية المحفوظة."},200,allowedOrigin,env);
   }

   return json({error:"Not found"},404,allowedOrigin,env);
  } catch (error) {
   console.error("Customer auth worker error", error);
   return json({error:"حدث خطأ داخلي. حاول لاحقاً."},500,allowedOrigin,env);
  }
 }
};