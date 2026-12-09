import { tw } from "./tailwind";
import { useEffect, useRef, useState } from "react";
import { AI_API, ORDERS_API } from "./config/endpoints";
import { normalizeIraqiPhone } from "./utils/phone";
import { Send, Bot, X, Truck, UserRound, ShoppingBasket, ChefHat, Wallet, MapPin, ClipboardList, CircleCheck, Clock3, Info, PackageCheck, Sparkles } from "lucide-react";
const CHAT=AI_API+"/web",ORDERS=ORDERS_API+"/customer/orders";
type Message={text:string;who:"bot"|"user"};
type Order={id:string|number;status:string;items?:string[];total:number;createdAt?:string};
const statuses:Record<string,string>={new:"تم استلام الطلب",accepted:"تم قبول الطلب",preparing:"قيد التحضير",ready:"جاهز للتوصيل",delivered:"تم التوصيل",rejected:"تم رفض الطلب"};
function assistantMessageIcon(text:string){
 const s=text.toLowerCase();
 if(/توصيل|الدليفري|أجرة|اجرة|يوصل|نوصل/.test(s)) return <Truck size={17} aria-hidden="true"/>;
 if(/حساب|تسجيل|دخول|كلمة المرور|بريد/.test(s)) return <UserRound size={17} aria-hidden="true"/>;
 if(/منيو|أكلات|اكلات|أصناف|اصناف|دولمة|ورق عنب|فطائر|كيك|بسبوسة/.test(s)) return <ShoppingBasket size={17} aria-hidden="true"/>;
 if(/سعر|دينار|تكلفة|كلفة|مجموع|المبلغ/.test(s)) return <Wallet size={17} aria-hidden="true"/>;
 if(/عنوان|منطقة|محافظة|الديوانية|موقع/.test(s)) return <MapPin size={17} aria-hidden="true"/>;
 if(/طلب|طلبات|رقم الطلب|تأكيد الطلب/.test(s)) return <ClipboardList size={17} aria-hidden="true"/>;
 if(/تم قبول|تم التوصيل|جاهز|نجاح|اكتمل/.test(s)) return <CircleCheck size={17} aria-hidden="true"/>;
 if(/وقت|موعد|ساعة|اليوم|باجر|غداً/.test(s)) return <Clock3 size={17} aria-hidden="true"/>;
 if(/تحضير|مكونات|مكوّنات|طبخ/.test(s)) return <ChefHat size={17} aria-hidden="true"/>;
 if(/استلم|تغليف|تجهيز|شحن/.test(s)) return <PackageCheck size={17} aria-hidden="true"/>;
 if(/ملاحظة|تنبيه|ما نكدر|لا يمكن|تأكد|تأكيد/.test(s)) return <Info size={17} aria-hidden="true"/>;
 return <Sparkles size={17} aria-hidden="true"/>;
}

