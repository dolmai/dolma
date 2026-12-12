import { tw } from "./tailwind";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RefreshCw,
  ArrowLeft,
  Clock,
  ReceiptText,
  PackageOpen,
  CookingPot,
  Sparkles,
  Heart,
  MapPin,
  UserRound,
  SlidersHorizontal,
  ChevronLeft,
  X,
} from "lucide-react";
import { ORDERS_API } from "./config/endpoints";
import { findProduct, money } from "./data/catalog";
import { normalizeIraqiPhone } from "./utils/phone";
import { api, clearToken, defaults, names, normalizePanel, readToken, saveToken, type AccountSaveResponse, type Address, type AddressDraft, type Bundle, type Customer, type CustomerOrder } from "./components/account/accountUtils";
import AccountIcon from "./components/account/AccountIcon";
import AccountOrderCard from "./components/account/AccountOrderCard";
import AccountFavoriteCard from "./components/account/AccountFavoriteCard";
import ProfilePanel from "./components/account/ProfilePanel";
import AccountSupportPanel from "./components/account/AccountSupportPanel";
import AccountFaqPanel from "./components/account/AccountFaqPanel";
import SecurityPanel from "./components/account/SecurityPanel";
import AccountAddressList from "./components/account/AccountAddressList";
import AccountEmailCard from "./components/account/AccountEmailCard";
import AddressDialog from "./components/account/AddressDialog";
import AccountAuthScreen from "./components/account/AccountAuthScreen";
import { getTurnstileToken } from "./utils/turnstile";
import PreferencesPanel from "./components/account/PreferencesPanel";
export default function AccountApp(){
 const [token,setToken]=useState(readToken),[customer,setCustomer]=useState<Customer>({}),[bundle,setBundle]=useState<Bundle>({customer:{},addresses:[],favorites:[],preferences:defaults});
 const [panel,setPanel]=useState(()=>normalizePanel(location.hash.slice(1))),[menuOpen,setMenuOpen]=useState(false),[mode,setMode]=useState<"login"|"signup">(new URLSearchParams(location.search).get("mode")==="signup"?"signup":"login"),[step,setStep]=useState<"entry"|"verify">("entry");
 const [email,setEmail]=useState(""),[name,setName]=useState(""),[code,setCode]=useState(""),[message,setMessage]=useState(""),[success,setSuccess]=useState(false),[busy,setBusy]=useState(false),[resendIn,setResendIn]=useState(0);
 const [orderCode,setOrderCode]=useState(""),[orders,setOrders]=useState<CustomerOrder[]>([]),[ordersBusy,setOrdersBusy]=useState(false),[ordersMessage,setOrdersMessage]=useState(""),[ordersSearched,setOrdersSearched]=useState(false);
 type PendingReorder={orderId:string;sourceOrderId:string;whatsappUrl:string};
 const STORE_WHATSAPP_PHONE="9647880029517";
 const [pendingReorder,setPendingReorder]=useState<PendingReorder|null>(()=>{try{const value=JSON.parse(sessionStorage.getItem("dolma_pending_reorder")||"null");return value&&typeof value.orderId==="string"&&typeof value.sourceOrderId==="string"&&typeof value.whatsappUrl==="string"?value:null;}catch{return null;}});
 const [reorderBusy,setReorderBusy]=useState(false);
 const [authReady,setAuthReady]=useState(false);
 const ordersBusyRef=useRef(false);
 const [editing,setEditing]=useState<Address|null>(null),[addressOpen,setAddressOpen]=useState(false),[addr,setAddr]=useState<AddressDraft>({label:"",recipientName:"",phone:"",areaFee:3000,address:"",isDefault:true});
 const [profile,setProfile]=useState({name:"",gender:""}),[newEmail,setNewEmail]=useState(""),[emailCode,setEmailCode]=useState(""),[prefs,setPrefs]=useState(defaults),[deleteCode,setDeleteCode]=useState(""),[deleteOpen,setDeleteOpen]=useState(false),[saving,setSaving]=useState(""),[emailChangeOpen,setEmailChangeOpen]=useState(false);
 const auth=(path:string,data:Record<string,unknown>={})=>api(path,data,token);
 const toggleEmailChange=()=>{const opening=!emailChangeOpen;setEmailChangeOpen(opening);setNewEmail(opening?"":customer.email||"");setEmailCode("");};
 const saveAccountData=async(key:string,action:()=>Promise<AccountSaveResponse>,successText:string,onSaved?:(data:AccountSaveResponse)=>void|Promise<void>)=>{if(saving)return;setSaving(key);setMessage("");setSuccess(false);try{const data=await action();await onSaved?.(data);setMessage(successText);setSuccess(true);}catch(x){setMessage(x instanceof Error?x.message:"تعذر حفظ البيانات. حاول مرة ثانية.");setSuccess(false);}finally{setSaving("");}};
 const load=async()=>{const d=await auth("/api/customer/account");const b:Bundle={customer:d.customer||{},addresses:d.addresses||[],favorites:d.favorites||[],preferences:d.preferences||defaults};setBundle(b);setCustomer(b.customer);setProfile({name:b.customer.name||"",gender:b.customer.gender||""});setNewEmail(b.customer.email||"");setPrefs(b.preferences);return b;};
 useEffect(()=>{if(resendIn<=0)return;const t=window.setTimeout(()=>setResendIn(x=>x-1),1000);return()=>window.clearTimeout(t);},[resendIn]);

 useEffect(()=>{if(!addressOpen)return;const previous=document.body.style.overflow;const returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;document.body.style.overflow="hidden";const focusTimer=window.setTimeout(()=>document.querySelector<HTMLElement>(".account-address-modal input:not([type=checkbox])")?.focus({preventScroll:true}),0);const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setAddressOpen(false);return;}if(event.key!=="Tab")return;const dialog=document.querySelector<HTMLElement>(".account-address-modal");if(!dialog)return;const nodes=Array.from(dialog.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(node=>!node.hidden&&node.offsetParent!==null);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}};window.addEventListener("keydown",onKeyDown);return()=>{window.clearTimeout(focusTimer);window.removeEventListener("keydown",onKeyDown);document.body.style.overflow=previous;if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});};},[addressOpen]);
 useEffect(()=>{const sync=()=>setPanel(normalizePanel(location.hash.slice(1)));window.addEventListener("popstate",sync);window.addEventListener("hashchange",sync);return()=>{window.removeEventListener("popstate",sync);window.removeEventListener("hashchange",sync);};},[]);
 useEffect(()=>{if(!menuOpen)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setMenuOpen(false);}};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[menuOpen]);
 useEffect(()=>{setAuthReady(false);if(!token)return;let live=true;(async()=>{try{await api("/api/auth/me",{},token);let guest:string[]=[];try{const saved=JSON.parse(localStorage.getItem("dolmaFavorites")||"[]");if(Array.isArray(saved))guest=saved.filter((id):id is string=>typeof id==="string"&&Object.prototype.hasOwnProperty.call(names,id)).slice(0,30);}catch{}for(const productId of guest){await api("/api/customer/favorites",{action:"add",productId},token);}if(guest.length)localStorage.removeItem("dolmaFavorites");const d=await api("/api/customer/account",{},token);if(!live)return;const b:Bundle={customer:d.customer||{},addresses:d.addresses||[],favorites:d.favorites||[],preferences:d.preferences||defaults};setBundle(b);setCustomer(b.customer);setProfile({name:b.customer.name||"",gender:b.customer.gender||""});setNewEmail(b.customer.email||"");setPrefs(b.preferences);setAuthReady(true);}catch{if(!live)return;setAuthReady(false);clearToken();clearPendingReorder();setToken("");}})();return()=>{live=false;};},[token]);
 const go=(p:string)=>{const v=normalizePanel(p);setPanel(v);setMenuOpen(false);history.pushState({accountPanel:v},"","#"+v);};
 const loadOrders=useCallback(async(quiet=false)=>{if(ordersBusyRef.current)return;ordersBusyRef.current=true;if(!quiet){setOrdersBusy(true);setOrdersMessage("دا نجيب الطلبات المرتبطة بحسابك...");}try{const response=await fetch(ORDERS_API+"/customer/orders",{headers:{Accept:"application/json",Authorization:"Bearer "+token},cache:"no-store"});const data=await response.json().catch(()=>({ok:false,error:"تعذر قراءة رد الخادم."}));if(!response.ok||data.ok!==true)throw new Error(data.error||"تعذر جلب الطلبات.");setOrders(Array.isArray(data.orders)?data.orders:[]);setOrdersSearched(true);setOrdersMessage("");}catch(error){if(!quiet)setOrdersMessage(error instanceof Error?error.message:"تعذر جلب الطلبات حالياً. حاول مرة ثانية.");}finally{ordersBusyRef.current=false;if(!quiet)setOrdersBusy(false);}},[token]);
 const submitOrderLookup=async(event:React.FormEvent)=>{event.preventDefault();const cleanCode=orderCode.replace(/[^0-9A-HJKMNP-TV-Z]/gi,"").toUpperCase().slice(0,6);if(!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(cleanCode)){setOrdersMessage("كود التتبع لازم يتكوّن من 6 أحرف أو أرقام.");return;}setOrdersBusy(true);setOrdersMessage("دا نتحقق من الكود ونربطه بحسابك...");try{const response=await fetch(ORDERS_API+"/customer/orders/claim",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+token},body:JSON.stringify({code:cleanCode}),cache:"no-store"});const data=await response.json().catch(()=>({ok:false,error:"تعذر قراءة رد الخادم."}));if(!response.ok||data.ok!==true)throw new Error(data.error||"تعذر ربط الطلب.");setOrderCode("");await loadOrders(true);setOrdersMessage(data.message||"تم ربط الطلب بحسابك بنجاح.");}catch(error){setOrdersMessage(error instanceof Error?error.message:"تعذر ربط الطلب حالياً. حاول مرة ثانية.");}finally{setOrdersBusy(false);}};

 const clearPendingReorder=()=>{setPendingReorder(null);try{sessionStorage.removeItem("dolma_pending_reorder");}catch{}};
 const createReorder=async(order:CustomerOrder)=>{if(reorderBusy||pendingReorder)return;setReorderBusy(true);setOrdersMessage("");try{const response=await fetch(ORDERS_API+"/customer/orders/reorder/draft",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+token},body:JSON.stringify({sourceOrderId:String(order.id)}),cache:"no-store"});const data=await response.json().catch(()=>({ok:false,error:"تعذر قراءة رد الخادم."}));if(!response.ok||data.ok!==true||typeof data.orderId!=="string"||typeof data.orderMessage!=="string")throw new Error(data.error||"تعذر تجهيز إعادة الطلب.");const whatsappUrl="https://wa.me/"+STORE_WHATSAPP_PHONE+"?text="+encodeURIComponent(data.orderMessage);const pending={orderId:data.orderId,sourceOrderId:String(order.id),whatsappUrl};setPendingReorder(pending);try{sessionStorage.setItem("dolma_pending_reorder",JSON.stringify(pending));}catch{}setOrdersMessage("جهزنا طلبك الجديد بالأسعار الحالية. أرسل الرسالة بواتساب ثم ارجع وأكد الإرسال.");}catch(error){setOrdersMessage(error instanceof Error?error.message:"تعذر تجهيز إعادة الطلب حالياً.");}finally{setReorderBusy(false);}};
 const confirmReorder=async()=>{if(!pendingReorder||reorderBusy)return;setReorderBusy(true);setOrdersMessage("دا نثبت طلبك...");try{const response=await fetch(ORDERS_API+"/customer/orders/reorder/confirm",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+token},body:JSON.stringify({orderId:pendingReorder.orderId}),cache:"no-store"});const data=await response.json().catch(()=>({ok:false,error:"تعذر قراءة رد الخادم."}));if(!response.ok||data.ok!==true){if(response.status===410)clearPendingReorder();throw new Error(data.error||"تعذر تأكيد الطلب.");}clearPendingReorder();await loadOrders(true);setOrdersMessage(data.message||(data.deliveryUncertain?"تم تسجيل الطلب لكن إشعار الإدارة غير مؤكد. لا تعيد المحاولة.":"تم تأكيد طلبك."));}catch(error){setOrdersMessage(error instanceof Error?error.message:"تعذر تأكيد الطلب. حدّث سجل الطلبات قبل إعادة المحاولة.");}finally{setReorderBusy(false);}};
 const cancelReorder=async()=>{if(!pendingReorder||reorderBusy)return;setReorderBusy(true);try{const response=await fetch(ORDERS_API+"/customer/orders/reorder/cancel",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+token},body:JSON.stringify({orderId:pendingReorder.orderId}),cache:"no-store"});const data=await response.json().catch(()=>({ok:false,error:"تعذر قراءة رد الخادم."}));if(!response.ok||data.ok!==true)throw new Error(data.error||"تعذر إلغاء طلب الإعادة.");clearPendingReorder();setOrdersMessage(data.message||"تم إلغاء طلب الإعادة.");}catch(error){setOrdersMessage(error instanceof Error?error.message:"تعذر إلغاء طلب الإعادة.");}finally{setReorderBusy(false);}};
 useEffect(()=>{if(!token||!authReady||ordersSearched)return;void loadOrders();},[token,authReady,ordersSearched,loadOrders]);
 useEffect(()=>{if(!token||!authReady||!ordersSearched)return;const refresh=()=>{if(document.hidden)return;void loadOrders(true);};const timer=window.setInterval(refresh,240000);const onVisible=()=>{if(!document.hidden)refresh();};document.addEventListener("visibilitychange",onVisible);window.addEventListener("focus",onVisible);return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);window.removeEventListener("focus",onVisible);};},[token,authReady,ordersSearched,loadOrders]);
 const entry=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setMessage("");try{const turnstileToken=await getTurnstileToken("customer_otp");await api("/api/auth/request-code",{email:email.trim(),purpose:mode,name,turnstileToken});setStep("verify");setResendIn(30);setMessage("أرسلنا رمز التحقق إلى بريدك. الرمز صالح لمدة 10 دقائق.");}catch(x){setMessage(x instanceof Error?x.message:"تعذر إرسال الرمز.");}finally{setBusy(false);}};
 const verify=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);try{const d=await api("/api/auth/verify-code",{email:email.trim(),code});saveToken(d.token);try{localStorage.setItem("dolma_customer",JSON.stringify(d.customer));}catch{}setCustomer(d.customer||{});setToken(d.token);setSuccess(true);setMessage("");if(new URLSearchParams(location.search).get("returnTo")==="checkout"){window.location.replace("/?checkout=1");return;}}catch(x){setMessage(x instanceof Error?x.message:"رمز التحقق غير صحيح.");}finally{setBusy(false);}};
 const googleSignIn=async(payload:{credential:string;nonceId:string;nonce:string})=>{setBusy(true);setMessage("");setSuccess(false);try{const d=await api("/api/auth/google/verify",payload);saveToken(d.token);try{localStorage.setItem("dolma_customer",JSON.stringify(d.customer));}catch{}setCustomer(d.customer||{});setToken(d.token);setSuccess(true);setMessage("");if(new URLSearchParams(location.search).get("returnTo")==="checkout"){window.location.replace("/?checkout=1");return;}}catch(x){setMessage(x instanceof Error?x.message:"تعذر تسجيل الدخول بواسطة Google.");setSuccess(false);}finally{setBusy(false);}};
 const resend=async()=>{setBusy(true);try{const turnstileToken=await getTurnstileToken("customer_otp");await api("/api/auth/request-code",{email:email.trim(),purpose:mode,name,turnstileToken});setResendIn(30);setMessage("تم إرسال رمز جديد.");}catch(x){setMessage(x instanceof Error?x.message:"تعذر إرسال الرمز.");}finally{setBusy(false);}};
 const openAddress=(a?:Address)=>{setEditing(a||null);setAddressOpen(true);setAddr(a?{label:a.label,recipientName:a.recipientName,phone:a.phone,areaFee:a.areaFee,address:a.address,isDefault:!!Number(a.isDefault)}:{label:"",recipientName:customer.name||"",phone:"",areaFee:3000,address:"",isDefault:bundle.addresses.length===0});};
 const saveAddress=async(e:React.FormEvent)=>{e.preventDefault();if(saving)return;const next={...addr,label:addr.label.trim(),recipientName:addr.recipientName.trim(),phone:normalizeIraqiPhone(addr.phone),address:addr.address.trim()};if(!next.label||next.label.length>30||next.recipientName.length<2||next.recipientName.length>70||!/^07\d{9}$/.test(next.phone)||![3000,5000].includes(next.areaFee)||next.address.length<8||next.address.length>300){setMessage("راجع الحقول: الاسم والعنوان مطلوبان، ورقم الهاتف لازم يكون عراقي صحيح.");setSuccess(false);return;}setSaving("address");setMessage("");setSuccess(false);try{await auth("/api/customer/addresses",{action:"save",id:editing?.id||"",...next});setAddressOpen(false);setEditing(null);try{await load();setMessage("تم حفظ العنوان بحسابك وتحديث القائمة.");}catch{setMessage("تم حفظ العنوان بحسابك، لكن تعذر تحديث القائمة. حدّث صفحة الحساب حتى يظهر.");}setSuccess(true);}catch(x){setMessage(x instanceof Error?x.message:"تعذر حفظ العنوان.");setSuccess(false);}finally{setSaving("");}};
 const updateAddress=async(action:"default"|"delete",id:string)=>{if(saving)return;if(action==="delete"&&!window.confirm("تحذف هذا العنوان؟"))return;setSaving("address-list");setMessage("");setSuccess(false);try{await auth("/api/customer/addresses",{action,id});await load();setMessage(action==="delete"?"تم حذف العنوان وتحديث القائمة.":"تم تعيين العنوان الافتراضي.");setSuccess(true);}catch(x){setMessage(x instanceof Error?x.message:"تعذر تحديث العناوين.");setSuccess(false);}finally{setSaving("");}};
 const saveProfile=async(e:React.FormEvent)=>{e.preventDefault();const cleanName=profile.name.trim();if(cleanName.length<2||cleanName.length>70){setMessage("اكتب الاسم الكامل بشكل صحيح (2 إلى 70 حرفاً).");setSuccess(false);return;}await saveAccountData("profile",()=>auth("/api/customer/profile",{action:"profile",name:cleanName,gender:profile.gender}),"تم حفظ بياناتك الشخصية بحسابك.",d=>{const updated=d.customer||{...customer,...profile,name:cleanName};setCustomer(updated);setProfile({name:updated.name||cleanName,gender:updated.gender||""});setBundle(current=>({...current,customer:updated}));});};
 const requestEmail=async(e:React.FormEvent)=>{e.preventDefault();const cleanEmail=newEmail.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)){setMessage("أدخل بريداً إلكترونياً صحيحاً.");setSuccess(false);return;}if(cleanEmail===(customer.email||"").trim().toLowerCase()){setMessage("هذا هو البريد الحالي لحسابك. اكتب بريداً مختلفاً.");setSuccess(false);return;}setNewEmail(cleanEmail);await saveAccountData("email-request",()=>auth("/api/customer/email-change/request",{email:cleanEmail}),"أرسلنا رمز التحقق إلى البريد الجديد.");};
 const confirmEmail=async(e:React.FormEvent)=>{e.preventDefault();const cleanCode=emailCode.replace(/\D/g,"").slice(0,6);if(cleanCode.length!==6){setMessage("رمز التحقق لازم يتكوّن من 6 أرقام.");setSuccess(false);return;}await saveAccountData("email-confirm",()=>auth("/api/customer/email-change/confirm",{code:cleanCode}),"تم تأكيد البريد الإلكتروني وتحديث الحساب.",d=>{const emailValue=d.email||newEmail;const updated=d.customer||{...customer,email:emailValue};setCustomer(updated);setBundle(current=>({...current,customer:updated}));setNewEmail(emailValue);setEmailCode("");setEmailChangeOpen(false);});};
 const savePrefs=async(e:React.FormEvent)=>{e.preventDefault();const next={...prefs,avoidIngredients:prefs.avoidIngredients.trim(),preparationNotes:prefs.preparationNotes.trim()};if(next.avoidIngredients.length>300||next.preparationNotes.length>300){setMessage("كل حقل ملاحظات يقبل 300 حرف كحد أقصى.");setSuccess(false);return;}await saveAccountData("preferences",()=>auth("/api/customer/preferences",{action:"save",...next}),"تم حفظ تفضيلات التحضير بحسابك.",d=>setPrefs(d.preferences||next));};
 const logout=async()=>{try{await auth("/api/auth/logout");}catch{}clearPendingReorder();clearToken();setToken("");setBundle({customer:{},addresses:[],favorites:[],preferences:defaults});setOrders([]);setOrdersSearched(false);setOrderCode("");};
 const requestDelete=async()=>{try{const d=await auth("/api/customer/delete-code");setDeleteOpen(true);setMessage(d.message||"تم إرسال رمز تأكيد الحذف.");setSuccess(true);}catch(x){setMessage(x instanceof Error?x.message:"تعذر إرسال الرمز.");setSuccess(false);}};
 const deleteAccount=async(e:React.FormEvent)=>{e.preventDefault();try{await auth("/api/customer/delete-account",{code:deleteCode.replace(/\D/g,"")});clearToken();localStorage.removeItem("dolmaFavorites");setToken("");setDeleteOpen(false);setMessage("تم حذف الحساب.");setSuccess(true);}catch(x){setMessage(x instanceof Error?x.message:"تعذر حذف الحساب.");setSuccess(false);}};
 const nav=[["overview","نظرة عامة"],["orders","متابعة الطلبات"],["history","سجل الطلبات"],["profile","بياناتي"],["settings","العناوين والاتصال"],["favorites","المفضلة"],["preferences","تفضيلات الطعام"],["support","المساعدة"],["faq","أسئلة شائعة"],["security","الأمان"]];
 const favorites=useMemo(()=>bundle.favorites.map(f=>{const product=findProduct(f.productId);return {id:f.productId,name:product?.name||names[f.productId]||"صنف محفوظ",price:product?money(product.price):"السعر غير متوفر",image:product?.image||""};}),[bundle.favorites]);
 const historyOrderStatuses=new Set(["delivered","rejected"]);
 const currentOrders=orders.filter(order=>!historyOrderStatuses.has(order.status));
 const historyOrders=orders.filter(order=>historyOrderStatuses.has(order.status));
 const firstName=(customer.name||"").trim().split(/\s+/)[0]||"";
 const removeFavorite=async(productId:string)=>{try{await auth("/api/customer/favorites",{action:"remove",productId});await load();}catch(error){setMessage(error instanceof Error?error.message:"تعذر الحذف.");}};
 if(!token)return <div className="account-route-enter"><AccountAuthScreen
  step={step} setStep={setStep} mode={mode} setMode={setMode}
  name={name} setName={setName} email={email} setEmail={setEmail}
  code={code} setCode={setCode} busy={busy} resendIn={resendIn}
  message={message} success={success} onEntry={entry} onVerify={verify} onResend={resend} onGoogleSignIn={googleSignIn}
