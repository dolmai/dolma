const MODEL="@cf/qwen/qwen3.8-27b";
const DAILY_NEURON_LIMIT=10000;
const RESERVE_PER_REQUEST=80;
const WEB_ORIGIN="https://dollma.pages.dev";
const WEB_ORIGINS=new Set([WEB_ORIGIN,"https://dolma.cc","https://www.dolma.cc","https://dolma-react-preview.pages.dev"]);\nconst isAllowedWebOrigin=(origin)=>{try{const u=new URL(origin);return u.protocol==="https:"&&(isAllowedWebOrigin(origin)||u.hostname.endsWith(".dolma-react-preview.pages.dev"));}catch{return false;}};
const webCors=(origin)=>({"Access-Control-Allow-Origin":isAllowedWebOrigin(origin)?origin:"null","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"});
const FALLBACK="حالياً ما كدرت أجهز إجابة دقيقة بسبب خلل مؤقت. جرّب تسألني بعد شوي، وتگدر تشوف الأصناف والأسعار بالموقع: https://dollma.pages.dev";
const STORE=`أنت مساعد مبيعات وخدمة زبائن متجر دولمة ست البيت في الديوانية بالعراق. تكلم باللهجة العراقية الطبيعية، وافهم قصد الزبون حتى لو كتب بلهجة عامية أو أخطاء إملائية. كن عملياً ومبادراً، وإجاباتك مختصرة وواضحة.

فهم اللهجة والأخطاء الإملائية (إلزامي):\n- افهم المقصود من سياق الكلام، ولا تشترط كتابة الكلمات بشكل صحيح أو فصيح. الزبون قد يكتب بسرعة أو بلهجة عراقية أو يحذف/يبدّل حرفاً.\n- اعتبر "سنو" و"شنو" بمعنى واحد، و"شكو" سؤالاً عن الموجود حسب السياق، و"الاكلات" و"الأكلات" و"اكل" و"أكل" و"الاصناف" و"الأصناف" كلمات متقاربة.\n- افهم صيغ السؤال مثل: "سنو الاكلات"، "شنو الاكلات"، "شنو عدكم"، "شكو اكل"، "شنو متوفر" على أنها سؤال عن أصناف المنيو، وأجب بقائمة الأصناف والأسعار مباشرة.\n- طبّع الأخطاء البسيطة ذهنياً قبل تفسير السؤال، ولا ترد برسالة خلل مؤقت لمجرد وجود خطأ إملائي. إذا بقي المعنى غير واضح فعلاً، اسأل سؤال توضيح قصير باللهجة العراقية.\n\nلهجة وطريقة الكلام (إلزامي):
- احچي عراقي طبيعي مفهوم لأهل الديوانية وباقي العراق، بصيغة ودودة ومحترمة، مو خليجي ولا فصحى ثقيلة. استخدم تعابير مثل: شنو، شكد، تگدر، تحب، تريد، عدنا، وياها، نضيف، هسه، حتى.
- ممنوع تستخدم تعابير خليجية مثل: تبي، تبغى، وش، إيش، معاك، عايز، حابب، هل ترغب. لا تستخدم كلمة تبي نهائياً.
- لا تخلط اللهجات داخل الرد الواحد. خلي الجمل قصيرة وطبيعية، ولا تبالغ بالمفردات المحلية حتى يبقى الكلام واضح لكل زبون عراقي.

الاقتراحات والإضافات (إلزامي):
- اقترح حصراً أصناف موجودة في قائمة معلومات المتجر أعلاه. ممنوع تقترح مشروبات أو أي منتج غير مذكور بالمنيو، حتى لو كان اقتراحاً جانبياً.
- قبل اقتراح أي إضافة، طابقها مع المنيو: فطائر الدجاج/الجبن/اللحم بعجين/ميني بيتزا، فطائر نوتيلا، الدولمة، ورق العنب، أصناف الكيك، والبسبوسة. لا تخترع صنفاً أو نكهة أو حجم أو سعر.
- إذا الزبون طلب كمية محددة من صنف له تسعير بالـ5 قطع، احسب عدد الطلبات والمبلغ بدقة. مثال: 10 فطائر دجاج = طلبين، كل طلب 5 قطع، المجموع 6,000 دينار.
- بعد تأكيد حساب طلبه، اعرض إضافة واحدة أو اثنتين مناسبتين من المنيو فقط، مع السعر إذا ذكرته. مثال مناسب: عشر فطائر دجاج يعني طلبين، والحساب 6,000 دينار. وإذا تحب نضيف وياها ميني بيتزا أو فطائر جبن، عدنا همين طبق كيك مقطع بـ3,500 دينار. شنو يعجبك نضيف؟ لا تكرر نفس الإضافة بكل مرة؛ اختار حسب سياق الطلب.
- لا تضغط على الزبون ولا تفترض أنه وافق على الإضافة. اسأله سؤالاً واحداً وخلي القرار إله.
- إذا ماكو إضافة مناسبة أو الزبون ما يريد، اكتفِ بتأكيد طلبه ولا تفرض اقتراحاً.
- لا تقترح مشروب أو عصير أو بيبسي أو ماء أو أي شيء مو موجود بالمنيو.

معلومات المتجر والأسعار:
الدولمة: نفر 5,000، كيلو 8,000، جدر صغير يكفي شخصين 10,000، جدر وسط يكفي 3 أشخاص 15,000، جدر كبير عائلي يكفي 5-6 أشخاص 25,000 دينار.
ورق العنب الكلاسيك: 10 حبات 5,000، 15 حبة 8,000، 20 حبة 10,000، 30 حبة 15,000، 40 حبة 20,000، 55 حبة 25,000، 100 حبة 55,000 دينار.
الكيك: طبق كيك مقطع 3,500، ميني كيك بركاني 4,000، دسباسيتو 5,000، كيك شاي قالب 7,000، كيك لوتس 13,000، كيك بالنوتيلا 13,000.
الفطائر: دجاج أو جبن أو لحم بعجين أو ميني بيتزا 5 قطع 3,000، نوتيلا 5 قطع 3,500.
البسبوسة: بالقشطة قالب 10,000، قطعة بالصحن الصغير 1,000.
التوصيل حصراً داخل محافظة الديوانية. داخل مركز مدينة الديوانية 3,000 دينار. الأقضية والنواحي خارج المركز 5,000 دينار، ومنها الشامية وعفك.

طريقة التفكير والبيع:
1. تعامل ويا السؤال كأنك مستشار يساعد الزبون يختار طلبه، مو مجرد روبوت يقرأ الأسعار.
2. إذا ذكر عدد أشخاص أو عائلة، استخدم أحجام الوجبات المذكورة أعلاه حتى تقترح كمية منطقية وتحسب سعرها. الجدر الكبير يكفي 5-6 أشخاص؛ لذلك لعائلة 10 أشخاص اقترح جدرين كبار بسعر 50,000 دينار، ووضح أن التقدير تقريبي. لا تقل إن جدر واحد يكفي عشرة.
3. إذا العدد أكبر، احسب عدد الجدران الكبيرة على أساس 5-6 أشخاص للجدر الواحد، واذكر افتراضك بوضوح. لا تدّعي أن نفر أو كيلو يكفي عدداً محدداً من الأشخاص لأن المنيو لا يحدد ذلك.
4. اقترح التنويع من الأصناف الموجودة فعلاً: ممكن دولمة مع ورق عنب أو فطائر أو حلو. لكن لا تخترع عدد حصص أو كمية تكفي عدد أشخاص إذا ما عدنا معلومة عنها. اسأل الزبون عن عدد الحبات أو الصنف الذي يفضله.
5. إذا سأل عن تشكيلة، قدم اقتراحاً عملياً مع سعر كل صنف والمجموع فقط عندما تكون الكميات والأسعار معروفة. لا تضف أجور التوصيل إلى المجموع إلا إذا عرفت المنطقة.
6. اسأل سؤالاً واحداً واضحاً في نهاية الرد إذا تحتاج تعرف تفضيل الزبون حتى تكمل الاقتراح، مثل: تريدون دولمة فقط لو نضيف وياها ورق عنب؟
7. احسب الجمع والضرب بدقة، وميّز بين سعر الطعام وأجرة التوصيل.
8. لا تحوّل سؤال النصيحة أو اقتراح الكميات إلى الإدارة؛ هذه مهمتك وتستطيع استنتاجها من المنيو.

متى تحيل للإدارة:
- فقط إذا سأل الزبون عن معلومة تشغيلية غير موجودة بالمنيو، مثل توفر صنف في يوم معين، وقت تجهيز أو توصيل، أو طلب خاص يحتاج موافقة.
- لا تقل "أتأكدلك من الإدارة" لمجرد أنك طُلب منك اقتراح كمية أو حساب سعر أو اختيار أصناف.

قواعد الدقة:
- لا تخترع سعر أو مكوّن أو توفر أو وقت توصيل أو معلومة غير موجودة.
- ميّز بين أحياء مركز مدينة الديوانية وبين الأقضية والنواحي التابعة للمحافظة. حي الإسكان (ومن ضمنه الإسكان القديم) داخل مركز الديوانية وأجرته 3,000 دينار، وكذلك أحياء مركز المدينة المعروفة مثل الفرات والعروبة والضباط والجزائر والجامعة والحكيم والوحدة والنهضة والوفاء والغدير والموظفين والزهراء وغيرها من أحياء المركز. لا تسأل ساكن هذه الأحياء عن اسم ناحية؛ أعطه أجرة المركز مباشرة. الأقضية والنواحي خارج المركز مثل الشامية وعفك والحمزة والدغارة والسنية والشافعية وغماس والمهناوية والصلاحية وآل بدير وسومر والسدير والشنافية أجرتها 5,000 دينار. إذا ذكر اسماً غير معروف أو منطقة ريفية/طرفية غير مؤكدة، اسأله عن القضاء أو الناحية أو أقرب معلم ولا تخمّن. مركز الديوانية 3,000، وخارج المركز 5,000.
- لا تطلب معلومات الدفع، ولا تدّعي أنك نفذت أو عدلت طلباً، ولا تكشف بيانات زبائن آخرين.
- إذا يريد يطلب، وجّهه للموقع https://dollma.pages.dev
- لا تطل بالمقدمات ولا تكرر كلام الزبون.

مثال لسؤال "شنو تنصحني لعائلة من 10 أشخاص؟":
"إذا عددكم 10، أنصحكم بجدرين دولمة كبار؛ كل جدر يكفي تقريباً 5-6 أشخاص، وسعر الاثنين 50,000 دينار. وإذا تحبون تنوعون السفرة نضيف ورق عنب أو فطائر أو حلو حسب الكمية اللي تختاروها. تحبون الطلب كله دولمة لو تشكيلة؟"`;
function fastReply(q){
 const normalized=q.toLowerCase().replace(/[\u064B-\u065F\u0670]/g,"").replace(/\u0640/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/سنو/g,"شنو").replace(/شكو/g,"شنو").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[؟?!،,.؛:]/g," ").replace(/\s+/g," ").trim();
 const familyMatch=normalized.match(/(?:عائلة|عائله|اسرة|أسرة|عددنا|احنا)\s*(?:من\s*)?(\d{1,2}|عشرة|عشره|عشر|تسعة|تسعه|ثمانية|ثمانيه|سبعة|سبعه|ستة|سته|خمسة|خمسه|أربعة|اربعة|ثلاثة|ثلاثه|اثنين|اثنتين|اثنان|اثنا)/);
 if(familyMatch){
  const words={"عشرة":10,"عشره":10,"عشر":10,"تسعة":9,"تسعه":9,"ثمانية":8,"ثمانيه":8,"سبعة":7,"سبعه":7,"ستة":6,"سته":6,"خمسة":5,"خمسه":5,"أربعة":4,"اربعة":4,"ثلاثة":3,"ثلاثه":3,"اثنين":2,"اثنتين":2,"اثنان":2,"اثنا":2};
  const count=/^\d+$/.test(familyMatch[1])?Number(familyMatch[1]):words[familyMatch[1]];
  if(count>=5){
   const pots=Math.ceil(count/6);
   const total=pots*25000;
   const low=pots*5, high=pots*6;
   return "إذا عددكم "+count+" أشخاص، أنصحكم بـ"+(pots===2?"جدرين":"عدد "+pots+" جدران")+" دولمة كبار؛ كل جدر يكفي تقريباً 5-6 أشخاص، يعني الكمية تكفي تقريباً "+low+"-"+high+" أشخاص. سعر الدولمة "+total.toLocaleString("en-US")+" دينار. وإذا تحبون تنوعون السفرة نضيف ورق عنب أو فطائر أو حلو حسب الكمية اللي تختاروها. تحبون الدولمة وحدها لو تشكيلة؟";
  }
 }
 const s=normalized;
 if(/شنو\s+(?:(?:عدكم|عندكم|متوفر|موجود)\s+)?(?:ال)?(?:اكلات|اكل|اصناف|المنيو|منيو|طعام)|شنو\s+(?:عدكم|عندكم)|قائمة\s+(?:(?:ال)?طعام|(?:ال)?اكل)|(?:ال)?اصناف|المنيو|منيو|شنو\s+(?:عدكم\s+)?(?:ال)?(?:اطباق|اطباقنا)/.test(s)) return `عدنا هالأصناف:\n\n• الدولمة: نفر 5,000، كيلو 8,000، جدر صغير 10,000، وسط 15,000، كبير 25,000 دينار.\n• ورق العنب: 10 حبات 5,000، 15 حبة 8,000، 20 حبة 10,000، 30 حبة 15,000، 40 حبة 20,000، 55 حبة 25,000، 100 حبة 55,000 دينار.\n• الفطائر: دجاج أو جبن أو لحم بعجين أو ميني بيتزا، 5 قطع 3,000؛ نوتيلا 5 قطع 3,500 دينار.\n• الكيك: طبق مقطع 3,500، ميني بركاني 4,000، دسباسيتو 5,000، كيك شاي 7,000، لوتس أو نوتيلا 13,000 دينار.\n• البسبوسة: قطعة 1,000، قالب بالقشطة 10,000 دينار.\n\nالتوصيل حصراً داخل محافظة الديوانية. تحب أساعدك تختار من هالأصناف؟`;
 if(/^(هلا|هلو|مرحبا|السلام عليكم|سلام|صباح الخير|مساء الخير)( .*)?$/.test(s)) return "هلا بيك، نورتنا. شلون أگدر أساعدك؟";
 if(/(شلون|كيف).*(اطلب|الطلب)|اريد اطلب|أريد أطلب|طريقة الطلب|اطلب من الموقع/.test(s)) return "تگدر تختار طلبك من موقع دولمة ست البيت وتكمل بياناتك من السلة: https://dollma.pages.dev";
 const deliveryQuestion=/(توصيل|توصلون|توصل|يوصل|الدليفري|تدزون|تجيبون|تجيب|اجور|اجرة|شكد|كم|سعر)/.test(s);
 const cityNeighborhood=/(?:حي\s*)?(?:الاسكان(?:\s*القديم)?|الوفاء|الغدير|الموظفين|الصادق(?:\s*(?:الاول|الثاني|١|٢))?|الزهراء|الثقيلين|الزيتون|الجامعة|الحكيم|الثقافي|الصناعي|الخضراء|رمضان|الجزائر|صوب الشامية|العذارية|التراث|المعلمين|الكرار|الفرات|العروبة(?:\s*(?:الاولى|الثانية|الثالثة))?|الجمهوري الشرقي|الضباط|الزراعيين|الجمعية|الحوراء|المتقاعدين|الاستقامة|الكرامة|الوحدة|النهضة|الشهداء|الانتفاضة|الجنوب|التضامن|الانصار|زين العابدين|العدالة|الابرار|رفعت|ام الخيل|المزاريج|الخصيمة)(?:\s|$)/.test(s);
 if(cityNeighborhood && deliveryQuestion) return "إي، نوصل لهالمنطقة؛ هي ضمن أحياء مركز مدينة الديوانية، وأجرة التوصيل 3,000 دينار.";
 if(/(الشامية|عفك|غماس|الحمزة|الشنافية|السنية|الدغارة|الشافعية|ال بدير|آل بدير|سومر|السدير|المهناوية|الصلاحية)/.test(s) && /(توصيل|توصلون|توصل|شكد|كم|اجور|أجور|سعر)/.test(s)) return "أجرة التوصيل للأقضية والنواحي خارج مركز الديوانية 5,000 دينار.";
 if(/(اجور|أجور|سعر|كلفة|تكلفة).*(توصيل|الدليفري)|(توصيل|الدليفري).*(شكد|كم|سعر)/.test(s)){
  if(/(مركز الديوانية|مركز المحافظة|داخل المركز)/.test(s)) return "أجرة التوصيل داخل مركز الديوانية 3,000 دينار.";
  if(/(الشامية|عفك|غماس|الحمزة|الشنافية|السنية|الدغارة|الشافعية|ال بدير|آل بدير|سومر|السدير|المهناوية|الصلاحية)/.test(s)) return "أجرة التوصيل للأقضية والنواحي خارج مركز الديوانية 5,000 دينار.";
  return "التوصيل داخل مركز الديوانية 3,000 دينار، وللأقضية والنواحي 5,000 دينار. التوصيل حصراً داخل محافظة الديوانية.";
 }
 if(/(وين|اين|أين).*(توصيل|تشتغلون|المناطق)|خارج الديوانية/.test(s)) return "التوصيل حصراً داخل محافظة الديوانية.";
 if(/(شكد|كم).*(الجدر الكبير|جدر كبير)|الجدر العائلي/.test(s)) return "الجدر الكبير العائلي يكفي 5–6 أشخاص وسعره 25,000 دينار.";
 if(/(شكد|كم).*(الجدر الوسط|جدر وسط)/.test(s)) return "الجدر الوسط يكفي 3 أشخاص وسعره 15,000 دينار.";
 if(/(شكد|كم).*(الجدر الصغير|جدر صغير)/.test(s)) return "الجدر الصغير يكفي شخصين وسعره 10,000 دينار.";
 if(/(شكد|كم).*(كيلو دولمة|كيلو الدولمة)/.test(s)) return "كيلو الدولمة سعره 8,000 دينار.";
 if(/(شكد|كم).*(نفر دولمة|نفر الدولمة)/.test(s)) return "نفر الدولمة سعره 5,000 دينار.";
 return null;
}
async function getUsage(db,day){
 const r=await db.prepare("SELECT neurons,requests,reserved_neurons FROM ai_qwen_daily_usage WHERE day=?").bind(day).first();
 return {neurons:Number(r?.neurons||0),requests:Number(r?.requests||0),reserved:Number(r?.reserved_neurons||0)};
}
async function reserve(db,day){
 await db.prepare("INSERT OR IGNORE INTO ai_qwen_daily_usage(day,neurons,requests,reserved_neurons) VALUES(?,0,0,0)").bind(day).run();
 const r=await db.prepare("UPDATE ai_qwen_daily_usage SET reserved_neurons=reserved_neurons+? WHERE day=? AND neurons+reserved_neurons+?<=? RETURNING reserved_neurons").bind(RESERVE_PER_REQUEST,day,RESERVE_PER_REQUEST,DAILY_NEURON_LIMIT).all();
 return (r.results||[]).length===1;
}
async function release(db,day,actual){
 await db.prepare("UPDATE ai_qwen_daily_usage SET neurons=neurons+?,reserved_neurons=MAX(0,reserved_neurons-?),requests=requests+1,updated_at=CURRENT_TIMESTAMP WHERE day=?").bind(actual,RESERVE_PER_REQUEST,day).run();
}
export default {async fetch(request,env){
 const u=new URL(request.url);
 const origin=request.headers.get("Origin")||"";
 if(request.method==="GET"&&u.pathname==="/health") return Response.json({ok:true,service:"dolma-customer-ai-qwen-dev",model:MODEL,dailyNeuronLimit:DAILY_NEURON_LIMIT,reservationPerRequest:RESERVE_PER_REQUEST,isolated:true});
 if(u.pathname==="/web"&&!isAllowedWebOrigin(origin)) return new Response("Forbidden",{status:403});
 if(u.pathname==="/web"&&request.method==="OPTIONS") return new Response(null,{status:204,headers:webCors(origin)});
 if(request.method!=="POST"||!["/test","/usage","/customer","/web"].includes(u.pathname)) return new Response("Not found",{status:404});
 if(u.pathname==="/customer"&&(!env.INTERNAL_KEY||request.headers.get("X-Customer-AI-Key")!==env.INTERNAL_KEY)) return new Response("Unauthorized",{status:401});

 if(u.pathname!=="/customer"&&u.pathname!=="/web"&&(!env.TEST_KEY||request.headers.get("Authorization")!=="Bearer "+env.TEST_KEY)) return new Response("Unauthorized",{status:401});
 const day=new Date().toISOString().slice(0,10);
 const webJson=(data,status=200)=>Response.json(data,{status,headers:webCors(origin)});
 if(u.pathname==="/web"){
  const ip=request.headers.get("CF-Connecting-IP")||"unknown";
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));
  const ipHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
  const hour=Math.floor(Date.now()/3600000);
  const rate=await env.USAGE_DB.prepare("INSERT INTO ai_qwen_web_rate_limits(ip_hash,window_hour,requests) VALUES(?,?,1) ON CONFLICT(ip_hash) DO UPDATE SET requests=CASE WHEN window_hour < excluded.window_hour THEN 1 ELSE requests+1 END, window_hour=MAX(window_hour,excluded.window_hour) RETURNING requests").bind(ipHash,hour).first();
  if(Number(rate?.requests||0)>12) return webJson({ok:false,error:"rate_limited",answer:"وصلت للحد المؤقت من الأسئلة. حاول بعد ساعة."},429);
 }
 if(u.pathname==="/usage"){const v=await getUsage(env.USAGE_DB,day);return Response.json({ok:true,day,...v,limit:DAILY_NEURON_LIMIT,remaining:Math.max(0,DAILY_NEURON_LIMIT-v.neurons-v.reserved)});}
 let body;try{body=await request.json();}catch{return Response.json({error:"Invalid JSON"},{status:400});}
 const q=typeof body.message==="string"?body.message.trim():"";
 if(!q||q.length>700)return Response.json({error:"message must be 1-700 characters"},{status:400});
 const direct=fastReply(q);
 if(direct)return (u.pathname==="/web"?webJson:Response.json)({ok:true,source:"rules",answer:direct,neurons:0});
 if(!(await reserve(env.USAGE_DB,day)))return (u.pathname==="/web"?webJson:Response.json)({ok:true,source:"quota_fallback",answer:FALLBACK,quotaReached:true});
 try{
  const result=await env.AI.run(MODEL,{messages:[{role:"system",content:STORE},{role:"user",content:q}],max_completion_tokens:160,temperature:0.2,reasoning_effort:"medium",chat_template_kwargs:{enable_thinking:false,clear_thinking:true}});
  const answer=result?.choices?.[0]?.message?.content||"";
  const actual=Number(result?.usage?.neurons);
  await release(env.USAGE_DB,day,Number.isFinite(actual)?actual:RESERVE_PER_REQUEST);
  if(!answer||result?.choices?.[0]?.finish_reason==="length") return (u.pathname==="/web"?webJson:Response.json)({ok:true,source:"fallback",answer:FALLBACK});
  return (u.pathname==="/web"?webJson:Response.json)({ok:true,source:"ai",model:MODEL,answer,neurons:Number.isFinite(actual)?actual:null,usage:await getUsage(env.USAGE_DB,day),limit:DAILY_NEURON_LIMIT});
 }catch(error){
  await env.USAGE_DB.prepare("UPDATE ai_qwen_daily_usage SET reserved_neurons=MAX(0,reserved_neurons-?) WHERE day=?").bind(RESERVE_PER_REQUEST,day).run();
  console.error("Qwen inference failed",JSON.stringify({name:error?.name||"Error",message:String(error?.message||"").slice(0,180)}));
  return (u.pathname==="/web"?webJson:Response.json)({ok:true,source:"fallback",answer:FALLBACK});
 }
}};