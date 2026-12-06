import { isPreviewDeployment } from "./config/endpoints";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpIcon } from "@phosphor-icons/react";
import { categories, featuredIds, findProduct } from "./data/catalog";
import { usePersistentState } from "./hooks/usePersistentState";
import type { CartItem, CustomerDetails, SavedAddress } from "./types";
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
import { useModalBehavior } from "./hooks/useModalBehavior";
import { useCustomerAccountSync } from "./hooks/useCustomerAccountSync";
import { useStoreNavigation } from "./hooks/useStoreNavigation";

const blank:CustomerDetails={name:"",phone:"",address:"",note:""};

export default function App(){
 const [homeSearch,setHomeSearch]=useState(""),[cart,setCart,cartPersistenceAvailable]=usePersistentState<CartItem[]>("dolmaCart",[],sanitizeCart),[customer,setCustomer]=usePersistentState<CustomerDetails>("dolmaCustomerDetails",blank),[favoriteAuthOpen,setFavoriteAuthOpen]=useState(false),[checkoutAuthOpen,setCheckoutAuthOpen]=useState(false);
 const [delivery,setDelivery]=useState(()=>{try{return Number(localStorage.getItem("dolmaDeliveryArea"))===5000?5000:3000;}catch{return 3000;}}),[cartOpen,setCartOpen]=useState(false),[review,setReview]=useState(false),[finalConfirmation,setFinalConfirmation]=useState(false),[notice,setNotice]=useState(""),[orderSending,setOrderSending]=useState(false),[orderSuccess,setOrderSuccess]=useState(false),[orderDuplicate,setOrderDuplicate]=useState(false),[whatsappUrl,setWhatsappUrl]=useState(""),[addresses,setAddresses]=useState<SavedAddress[]>([]),[selectedAddressId,setSelectedAddressId]=useState(""),[addressLabel,setAddressLabel]=useState("البيت"),[addressFeedback,setAddressFeedback]=useState(""),[noteTouched,setNoteTouched]=useState(false),[showBackToTop,setShowBackToTop]=useState(false);
 const {active,currentHash,search,setSearch,home,choose}=useStoreNavigation();
 const {favorites,setFavorites,toggleFavorite}=useCustomerFavorites({onRequireAuth:()=>setFavoriteAuthOpen(true),onError:setNotice});
 useCustomerAccountSync({cartOpen,noteTouched,customer,delivery,setCart,setDelivery,setCustomer,setAddresses,setSelectedAddressId,setFavorites});
 useModalBehavior({cartOpen,review,favoriteAuthOpen,checkoutAuthOpen,onCloseCart:()=>setCartOpen(false),onCloseReview:()=>setReview(false),onCloseFavorites:()=>setFavoriteAuthOpen(false),onCloseCheckout:()=>setCheckoutAuthOpen(false)});
 const {quantityFor:qty,setQuantity:setQty,removeCartItem,undoRemoveCartItem,lastRemovedCartItem,setLastRemovedCartItem}=useCartActions(cart,setCart);
 const featured=featuredIds.map(findProduct).filter((p):p is NonNullable<ReturnType<typeof findProduct>>=>!!p),category=categories.find(c=>c.id===active)||null,homeMatches=useMemo(()=>{const query=normalizeSearchText(homeSearch);return query?categories.flatMap(group=>group.products.map(product=>({...product,categoryLabel:group.label}))).filter(product=>normalizeSearchText(product.name+" "+(product.detail||"")+" "+product.categoryLabel).includes(query)).slice(0,8):[];},[homeSearch]),totalQty=cart.reduce((n,x)=>n+x.quantity,0),subtotal=cart.reduce((n,x)=>n+(findProduct(x.productId)?.price||0)*x.quantity,0);
 const shown=useMemo(()=>{const query=normalizeSearchText(search);return category?category.products.filter(p=>!query||normalizeSearchText(p.name+" "+(p.detail||"")).includes(query)):[];},[category,search]);
 const utilityPages=["about","featured","delivery","faq"].includes(currentHash),showHome=!category&&!utilityPages,pageTitle:Record<string,string>={about:"من نحن",featured:"الأكثر طلباً",delivery:"الطلب والتوصيل",faq:"الأسئلة الشائعة"};
 useEffect(()=>{if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});const params=new URLSearchParams(location.search);if(params.get("checkout")==="1"){setCartOpen(true);history.replaceState(null,"",location.pathname+location.hash);}},[]);
 
 useEffect(()=>{const onStorage=(event:StorageEvent)=>{if(event.key==="dolmaCart"){try{setCart(sanitinScroll=()=>setShowBackToTop(window.scrollY>480);onScroll();window.addEventListener("scroll",onScroll,{passive:true});return()=>window.removeEventListener("scroll",onScroll);},[]);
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
 return <div className="app-shell" dir="rtl">
 <StoreHeader onHome={home}/>
 <main>
  {showHome&&<div className="home page-enter" id="home">
   <HomeSearchSection value={homeSearch} results={homeMatches} onChange={setHomeSearch} onSearchProduct={product=>{choose(product.id.split("-")[0]);setSearch(product.name);}}/>
   <FreshnessNotice />
   <CategorySection items={categories} onChoose={choose} />
  </div>}
  {!showHome&&<StoreSubpage
  currentHash={currentHash} category={category} pageTitle={pageTitle}
  featured={featured} search={search} onSearchChange={setSearch}
  products={shown} quantityFor={qty} favorites={favorites}
  onSetQuantity={setQty} onToggleFavorite={toggleFavorite}
  onHome={home} onChoose={choose}
/>}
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
 <AuthDialogs checkoutOpen={checkoutAuthOpen} favoritesOpen={favoriteAuthOpen} onCloseCheckout={()=>setCheckoutAuthOpen(false)} onCloseFavorites={()=>setFavoriteAuthOpen(false)} />{notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
 <StoreFooter />
 <button type="button" className={showBackToTop?"back-to-top visible":"back-to-top"} aria-label="الرجوع إلى أعلى الصفحة" title="الرجوع للأعلى" onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}><ArrowUpIcon size={25} aria-hidden="true" weight="regular"/></button>
 <Assistant/>
 </div>;
}
