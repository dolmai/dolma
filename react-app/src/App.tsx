import { AUTH_API, ORDERS_API, isPreviewDeployment } from "./config/endpoints";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeftIcon, ArrowUpIcon, BackspaceIcon, HeartIcon, LeafIcon, MinusIcon, PlusIcon } from "@phosphor-icons/react";
import { categories, featuredIds, findProduct, money } from "./data/catalog";
import { usePersistentState } from "./hooks/usePersistentState";
import type { CartItem, CustomerDetails } from "./types";
import Assistant from "./Assistant";
import { normalizeIraqiPhone } from "./utils/phone";
import CategorySection from "./components/storefront/CategorySection";
import FreshnessNotice from "./components/storefront/FreshnessNotice";
import StoreFooter from "./components/storefront/StoreFooter";
import AuthDialogs from "./components/storefront/AuthDialogs";
import CartDrawer from "./components/storefront/CartDrawer";
import OrderReviewModal from "./components/storefront/OrderReviewModal";
import AboutSection from "./components/storefront/AboutSection";
import FeaturedSection from "./components/storefront/FeaturedSection";
import DeliverySection from "./components/storefront/DeliverySection";
import FaqSection from "./components/storefront/FaqSection";
import { sanitizeCart } from "./utils/cart";
import { normalizeSearchText } from "./utils/search";
type SavedAddress = { id:string; label:string; recipientName:string; phone:string; address:string; areaFee:number; isDefault:number };

const blank:CustomerDetails={name:"",phone:"",address:"",note:""};
const phone="9647880029517";
import { Card, Glyph } from "./components/storefront/StorefrontPrimitives";

