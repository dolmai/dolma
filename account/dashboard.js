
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

  const favoriteProductDetails={"dolma-0":["نفر دولمة","5,000 دينار","https://ik.imagekit.io/fxkqibl4l/166E2ADD-DFE9-48A5-9821-0104CBDDE841.png","dolma","food"],"dolma-1":["كيلو دولمة","8,000 دينار","https://ik.imagekit.io/fxkqibl4l/AFB2A967-DB49-4FC4-A28C-3203D543427F.png","dolma","food"],"dolma-2":["جدر صغير","10,000 دينار","https://ik.imagekit.io/fxkqibl4l/8654454F-9E31-414B-AFDE-B4CE74F015CA.png","dolma","food"],"dolma-3":["جدر وسط","15,000 دينار","https://ik.imagekit.io/fxkqibl4l/BEF64745-0D87-49C4-9625-5C975570DB37.png","dolma","food"],"dolma-4":["جدر كبير – حجم عائلي","25,000 دينار","https://ik.imagekit.io/fxkqibl4l/3618024C-7FCB-46D7-B4F2-8B963C9B83BB.png","dolma","food"],"lahanah-0":["نفر لهانة","5,000 دينار","https://ik.imagekit.io/fxkqibl4l/BB951FD0-C89B-44DF-90A4-BBC16453C1E4.png","lahanah","food"],"lahanah-1":["كيلو لهانة","8,000 دينار","https://ik.imagekit.io/fxkqibl4l/9FA34AB8-B207-4160-8663-8F254F68F638.png","lahanah","food"],"lahanah-2":["جدر صغير لهانة","10,000 دينار","https://ik.imagekit.io/fxkqibl4l/1669F3BE-F9AD-4798-8EDC-A9498B58525F.png","lahanah","food"],"lahanah-3":["جدر وسط لهانة","15,000 دينار","https://ik.imagekit.io/fxkqibl4l/BC6480A6-F43E-4FA4-88A4-77E0C6AF8F7B.png","lahanah","food"],"lahanah-4":["جدر كبير لهانة – حجم عائلي","25,000 دينار","https://ik.imagekit.io/fxkqibl4l/03ECEE53-1C72-40C1-BC24-55476E84CD36.png","lahanah","food"],"grape-0":["بوكس 10 حبات","5,000 د.ع","https://ik.imagekit.io/fxkqibl4l/FEB516C4-DDC7-4990-8454-4385C5CDE2B6.png","grape","food"],"grape-1":["بوكس 15 حبة","8,000 د.ع","https://ik.imagekit.io/fxkqibl4l/E5FE94F7-8CFE-4C4A-94F9-1FCB06C97E3D.png","grape","food"],"grape-2":["بوكس 20 حبة","10,000 د.ع","https://ik.imagekit.io/fxkqibl4l/63A6A5B9-9A98-42D4-8EC0-BE448774D951.png","grape","food"],"grape-3":["بوكس 30 حبة","15,000 د.ع","https://ik.imagekit.io/fxkqibl4l/F02E3DC5-CA51-426F-9515-D8546A0AB7A1.png","grape","food"],"grape-4":["بوكس 40 حبة","20,000 د.ع","https://ik.imagekit.io/fxkqibl4l/936211A7-CD4D-4DC7-A8A3-7A61DCEDC48C.png","grape","food"],"grape-5":["بوكس 55 حبة","25,000 د.ع","https://ik.imagekit.io/fxkqibl4l/936211A7-CD4D-4DC7-A8A3-7A61DCEDC48C.png","grape","food"],"grape-6":["بوكس 100 حبة","55,000 د.ع","https://ik.imagekit.io/fxkqibl4l/89C49B83-2EDE-4E2C-BF40-6BE807F9499C.png","grape","food"],"pastries-0":["فطائر الدجاج","3,000 د.ع","","pastries","pastry"],"pastries-1":["فطائر الجبن","3,000 د.ع","","pastries","pastry"],"pastries-2":["لحم بعجين","3,000 د.ع","","pastries","pastry"],"pastries-3":["ميني بيتزا","3,000 د.ع","","pastries","pastry"],"pastries-4":["فطائر نوتيلا","3,500 د.ع","","pastries","pastry"],"basbousa-0":["بسبوسة بالقشطة – قالب","10,000 د.ع","","basbousa","dessert"],"basbousa-1":["طبق بسبوسة – حجم صغير","1,000 د.ع","","basbousa","dessert"],"cakes-0":["طبق كيك مقطع","3,500 د.ع","","cakes","dessert"],"cakes-1":["ميني كيك بركاني","4,000 د.ع","","cakes","dessert"],"cakes-2":["كيكة الدسباسيتو","5,000 د.ع","","cakes","dessert"],"cakes-3":["كيك شاي – قالب","7,000 د.ع","","cakes","dessert"],"cakes-4":["كيك اللوتس","13,000 د.ع","","cakes","dessert"],"cakes-5":["كيك بالنوتيلا","13,000 د.ع","","cakes","dessert"]};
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
    const allowed=["overview","profile","settings","favorites","preferences","support","security"];
    if(name==="addresses")name="settings";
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
    if(!state.favorites.length){list.innerHTML='<div class="empty-state"><strong>مفضلتك فارغة حالياً</strong>من المنتجات اضغط على القلب حتى تحفظ الصنف هنا.</div>';return;}
    list.innerHTML=state.favorites.map(f=>{
      const id=f.productId,meta=favoriteProductDetails[id]||[(products[id]||["صنف محفوظ","dolma"])[0],"السعر غير متوفر","","dolma","food"];
      const thumb=meta[2]?'<img class="favorite-thumb-image" src="'+escapeHtml(meta[2])+'" alt="'+escapeHtml(meta[0])+'" loading="lazy" decoding="async">':'<span class="favorite-thumb-fallback '+meta[4]+'" aria-hidden="true">'+(meta[4]==="dessert"?"🍰":meta[4]==="pastry"?"🥐":"🍃")+'</span>';
      return '<article class="favorite-card"><div class="favorite-card-main"><div class="favorite-thumb">'+thumb+'</div><div class="favorite-product-copy"><strong>'+escapeHtml(meta[0])+'</strong><span class="favorite-price">'+escapeHtml(meta[1])+'</span></div></div><button type="button" class="favorite-heart-remove" data-favorite-remove="'+escapeHtml(id)+'" aria-label="إزالة '+escapeHtml(meta[0])+' من المفضلة" title="إزالة من المفضلة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"/></svg></button></article>';
    }).join("");
  }
  function renderAvatarChoices(selected){
    const host=$("avatarChoices");if(!host)return;
    host.style.setProperty("--avatar-sprite",'url("./avatars-sprite.webp")');
    host.innerHTML=Array.from({length:20},(_,i)=>{
      const id="avatar-"+String(i+1).padStart(2,"0"),active=id===(selected||"avatar-01");
      const x=(i%5)*25,y=Math.floor(i/5)*(100/3);
      return '<button type="button" class="avatar-choice'+(active?" selected":"")+'" data-avatar-choice="'+id+'" aria-pressed="'+active+'" aria-label="الصورة الشخصية '+(i+1)+'"><span class="avatar-face" aria-hidden="true" style="background-position:'+x+'% '+y+'%"></span><span>'+(i+1)+'</span></button>';
    }).join("");
    $("profileAvatar").value=selected||"avatar-01";
  }
  function renderProfile(){$("profileName").value=state.customer?.name||"";const gender=state.customer?.gender||"";document.querySelectorAll('input[name="profileGender"]').forEach(el=>{el.checked=el.value===gender;});renderAvatarChoices(state.customer?.avatar_id||state.customer?.avatarId||"avatar-01");}
  function renderSettings(){$("settingsPhone").value=state.customer?.phone||"";$("newEmail").value=state.customer?.email||"";$("emailChangeVerifyForm").classList.add("hidden");$("emailChangeRequestForm").classList.remove("hidden");$("emailChangeCode").value="";}
  function renderPreferences(){
    $("preferenceAcidity").value=state.preferences.acidity||"normal";
    $("preferenceSpice").value=state.preferences.spice||"normal";
    $("preferenceAvoid").value=state.preferences.avoidIngredients||"";
    $("preferenceNotes").value=state.preferences.preparationNotes||"";
  }
  function renderAll(){renderOverview();renderProfile();renderSettings();renderAddresses();renderFavorites();renderPreferences();}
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
      showPanel(["overview","profile","settings","favorites","preferences","support","security"].includes(requested)?requested:"overview");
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
    const avatar=event.target.closest("[data-avatar-choice]");if(avatar){renderAvatarChoices(avatar.dataset.avatarChoice);return;}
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
      $("addressForm").classList.remove("open");await reloadBundle();showPanel("settings");
      feedback("settingsAddressFeedback","تم حفظ العنوان.",true);
    }catch(e){feedback("addressFeedback",e.message);}
    finally{button.disabled=false;}
  });
  $("profileForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=$("profileForm").querySelector('[type="submit"]');button.disabled=true;
    const gender=document.querySelector('input[name="profileGender"]:checked')?.value||"";
    try{const data=await api("/api/customer/profile",{action:"profile",name:$("profileName").value,gender,avatarId:$("profileAvatar").value});state.customer=data.customer||state.customer;renderOverview();feedback("profileFeedback","تم حفظ بيانات الحساب.",true);}
    catch(e){feedback("profileFeedback",e.message);}finally{button.disabled=false;}
  });
  $("phoneSettingsForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=$("phoneSettingsForm").querySelector('[type="submit"]');button.disabled=true;
    try{const data=await api("/api/customer/profile",{action:"phone",phone:$("settingsPhone").value});state.customer=data.customer||state.customer;feedback("phoneSettingsFeedback","تم حفظ رقم الهاتف.",true);}
    catch(e){feedback("phoneSettingsFeedback",e.message);}finally{button.disabled=false;}
  });
  $("emailChangeRequestForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=$("emailChangeRequestForm").querySelector('[type="submit"]');button.disabled=true;
    try{const data=await api("/api/customer/email-change/request",{email:$("newEmail").value});$("emailChangeRequestForm").classList.add("hidden");$("emailChangeVerifyForm").classList.remove("hidden");feedback("emailChangeFeedback",data.message||"أرسلنا رمز التحقق إلى البريد الجديد.",true);$("emailChangeCode").focus();}
    catch(e){feedback("emailChangeFeedback",e.message);}finally{button.disabled=false;}
  });
  $("emailChangeVerifyForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=$("emailChangeVerifyForm").querySelector('[type="submit"]');button.disabled=true;
    try{const data=await api("/api/customer/email-change/confirm",{code:$("emailChangeCode").value});state.customer=data.customer||{...state.customer,email:data.email};renderOverview();$("newEmail").value=data.email||state.customer.email;feedback("emailChangeFeedback","تم تأكيد البريد الجديد وحفظه.",true);$("emailChangeVerifyForm").classList.add("hidden");$("emailChangeRequestForm").classList.remove("hidden");$("emailChangeCode").value="";}
    catch(e){feedback("emailChangeFeedback",e.message);}finally{button.disabled=false;}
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
})();