/></div>;
return <main className={`${tw("account-dashboard")} account-route-enter`} dir="rtl">
  <header className={tw("account-topbar")}>
   <a href="/" className={tw("account-brand")}><span className={tw("brand-symbol")}>د</span><span><b>دولمة ست البيت</b><small>حساب الزبون</small></span></a>
   <div className={tw("account-topbar-actions")}><a href="/" className={tw("account-home")}>العودة للمتجر <ArrowLeft className={tw("inline-interface-icon")} size={15} aria-hidden="true"/></a><button type="button" className={tw("account-menu-toggle")} aria-label="فتح قائمة الحساب" aria-expanded={menuOpen} onClick={()=>setMenuOpen(value=>!value)}><AccountIcon name="menu"/></button></div>
  </header>
  <div className={tw("account-layout")}>
   {menuOpen&&<><button className={tw("account-menu-backdrop")} aria-label="إغلاق القائمة" onClick={()=>setMenuOpen(false)}></button><aside className={tw("account-menu-drawer")} role="dialog" aria-modal="true" aria-label="قائمة الحساب">
    <div className={tw("account-menu-top")}><div className={tw("account-user")}><span className={tw("user-avatar")}>{Array.from(customer.name||"د")[0]}</span><div><b>{customer.name||"زبون دولمة"}</b><small>{customer.email}</small></div></div><button type="button" className={tw("account-menu-close")} onClick={()=>setMenuOpen(false)} aria-label="إغلاق القائمة"><X size={20} aria-hidden="true"/></button></div>
    <nav>{nav.map(([id,label])=><button key={id} className={tw(panel===id?"selected":"")} onClick={()=>go(id)}><AccountIcon name={id}/>{label}</button>)}</nav>
    <button className={tw("logout-button")} onClick={logout}><AccountIcon name="logout"/>تسجيل الخروج</button>
   </aside></>}
   <section key={panel} className={`${tw("account-content")} account-panel-enter`}><div className={tw("account-heading")}><div><span className={tw("account-kicker")}>حساب الزبون</span><h1>{nav.find(x=>x[0]===panel)?.[1]||"متابعة الطلبات"}</h1></div></div>{message&&<p className={tw(success?"account-feedback success":"account-feedback")}>{message}</p>}
 {panel==="overview"&&<div className={tw("account-overview")}>
    <section className={tw("account-overview-hero")}>
     <div className={tw("account-overview-welcome")}>
      <span className={tw("account-overview-eyebrow")}><Sparkles size={14} aria-hidden="true"/> مساحتك الخاصة</span>
      <h2>أهلاً بيك{firstName ? `، ${firstName}` : ""}</h2>
      <p>كل طلباتك وتفاصيلك، مرتبة بمكان واحد.</p>
     </div>
     <span className={tw("account-overview-mark")}><CookingPot size={34} strokeWidth={1.6} aria-hidden="true"/></span>
    </section>
    <div className={tw("account-overview-stats")}>
     <button type="button" onClick={()=>go("orders")}><span className={tw("account-overview-stat-icon")}><ReceiptText size={19}/></span><b>{ordersSearched?currentOrders.length:"—"}</b><small>طلبات قيد المتابعة</small><ChevronLeft className={tw("account-overview-stat-arrow")} size={16}/></button>
     <button type="button" onClick={()=>go("history")}><span className={tw("account-overview-stat-icon")}><PackageOpen size={19}/></span><b>{ordersSearched?historyOrders.length:"—"}</b><small>طلبات مكتملة</small><ChevronLeft className={tw("account-overview-stat-arrow")} size={16}/></button>
     <button type="button" onClick={()=>go("favorites")}><span className={tw("account-overview-stat-icon")}><Heart size={19}/></span><b>{bundle.favorites.length}</b><small>أصناف مفضلة</small><ChevronLeft className={tw("account-overview-stat-arrow")} size={16}/></button>
     <button type="button" onClick={()=>go("settings")}><span className={tw("account-overview-stat-icon")}><MapPin size={19}/></span><b>{bundle.addresses.length}</b><small>عناوين محفوظة</small><ChevronLeft className={tw("account-overview-stat-arrow")} size={16}/></button>
    </div>
    <div className={tw("account-overview-grid")}>
     <section className={tw("account-overview-recent")}>
      <div className={tw("account-overview-section-head")}><div><h2>طلباتك</h2><p>نظرة سريعة على آخر طلباتك.</p></div><button type="button" onClick={()=>go("history")}>سجل الطلبات <ArrowLeft size={15}/></button></div>
      {!ordersSearched?<div className={tw("account-overview-loading")}><RefreshCw size={17}/> دا نحمّل طلباتك...</div>:orders.length>0?orders.slice(0,2).map(order=><AccountOrderCard key={order.id} order={order}/>):<div className={tw("account-overview-empty")}><span><PackageOpen size={24}/></span><b>بعد ما عندك طلبات</b><p>من يصير عندك طلب، راح تتابع حالته وتفاصيله من هنا.</p><button type="button" onClick={()=>go("orders")}>متابعة الطلبات</button></div>}
     </section>
     <aside className={tw("account-overview-shortcuts")}>
      <h2>وصول سريع</h2>
      <button type="button" onClick={()=>go("profile")}><span><UserRound size={18}/></span><b>بياناتي الشخصية</b><ChevronLeft size={16}/></button>
      <button type="button" onClick={()=>go("settings")}><span><MapPin size={18}/></span><b>عناوين التوصيل</b><ChevronLeft size={16}/></button>
      <button type="button" onClick={()=>go("favorites")}><span><Heart size={18}/></span><b>أصنافي المفضلة</b><ChevronLeft size={16}/></button>
      <button type="button" onClick={()=>go("preferences")}><span><SlidersHorizontal size={18}/></span><b>تفضيلات التحضير</b><ChevronLeft size={16}/></button>
      <div className={tw("account-overview-secure")}><span><Sparkles size={17}/></span><p>حسابك يجمع تفاصيلك حتى ترجع إلها بسهولة.</p></div>
     </aside>
    </div>
   </div>}
 {panel==="profile"&&<ProfilePanel profile={profile} setProfile={setProfile} saving={saving==="profile"} onSubmit={saveProfile}/>}
 {panel==="settings"&&<>
  <AccountAddressList addresses={bundle.addresses} saving={!!saving} onAdd={()=>openAddress()} onEdit={openAddress} onUpdate={updateAddress}/>
  <AccountEmailCard email={customer.email||""} newEmail={newEmail} setNewEmail={setNewEmail} emailCode={emailCode} setEmailCode={setEmailCode} emailChangeOpen={emailChangeOpen} onToggleChange={toggleEmailChange} saving={saving} onRequestEmail={requestEmail} onConfirmEmail={confirmEmail}/>
</>}
 {panel==="favorites"&&<div className={tw("account-panel-card")}><h2>الأصناف المفضلة</h2>{favorites.length?favorites.map(f=><AccountFavoriteCard key={f.id} favorite={f} onRemove={()=>void removeFavorite(f.id)}/>):<p className={tw("empty-account")}>مفضلتك فارغة حالياً. أضف الأصناف من المتجر.</p>}</div>}
 {panel==="preferences"&&<PreferencesPanel preferences={prefs} setPreferences={setPrefs} saving={saving==="preferences"} onSubmit={savePrefs}/>}
 {panel==="orders"&&<section className={tw("account-panel-card account-orders-card")}>
   <div className={tw("panel-title-row")}><div><h2>متابعة طلباتك</h2><p>اربط كود طلبك مرة وحدة، وبعدها يبقى محفوظ بحسابك.</p></div>{ordersSearched&&<button type="button" className={tw("account-secondary order-refresh-button")} disabled={ordersBusy} onClick={()=>void loadOrders()}>{ordersBusy?"جارٍ التحديث...":<><RefreshCw size={16}/> تحديث</>}</button>}</div>
   <div className={tw("order-lookup-guide")}><div className={tw("order-lookup-guide-main")}><span className={tw("order-lookup-guide-icon")}><ReceiptText size={23}/></span><div><b>تتبع الطلب بكود من 6 خانات</b><p>اكتب كود التتبع المكوّن من أحرف وأرقام كما يظهر بتأكيد الطلب. راح ينربط بحسابك مرة وحدة وتظهر طلباتك هنا بكل مرة تسجل دخول.</p></div></div><div className={tw("order-lookup-benefits")}><span><ReceiptText size={17}/> طلباتك السابقة</span><span><Clock size={17}/> تحديث حالة الطلب</span></div></div>
   <form className={tw("account-orders-form")} onSubmit={submitOrderLookup}><label>كود التتبع<input type="text" inputMode="text" autoCapitalize="characters" spellCheck={false} dir="ltr" autoComplete="off" maxLength={6} pattern="[0-9A-HJKMNP-TV-Z]{6}" value={orderCode} onChange={event=>setOrderCode(event.target.value.replace(/[^0-9A-HJKMNP-TV-Z]/gi,"").toUpperCase().slice(0,6))} placeholder="A1B2C3" required/><small>الكود 6 خانات من الأحرف والأرقام. بعد الربط ما تحتاج تدخله مرة ثانية.</small></label><button className={tw("account-primary")} disabled={ordersBusy||orderCode.length!==6}>{ordersBusy?"دا نتحقق...":"ربط الطلب بحسابي"}</button></form>
   {ordersMessage&&<p className={tw(ordersSearched?"orders-lookup-message":"account-feedback")}>{ordersMessage}</p>}
   {pendingReorder&&<div className={tw("order-lookup-guide")}><div className={tw("order-lookup-guide-main")}><span className={tw("order-lookup-guide-icon")}><ReceiptText size={23}/></span><div><b>طلب إعادة #{pendingReorder.orderId} جاهز</b><p>راجع تفاصيل الطلب داخل واتساب وأرسلها بنفسك. بعد الإرسال ارجع واضغط تأكيد. المسودة تنتهي بعد 15 دقيقة.</p></div></div><div className={tw("modal-actions")}><a className={tw("account-primary")} href={pendingReorder.whatsappUrl} target="_blank" rel="noreferrer">فتح واتساب وإرسال الطلب</a><button type="button" className={tw("account-primary")} disabled={reorderBusy} onClick={()=>void confirmReorder()}>{reorderBusy?"جارٍ التأكيد...":"نعم، أرسلت الطلب"}</button><button type="button" className={tw("account-secondary")} disabled={reorderBusy} onClick={()=>void cancelReorder()}>لا، إلغاء</button></div></div>}
   {ordersSearched&&currentOrders.length>0&&<div className={tw("active-orders-count")}><PackageOpen size={19} strokeWidth={2.1} aria-hidden="true"/><span>{currentOrders.length} {currentOrders.length===1?"طلب نشط":"طلبات نشطة"}</span></div>}
   {ordersSearched&&orders.length===0&&<div className={tw("orders-empty")}><span><ReceiptText size={22}/></span><b>ما عندك طلبات مربوطة حالياً</b><p>إذا عندك طلب سابق، أدخل كود التتبع المكوّن من 6 أحرف أو أرقام حتى تربطه بحسابك.</p></div>}
   {ordersSearched&&currentOrders.length>0&&<>
    <h3 className={tw("account-order-section-title")}>طلباتك الحالية</h3>
    {currentOrders.map(order=><AccountOrderCard key={order.id} order={order} onReorder={createReorder} reorderDisabled={reorderBusy||!!pendingReorder}/>)}
    <p className={tw("account-order-auto")}>تتحدث حالة طلباتك الحالية تلقائياً كلما تبقى الصفحة مفتوحة.</p>
   </>}
   {ordersSearched&&currentOrders.length===0&&<div className={tw("orders-empty")}><span><ReceiptText size={22}/></span><b>ما عندك طلب قيد المتابعة حالياً</b><p>إذا عندك طلب سابق، راح تلقاه بقسم سجل الطلبات بالقائمة.</p></div>}
  </section>}
 {panel==="history"&&<section className={tw("account-panel-card account-orders-card")}>
   <div className={tw("panel-title-row")}><div><h2>سجل الطلبات</h2><p>هنا تلقى طلباتك المكتملة أو المرفوضة. طلباتك الحالية تبقى بقسم متابعة الطلبات.</p></div>{ordersSearched&&<button type="button" className={tw("account-secondary order-refresh-button")} disabled={ordersBusy} onClick={()=>void loadOrders()}>{ordersBusy?"جارٍ التحديث...":<><RefreshCw size={16}/> تحديث</>}</button>}</div>
   {!ordersSearched?<p className={tw("empty-account")}>دا نحمل سجل طلباتك...</p>:historyOrders.length>0?historyOrders.map(order=><AccountOrderCard key={order.id} order={order} onReorder={createReorder} reorderDisabled={reorderBusy||!!pendingReorder}/>):<div className={tw("orders-empty")}><span><ReceiptText size={22}/></span><b>ما عندك طلبات سابقة</b><p>بعد اكتمال أي طلب أو رفضه، راح يظهر هنا تلقائياً.</p></div>}
  </section>}
 {panel==="support"&&<AccountSupportPanel/>}
 {panel==="faq"&&<AccountFaqPanel/>}
 {panel==="security"&&<SecurityPanel deleteCode={deleteCode} setDeleteCode={setDeleteCode} deleteOpen={deleteOpen} onRequestDelete={requestDelete} onDelete={deleteAccount}/>}
 </section></div><AddressDialog open={addressOpen} editing={editing} address={addr} setAddress={setAddr} saving={saving} onClose={()=>setAddressOpen(false)} onSubmit={saveAddress}/></main>;
}
