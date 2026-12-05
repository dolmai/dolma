
(() => {
  "use strict";
  const API="https://dolma-customer-auth-dev.bblaock.workers.dev";
  const $=id=>document.getElementById(id);
  const token=()=>localStorage.getItem("dolma_customer_token")||sessionStorage.getItem("dolma_customer_token")||"";
  const state={customer:null,addresses:[],favorites:[],preferences:{acidity:"normal",spice:"normal",avoidIngredients:"",preparationNotes:""}};
  const products={
    "dolma-0":["نفر دولمة","dolma"],"dolma-1":["كيلو دولمة","dolma"],"dolma-2":["جدر صغير","dolma"],"dolma-3":["جدر وسط","dolma"],"dolma-4":["جدر كبير – حجم عائلي","dolma"],
    "lahanah-0":["نفر لهانة","lahanah"],"lahanah-1":["كيلو لهانة","lahanah"],"lahanah-2":["جدر صغير لهانة","lahanah"],"lahanah-3":["جدر وسط لهانة","lahanah"],"lahanah-4":["جدر كبير لهانة – حجم عائلي","lahanah"],
    "grape-0":["بوكس 10 حبات","grape"],"grape-1":["بوكس 15 حبة","grape"],"grape-2":["بوكس 20 حبة","grape"],"grape-3":["بوكس 30 حبة","grape"],"grape-4":["بوكس 40 حبة","grape"],"grape-5":["بوكس 55 حبة","grape"],"grape-6":["بوكس 100 حبة","grape"],
    "pastries-0":["فطائر الدجاج","pastries"],"pastries-1":["فطائر الجبن","pastries"],"pastries-2":["لحم بعجين","pastries"],"pastries-3":["ميني بيتزا","pastries"],"pastries-4":["فطائر نوتيلا","pastries"],
    "basbousa-0":["بسبوسة بالقشطة – قالب","basbousa"],"basbousa-1":["طبق بسبوسة – حجم صغير","basbousa"],
    "cakes-0":["طبق كيك مقطع","cakes"],"cakes-1":["ميني كيك بركاني","cakes"],"cakes-2":["كيكة الدسباسيتو","cakes"],"cakes-3":["كيك شاي – قالب","cakes"],"cakes-4":["كيك اللوتس","cakes"],"cakes-5":["كيك بالنوتيلا","cakes"]
  };
  const auth=()=>({Authorization:"Bearer "+token()});
  async function api(path,data={}){
    const response=await fetch(API+path,{method:"POST",headers:{"content-type":"application/json",...auth()},body:JSON.stringify(data),cache:"no-store"});
    const result=await response.json().catch(()=>({error:"تعذر قراءة رد الخادم."}));
    if(!response.ok)throw new Error(result.error||"تعذر تنفيذ العملية. حاول مرة ثانية.");
    return result;
  }
  function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function feedback(id,message,success=false){
    const el=$(id);if(!el)return;el.textContent=message;el.classList.toggle("show",!!message);el.classList.toggle("success",!!success);
  }
  function showPanel(name,addHistory=true){
    const allowed=["overview","profile","addresses","favorites","preferences","support","security"];
    if(!allowed.includes(name))name="overview";
    document.querySelectorAll("[data-account-view]").forEach(el=>{
      const active=el.dataset.accountView===name;
      el.hidden=!active;
      if(active)el.setAttribute("aria-current","page");
      else el.removeAttribute("aria-current");
    });
    document.querySelectorAll("[data-account-panel]").forEach(el=>{
      const active=el.dataset.accountPanel===name;
      el.classList.toggle("active",active);
      if(active)el.setAttribute("aria-current","page");
      else el.removeAttribute("aria-current");
    });
    try{
      if(addHistory&&location.hash!=="#"+name)history.pushState({accountPanel:name},"","#"+name);
    }catch(_){}
    const activeView=document.querySelector('[data-account-view="'+name+'"]');
    if(activeView)activeView.focus({preventScroll:true});
    const dashboard=$("accountDashboard");
    if(dashboard)dashboard.scrollIntoView({behavior:"smooth",block:"start"});
  }
  window.addEventListener("popstate",()=>showPanel(location.hash.slice(1)||"overview",false));
  function readGuestFavorites(){
    try{const v=JSON.parse(localStorage.getItem("dolmaFavorites")||"[]");return Array.isArray(v)?v.filter(id=>Object.prototype.hasOwnProperty.call(products,id)).slice(0,30):[];}catch(_){return[];}
  }
  async function mergeGuestFavorites(){
    const ids=readGuestFavorites();if(!ids.length)return;
    for(const productId of ids){try{await api("/api/customer/favorites",{action:"add",productId});}catch(e){throw e;}}
    localStorage.removeItem("dolmaFavorites");
  }
  function renderOverview(){
    const name=state.customer?.name||"";
    $("account-title").textContent=name?"أهلاً بيك، "+name:"أهلاً بيك";
    $("dashboard-email").textContent=state.customer?.email||"اختار القسم اللي تريد تديره. كل قسم يفتح بصفحته الخاصة.";
    $("addressCount").textContent=state.addresses.length;
    $("favoriteCount").textContent=state.favorites.length;
  }
  function renderAddresses(){
    const list=$("addressesList");
    if(!state.addresses.length){list.innerHTML='<div class="empty-state"><strong>ما عندك عناوين محفوظة</strong>أضف عنوان البيت أو العمل حتى تختاره بسرعة من السلة.</div>';return;}
    list.innerHTML=state.addresses.map(a=>'<article class="address-card"><div class="address-main"><div class="address-label">'+escapeHtml(a.label)+(Number(a.isDefault)===1?'<span class="default-pill">افتراضي</span>':'')+'</div><p>'+escapeHtml(a.recipientName)+' · '+escapeHtml(a.phone)+'</p><p>'+escapeHtml(Number(a.areaFee)===5000?"الأقضية والنواحي":"مركز الديوانية")+' · '+escapeHtml(a.address)+'</p></div><div class="address-actions"><button type="button" data-address-edit="'+escapeHtml(a.id)+'">تعديل</button>'+(Number(a.isDefault)!==1?'<button type="button" data-address-default="'+escapeHtml(a.id)+'">تعيين افتراضي</button>':'')+'<button type="button" class="delete" data-address-delete="'+escapeHtml(a.id)+'">حذف</button></div></article>').join("");
  }
  function renderFavorites(){
    const list=$("favoritesList");
    if(!state.favorites.length){list.innerHTML='<div class="empty-state"><strong>مفضلتك فارغة حالياً</strong>من صفحة المنتجات اضغط «♡ حفظ بالمفضلة» على أي صنف يعجبك.</div>';return;}
    list.innerHTML=state.favorites.map(f=>{
      const id=f.productId,meta=products[id]||["صنف محفوظ","dolma"],group=meta[1];
      return '<article class="favorite-card"><div class="favorite-main"><span class="favorite-icon"><svg viewBox="0 0 24 24"><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"/></svg></span><span><strong>'+escapeHtml(meta[0])+'</strong><small>من الأصناف المفضلة</small></span></div><div class="favorite-actions"><a href="../#'+encodeURIComponent(group)+'">عرض الصنف</a><button type="button" data-favorite-remove="'+escapeHtml(id)+'">إزالة</button></div></article>';
    }).join("");
  }
  function renderPreferences(){
    $("preferenceAcidity").value=state.preferences.acidity||"normal";
    $("preferenceSpice").value=state.preferences.spice||"normal";
    $("preferenceAvoid").value=state.preferences.avoidIngredients||"";
    $("preferenceNotes").value=state.preferences.preparationNotes||"";
  }
  function renderAll(){renderOverview();renderAddresses();renderFavorites();renderPreferences();}
  async function loadDashboard(customer){
    state.customer=customer||{};
    document.body.classList.add("account-active");
    $("accountDashboard").classList.remove("hidden");
    $("accountDashboard").setAttribute("aria-busy","true");
    try{
      await mergeGuestFavorites();
      const data=await api("/api/customer/account",{});
      state.customer=data.customer||state.customer;
      state.addresses=Array.isArray(data.addresses)?data.addresses:[];
      state.favorites=Array.isArray(data.favorites)?data.favorites:[];
      state.preferences=data.preferences||state.preferences;
      renderAll();
      feedback("dashboardLoadFeedback","");
      const requested=location.hash.replace("#","");
      showPanel(["overview","profile","addresses","favorites","preferences","support","security"].includes(requested)?requested:"overview");
    }catch(error){
      feedback("dashboardLoadFeedback","تعذر تحميل بيانات الحساب: "+error.message);
    }finally{
      $("dashboardLoadFeedback").classList.remove("success");
      $("accountDashboard").removeAttribute("aria-busy");
    }
  }
  window.renderCustomerDashboard=loadDashboard;
  document.addEventListener("click",async event=>{
    const nav=event.target.closest("[data-account-panel]");if(nav){showPanel(nav.dataset.accountPanel);return;}
    const quick=event.target.closest("[data-open-panel]");if(quick){showPanel(quick.dataset.openPanel);if(quick.dataset.openPanel==="addresses")openAddressForm();return;}
    const edit=event.target.closest("[data-address-edit]");if(edit){const a=state.addresses.find(x=>x.id===edit.dataset.addressEdit);if(a)openAddressForm(a);return;}
    const makeDefault=event.target.closest("[data-address-default]");if(makeDefault){try{await api("/api/customer/addresses",{action:"default",id:makeDefault.dataset.addressDefault});await reloadBundle();}catch(e){alert(e.message);}return;}
    const remove=event.target.closest("[data-address-delete]");if(remove){if(!confirm("تحذف هذا العنوان؟"))return;try{await api("/api/customer/addresses",{action:"delete",id:remove.dataset.addressDelete});await reloadBundle();}catch(e){alert(e.message);}return;}
    const fav=event.target.closest("[data-favorite-remove]");if(fav){try{await api("/api/customer/favorites",{action:"remove",productId:fav.dataset.favoriteRemove});state.favorites=state.favorites.filter(x=>x.productId!==fav.dataset.favoriteRemove);renderFavorites();renderOverview();}catch(e){alert(e.message);}return;}
  });
  async function reloadBundle(){const data=await api("/api/customer/account",{});state.customer=data.customer||state.customer;state.addresses=data.addresses||[];state.favorites=data.favorites||[];state.preferences=data.preferences||state.preferences;renderAll();}
  function openAddressForm(address=null){
    const form=$("addressForm");form.classList.add("open");form.reset();
    $("addressId").value=address?.id||"";
    $("addressFormTitle").textContent=address?"تعديل العنوان":"إضافة عنوان جديد";
    $("addressLabel").value=address?.label||"";
    $("addressRecipient").value=address?.recipientName||state.customer?.name||"";
    $("addressPhone").value=address?.phone||state.customer?.phone||"";
    $("addressAreaFee").value=String(address?.areaFee||3000);
    $("addressText").value=address?.address||"";
    $("addressIsDefault").checked=address?Number(address.isDefault)===1:state.addresses.length===0;
    feedback("addressFeedback","");
    form.scrollIntoView({behavior:"smooth",block:"start"});
    $("addressLabel").focus({preventScroll:true});
  }
  $("addAddressButton").addEventListener("click",()=>openAddressForm());
  $("cancelAddressButton").addEventListener("click",()=>$("addressForm").classList.remove("open"));
  $("addressForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const button=$("addressForm").querySelector('[type="submit"]');button.disabled=true;
    try{
      await api("/api/customer/addresses",{action:"save",id:$("addressId").value,label:$("addressLabel").value,recipientName:$("addressRecipient").value,phone:$("addressPhone").value,areaFee:Number($("addressAreaFee").value),address:$("addressText").value,isDefault:$("addressIsDefault").checked});
      $("addressForm").classList.remove("open");await reloadBundle();showPanel("addresses");
      feedback("profileFeedback","تم حفظ العنوان.",true);
    }catch(e){feedback("addressFeedback",e.message);}
    finally{button.disabled=false;}
  });
  $("profileForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=$("profileForm").querySelector('[type="submit"]');button.disabled=true;
    try{
      const data=await api("/api/customer/profile",{action:"save",name:$("profileName").value,phone:$("profilePhone").value});
      state.customer=data.customer||state.customer;renderOverview();feedback("profileFeedback","تم حفظ بياناتك بنجاح.",true);
    }catch(e){feedback("profileFeedback",e.message);}
    finally{button.disabled=false;}
  });
  $("preferencesForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=$("preferencesForm").querySelector('[type="submit"]');button.disabled=true;
    try{
      const data=await api("/api/customer/preferences",{action:"save",acidity:$("preferenceAcidity").value,spice:$("preferenceSpice").value,avoidIngredients:$("preferenceAvoid").value,preparationNotes:$("preferenceNotes").value});
      state.preferences=data.preferences;feedback("preferencesFeedback","تم حفظ تفضيلاتك.",true);
    }catch(e){feedback("preferencesFeedback",e.message);}
    finally{button.disabled=false;}
  });
  $("accountLogoutButton").addEventListener("click",async()=>{
    const btn=$("accountLogoutButton");btn.disabled=true;
    try{await api("/api/auth/logout",{});}catch(_){}
    localStorage.removeItem("dolma_customer_token");localStorage.removeItem("dolma_customer");sessionStorage.removeItem("dolma_customer_token");
    location.reload();
  });
  $("requestDeleteCode").addEventListener("click",async()=>{
    const btn=$("requestDeleteCode");btn.disabled=true;
    try{const r=await api("/api/customer/delete-code",{});$("deleteAccountForm").classList.add("open");feedback("deleteFeedback",r.message||"تم إرسال الرمز.",true);$("deleteAccountCode").focus();}
    catch(e){alert(e.message);}
    finally{btn.disabled=false;}
  });
  $("cancelDelete").addEventListener("click",()=>{$("deleteAccountForm").classList.remove("open");$("deleteAccountCode").value="";feedback("deleteFeedback","");});
  $("deleteAccountForm").addEventListener("submit",async event=>{
    event.preventDefault();
    if(!confirm("هذا الإجراء نهائي ويحذف بيانات حسابك المحفوظة. متأكد تريد تكمل؟"))return;
    const btn=$("deleteAccountForm").querySelector('[type="submit"]');btn.disabled=true;
    try{
      const r=await api("/api/customer/delete-account",{code:$("deleteAccountCode").value.replace(/\D/g,"")});
      localStorage.removeItem("dolma_customer_token");localStorage.removeItem("dolma_customer");sessionStorage.removeItem("dolma_customer_token");localStorage.removeItem("dolmaFavorites");
      feedback("deleteFeedback",r.message||"تم حذف الحساب.",true);
      setTimeout(()=>location.reload(),900);
    }catch(e){feedback("deleteFeedback",e.message);}
    finally{btn.disabled=false;}
  });
  const profileName=$("profileName"),profilePhone=$("profilePhone"),profileEmail=$("profileEmail");
  const original=window.renderCustomerDashboard;
  window.renderCustomerDashboard=async customer=>{
    profileName.value=customer?.name||"";profilePhone.value=customer?.phone||"";profileEmail.value=customer?.email||"";
    await original(customer);
    profileName.value=state.customer?.name||"";profilePhone.value=state.customer?.phone||"";profileEmail.value=state.customer?.email||"";
    // A newly registered customer may not have supplied a mobile number yet.
    if(!profilePhone.value)showPanel("profile");
  };
})();