export default function Assistant(){const [open,setOpen]=useState(false),[tab,setTab]=useState<"chat"|"orders">("chat"),[input,setInput]=useState(""),[busy,setBusy]=useState(false),[messages,setMessages]=useState<Message[]>([{who:"bot",text:"هلا بيك. اسألني عن المنيو والأسعار والتوصيل، وأساعدك تختار طلبك."}]),[phone,setPhone]=useState(""),[ordersPhoneForRefresh,setOrdersPhoneForRefresh]=useState(""),[orders,setOrders]=useState<Order[]>([]),[feedback,setFeedback]=useState("");const lastOrdersRefreshAt=useRef(0);const ordersRefreshBusy=useRef(false);const messagesRef=useRef<HTMLDivElement|null>(null);const inputRef=useRef<HTMLTextAreaElement|null>(null);const fabRef=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{const openOrders=()=>{setOpen(true);setTab("orders");};const openAssistant=()=>setOpen(true);window.addEventListener("dolma:open-orders",openOrders);window.addEventListener("dolma:open-assistant",openAssistant);if(location.hash==="#orders")openOrders();return()=>{window.removeEventListener("dolma:open-orders",openOrders);window.removeEventListener("dolma:open-assistant",openAssistant);};},[]);
 useEffect(()=>{if(!open)return;const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setOpen(false);fabRef.current?.focus({preventScroll:true});}};window.addEventListener("keydown",onKeyDown);const timer=window.setTimeout(()=>{if(tab==="chat")inputRef.current?.focus({preventScroll:true});},80);return()=>{window.clearTimeout(timer);window.removeEventListener("keydown",onKeyDown);};},[open,tab]);
 useEffect(()=>{const area=messagesRef.current;if(area)area.scrollTop=area.scrollHeight;},[messages,busy,open]);
 useEffect(()=>{const area=inputRef.current;if(!area)return;area.style.height="auto";area.style.height=Math.min(area.scrollHeight,100)+"px";},[input,open]);
 const ask=async(question:string)=>{const q=question.trim();if(!q||busy)return;const history=messages.slice(-8).map(message=>({role:message.who==="bot"?"assistant":"user",content:message.text}));setMessages(v=>[...v,{who:"user",text:q}]);setInput("");setBusy(true);try{const r=await fetch(CHAT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:q,history})});const d=await r.json();setMessages(v=>[...v,{who:"bot",text:typeof d.answer==="string"&&d.answer.trim()?d.answer:"صار خلل مؤقت. حاول مرة ثانية بعد شوي."}]);}catch{setMessages(v=>[...v,{who:"bot",text:"تعذر الاتصال بالمساعد حالياً. حاول مرة ثانية بعد شوي."}]);}finally{setBusy(false);}};
 useEffect(()=>{const lookupPhone=ordersPhoneForRefresh;if(!open||tab!=="orders"||!/^07\d{9}$/.test(lookupPhone))return;const refresh=async()=>{if(document.hidden||ordersRefreshBusy.current||Date.now()-lastOrdersRefreshAt.current<240000)return;ordersRefreshBusy.current=true;try{const r=await fetch(ORDERS+"?phone="+encodeURIComponent(lookupPhone),{headers:{Accept:"application/json"}});const d=await r.json();if(r.ok&&d.ok===true){setOrders(d.orders||[]);setFeedback("تم تحديث حالة طلباتك تلقائياً.");lastOrdersRefreshAt.current=Date.now();}}catch{/* keep the last successful result during temporary network failures */}finally{ordersRefreshBusy.current=false;}};const timer=window.setInterval(()=>void refresh(),240000);const onVisible=()=>{if(!document.hidden)void refresh();};document.addEventListener("visibilitychange",onVisible);window.addEventListener("focus",onVisible);return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);window.removeEventListener("focus",onVisible);};},[open,tab,ordersPhoneForRefresh]);
 const lookup=async(e:React.FormEvent)=>{e.preventDefault();const p=normalizeIraqiPhone(phone);if(!/^07\d{9}$/.test(p)){setFeedback("تأكد من رقم الهاتف العراقي واكتبه بشكل صحيح.");return;}setPhone(p);setOrdersPhoneForRefresh(p);setBusy(true);setFeedback("لحظة، دا نتحقق من الطلبات المرتبطة بالرقم.");try{const r=await fetch(ORDERS+"?phone="+encodeURIComponent(p),{headers:{Accept:"application/json"}});const d=await r.json();if(!r.ok||d.ok!==true)throw new Error(d.error||"lookup_failed");setOrders(d.orders||[]);lastOrdersRefreshAt.current=Date.now();setFeedback(d.orders?.length?"تم العثور على "+d.orders.length+" طلب.":"اكتمل البحث.");}catch{setFeedback("تعذر جلب الطلبات حالياً. حاول مرة ثانية بعد شوي.");setOrders([]);}finally{setBusy(false);}};
 return <div id="qwen-assistant" dir="rtl">
  <button ref={fabRef} className={tw("qwen-assistant-fab")} id="qwen-assistant-open" type="button" aria-label="فتح المساعد الذكي" aria-expanded={open} aria-controls="qwen-assistant-panel" onClick={()=>setOpen(value=>!value)}>
   <Bot size={30} aria-hidden="true"/>
  </button>
  {open&&<>
   <button className={tw("qwen-assistant-backdrop open")} id="qwen-assistant-backdrop" type="button" onClick={()=>setOpen(false)} aria-label="إغلاق المساعد"/>
   <section className={tw("qwen-assistant-panel open")} id="qwen-assistant-panel" role="dialog" aria-label="مساعد دولمة ست البيت" aria-modal="false">
    <header className={tw("qwen-assistant-head")}><div><strong>مساعد دولمة ست البيت</strong><small>مساعدك للطلبات والاستفسارات</small></div><button className={tw("qwen-assistant-close")} id="qwen-assistant-close" type="button" onClick={()=>setOpen(false)} aria-label="إغلاق"><X size={18} aria-hidden="true"/></button></header>
    {tab==="chat"?<section className={tw("qwen-assistant-chat-view")} id="qwen-chat-view">
     <div className={tw("qwen-assistant-messages")} id="qwen-assistant-messages" ref={messagesRef} aria-live="polite">{messages.map((message,index)=><div key={index} className={tw("qwen-assistant-msg "+message.who)}>{message.who==="bot"?<><span className={tw("qwen-assistant-msg-icon")}>{assistantMessageIcon(message.text)}</span><span className={tw("qwen-assistant-msg-text")}>{message.text}</span></>:message.text}</div>)}{busy&&<div className={tw("qwen-assistant-msg bot")}>دا أجهزلك الجواب...</div>}</div>
     {!messages.some(message=>message.who==="user")&&<div className={tw("qwen-assistant-suggestions")} id="qwen-assistant-suggestions">{["شنو عندكم أكلات؟","شكد أجور التوصيل؟","شنو تنصحني لأربعة أشخاص؟"].map(question=><button key={question} type="button" onClick={()=>void ask(question)}>{question}</button>)}</div>}
     <form className={tw("qwen-assistant-compose")} id="qwen-assistant-form" onSubmit={event=>{event.preventDefault();void ask(input);}}><textarea id="qwen-assistant-input" ref={inputRef} value={input} maxLength={700} rows={1} onChange={event=>setInput(event.target.value)} placeholder="اكتب سؤالك هنا..." aria-label="اكتب سؤالك"/><button className={tw("qwen-assistant-send")} id="qwen-assistant-send" type="submit" disabled={busy||!input.trim()} aria-label="إرسال"><Send size={20} aria-hidden="true"/></button></form>
     <div className={tw("qwen-assistant-note")}>المساعد الذكي قد يحتاج تأكيد الإدارة ببعض التفاصيل</div>
    </section>:<section className={tw("qwen-assistant-chat-view")} id="qwen-orders-view">
     <div className={tw("qwen-assistant-messages")}><div className={tw("qwen-assistant-msg bot")}>تابع طلباتك باستخدام نفس رقم الهاتف المستخدم وقت إرسال الطلب.</div></div>
     <form className={tw("qwen-assistant-compose")} onSubmit={lookup}><input type="tel" inputMode="tel" dir="ltr" autoComplete="tel" value={phone} onChange={event=>setPhone(event.target.value)} placeholder="07xxxxxxxxx"/><button className={tw("qwen-assistant-send")} type="submit" disabled={busy}>عرض طلباتي</button></form>
     <div className={tw("qwen-assistant-messages")}><p>{feedback}</p>{orders.map(order=><article className={tw("qwen-assistant-msg bot")} key={order.id}><strong>طلب #{order.id} — {statuses[order.status]||"حالة الطلب"}</strong>{order.items?.map((item,index)=><p key={index}>{item}</p>)}<b>{Number(order.total||0).toLocaleString("en-US")} د.ع</b></article>)}</div>
    </section>}
   </section>
  </>}
 </div>;
}
