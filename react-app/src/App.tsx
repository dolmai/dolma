import { tw } from "./tailwind";
import { AUTH_API, ORDERS_API, isPreviewDeployment } from "./config/endpoints";
import { useEffect, useMemo, useState } from "react";
import { categories, featuredIds, findProduct } from "./data/catalog";
import { usePersistentState } from "./hooks/usePersistentState";
import type { CartItem, Category, CustomerDetails, Product } from "./types";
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

export default function App(){
 const [active,setActive]=useState<string|null>(null),[currentHash,setCurrentHash]=useState(()=>location.hash.slice(1)||"home"),[homeSearch,setHomeSearch]=useState(""),[cart,setCart,cartPersistenceAvailable]=usePersistentState<CartItem[]>("dolmaCart",[],sanitizeCart),[customer,setCustomer]=usePersistentState<CustomerDetails>("dolmaCustomerDetails",blank),[favoriteAuthOpen,setFavoriteAuthOpen]=useState(false);
 const [cartClosing,setCartClosing]=useState(false),[reviewClosing,setReviewClosing]=useState(false),[authClosing,setAuthClosing]=useState(false),[cartFeedback,setCartFeedback]=useState(""),[cartPulse,setCartPulse]=useState(false);
 const [storeCategories,setStoreCategories]=useState<Category[]>(categories);
 const [delivery,setDelivery]=useState(()=>{try{return Number(localStorage.getItem("dolmaDeliveryArea"))===5000?5000:3000;}catch{return 3000;}}),[cartOpen,setCartOpen]=useState(false),[review,setReview]=useState(false),[finalConfirmation,setFinalConfirmation]=useState(false),[search,setSearch]=useState(""),[notice,setNotice]=useState(""),[orderSending,setOrderSending]=useState(false),[orderSuccess,setOrderSuccess]=useState(false),[orderDuplicate,setOrderDuplicate]=useState(false),[trackingCode,setTrackingCode]=useState(""),[whatsappUrl,setWhatsappUrl]=useState(""),[addresses,setAddresses]=useState<SavedAddress[]>([]),[selectedAddressId,setSelectedAddressId]=useState(""),[addressLabel,setAddressLabel]=useState("البيت"),[addressFeedback,setAddressFeedback]=useState(""),[noteTouched,setNoteTouched]=useState(false);
 const {favorites,setFavorites,pendingFavorites,toggleFavorite}=useCustomerFavorites({onRequireAuth:()=>setFavoriteAuthOpen(true),onError:setNotice});
 const {quantityFor:qty,setQuantity:setQty,removeCartItem,undoRemoveCartItem,lastRemovedCartItem,setLastRemovedCartItem}=useCartActions(cart,setCart);
 const allProducts=useMemo(()=>storeCategories.flatMap(group=>group.products),[storeCategories]);
 const productById=useMemo(()=>new Map<string,Product>(allProducts.map(product=>[product.id,product] as const)),[allProducts]);
 const featured=featuredIds.map(id=>productById.get(id)).filter((product):product is Product=>Boolean(product));
 const category=storeCategories.find(c=>c.id===active)||null;
 const homeMatches=useMemo(()=>{const query=normalizeSearchText(homeSearch);return query?storeCategories.flatMap(group=>group.products.map(product=>({...product,categoryLabel:group.label}))).filter(product=>normalizeSearchText(product.name+" "+(product.detail||"")+" "+product.categoryLabel).includes(query)).slice(0,8):[];},[homeSearch,storeCategories]);
 const totalQty=cart.reduce((n,x)=>n+x.quantity,0);
 const announceCartAdd=(id:string,quantity:number)=>{const previous=qty(id);setQty(id,quantity);if(quantity>previous){const product=productById.get(id);setCartFeedback(product?`انضاف ${product.name} للسلة`:"انضاف الصنف للسلة");setCartPulse(true);window.setTimeout(()=>setCartPulse(false),520);window.setTimeout(()=>setCartFeedback(""),2300);}};
 const runRouteTransition=(update:()=>void)=>{update();};
 const subtotal=cart.reduce((n,x)=>n+(productById.get(x.productId)?.price||0)*x.quantity,0);
 const shown=useMemo(()=>{const query=normalizeSearchText(search);return category?category.products.filter(p=>!query||normalizeSearchText(p.name+" "+(p.detail||"")).includes(query)):[];},[category,search]);
 const utilityPages=["about","featured","delivery","faq"].includes(currentHash),showHome=!category&&!utilityPages,pageTitle:Record<string,string>={about:"من نحن",featured:"الأكثر طلباً",delivery:"الطلب والتوصيل",faq:"الأسئلة الشائعة"};
 useEffect(()=>{if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});const params=new URLSearchParams(location.search);if(params.get("checkout")==="1"){setCartOpen(true);history.replaceState(null,"",location.pathname+location.hash);}},[]);
 useEffect(()=>{
   // The shared D1 catalog is authoritative in both preview and production.
   let current=true;
   fetch(ORDERS_API+"/catalog",{headers:{Accept:"application/json"},cache:"no-store"})
    .then(async response=>{if(!response.ok)throw new Error("Catalog unavailable");return response.json();})
    .then(data=>{
     if(!current||!Array.isArray(data.categories)||!Array.isArray(data.products))return;
     const rows=data.products as Array<{product_id:string;name:string;detail:string;category:string;price:number;image_url?:string;sort_order:number}>;
     const remoteCategories=data.categories as Array<{id:string;label:string;title:string;description:string;image_url:string;image_alt:string;ingredients:string[];sort_order:number}>;
     const next:Category[]=remoteCategories.map(group=>{
      const originalCategory=categories.find(item=>item.id===group.id);
      const categoryImage=group.image_url||originalCategory?.image||"";
      const products=rows.filter(row=>row.category===group.id).sort((a,b)=>a.sort_order-b.sort_order).map(row=>{
       const original=findProduct(row.product_id);
       const siblingImage=originalCategory?.products.find(item=>item.image)?.image||categoryImage||undefined;
       return {...(original||{}),id:row.product_id,name:row.name,detail:row.detail||undefined,price:Number(row.price),image:row.image_url||original?.image||siblingImage,categoryLabel:group.label};
      });
      return {id:group.id,title:group.title,label:group.label,description:group.description,image:categoryImage||undefined,imageAlt:group.image_alt||group.label,ingredients:Array.isArray(group.ingredients)?group.ingredients:[],sortOrder:Number(group.sort_order),products};
     });
     setStoreCategories(next);
    })
    .catch(()=>{});
   return()=>{current=false;};
  },[]);
  useEffect(()=>{try{localStorage.setItem("dolmaDeliveryArea",String(delivery));}catch{}},[delivery]);
 useEffect(()=>{const onStorage=(event:StorageEvent)=>{if(event.key==="dolmaCart"){try{setCart(sanitizeCart(JSON.parse(event.newValue||"[]")));}catch{setCart([]);}}else if(event.key==="dolmaCustomerDetails"){try{const value=JSON.parse(event.newValue||"{}");if(value&&typeof value==="object")setCustomer({name:typeof value.name==="string"?value.name:"",phone:typeof value.phone==="string"?value.phone:"",address:typeof value.address==="string"?value.address:"",note:typeof value.note==="string"?value.note:""});}catch{setCustomer(blank);}}else if(event.key==="dolmaDeliveryArea"){setDelivery(event.newValue==="5000"?5000:3000);}else if(event.key==="dolmaFavorites"){return;}else if(event.key==="dolma_customer_token"){const token=event.newValue||"";if(!token){setAddresses([]);setSelectedAddressId("");setFavorites([]);return;}fetch(AUTH_API+"/api/customer/account",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر تحديث بيانات الحساب");const list=Array.isArray(data.addresses)?data.addresses as SavedAddress[]:[];setAddresses(list);setFavorites(Array.isArray(data.favorites)?data.favorites.map((item:{productId:string})=>item.productId):[]);const def=list.find(item=>Number(item.isDefault)===1)||list[0];if(def){setSelectedAddressId(def.id);setCustomer(current=>({...current,name:current.name||def.recipientName,phone:current.phone||def.phone,address:current.address||def.address}));}}).catch(()=>{setAddresses([]);setSelectedAddressId("");});}};window.addEventListener("storage",onStorage);return()=>window.removeEventListener("storage",onStorage);},[]);
 useEffect(()=>{
  if(!cartOpen&&!review&&!favoriteAuthOpen)return;
  const html=document.documentElement;
  const body=document.body;
  const previous={
   htmlOverflow:html.style.overflow,
   htmlOverscrollBehavior:html.style.overscrollBehavior,
   bodyOverflow:body.style.overflow,
   bodyOverscrollBehavior:body.style.overscrollBehavior,
  };
  const returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
  html.style.overflow="hidden";
  html.style.overscrollBehavior="none";
  body.style.overflow="hidden";
  body.style.overscrollBehavior="none";
  const focusTimer=window.setTimeout(()=>{
   const dialog=document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");
   const target=dialog?.querySelector<HTMLElement>("button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]");
   target?.focus({preventScroll:true});
  },0);
  return()=>{
   window.clearTimeout(focusTimer);
   html.style.overflow=previous.htmlOverflow;
   html.style.overscrollBehavior=previous.htmlOverscrollBehavior;
   body.style.overflow=previous.bodyOverflow;
   body.style.overscrollBehavior=previous.bodyOverscrollBehavior;
   if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  };
 },[cartOpen,review,favoriteAuthOpen]);
 useEffect(()=>{if(!cartOpen&&!review&&!favoriteAuthOpen)return;const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();if(review){setReviewWithExit(false);openCart();}else{closeCart();closeAuth();}return;}if(event.key!=="Tab")return;const dialog=document.querySelector<HTMLElement>("[role=dialog][aria-modal=true]");if(!dialog)return;const nodes=Array.from(dialog.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(node=>!node.hidden&&node.offsetParent!==null);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}};window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);},[cartOpen,review,favoriteAuthOpen]);
 useEffect(()=>{try{localStorage.removeItem("dolmaFavorites");}catch{}},[]);
 useEffect(()=>{const sync=()=>{const h=location.hash.slice(1)||"home";if(h==="orders"){window.location.replace("/account/");return;}setCurrentHash(h);setActive(storeCategories.some(c=>c.id===h)?h:null)};sync();addEventListener("hashchange",sync);return()=>removeEventListener("hashchange",sync)},[storeCategories]);
 useEffect(()=>{let token="";try{token=localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token")||"";}catch{}if(!token){setAddresses([]);setSelectedAddressId("");return;}fetch(AUTH_API+"/api/customer/account",{method:"POST",headers:{"content-type":"application/json",Authorization:"Bearer "+token},body:"{}",cache:"no-store"}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"تعذر تحميل بيانات الحساب");const list=Array.isArray(data.addresses)?data.addresses as SavedAddress[]:[];setAddresses(list);if(Array.isArray(data.favorites)&&data.favorites.length)setFavorites(current=>[...new Set([...current,...data.favorites.map((x:{productId:string})=>x.productId)])]);const def=list.find(item=>Number(item.isDefault)===1)||list[0];if(def){setSelectedAddressId(def.id);setCustomer(current=>({...current,name:current.name||def.recipientName,phone:current.phone||def.phone,address:current.address||def.address}));if(!customer.address)setDelivery(def.areaFee===5000?5000:3000);}else setSelectedAddressId("");const pref=data.preferences||{};const noteParts=[pref.acidity&&pref.acidity!=="normal"?({light:"حموضة خفيفة",extra:"حموضة أعلى"} as Record<string,string>)[pref.acidity]||"": "",pref.spice&&pref.spice!=="normal"?({mild:"بهارات خفيفة",hot:"بهارات حارة"} as Record<string,string>)[pref.spice]||"": "",pref.avoidIngredients?"مكونات لا أفضلها: "+pref.avoidIngredients:"",pref.preparationNotes||""].filter(Boolean);if(noteParts.length&&!noteTouched)setCustomer(current=>current.note.trim()?current:{...current,note:noteParts.join(" | ")});}).catch(()=>{setAddresses([]);setSelectedAddressId("");});},[cartOpen,noteTouched]);
 const openCart=()=>{setCartClosing(false);setCartOpen(true);};
 const closeCart=()=>{if(cartOpen)setCartClosing(true);};
 const finishCartClose=()=>{setCartOpen(false);setCartClosing(false);};
 const closeAuth=()=>{if(favoriteAuthOpen)setAuthClosing(true);};
 const finishAuthClose=()=>{setFavoriteAuthOpen(false);setAuthClosing(false);};
 const setReviewWithExit: typeof setReview = (value)=>{const next=typeof value==="function"?value(review):value;if(next){setReview(true);setReviewClosing(false);}else if(review)setReviewClosing(true);};
 const finishReviewClose=()=>{setReview(false);setReviewClosing(false);};
 const home=()=>runRouteTransition(()=>{setActive(null);setCurrentHash("home");setSearch("");location.hash="home"});
 const choose=(id:string)=>runRouteTransition(()=>{setActive(id);setCurrentHash(id);setSearch("");location.hash=id;scrollTo({top:0,behavior:"smooth"})});
 const saveAddress=useSaveAddress({
  customer,delivery,addresses,addressLabel,
  setAddressFeedback,setAddresses,setSelectedAddressId,setCustomer,setDelivery,
 });
 const hasCustomerToken=(()=>{try{return !!(localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token"));}catch{return false;}})();
 const valid=customer.name.trim().length>=2&&/^07[0-9]{9}$/.test(normalizeIraqiPhone(customer.phone))&&customer.address.trim().length>=8;
 const updateCustomerField=(field:keyof CustomerDetails,value:string)=>{setCustomer(current=>({...current,[field]:value}));setNotice("");};
 const selectAddress=(id:string)=>{setSelectedAddressId(id);const address=addresses.find(item=>item.id===id);if(address){setCustomer(current=>({...current,name:address.recipientName,phone:address.phone,address:address.address}));setDelivery(address.areaFee===5000?5000:3000);}};
 const handleCartContinue=()=>{
  if(!valid){
   const missing=!customer.name.trim()||customer.name.trim().length<2?"customer-name":
    !/^07[0-9]{9}$/.test(normalizeIraqiPhone(customer.phone))?"customer-phone":"customer-address";
   const messages:Record<string,string>={
    "customer-name":"اكتب الاسم الكامل (حرفين على الأقل).",
    "customer-phone":"رقم الهاتف لازم يكون عراقي صحيح ويبدأ بـ 07 ويتكوّن من 11 رقماً.",
    "customer-address":"العنوان قصير. اكتب المنطقة والشارع وأقرب نقطة دالة (8 أحرف على الأقل)."
   };
   setNotice(messages[missing]);
   const field=document.getElementById(missing);
   const scrollArea=document.querySelector<HTMLElement>("#cart-overlay .cart-scroll-area");
   window.setTimeout(()=>{
    field?.scrollIntoView({behavior:"smooth",block:"center"});
    field?.focus({preventScroll:true});
   },80);
   if(scrollArea)scrollArea.scrollTo({top:Math.max(0,(field?.getBoundingClientRect().top||0)-scrollArea.getBoundingClientRect().top-scrollArea.clientHeight/2),behavior:"smooth"});
   return;
  }
  setNotice("");
  closeCart();
  setFinalConfirmation(false);
  setOrderDuplicate(false);
  setReview(true);
 };


 const send=useOrderSubmission({
  orderSending,cart,customer,delivery,
  setOrderSending,setCart,setLastRemovedCartItem,setOrderDuplicate,setOrderSuccess,setTrackingCode,
  setWhatsappUrl,setNotice,
 });
 return <div className={tw("app-shell")} dir="rtl">
 <style>{`@keyframes dolmaRouteMount { from { opacity: 0; transform: translate3d(0, 12px, 0); } to { opacity: 1; transform: translate3d(0, 0, 0); } } #root .app-shell > main { animation: dolmaRouteMount 360ms cubic-bezier(.22,.61,.36,1) both; } @media (prefers-reduced-motion: reduce) { #root .app-shell > main { animation: none !important; } }`}</style>
 <StoreHeader onHome={home}/>
 <main key={currentHash}>
  {showHome&&<div className={tw("home page-enter")} id="home">
   <HomeSearchSection value={homeSearch} results={homeMatches} onChange={setHomeSearch} onSearchProduct={product=>{choose(product.id.split("-")[0]);setSearch(product.name);}}/>
   <FreshnessNotice />
   <CategorySection items={storeCategories} onChoose={choose} />
  </div>}
  {!showHome&&<StoreSubpage
  currentHash={currentHash} category={category} pageTitle={pageTitle}
  featured={featured}
  products={shown} quantityFor={qty} favorites={favorites} pendingFavorites={pendingFavorites}
  onSetQuantity={announceCartAdd} onToggleFavorite={toggleFavorite}
  onHome={home} onChoose={choose}
/>}
 </main>
 <StoreBottomNav currentHash={currentHash} showHome={showHome} totalQty={totalQty} cartPulse={cartPulse} onHome={home} onOpenCart={openCart}/>
 {(cartOpen||cartClosing)&&<CartDrawer
  products={allProducts} cart={cart} cartPersistenceAvailable={cartPersistenceAvailable} lastRemovedCartItem={lastRemovedCartItem}
  customer={customer} addresses={addresses} selectedAddressId={selectedAddressId}
  addressLabel={addressLabel} addressFeedback={addressFeedback} hasCustomerToken={hasCustomerToken}
  delivery={delivery} subtotal={subtotal}
  onClose={closeCart} isClosing={cartClosing} onExitComplete={finishCartClose} onSetQuantity={setQty} onRemove={removeCartItem}
  onUndoRemove={undoRemoveCartItem} onSelectAddress={selectAddress}
  onAddressLabelChange={setAddressLabel} onSaveAddress={saveAddress}
  onCustomerFieldChange={updateCustomerField} onNoteChange={value=>{setNoteTouched(true);updateCustomerField("note",value);}}
  onDeliveryChange={setDelivery} onContinue={handleCartContinue} validationMessage={notice}
/>}<OrderReviewModal
  products={allProducts} open={review||reviewClosing} isClosing={reviewClosing} onExitComplete={finishReviewClose} setReview={setReviewWithExit} onBackToCart={()=>{setReviewWithExit(false);openCart();}} orderSending={orderSending}
  orderSuccess={orderSuccess} setOrderSuccess={setOrderSuccess}
  finalConfirmation={finalConfirmation} setFinalConfirmation={setFinalConfirmation}
  orderDuplicate={orderDuplicate} setOrderDuplicate={setOrderDuplicate}
  cart={cart} customer={customer} delivery={delivery} subtotal={subtotal}
  isPreviewDeployment={isPreviewDeployment} trackingCode={trackingCode}
  whatsappUrl={whatsappUrl} submissionError={notice} setWhatsappUrl={setWhatsappUrl} onSend={send}
/>
 <AuthDialogs favoritesOpen={favoriteAuthOpen||authClosing} isClosing={authClosing} onCloseFavorites={closeAuth} onExitComplete={finishAuthClose} />{notice&&<div className={tw("notice")} role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
 {cartFeedback&&<div className="dolma-cart-feedback" role="status" aria-live="polite">{cartFeedback}</div>}
 <StoreFooter />
 <Assistant/>
 </div>;
}
