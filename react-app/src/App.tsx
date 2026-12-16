import { tw } from "./tailwind";
import { AUTH_API, isPreviewDeployment } from "./config/endpoints";
import { useEffect, useMemo, useState, type MouseEvent as ReactMouseEvent } from "react";
import { flushSync } from "react-dom";
import { ArrowUp } from "lucide-react";
import { categories, featuredIds, findProduct } from "./data/catalog";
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
import StoreHeader from "./components/storefront/StoreHeader";
import HomeSearchSection from "./components/storefront/HomeSearchSection";
import StoreBottomNav from "./components/storefront/StoreBottomNav";
import StoreSubpage from "./components/storefront/StoreSubpage";
import { sanitizeCart } from "./utils/cart";
import { normalizeSearchText } from "./utils/search";
import { useOrderSubmission } from "./hooks/useOrderSubmission";
import { useCustomerFavorites } from "./hooks/useCustomerFavorites";
import { useSaveAddress } from "./hooks/useSaveAddress";
import { useCartActions } from "./hooks/useCartActions";
type SavedAddress = { id:string; label:string; recipientName:string; phone:string; address:string; areaFee:number; isDefault:number };

const blank:CustomerDetails={name:"",phone:"",address:"",note:""};
const supportsViewTransition=typeof document!=="undefined"&&typeof (document as Document&{startViewTransition?:unknown}).startViewTransition==="function";
const prefersReducedMotion=()=>typeof window.matchMedia==="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const jumpToTop=()=>{const root=document.documentElement;const previous=root.style.scrollBehavior;root.style.scrollBehavior="auto";try{window.scrollTo({top:0,left:0,behavior:"instant" as ScrollBehavior});}catch{window.scrollTo(0,0);}window.setTimeout(()=>{root.style.scrollBehavior=previous;},80);};
const jumpToElement=(element:HTMLElement)=>{const root=document.documentElement;const previous=root.style.scrollBehavior;root.style.scrollBehavior="auto";try{element.scrollIntoView({block:"start",behavior:"instant" as ScrollBehavior});}catch{element.scrollIntoView();}window.setTimeout(()=>{root.style.scrollBehavior=previous;},80);};
const ROUTE_PAGES=["about","featured","delivery","faq"];