export default function App(){
 const [active,setActive]=useState<string|null>(null),[currentHash,setCurrentHash]=useState(()=>location.hash.slice(1)||"home"),[homeSearch,setHomeSearch]=useState(""),[cart,setCart,cartPersistenceAvailable]=usePersistentState<CartItem[]>("dolmaCart",[],sanitizeCart),[customer,setCustomer]=usePersistentState<CustomerDetails>("dolmaCustomerDetails",blank),[favorites,setFavorites]=useState<string[]>([]),[favoriteAuthOpen,setFavoriteAuthOpen]=useState(false),[checkoutAuthOpen,setCheckoutAuthOpen]=useState(false);
 const [delivery,setDelivery]=useState(()=>{try{return Number(localStorage.getItem("dolmaDeliveryArea"))===5000?5000:3000;}catch{return 3000;}}),[cartOpen,setCartOpen]=useState(false),[review,setReview]=useState(false),[finalConfirmation,setFinalConfirmation]=useState(false),[search,setSearch]=useState(""),[notice,setNotice]=useState(""),[orderSending,setOrderSending]=useState(false),[orderSuccess,setOrderSuccess]=useState(false),[orderDuplicate,setOrderDuplicate]=useState(false),[whatsappUrl,setWhatsappUrl]=useState(""),[addresses,setAddresses]=useState<SavedAddress[]>([]),[selectedAddressId,setSelectedAddressId]=useState(""),[addressLabel,setAddressLabel]=useState("البيت"),[addressFeedback,setAddressFeedback]=useState(""),[noteTouched,setNoteTouched]=useState(false),[lastRemovedCartItem,setLastRemovedCartItem]=useState<CartItem|null>(null),[showBackToTop,setShowBackToTop]=useState(false);
 const featured=featuredIds.map(findProduct).filter((p):p is NonNullable<ReturnType<typeof findProduct>>=>!!p),category=categories.find(c=>c.id===active)||null,homeMatches=useMemo(()=>{const query=normalizeSearchText(homeSearch);return query?categories.flatMap(group=>group.products.map(product=>({...product,categoryLabel:group.label}))).filter(product=>normalizeSearchText(product.name+" "+(product.detail||"")+" "+product.categoryLabel).includes(query)).slice(0,8):[];},[homeSearch]),qty=(id:string)=>cart.find(x=>x.productId===id)?.quantity||0,totalQty=cart.reduce((n,x)=>n+x.quantity,0),subtotal=cart.reduce((n,x)=>n+(findProduct(x.productId)?.price||0)*x.quantity,0);
 const shown=useMemo(()=>{const query=normalizeSearchText(search);return category?category.products.filter(p=>!query||normalizeSearchText(p.name+" "+(p.detail||"")).includes(query)):[];},[category,search]);
 const utilityPages=["about","featured","delivery","faq"].includes(currentHash),showHome=!category&&!utilityPages,pageTitle:Record<string,string>={about:"من نحن",featured:"الأكثر طلباً",delivery:"الطلب والتوصيل",faq:"الأسئلة الشائعة"};
 useEffect(()=>{if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});const params=new URLSearchParams(location.search);if(params.get("checkout")==="1"){setCartOpen(true);history.replaceState(null,"",location.pathname+location.hash);}},[]);
 useEffect(()=>{try{localStorage.setItem("dolmaDeliveryArea",String(delivery));}catch{}},[delivery]);
 useEffect(()=>{const onStorage=(event:StorageEvent)=>{if(event.key==="dolmaCart"){try{setCart(sanitizeCart(JSON.parse(event.newValue||"[]")));}catch{setCart([]);}}else if(event.key==="dolmaCustomerDetails"){try{const value=JSON.parse(event.newValue||"{}");if(value&&typeof value==="object")setCustomer({name:typeof value.name==="string"?value.name:"",phone:typeof value.phone==="string"?value.phone:"",address:typeof value.address==="string"?value.address:"",note:typeof value.note==="string"?value.note:""});}catch{setCustomer(blank);}}else if(event.key==="dolmaDeliveryArea"){setDelivery(event.newValue==="5000"?5000:3000);}else if(event.key==="dolmaFavorites"){return;}else if(event.key==="dolma_customer_token"){const token=event.newValue||"";if(!token){setAddresses([]);setSelectedAddressId("");setFavorites([]);return;}fetch(AUTH_API+"/api/customer/account",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر تحديث بيانات الحساب");const list=Array.isArray(data.addresses)?data.addresses as SavedAddress[]:[];setAddresses(list);setFavorites(Array.isArray(data.favorites)?data.favorites.map((item:{productId:string})=>item.productId):[]);const def=list.find(item=>Number(item.isDefault)===1)||list[0];if(def){setSelectedAddressId(def.id);setCustomer(current=>({...current,name:current.name||def.recipientName,phone:current.phone||def.phone,address:current.address||def.address}));}}).catch(()=>{setAddresses([]);setSelectedAddressId("");});}};window.addEventListener("storage",onStorage);return()=>window.removeEventListener("storage",onStorage);},[]);
 useEffect(()=>{if(!cartOpen&&!review&&!favoriteAuthOpen&&!checkoutAuthOpen)return;const body=document.body;const scrollY=window.scrollY;const previous={overflow:body.style.overflow,position:body.style.position,top:body.style.top,left:body.style.left,right:body.style.right,width:body.style.width};const returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;body.style.position="fixed";body.style.top="-"+scrollY+"px";body.style.left="0";body.style.right="0";body.style.width="100%";body.style.overflow="hidden";const focusTimer=window.setTimeout(()=>{const dialog=document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");const target=dialog?.querySelector<HTMLElement>("button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]");target?.focus({preventScroll:true});},0);return()=>{window.clearTimeout(focusTimer);body.style.overflow=previous.overflow;body.style.position=previous.position;body.style.top=previous.top;body.style.left=previous.left;body.style.right=previous.right;body.style.width=previous.width;window.scrollTo(0,scrollY);if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});};},[cartOpen,review,favoriteAuthOpen,checkoutAuthOpen]);
 useEffect(()=>{if(!cartOpen&&!review&&!favoriteAuthOpen&&!checkoutAuthOpen)return;const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setCartOpen(false);setReview(false);setFavoriteAuthOpen(false);setCheckoutAuthOpen(false);return;}if(event.key!=="Tab")return;const dialog=document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");if(!dialog)return;const nodes=Array.from(dialog.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(node=>!node.hidden&&node.offsetParent!==null);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}};window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);},[cartOpen,review,favoriteAuthOpen,checkoutAuthOpen]);
 useEffect(()=>{try{localStorage.removeItem("dolmaFavorites");}catch{}},[]);
 useEffect(()=>{const sync=()=>{const h=location.hash.slice(1)||"home";if(h==="orders"){window.location.replace("/account/");return;}setCurrentHash(h);setActive(categories.some(c=>c.id===h)?h:null)};sync();addEventListener("hashchange",sync);return()=>removeEventListener("hashchange",sync)},[]);
 useEffect(()=>{const onScroll=()=>setShowBackToTop(window.scrollY>480);onScroll();window.addEventListener("scroll",onScroll,{passive:true});return()=>window.removeEventListener("scroll",onScroll);},[]);
 useEffect(()=>{let token="";try{token=localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token")||"";}catch{}if(!token){setAddresses([]);setSelectedAddressId("");return;}fetch(AUTH_API+"/api/customer/account",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر تحميل بيانات الحساب");const list=Array.isArray(data.addresses)?data.addresses as SavedAddress[]:[];setAddresses(list);if(Array.isArray(data.favorites)&&data.favorites.length)setFavorites(current=>[...new Set([...current,...data.favorites.map((x:{productId:string})=>x.productId)])]);const def=list.find(item=>Number(item.isDefault)===1)||list[0];if(def){setSelectedAddressId(def.id);setCustomer(current=>({...current,name:current.name||def.recipientName,phone:current.phone||def.phone,address:current.address||def.address}));if(!customer.address)setDelivery(def.areaFee===5000?5000:3000);}else setSelectedAddressId("");const pref=data.preferences||{};const noteParts=[pref.acidity&&pref.acidity!=="normal"?({light:"حموضة خفيفة",extra:"حموضة أعلى"} as Record<string,string>)[pref.acidity]||"": "",pref.spice&&pref.spice!=="normal"?({mild:"بهارات خفيفة",hot:"بهارات حارة"} as Record<string,string>)[pref.spice]||"": "",pref.avoidIngredients?"مكونات لا أفضلها: "+pref.avoidIngredients:"",pref.preparationNotes||""].filter(Boolean);if(noteParts.length&&!noteTouched)setCustomer(current=>current.note.trim()?current:{...current,note:noteParts.join(" | ")});}).catch(()=>{setAddresses([]);setSelectedAddressId("");});},[cartOpen,noteTouched]);
 const setQty=(id:string,n:number)=>setCart([...cart.filter(x=>x.productId!==id),...(n>0?[{productId:id,quantity:Math.min(99,n)}]:[])]);
 const removeCartItem=(id:string)=>{const item=cart.find(x=>x.productId===id);if(!item)return;setLastRemovedCartItem(item);setCart(cart.filter(x=>x.productId!==id));};
 const undoRemoveCartItem=()=>{if(!lastRemovedCartItem)return;setCart(current=>{const existing=current.find(x=>x.productId===lastRemovedCartItem.productId);return existing?current.map(x=>x.productId===lastRemovedCartItem.productId?{...x,quantity:Math.min(99,x.quantity+lastRemovedCartItem.quantity)}:x):[...current,lastRemovedCartItem];});setLastRemovedCartItem(null);};
 const toggleFavorite=async(productId:string)=>{let token="";try{token=localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token")||"";}catch{}if(!token){setFavoriteAuthOpen(true);return;}const removing=favorites.includes(productId);try{const response=await fetch(AUTH_API+"/api/customer/favorites",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({action:removing?"remove":"add",productId}),cache:"no-store"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"تعذر تحديث المفضلة بحسابك.");setFavorites(current=>removing?current.filter(id=>id!==productId):current.includes(productId)?current:[...current,productId]);}catch(error){setNotice(error instanceof Error?error.message:"تعذر تحديث المفضلة.");}};
 useEffect(()=>{if(!lastRemovedCartItem)return;const timer=window.setTimeout(()=>setLastRemovedCartItem(null),5000);return()=>window.clearTimeout(timer);},[lastRemovedCartItem]);
 const saveAddress=async()=>{let token="";try{token=localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token")||"";}catch{}if(!token){setAddressFeedback("سجّل دخولك حتى تحفظ عنوانك بحسابك.");return;}if(customer.name.trim().length<2||customer.address.trim().length<8||!/^07[0-9]{9}$/.test(normalizeIraqiPhone(customer.phone))){setAddressFeedback("أكمل الاسم ورقم الهاتف العراقي والعنوان أولاً.");return;}setAddressFeedback("جارٍ حفظ العنوان...");try{const response=await fetch(AUTH_API+"/api/customer/addresses",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({action:"save",label:addressLabel.trim()||"البيت",recipientName:customer.name.trim(),phone:normalizeIraqiPhone(customer.phone),areaFee:delivery,address:customer.address.trim(),isDefault:addresses.length===0}),cache:"no-store"});const saved=await response.json();if(!response.ok)throw new Error(saved.error||"تعذر حفظ العنوان");const accountResponse=await fetch(AUTH_API+"/api/customer/account",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"});const account=await accountResponse.json();if(!accountResponse.ok)throw new Error(account.error||"تعذر تحديث العناوين المحفوظة");const list=Array.isArray(account.addresses)?account.addresses as SavedAddress[]:[];setAddresses(list);const selected=list.find(item=>item.id===saved.id)||list.find(item=>Number(item.isDefault)===1);if(selected){setSelectedAddressId(selected.id);setCustomer(current=>({...current,name:selected.recipientName,phone:selected.phone,address:selected.address}));setDelivery(selected.areaFee===5000?5000:3000);}setAddressFeedback("تم حفظ العنوان بحسابك واختياره للطلب.");}catch(error){setAddressFeedback(error instanceof Error?error.message:"تعذر حفظ العنوان.");}};
 const home=()=>{setActive(null);setCurrentHash("home");setSearch("");location.hash="home"};
 const choose=(id:string)=>{setActive(id);setCurrentHash(id);setSearch("");location.hash=id;scrollTo({top:0,behavior:"smooth"})};
 const hasCustomerToken=(()=>{try{return !!(localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token"));}catch{return false;}})();
 const valid=customer.name.trim().length>=2&&/^07[0-9]{9}$/.test(normalizeIraqiPhone(customer.phone))&&customer.address.trim().length>=8;
 const updateCustomerField=(field:keyof CustomerDetails,value:string)=>setCustomer(current=>({...current,[field]:value}));
 const selectAddress=(id:string)=>{setSelectedAddressId(id);const address=addresses.find(item=>item.id===id);if(address){setCustomer(current=>({...current,name:address.recipientName,phone:address.phone,address:address.address}));setDelivery(address.areaFee===5000?5000:3000);}};
 const handleCartContinue=()=>{if(!hasCustomerToken){setCheckoutAuthOpen(true);return;}if(!valid){setNotice("أكمل الاسم ورقم الهاتف العراقي والعنوان بشكل صحيح.");return;}setCartOpen(false);setFinalConfirmation(false);setOrderDuplicate(false);setReview(true);};


 const send=async()=>{
  if(orderSending)return;
  let sessionToken="";try{sessionToken=localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token")||"";}catch{}
  if(!sessionToken){setCheckoutAuthOpen(true);return;}
  setLastRemovedCartItem(null);
  setOrderSending(true);
  const payload={customer:{name:customer.name.trim(),phone:normalizeIraqiPhone(customer.phone),address:customer.address.trim()},deliveryFee:delivery,area:delivery===5000?"الأقضية والنواحي — 5,000 دينار":"داخل مركز محافظة الديوانية — 3,000 دينار",note:customer.note.trim(),items:cart.map(item=>({id:item.productId,qty:item.quantity}))};
  try{
   const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),15000);let response:Response;try{response=await fetch(ORDERS_API+"/order",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+sessionToken},body:JSON.stringify(payload),signal:controller.signal});}finally{window.clearTimeout(timeout);}
   const result=await response.json().catch(()=>({}));
   if(response.status===409){setCart([]);setLastRemovedCartItem(null);setOrderDuplicate(true);setOrderSuccess(true);setWhatsappUrl("");setNotice("هذا الطلب مستلم مسبقاً، ما يحتاج تعيد إرساله.");return;}
   if(!response.ok||result.ok!==true||!result.orderId)throw new Error(result.error||"تعذر تأكيد إرسال الطلب. سلتك محفوظة، حاول مرة ثانية.");
   const text=["*طلب جديد إلى دولمة ست البيت*","━━━━━━━━━━━━━━━━━━━━","", "*معلومات الزبون:*",`الاسم: ${customer.name}`,`رقم الهاتف: ${payload.customer.phone}`,`العنوان: ${customer.address}`,`منطقة التوصيل: ${payload.area}`,...(customer.note?[`ملاحظة الزبون: ${customer.note}`]:[]),"━━━━━━━━━━━━━━━━━━━━","", "*تفاصيل الطلب:*",...cart.map((item,i)=>{const p=findProduct(item.productId)!;return `${i+1}. ${p.name} × ${item.quantity} = ${money(p.price*item.quantity)}`;}),"",`*مجموع الأصناف: ${money(subtotal)}*`,`أجور التوصيل: ${money(delivery)}`,`*المجموع النهائي: ${money(subtotal+delivery)}*`,"━━━━━━━━━━━━━━━━━━━━",`رقم الطلب: ${result.orderId}`,"يرجى تأكيد استلام الطلب."].join("\n");
   if (isPreviewDeployment) setWhatsappUrl("");
   else setWhatsappUrl("https://api.whatsapp.com/send?phone="+phone+"&text="+encodeURIComponent(text));
   setOrderDuplicate(false);setCart([]);setLastRemovedCartItem(null);setOrderSuccess(true);
  }catch(error){setNotice(error instanceof DOMException&&error.name==="AbortError"?"انتهت مهلة الاتصال. سلتك محفوظة، حاول مرة ثانية.":error instanceof Error?error.message:"تعذر إرسال الطلب.");}
  finally{setOrderSending(false);}
 };
 return <div className="app-shell" dir="rtl">
 <header className="site-header">
  <a className="logo" href="#home" onClick={event=>{event.preventDefault();home();}} aria-label="دولمة ست البيت - الرئيسية"><img className="brand-logo-image" src="https://ik.imagekit.io/fxkqibl4l/IMG_6539.png" alt="شعار دولمة ست البيت"/></a>
  <nav id="site-navigation" className="site-navigation" aria-label="التنقل الرئيسي">
   <a href="#home" onClick={event=>{event.preventDefault();home();}}>الرئيسية</a><a href="/account/">حسابي</a><a href="#faq">الأسئلة</a><a href="#about">عنّا</a>
  </nav>
 </header>
 <main>
  {showHome&&<div className="home page-enter" id="home">
   <section className="search-section home-search-section" aria-label="البحث عن الأصناف">
    <label className="search-field"><Glyph kind="search"/><input type="search" id="home-product-search" value={homeSearch} onChange={event=>setHomeSearch(event.target.value)} placeholder="ابحث عن صنف..." autoComplete="off"/><button type="button" className="home-search-clear" id="home-search-clear" hidden={!homeSearch} onClick={()=>setHomeSearch("")} aria-label="مسح نص البحث" title="مسح البحث"><BackspaceIcon size={19} aria-hidden="true" weight="regular"/></button></label>
    <div className="search-results" id="home-search-results" aria-live="polite">{homeSearch&&<>{homeMatches.map(product=><button type="button" key={product.id} className="search-result" onClick={()=>{choose(product.id.split("-")[0]);setSearch(product.name);}}>{product.name}<small>{product.categoryLabel}</small></button>)}{!homeMatches.length&&<p className="search-empty">ما لكينا صنف بهذا الاسم.</p>}</>}</div>
   </section>
   <FreshnessNotice />
   <CategorySection items={categories} onChoose={choose} />
  </div>}
  {!showHome&&<section key={currentHash} className="subpage active" id="subpage">
   <a className="back" href="#home" onClick={event=>{event.preventDefault();home();}}><ArrowLeftIcon className="inline-interface-icon" size={16} aria-hidden="true" weight="regular"/> العودة للأقسام الرئيسية</a>
   <h1 id="title">{category?.title||pageTitle[currentHash]||"دولمة ست البيت"}</h1>
   {category&&<p className="order-guide" style={{display:category.id==="lahanah"?"none":undefined}}>اضغط «أضف للسلة» وحدد الكمية، وراح ينضاف الصنف تلقائياً إلى سلتك.</p>}
   {category&&category.id!=="lahanah"&&<section className="search-section subpage-search" aria-label="البحث عن الأصناف"><label className="search-field"><Glyph kind="search"/><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder="ابحث عن صنف..." autoComplete="off"/></label><div className="search-results" id="subpage-search-results" aria-live="polite"/></section>}
   <div className={["featured","delivery","faq"].includes(currentHash)?"items utility-items":"items"} id="items">
    {category&&<>{(category.ingredients?.length??0)>0&&<div className="grape-specs"><h2>المكونات:</h2><div className="grape-specs-grid">{(category.ingredients??[]).map(ingredient=><p key={ingredient}>{ingredient}</p>)}</div></div>}{shown.map(product=><Card key={product.id} product={product} qty={qty(product.id)} favorite={favorites.includes(product.id)} add={()=>setQty(product.id,qty(product.id)+1)} change={quantity=>setQty(product.id,quantity)} toggle={()=>void toggleFavorite(product.id)}/>)}</>}
    {currentHash==="about"&&<AboutSection/>}
    {currentHash==="featured"&&<FeaturedSection items={featured} onChoose={choose}/>}
    {currentHash==="delivery"&&<DeliverySection/>}
    {currentHash==="faq"&&<FaqSection/>}
   </div>
  </section>}
 </main>
 <nav className="app-bottom-nav" aria-label="تنقل المتجر" dir="rtl">
  <a href="#home" className={showHome?"bottom-nav-link is-active":"bottom-nav-link"} aria-current={showHome?"page":undefined} data-bottom-nav="home" onClick={event=>{event.preventDefault();home();}}><Glyph kind="home"/><span>الرئيسية</span></a>
  <button style={{display:currentHash==="about"?"none":undefined}} className={totalQty?"cart-fab bottom-nav-cart has-items":"cart-fab bottom-nav-cart"} type="button" id="open-cart" aria-label="فتح سلة الطلبات" onClick={()=>setCartOpen(true)}><Glyph kind="cart" className="cart-fab-icon"/><span className="cart-fab-label">السلة</span><span hidden={totalQty===0} className="cart-count" id="cart-count">{totalQty||""}</span></button>
  <a href="/account/" className={currentHash==="about"?"bottom-nav-link is-active":"bottom-nav-link"} aria-current={currentHash==="about"?"page":undefined} data-bottom-nav="account"><Glyph kind="user"/><span>حسابي</span></a>
 </nav>
 {cartOpen&&<CartDrawer
  cart={cart} cartPersistenceAvailable={cartPersistenceAvailable} lastRemovedCartItem={lastRemovedCartItem}
  customer={customer} addresses={addresses} selectedAddressId={selectedAddressId}
  addressLabel={addressLabel} addressFeedback={addressFeedback} hasCustomerToken={hasCustomerToken}
  delivery={delivery} subtotal={subtotal}
  onClose={()=>setCartOpen(false)} onSetQuantity={setQty} onRemove={removeCartItem}
  onUndoRemove={undoRemoveCartItem} onSelectAddress={selectAddress}
  onAddressLabelChange={setAddressLabel} onSaveAddress={saveAddress}
  onCustomerFieldChange={updateCustomerField} onNoteChange={value=>{setNoteTouched(true);updateCustomerField("note",value);}}
  onDeliveryChange={setDelivery} onContinue={handleCartContinue}
/>}<OrderReviewModal
  open={review} setReview={setReview} orderSending={orderSending}
  orderSuccess={orderSuccess} setOrderSuccess={setOrderSuccess}
  finalConfirmation={finalConfirmation} setFinalConfirmation={setFinalConfirmation}
  orderDuplicate={orderDuplicate} setOrderDuplicate={setOrderDuplicate}
  cart={cart} customer={customer} delivery={delivery} subtotal={subtotal}
  isPreviewDeployment={isPreviewDeployment} whatsappUrl={whatsappUrl}
  setWhatsappUrl={setWhatsappUrl} onSend={send}
/>
 <AuthDialogs checkoutOpen={checkoutAuthOpen} favoritesOpen={favoriteAuthOpen} onCloseCheckout={()=>setCheckoutAuthOpen(false)} onCloseFavorites={()=>setFavoriteAuthOpen(false)} />{notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
 <StoreFooter />
 <button type="button" className={showBackToTop?"back-to-top visible":"back-to-top"} aria-label="الرجوع إلى أعلى الصفحة" title="الرجوع للأعلى" onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}><ArrowUpIcon size={25} aria-hidden="true" weight="regular"/></button>
 <Assistant/>
 </div>;
}