export default function App(){
 const [active,setActive]=useState<string|null>(null),[currentHash,setCurrentHash]=useState(()=>location.hash.slice(1)||"home"),[homeSearch,setHomeSearch]=useState(""),[cart,setCart,cartPersistenceAvailable]=usePersistentState<CartItem[]>("dolmaCart",[],sanitizeCart),[customer,setCustomer]=usePersistentState<CustomerDetails>("dolmaCustomerDetails",blank),[favoriteAuthOpen,setFavoriteAuthOpen]=useState(false),[checkoutAuthOpen,setCheckoutAuthOpen]=useState(false);
 const [delivery,setDelivery]=useState(()=>{try{return Number(localStorage.getItem("dolmaDeliveryArea"))===5000?5000:3000;}catch{return 3000;}}),[cartOpen,setCartOpen]=useState(false),[review,setReview]=useState(false),[finalConfirmation,setFinalConfirmation]=useState(false),[search,setSearch]=useState(""),[notice,setNotice]=useState(""),[orderSending,setOrderSending]=useState(false),[orderSuccess,setOrderSuccess]=useState(false),[orderDuplicate,setOrderDuplicate]=useState(false),[whatsappUrl,setWhatsappUrl]=useState(""),[addresses,setAddresses]=useState<SavedAddress[]>([]),[selectedAddressId,setSelectedAddressId]=useState(""),[addressLabel,setAddressLabel]=useState("البيت"),[addressFeedback,setAddressFeedback]=useState(""),[noteTouched,setNoteTouched]=useState(false),[showBackToTop,setShowBackToTop]=useState(false);
 const {favorites,setFavorites,toggleFavorite}=useCustomerFavorites({onRequireAuth:()=>setFavoriteAuthOpen(true),onError:setNotice});
 const {quantityFor:qty,setQuantity:setQty,removeCartItem,undoRemoveCartItem,lastRemovedCartItem,setLastRemovedCartItem}=useCartActions(cart,setCart);
 const featured=featuredIds.map(findProduct).filter((p):p is NonNullable<ReturnType<typeof findProduct>>=>!!p),category=categories.find(c=>c.id===active)||null,homeMatches=useMemo(()=>{const query=normalizeSearchText(homeSearch);return query?categories.flatMap(group=>group.products.map(product=>({...product,categoryLabel:group.label}))).filter(product=>normalizeSearchText(product.name+" "+(product.detail||"")+" "+product.categoryLabel).includes(query)).slice(0,8):[];},[homeSearch]),totalQty=cart.reduce((n,x)=>n+x.quantity,0),subtotal=cart.reduce((n,x)=>n+(findProduct(x.productId)?.price||0)*x.quantity,0);
 const shown=useMemo(()=>{const query=normalizeSearchText(search);return category?category.products.filter(p=>!query||normalizeSearchText(p.name+" "+(p.detail||"")).includes(query)):[];},[category,search]);
 const utilityPages=["about","featured","delivery","faq"].includes(currentHash),showHome=!category&&!utilityPages,pageTitle:Record<string,string>={about:"من نحن",featured:"الأكثر طلباً",delivery:"الطلب والتوصيل",faq:"الأسئلة الشائعة"};
 useEffect(()=>{if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});const params=new URLSearchParams(location.search);if(params.get("checkout")==="1"){setCartOpen(true);history.replaceState(null,"",location.pathname+location.hash);}},[]);
 useEffect(()=>{try{localStorage.setItem("dolmaDeliveryArea",String(delivery));}catch{}},[delivery]);
 useEffect(()=>{const onStorage=(event:StorageEvent)=>{if(event.key==="dolmaCart"){try{setCart(sanitizeCart(JSON.parse(event.newValue||"[]")));}catch{setCart([]);}}else if(event.key==="dolmaCustomerDetails"){try{const value=JSON.parse(event.newValue||"{}");if(value&&typeof value==="object")setCustomer({name:typeof value.name==="string"?value.name:"",phone:typeof value.phone==="string"?value.phone:"",address:typeof value.address==="string"?value.address:"",note:typeof value.note==="string"?value.note:""});}catch{setCustomer(blank);}}else if(event.key==="dolmaDeliveryArea"){setDelivery(event.newValue==="5000"?5000:3000);}else if(event.key==="dolmaFavorites"){return;}else if(event.key==="dolma_customer_token"){const token=event.newValue||"";if(!token){setAddresses([]);setSelectedAddressId("");setFavorites([]);return;}fetch(AUTH_API+"/api/customer/account",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر تحديث بيانات الحساب");const list=Array.isArray(data.addresses)?data.addresses as SavedAddress[]:[];setAddresses(list);setFavorites(Array.isArray(data.favorites)?data.favorites.map((item:{productId:string})=>item.productId):[]);const def=list.find(item=>Number(item.isDefault)===1)||list[0];if(def){setSelectedAddressId(def.id);setCustomer(current=>({...current,name:current.name||def.recipientName,phone:current.phone||def.phone,address:current.address||def.address}));}}).catch(()=>{setAddresses([]);setSelectedAddressId("");});}};window.addEventListener("storage",onStorage);return()=>window.removeEventListener("storage",onStorage);},[]);
 useEffect(()=>{if(!cartOpen&&!review&&!favoriteAuthOpen&&!checkoutAuthOpen)return;const body=document.body;const scrollY=window.scrollY;const previous={overflow:body.style.overflow,position:body.style.position,top:body.style.top,left:body.style.left,right:body.style.right,width:body.style.width};const returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;body.style.position="fixed";body.style.top="-"+scrollY+"px";body.style.left="0";body.style.right="0";body.style.width="100%";body.style.overflow="hidden";const focusTimer=window.setTimeout(()=>{const dialog=document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");const target=dialog?.querySelector<HTMLElement>("button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]");target?.focus({preventScroll:true});},0);return()=>{window.clearTimeout(focusTimer);body.style.overflow=previous.overflow;body.style.position=previous.position;body.style.top=previous.top;body.style.left=previous.left;body.style.right=previous.right;body.style.width=previous.width;window.scrollTo(0,scrollY);if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});};},[cartOpen,review,favoriteAuthOpen,checkoutAuthOpen]);
 useEffect(()=>{if(!cartOpen&&!review&&!favoriteAuthOpen&&!checkoutAuthOpen)return;const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();setCartOpen(false);setReview(false);setFavoriteAuthOpen(false);setCheckoutAuthOpen(false);return;}if(event.key!=="Tab")return;const dialog=document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");if(!dialog)return;const nodes=Array.from(dialog.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(node=>!node.hidden&&node.offsetParent!==null);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}};window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);},[cartOpen,review,favoriteAuthOpen,checkoutAuthOpen]);
 useEffect(()=>{try{localStorage.removeItem("dolmaFavorites");}catch{}},[]);
 useEffect(()=>{const sync=()=>{const h=location.hash.slice(1)||"home";if(h==="orders"){window.location.replace("/account/");return;}const nextActive=categories.some(c=>c.id===h)?h:null;const nextRoute=nextActive?"category-"+nextActive:ROUTE_PAGES.includes(h)?h:"home";if(document.querySelector(".route-stage")?.getAttribute("data-route")===nextRoute)return;withPageTransition(()=>{setCurrentHash(h);setActive(nextActive)});};sync();addEventListener("hashchange",sync);return()=>removeEventListener("hashchange",sync)},[]);
 useEffect(()=>{const onScroll=()=>setShowBackToTop(window.scrollY>480);onScroll();window.addEventListener("scroll",onScroll,{passive:true});return()=>window.removeEventListener("scroll",onScroll);},[]);
 useEffect(()=>{let token="";try{token=localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token")||"";}catch{}if(!token){setAddresses([]);setSelectedAddressId("");return;}fetch(AUTH_API+"/api/customer/account",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر تحميل بيانات الحساب");const list=Array.isArray(data.addresses)?data.addresses as SavedAddress[]:[];setAddresses(list);if(Array.isArray(data.favorites)&&data.favorites.length)setFavorites(current=>[...new Set([...current,...data.favorites.map((x:{productId:string})=>x.productId)])]);const def=list.find(item=>Number(item.isDefault)===1)||list[0];if(def){setSelectedAddressId(def.id);setCustomer(current=>({...current,name:current.name||def.recipientName,phone:current.phone||def.phone,address:current.address||def.address}));if(!customer.address)setDelivery(def.areaFee===5000?5000:3000);}else setSelectedAddressId("");const pref=data.preferences||{};const noteParts=[pref.acidity&&pref.acidity!=="normal"?({light:"حموضة خفيفة",extra:"حموضة أعلى"} as Record<string,string>)[pref.acidity]||"": "",pref.spice&&pref.spice!=="normal"?({mild:"بهارات خفيفة",hot:"بهارات حارة"} as Record<string,string>)[pref.spice]||"": "",pref.avoidIngredients?"مكونات لا أفضلها: "+pref.avoidIngredients:"",pref.preparationNotes||""].filter(Boolean);if(noteParts.length&&!noteTouched)setCustomer(current=>current.note.trim()?current:{...current,note:noteParts.join(" | ")});}).catch(()=>{setAddresses([]);setSelectedAddressId("");});},[cartOpen,noteTouched]);
 const routeKey=showHome?"home":category?"category-"+category.id:currentHash;
 const withPageTransition=(update:()=>void,after?:()=>void)=>{const doc=document as Document&{startViewTransition?:(callback:()=>void)=>{finished:Promise<void>}};if(supportsViewTransition&&!prefersReducedMotion()&&typeof doc.startViewTransition==="function"){doc.startViewTransition(()=>{flushSync(update);after?.();});return;}update();after?.();};
 const home=()=>{withPageTransition(()=>{jumpToTop();setActive(null);setCurrentHash("home");setSearch("");location.hash="home"});};
 const choose=(id:string)=>{withPageTransition(()=>{jumpToTop();setActive(id);setCurrentHash(id);setSearch("");location.hash=id;});};
 const navigateTo=(hash:string)=>{const nextActive=categories.some(c=>c.id===hash)?hash:null;const nextRoute=nextActive?"category-"+nextActive:ROUTE_PAGES.includes(hash)?hash:"home";if(document.querySelector(".route-stage")?.getAttribute("data-route")===nextRoute&&location.hash.slice(1)===hash)return;withPageTransition(()=>{setActive(nextActive);setCurrentHash(hash);setSearch("");if(location.hash.slice(1)!==hash)location.hash=hash;},()=>{if(hash==="home"){jumpToTop();return;}const target=document.getElementById(hash);if(target)jumpToElement(target);else jumpToTop();});};
 const onShellClick=(event:ReactMouseEvent<HTMLDivElement>)=>{if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;const anchor=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[href^="#"]'):null;const hash=anchor?.getAttribute("href")?.slice(1);if(!hash)return;event.preventDefault();navigateTo(hash);};
 const saveAddress=useSaveAddress({
  customer,delivery,addresses,addressLabel,
  setAddressFeedback,setAddresses,setSelectedAddressId,setCustomer,setDelivery,
 });
 const hasCustomerToken=(()=>{try{return !!(localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token"));}catch{return false;}})();
 const valid=customer.name.trim().length>=2&&/^07[0-9]{9}$/.test(normalizeIraqiPhone(customer.phone))&&customer.address.trim().length>=8;
 const updateCustomerField=(field:keyof CustomerDetails,value:string)=>setCustomer(current=>({...current,[field]:value}));
 const selectAddress=(id:string)=>{setSelectedAddressId(id);const address=addresses.find(item=>item.id===id);if(address){setCustomer(current=>({...current,name:address.recipientName,phone:address.phone,address:address.address}));setDelivery(address.areaFee===5000?5000:3000);}};
 const handleCartContinue=()=>{if(!hasCustomerToken){setCheckoutAuthOpen(true);return;}if(!valid){setNotice("أكمل الاسم ورقم الهاتف العراقي والعنوان بشكل صحيح.");return;}setCartOpen(false);setFinalConfirmation(false);setOrderDuplicate(false);setReview(true);};


 const send=useOrderSubmission({
  orderSending,cart,customer,delivery,subtotal,
  setOrderSending,setCart,setLastRemovedCartItem,setOrderDuplicate,setOrderSuccess,
  setWhatsappUrl,setNotice,onCheckoutAuthRequired:()=>setCheckoutAuthOpen(true),
});
 return <div className={tw("app-shell")} dir="rtl" onClick={onShellClick}>
 <StoreHeader onHome={home}/>
  <main>
  <div key={routeKey} className={supportsViewTransition?"route-stage route-stage--vt":"route-stage"} data-route={routeKey}>
  {showHome&&<div className={tw("home page-enter")} id="home">
   <HomeSearchSection value={homeSearch} results={homeMatches} onChange={setHomeSearch} onSearchProduct={product=>{choose(product.id.split("-")[0]);setSearch(product.name);}}/>
<FreshnessNotice />
   <CategorySection items={categories} onChoose={choose} />
  </div>}
  {!showHome&&<StoreSubpage
  currentHash={currentHash} category={category} pageTitle={pageTitle}
  featured={featured}
  products={shown} quantityFor={qty} favorites={favorites}
  onSetQuantity={setQty} onToggleFavorite={toggleFavorite}
onHome={home} onChoose={choose}
/>}
  </div>
 </main>
 <StoreBottomNav currentHash={currentHash} showHome={showHome} totalQty={totalQty} onHome={home} onOpenCart={()=>setCartOpen(true)}/>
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
 <AuthDialogs checkoutOpen={checkoutAuthOpen} favoritesOpen={favoriteAuthOpen} onCloseCheckout={()=>setCheckoutAuthOpen(false)} onCloseFavorites={()=>setFavoriteAuthOpen(false)} />{notice&&<div className={tw("notice")} role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
 <StoreFooter />
 <button type="button" className={tw(showBackToTop?"back-to-top visible":"back-to-top")} aria-label="الرجوع إلى أعلى الصفحة" title="الرجوع للأعلى" onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}><ArrowUp size={25} aria-hidden="true"/></button>
 <Assistant/>
 </div>;
}
