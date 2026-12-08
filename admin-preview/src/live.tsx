import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, AlertTriangle, Bell, Mail, CheckCircle2, ChevronLeft, Clock3, LayoutDashboard, LockKeyhole, LogOut, Search, ShieldCheck, UserRound, Users, X, Ban, RefreshCw, Menu, FileText, ShoppingBag, KeyRound, Package, Layers, Save } from 'lucide-react';
import './style.css';
import './live.css';
import Mailbox from './Mailbox';

type Customer = { id:string; full_name:string; email:string; phone:string|null; email_verified_at:string; created_at:string; access_status:'active'|'banned'|'restricted'; reason:string|null; last_login:number|null };
type Session = { id:string; customer_id:string; created_at:number; expires_at:number; revoked_at:number|null; full_name:string; email:string };
type Notification = { id:number; kind:string; title:string; body:string; target_type:string|null; target_id:string|null; read_at:number|null; created_at:number };
type Audit = { id:number; actor:string; action:string; target_type:string; target_id:string|null; metadata_json:string; created_at:number };
type Order = { id:string; status:string; customer_name:string|null; customer_phone:string|null; customer_address:string|null; area:string|null; lines_json:string; subtotal:number; delivery_fee:number; total:number; created_at:string; updated_at:string };
type Product = { product_id:string; name:string; detail:string; category:string; price:number; image_url:string; active:number; sort_order:number; updated_at:string };
type CategoryRecord = {id:string;label:string;title:string;description:string;image_url:string;image_alt:string;ingredients_json:string;active:number;sort_order:number;created_at:string;updated_at:string;product_count:number};
const isProductionAdmin = typeof window !== 'undefined' && (window.location.hostname === 'admin.dolma.cc' || window.location.hostname === 'dolma-admin.pages.dev' || window.location.hostname.endsWith('.dolma-admin.pages.dev'));
const PRODUCT_THUMBNAILS: Record<string,string> = {dolma:'https://ik.imagekit.io/fxkqibl4l/166E2ADD-DFE9-48A5-9821-0104CBDDE841.png',lahanah:'https://ik.imagekit.io/fxkqibl4l/BB951FD0-C89B-44DF-90A4-BBC16453C1E4.png',grape:'https://ik.imagekit.io/fxkqibl4l/FEB516C4-DDC7-4990-8454-4385C5CDE2B6.png',pastries:'https://ik.imagekit.io/fxkqibl4l/F0BAE711-6028-4661-8316-08A2A5C725A7.png',basbousa:'https://ik.imagekit.io/fxkqibl4l/EE7F65E7-CED1-490D-9269-3DFE8F96ADFB.png',cakes:'https://ik.imagekit.io/fxkqibl4l/CE4BF778-58F8-46A4-A006-15F36668AD29.png'};
type Verification = { id:string; destination:string; purpose:string; expires_at:number; attempts:number; consumed_at:number|null; created_at:number; status:string };
type AdminIdentity = { id:string; role:'owner'|'support'|'orders'; label:string };
type Dashboard = { customers:number; banned:number; activeSessions:number; unreadNotifications:number; orders:number; newOrders:number; activeProducts:number; active24h:number; active7d:number; active30d:number; source:string };
const fmt = (value:number|string|null) => {
  if (value === null || value === undefined || value === '') return '—';
  const date = new Date(typeof value === 'number' ? value * 1000 : value);
  if (Number.isNaN(date.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Baghdad',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: true,
  }).formatToParts(date);
  const part = (type:Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value ?? '';
  return `\u2066${part('year')}/${part('month')}/${part('day')} · ${part('hour')}:${part('minute')} ${part('dayPeriod')}\u2069`;
};
const orderLines = (raw:string) => { try { const value=JSON.parse(raw); return Array.isArray(value)?value.filter((line):line is string=>typeof line==='string').slice(0,6).join(' · '):'—'; } catch { return '—'; } };
async function api<T>(path:string, init:RequestInit = {}):Promise<T> {
  const response = await fetch(path, { ...init, credentials:'same-origin', headers:{ ...(init.body ? {'content-type':'application/json'} : {}), ...init.headers } });
  const contentType = response.headers.get('content-type') || '';
  const raw = await response.text();
  let data: any = null;
  if (contentType.toLowerCase().includes('application/json')) {
    try { data = JSON.parse(raw); } catch { /* handled below with response metadata */ }
  }
  if (!data || typeof data !== 'object') {
    const detail = raw.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 180);
    throw new Error(`استجابة غير صالحة من الخادم (HTTP ${response.status}, ${contentType || 'بدون Content-Type'})${detail ? ': ' + detail : ''}`);
  }
  if (!response.ok) {
    const stage = typeof data.stage === 'string' ? ` · مرحلة التشخيص: ${data.stage}` : '';
    const detail = typeof data.detail === 'string' ? ` · التفاصيل: ${data.detail}` : '';
    const errorName = typeof data.errorName === 'string' ? ` (${data.errorName})` : '';
    throw new Error((data.error || `فشل الطلب (HTTP ${response.status})`) + stage + errorName + detail);
  }
  return data as T;
}
function App(){
  const [authenticated,setAuthenticated]=useState(false);
  const [identity,setIdentity]=useState<AdminIdentity|null>(null);
  const [ownerCurrentPassword,setOwnerCurrentPassword]=useState('');
  const [ownerNewPassword,setOwnerNewPassword]=useState('');
  const [loginUsername,setLoginUsername]=useState('owner');
  const [checking,setChecking]=useState(true);
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [section,setSection]=useState<'overview'|'customers'|'orders'|'sessions'|'verification'|'notifications'|'audit'|'security'|'products'|'categories'|'mailbox'>('overview');
  const [dashboard,setDashboard]=useState<Dashboard|null>(null);
  const [customers,setCustomers]=useState<Customer[]>([]);
  const [sessions,setSessions]=useState<Session[]>([]);
  const [notifications,setNotifications]=useState<Notification[]>([]);
  const [audit,setAudit]=useState<Audit[]>([]);
  const [orders,setOrders]=useState<Order[]>([]);
  const [products,setProducts]=useState<Product[]>([]);
  const [categories,setCategories]=useState<CategoryRecord[]>([]);
  const [categoryDraft,setCategoryDraft]=useState('');
  const [categoryImageDraft,setCategoryImageDraft]=useState('');
  const [categoryImageEdits,setCategoryImageEdits]=useState<Record<string,string>>({});
  const [categoryEdits,setCategoryEdits]=useState<Record<string,{label:string;title:string;description:string;sort_order:string}>>({});
  const [productDraft,setProductDraft]=useState({name:'',detail:'',category:'',price:'',sort_order:'',image_url:''});
  const [editingProduct,setEditingProduct]=useState<string|null>(null);
  const [verifications,setVerifications]=useState<Verification[]>([]);
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState<Customer|null>(null);
  const [reason,setReason]=useState('مراجعة أمنية مطلوبة');
  const [confirm,setConfirm]=useState<'ban'|'unban'|null>(null);
  const [resendingOtpFor,setResendingOtpFor]=useState<string|null>(null);
  const [toast,setToast]=useState('');
  const [loading,setLoading]=useState(false);
  const [menu,setMenu]=useState(false);

  const notify=(s:string)=>{setToast(s); window.setTimeout(()=>setToast(''),3500)};
  // The current Pages API enforces owner-only access for every authenticated route.
  // Keep the UI gates aligned with that server-side policy.
  const owner = identity?.role === 'owner';
  const canCustomers = owner;
  const canOrders = owner;

  const load=async()=>{
    setLoading(true);
    try{
      const [d,c,n,a,s,o,v,p,k]=await Promise.all([
        api<Dashboard>('/api/dashboard'),
        canCustomers?api<{customers:Customer[]}>('/api/customers'):Promise.resolve({customers:[] as Customer[]}),
        owner?api<{notifications:Notification[]}>('/api/notifications'):Promise.resolve({notifications:[] as Notification[]}),
        owner?api<{audit:Audit[]}>('/api/audit'):Promise.resolve({audit:[] as Audit[]}),
        canCustomers?api<{sessions:Session[]}>('/api/sessions'):Promise.resolve({sessions:[] as Session[]}),
        canOrders?api<{orders:Order[]}>('/api/orders'):Promise.resolve({orders:[] as Order[]}),
        api<{verifications:Verification[]}>('/api/verification'),
        owner?api<{products:Product[]}>('/api/products'):Promise.resolve({products:[] as Product[]}),
        owner?api<{categories:CategoryRecord[]}>('/api/categories'):Promise.resolve({categories:[] as CategoryRecord[]})
      ]);
      setDashboard(d);setCustomers(c.customers);setNotifications(n.notifications);setAudit(a.audit);setSessions(s.sessions);setOrders(o.orders);setVerifications(v.verifications);setProducts(p.products);setCategories(k.categories);
      setSelected(old=>old ? c.customers.find(x=>x.id===old.id)||null : c.customers[0]||null);
    }catch(e){if(e instanceof Error && e.message==='Unauthorized')setAuthenticated(false);else notify(e instanceof Error?e.message:'تعذر تحميل البيانات');}
    finally{setLoading(false);}
  };
  useEffect(()=>{api<{user:AdminIdentity}>('/api/me').then(r=>{setIdentity(r.user);setAuthenticated(true)}).catch(()=>{setIdentity(null);setAuthenticated(false)}).finally(()=>setChecking(false));},[]);
  useEffect(()=>{if(authenticated)void load();},[authenticated,identity?.role]);
  const filtered=useMemo(()=>customers.filter(c=>[c.full_name,c.email,c.phone||'',c.id].some(v=>v.toLowerCase().includes(query.toLowerCase().trim()))),[customers,query]);

  const login=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);setError('');
    try{const result=await api<{user:AdminIdentity}>('/api/login',{method:'POST',body:JSON.stringify({username:loginUsername,password})});setPassword('');setIdentity(result.user);setAuthenticated(true);}
    catch(e){setError(e instanceof Error?e.message:'فشل تسجيل الدخول');}
    finally{setBusy(false);}
  };
  const logout=async()=>{try{await api('/api/logout',{method:'POST'});}finally{setAuthenticated(false);setIdentity(null);setDashboard(null);}};
  const actOnCustomer=async()=>{
    if(!selected||!confirm)return;
    setBusy(true);
    try{
      await api(`/api/customers/${encodeURIComponent(selected.id)}/${confirm}`,{method:'POST',body:JSON.stringify({reason})});
      notify(confirm==='ban'?'تم حظر الحساب وإنهاء جلساته النشطة':'تم رفع الحظر');
      setConfirm(null);await load();
    }catch(e){notify(e instanceof Error?e.message:'تعذر تنفيذ العملية');}
    finally{setBusy(false);}
  };
  const revoke=async(id:string)=>{
    try{await api(`/api/sessions/${encodeURIComponent(id)}/revoke`,{method:'POST'});notify('تم إنهاء الجلسة');await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر إنهاء الجلسة');}
  };

  const resendCustomerOtp=async(customer:Customer)=>{
    if(customer.access_status==='banned'){notify('الحساب محظور؛ ارفع الحظر بعد مراجعة السبب قبل إرسال رمز دخول جديد.');return;}
    if(!window.confirm('إرسال رمز تحقق جديد إلى البريد المسجل للزبون؟ لن يظهر الرمز داخل لوحة الإدارة.'))return;
    setResendingOtpFor(customer.id);
    try{
      const response=await fetch('https://dolma-customer-auth-dev.bblaock.workers.dev/api/auth/request-code',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email:customer.email,purpose:'login'})
      });
      const result=await response.json().catch(()=>({error:'استجابة غير صالحة من خدمة التحقق'}));
      if(!response.ok)throw new Error(typeof result.error==='string'?result.error:'تعذر إرسال رمز جديد');
      try{
        await api('/api/otp/resend-audit',{method:'POST',body:JSON.stringify({customerId:customer.id})});
      }catch{
        notify('تم إرسال الرمز إلى بريد الزبون، لكن تعذر تسجيل العملية في سجل الإدارة.');return;
      }
      notify('تم إرسال رمز جديد إلى بريد الزبون. خلي يراجع الوارد والرسائل غير المرغوب بها.');
      await load();
    }catch(e){notify(e instanceof Error?e.message:'تعذر إرسال رمز جديد');}
    finally{setResendingOtpFor(null);}
  };

  const changeOwnerPassword=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);
    try{await api('/api/password',{method:'POST',body:JSON.stringify({currentPassword:ownerCurrentPassword,newPassword:ownerNewPassword})});setOwnerCurrentPassword('');setOwnerNewPassword('');notify('تم تغيير كلمة مرور المالك وإغلاق الجلسات الأخرى');}
    catch(e){notify(e instanceof Error?e.message:'تعذر تغيير كلمة المرور');}
    finally{setBusy(false);}
  };

  const changeOrderStatus=async(order:Order,status:string)=>{
    setBusy(true);
    try{await api('/api/orders/'+encodeURIComponent(order.id)+'/status',{method:'POST',body:JSON.stringify({status})});notify('تم تحديث حالة الطلب');await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر تحديث الطلب');}
    finally{setBusy(false);}
  };

  const saveCategory=async(e:React.FormEvent)=>{
    e.preventDefault();
    const name=categoryDraft.trim();
    if(!name||name.length>80){notify('اكتب اسم القسم بحد أقصى 80 حرفاً');return;}
    setBusy(true);
    try{
      await api('/api/categories',{method:'POST',body:JSON.stringify({name,image_url:categoryImageDraft.trim()})});
      setCategoryDraft('');setCategoryImageDraft('');notify('تمت إضافة القسم إلى كتالوج المتجر');await load();
    }catch(e){notify(e instanceof Error?e.message:'تعذر إضافة القسم');}
    finally{setBusy(false);}
  };
  const saveCategoryRecord=async(item:CategoryRecord)=>{
    const draft=categoryEdits[item.id]||{label:item.label,title:item.title,description:item.description,sort_order:String(item.sort_order)};
    const label=draft.label.trim(),title=draft.title.trim(),description=draft.description.trim(),sort_order=Number(draft.sort_order);
    if(!label||label.length>80||title.length>120||description.length>300||!Number.isSafeInteger(sort_order)||sort_order<0||sort_order>100000){notify('تحقق من اسم القسم وعنوانه ووصفه وترتيبه');return;}
    setBusy(true);
    try{
      await api('/api/categories/'+encodeURIComponent(item.id),{method:'PATCH',body:JSON.stringify({label,title,description,sort_order})});
      notify('تم حفظ بيانات القسم وترتيبه');await load();
    }catch(e){notify(e instanceof Error?e.message:'تعذر تعديل القسم');}
    finally{setBusy(false);}
  };
  const toggleCategory=async(item:CategoryRecord)=>{
    const nextActive=item.active!==1;
    if(!nextActive&&!window.confirm('إيقاف هذا القسم سيخفيه ومنتجاته النشطة من المتجر. متأكد؟'))return;
    setBusy(true);
    try{
      await api('/api/categories/'+encodeURIComponent(item.id),{method:'PATCH',body:JSON.stringify({active:nextActive})});
      notify(nextActive?'تم تفعيل القسم':'تم إيقاف القسم وإخفاؤه من المتجر');await load();
    }catch(e){notify(e instanceof Error?e.message:'تعذر تغيير حالة القسم');}
    finally{setBusy(false);}
  };
  const saveCategoryImage=async(categoryId:string)=>{
    const image_url=(categoryImageEdits[categoryId]??categories.find(item=>item.id===categoryId)?.image_url??'').trim();
    if(!image_url){notify('أدخل رابط صورة ImageKit أولاً');return;}
    setBusy(true);
    try{await api(`/api/categories/${encodeURIComponent(categoryId)}/image`,{method:'PATCH',body:JSON.stringify({image_url})});notify('تم حفظ صورة القسم');await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر حفظ صورة القسم');}
    finally{setBusy(false);}
  };
  const resetProduct=()=>{setProductDraft({name:'',detail:'',category:'',price:'',sort_order:'',image_url:''});setEditingProduct(null);};
  const saveProduct=async(e:React.FormEvent)=>{
    e.preventDefault();
    const name=productDraft.name.trim();
    const category=productDraft.category.trim();
    const price=Number(productDraft.price);
    if(!name){notify('اكتب اسم المنتج');return;}
    if(productDraft.detail.trim().length>500){notify('تفاصيل المنتج يجب ألا تتجاوز 500 حرف');return;}
    if(!categories.some(item=>item.id===category&&item.active===1)){notify('اختر قسماً نشطاً من الإدارة');return;}
    if(!Number.isSafeInteger(price)||price<100||price>10000000){notify('السعر يجب أن يكون رقماً صحيحاً بين 100 و10,000,000 دينار');return;}
    setBusy(true);
    try{
      const image_url=productDraft.image_url.trim();
      if(image_url&&!/^https:\/\/ik\.imagekit\.io\/fxkqibl4l\/.+/.test(image_url)){notify('رابط الصورة لازم يكون HTTPS من ImageKit الخاص بالمتجر');return;}
      const sort_order=productDraft.sort_order.trim()?Number(productDraft.sort_order):undefined;
      if(sort_order!==undefined&&(!Number.isSafeInteger(sort_order)||sort_order<0||sort_order>100000)){notify('ترتيب المنتج غير صالح');return;}
      const payload={name,detail:productDraft.detail.trim(),category,price,image_url,sort_order};
      if(editingProduct) await api('/api/products/'+encodeURIComponent(editingProduct),{method:'PATCH',body:JSON.stringify(payload)});
      else await api('/api/products',{method:'POST',body:JSON.stringify(payload)});
      notify(editingProduct?'تم حفظ تعديلات المنتج':'تمت إضافة المنتج');resetProduct();await load();
    }catch(e){notify(e instanceof Error?e.message:'تعذر حفظ المنتج');}
    finally{setBusy(false);}
  };
  const editProduct=(p:Product)=>{setEditingProduct(p.product_id);setProductDraft({name:p.name,detail:p.detail||'',category:categories.some(item=>item.id===p.category&&item.active===1)?p.category:'',price:String(p.price),sort_order:String(p.sort_order),image_url:p.image_url||''});};
  const deleteProduct=async(p:Product)=>{
    if(!window.confirm('حذف المنتج "'+p.name+'" من '+(isProductionAdmin?'كتالوج المتجر':'كتالوج المعاينة')+'؟ لن تتأثر تفاصيل الطلبات السابقة المحفوظة.'))return;
    setBusy(true);
    try{
      await api('/api/products/'+encodeURIComponent(p.product_id),{method:'DELETE'});
      if(editingProduct===p.product_id)resetProduct();
      notify(isProductionAdmin?'تم حذف المنتج من كتالوج المتجر':'تم حذف المنتج من المعاينة');await load();
    }catch(e){notify(e instanceof Error?e.message:'تعذر حذف المنتج');}
    finally{setBusy(false);}
  };
  const toggleProduct=async(p:Product)=>{
    setBusy(true);
    try{await api('/api/products/'+encodeURIComponent(p.product_id),{method:'PATCH',body:JSON.stringify({active:!p.active})});notify(p.active?'تم إيقاف المنتج':'تم تفعيل المنتج');await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر تغيير حالة المنتج');}
    finally{setBusy(false);}
  };

  const markRead=async(id:number)=>{
    try{await api(`/api/notifications/${id}/read`,{method:'POST'});await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر تحديث الإشعار');}
  };
  if(checking)return <div className="live-loading" dir="rtl">جارٍ التحقق من جلسة الإدارة…</div>;
  if(!authenticated)return <div className="live-login-wrap" dir="rtl"><form className="live-login" onSubmit={login}>
    <div className="live-login-mark"><ShieldCheck size={28}/></div><div className="eyebrow">ست البيت · مركز الإدارة</div>
    <h1>تسجيل دخول المالك</h1><p>اتصال آمن بالخادم وقاعدة بيانات {isProductionAdmin?'المتجر الإنتاجية':'المعاينة المعزولة'}.</p>
    <label>اسم المستخدم<input autoComplete="username" value={loginUsername} onChange={e=>setLoginUsername(e.target.value)} required minLength={3} maxLength={40} placeholder="owner"/></label>
    <label>كلمة المرور<input autoComplete="current-password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={1} maxLength={256} placeholder="أدخل كلمة المرور"/></label>
    {error&&<div className="live-error"><AlertTriangle size={16}/>{error}</div>}
    <button className="primary-action live-submit" disabled={busy}>{busy?'جارٍ التحقق…':'دخول آمن'}</button>
    <small><LockKeyhole size={13}/> الجلسة مخزنة كـ HttpOnly Cookie ولا تصل إلى JavaScript</small>
  </form></div>;

  const nav=[['overview','نظرة عامة',LayoutDashboard],['customers','حسابات الزبائن',Users],['orders','الطلبات',ShoppingBag],['sessions','الجلسات والأجهزة',UserRound],['verification','التحقق وOTP',KeyRound],['notifications','الإشعارات',Bell],['mailbox','صندوق البريد',Mail],['audit','سجل العمليات',FileText],['security','إعدادات الأمان',LockKeyhole],['products','إدارة المنتجات',Package],['categories','إدارة الأقسام',Layers]] as const;
  const visibleNav=nav;
  return <div className="app-shell live-shell" dir="rtl">
    <aside className={'sidebar '+(menu?'open':'')}>
      <div className="brand"><div className="brand-mark"><ShieldCheck size={21}/></div><div><strong>ست البيت</strong><span>مركز الإدارة والتحكم</span></div><button className="close-side" onClick={()=>setMenu(false)}><X size={18}/></button></div>
      <div className="workspace"><div className="workspace-icon"><LockKeyhole size={17}/></div><div><b>مالك النظام</b><small>جلسة {identity?.label||'إدارة'} موثّقة</small></div></div>
      <nav>{visibleNav.map(([id,label,Icon])=><button key={id} onClick={()=>{setSection(id);setMenu(false)}} className={'nav-link '+(section===id?'active':'')}><Icon size={18}/><span>{label}</span>{id==='notifications'&&dashboard?.unreadNotifications? <em>{dashboard.unreadNotifications}</em>:null}</button>)}</nav>
      <div className="sidebar-bottom"><div className="secure-note"><div className="secure-icon"><ShieldCheck size={16}/></div><div><b>{isProductionAdmin?'إدارة الإنتاج':'معاينة معزولة'}</b><span>{isProductionAdmin?'بيانات المتجر الفعلية':'بيانات اختبار معزولة'}</span></div></div><div className="profile"><div className="avatar">م</div><div className="profile-copy"><b>{identity?.label||"الإدارة"}</b><span>جلسة خادم محمية</span></div></div></div>
    </aside>
    {menu&&<button className="scrim" onClick={()=>setMenu(false)} aria-label="إغلاق القائمة"/>}
    <main className="main-area">
      <header className="topbar"><div className="top-start"><button className="mobile-menu" onClick={()=>setMenu(true)}><Menu size={21}/></button><div className="crumb">لوحة الإدارة <span>/</span> <b>{visibleNav.find(x=>x[0]===section)?.[1]}</b></div></div><div className="top-actions"><div className="live-chip"><span/> متصل بقاعدة {isProductionAdmin?'المتجر':'المعاينة'}</div><button className="icon-btn" onClick={()=>setSection('notifications')}><Bell size={18}/>{dashboard?.unreadNotifications? <i/>:null}</button><button className="icon-btn" onClick={logout} title="تسجيل الخروج"><LogOut size={18}/></button></div></header>
      <div className="content">
        <div className="welcome-row"><div><div className="eyebrow"><Activity size={14}/> مركز تحكم فعلي · {isProductionAdmin?'الإنتاج':'المعاينة'}</div><h1>{nav.find(x=>x[0]===section)?.[1]}</h1><p>إدارة الحسابات والجلسات والإجراءات الإدارية من الخادم.</p></div><button className="secondary-action" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> تحديث البيانات</button></div>
        {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}<button onClick={()=>setToast('')}><X size={15}/></button></div>}
        {loading&&<div className="live-loading-inline">جارٍ تحديث البيانات…</div>}
        {section==='overview'&&<div className="page-stack">
          <div className="metric-strip">
            <div className="metric-card"><div className="metric-top">إجمالي الحسابات <span className="metric-icon blue"><Users size={18}/></span></div><strong>{dashboard?.customers??'—'}</strong><small>من قاعدة العملاء {isProductionAdmin?'الفعلية':'التجريبية'}</small></div>
            <div className="metric-card"><div className="metric-top">الحسابات المحظورة <span className="metric-icon amber"><Ban size={18}/></span></div><strong>{dashboard?.banned??'—'}</strong><small>حظر مسجل في قاعدة البيانات</small></div>
            <div className="metric-card"><div className="metric-top">الجلسات النشطة <span className="metric-icon green"><Activity size={18}/></span></div><strong>{dashboard?.activeSessions??'—'}</strong><small>جلسات غير منتهية وغير ملغاة</small></div>
            <div className="metric-card"><div className="metric-top">إشعارات غير مقروءة <span className="metric-icon purple"><Bell size={18}/></span></div><strong>{dashboard?.unreadNotifications??'—'}</strong><small>تنبيهات عمليات الإدارة</small></div>
          </div>
          <section className="panel page-panel"><div className="panel-head"><div><h2>حالة الاتصال</h2><p>مصدر البيانات وحالة الاتصال</p></div><span className="status good">متصل</span></div><div className="live-db-state"><ShieldCheck size={22}/><div><b>Cloudflare D1 · {isProductionAdmin?'dolma-customer-auth-dev + dolma-orders':'قواعد المعاينة المعزولة'}</b><span>{isProductionAdmin?'بيانات الإدارة والعملاء والكتالوج والطلبات مرتبطة بقواعد الإنتاج.':'قاعدة المعاينة منفصلة عن قاعدة العملاء الإنتاجية.'}</span></div></div></section>
          <section className="panel page-panel"><div className="panel-head"><div><h2>آخر العمليات الإدارية</h2><p>أحدث الأحداث المسجلة من الخادم</p></div><button className="text-link" onClick={()=>setSection('audit')}>عرض السجل <ChevronLeft size={14}/></button></div>{audit.slice(0,5).map(a=><div className="live-list-row" key={a.id}><div><b>{a.action}</b><small>{a.target_type} · {a.target_id||'—'}</small></div><time>{fmt(a.created_at)}</time></div>)}{audit.length===0&&<div className="empty-inline">لا توجد عمليات مسجلة بعد.</div>}</section>
        </div>}
        {section==='customers'&&<section className="panel page-panel">
          <div className="panel-head"><div><h2>حسابات الزبائن</h2><p>سجلات قاعدة بيانات العملاء</p></div><span className="count-pill">{customers.length} حساب</span></div>
          <div className="customer-toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="بحث بالاسم أو البريد أو الهاتف أو المعرّف"/></div></div>
          <div className="customer-layout"><div className="customer-table-wrap mobile-card-table-wrap"><table className="data-table mobile-card-table customer-data-table"><thead><tr><th>الحساب</th><th>تاريخ التسجيل</th><th>الحالة</th></tr></thead><tbody>{filtered.map(c=><tr key={c.id} onClick={()=>setSelected(c)} className={selected?.id===c.id?'selected-row':''}>
              <td data-label="الحساب"><div className="person-cell"><div className="mini-avatar">{c.full_name.slice(0,1)}</div><div><b>{c.full_name}</b><small>{c.email}</small></div></div></td>
              <td data-label="تاريخ التسجيل">{fmt(c.created_at)}</td>
              <td data-label="الحالة"><span className={'status '+(c.access_status==='banned'?'danger':c.access_status==='restricted'?'warning':'good')}>{c.access_status==='banned'?'محظور':c.access_status==='restricted'?'مقيّد':'نشط'}</span></td>
              {selected?.id===c.id&&<td colSpan={3} className="mobile-customer-actions-cell"><div className="mobile-customer-detail">
                <div className="detail-contact"><div><span>{c.email}</span></div><div><span>{c.phone||'لا يوجد هاتف'}</span></div><div><span>{c.email_verified_at?'البريد موثّق':'غير موثّق'}</span></div></div>
                <div className="detail-note"><Clock3 size={14}/> آخر دخول: {fmt(c.last_login)}</div>
                {c.reason&&<div className="detail-note"><AlertTriangle size={14}/>{c.reason}</div>}
                <div className="detail-actions">
                  <button className="primary-action" disabled={resendingOtpFor===c.id||c.access_status==='banned'} onClick={e=>{e.stopPropagation();void resendCustomerOtp(c);}}><KeyRound size={14}/>{resendingOtpFor===c.id?'جارٍ إرسال الرمز…':'إرسال رمز تحقق جديد'}</button>
                  <button className="secondary-action" onClick={e=>{e.stopPropagation();setConfirm(c.access_status==='banned'?'unban':'ban');}}><Ban size={14}/>{c.access_status==='banned'?'رفع الحظر':'حظر الحساب'}</button>
                </div>
              </div></td>}
            </tr>)}</tbody></table>{filtered.length===0&&<div className="empty-inline">{isProductionAdmin?'لا توجد حسابات زبائن مسجلة حتى الآن.':'لا توجد حسابات في قاعدة المعاينة.'}</div>}</div>
          {selected&&<div className="customer-detail desktop-customer-detail"><div className="detail-top"><div className="detail-avatar">{selected.full_name.slice(0,1)}</div><div><b>{selected.full_name}</b><small>{selected.id}</small></div></div><div className="detail-contact"><div><span>{selected.email}</span></div><div><span>{selected.phone||'لا يوجد هاتف'}</span></div><div><span>{selected.email_verified_at?'البريد موثّق':'غير موثّق'}</span></div></div><div className="detail-note"><Clock3 size={14}/> آخر دخول: {fmt(selected.last_login)}</div>{selected.reason&&<div className="detail-note"><AlertTriangle size={14}/>{selected.reason}</div>}<div className="detail-actions"><button className="primary-action" disabled={resendingOtpFor===selected.id||selected.access_status==='banned'} onClick={()=>void resendCustomerOtp(selected)}><KeyRound size={14}/>{resendingOtpFor===selected.id?'جارٍ إرسال الرمز…':'إرسال رمز تحقق جديد'}</button><button className="secondary-action" onClick={()=>setConfirm(selected.access_status==='banned'?'unban':'ban')}><Ban size={14}/>{selected.access_status==='banned'?'رفع الحظر':'حظر الحساب'}</button></div></div>}
          </div>
        </section>}
        {section==='sessions'&&<section className="panel page-panel"><div className="panel-head"><div><h2>الجلسات والأجهزة</h2><p>جلسات العملاء المسجلة في {isProductionAdmin?'قاعدة الإنتاج':'قاعدة المعاينة'}</p></div><span className="count-pill">{sessions.length} جلسة</span></div>{sessions.map(s=><div className="live-list-row" key={s.id}><div><b>{s.full_name} · {s.email}</b><small>بدأت: {fmt(s.created_at)} · تنتهي: {fmt(s.expires_at)}</small></div>{s.revoked_at?<span className="status danger">ملغاة</span>:identity?.role==='owner'?<button className="danger-link" onClick={()=>void revoke(s.id)}><LogOut size={14}/> إنهاء الجلسة</button>:<span className="status good">نشطة</span>}</div>)}{sessions.length===0&&<div className="empty-inline">لا توجد جلسات زبائن في قاعدة {isProductionAdmin?'الإنتاج':'المعاينة'}.</div>}</section>}

        {section==='orders'&&<section className="panel page-panel"><div className="panel-head"><div><h2>إدارة الطلبات</h2><p>طلبات {isProductionAdmin?'المتجر الفعلية':'بيئة الاختبار'} · تحديث الحالة محفوظ في قاعدة البيانات</p></div><span className="count-pill">{orders.length} طلب</span></div><div className="table-scroll mobile-card-table-wrap orders-table-scroll"><table className="data-table mobile-card-table orders-table"><thead><tr><th>رقم الطلب والزبون</th><th>التفاصيل</th><th>الإجمالي</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td data-label="الطلب والزبون"><b>{o.id}</b><small>{o.customer_name||'—'} · {o.customer_phone||'—'}</small></td><td data-label="التفاصيل"><small>{o.area||'—'} · {o.customer_address||'—'}</small><small>{orderLines(o.lines_json)}</small></td><td data-label="الإجمالي">{Number(o.total||0).toLocaleString('en-US')} د.ع</td><td data-label="الحالة"><span className={'status '+(o.status==='rejected'?'danger':o.status==='delivered'?'good':'warning')}>{({new:'جديد',accepted:'مقبول',rejected:'مرفوض',preparing:'قيد التحضير',ready:'جاهز',delivered:'تم التوصيل'} as Record<string,string>)[o.status]||o.status}</span></td><td data-label="الإجراء">{o.status==='new'?<><button className="table-action" onClick={()=>void changeOrderStatus(o,'accepted')}>قبول</button><button className="danger-link" onClick={()=>void changeOrderStatus(o,'rejected')}>رفض</button></>:o.status==='accepted'?<button className="table-action" onClick={()=>void changeOrderStatus(o,'preparing')}>بدء التحضير</button>:o.status==='preparing'?<button className="table-action" onClick={()=>void changeOrderStatus(o,'ready')}>جاهز</button>:o.status==='ready'?<button className="table-action" onClick={()=>void changeOrderStatus(o,'delivered')}>تم التوصيل</button>:<span className="muted-text">مكتمل</span>}</td></tr>)}</tbody></table></div>{orders.length===0&&<div className="empty-inline">{isProductionAdmin?'لا توجد طلبات مسجلة حالياً.':'لا توجد طلبات تجريبية حالياً.'}</div>}</section>}
        {section==='categories'&&<section className="panel page-panel">
          <div className="panel-head"><div><h2>إدارة الأقسام</h2><p>الأقسام تُحفظ في نفس قاعدة D1 التي تحفظ المنتجات، ويقرأها المتجر مباشرة</p></div><span className="count-pill">{categories.length} قسم</span></div>
          <form className="staff-create product-editor" onSubmit={saveCategory}>
            <div className="product-editor-heading"><h3>إضافة قسم جديد</h3><p>اكتب اسم القسم فقط؛ المعرّف والترتيب يتولدان تلقائياً ويأتي القسم بعد آخر قسم محفوظ.</p></div>
            <label>اسم القسم<input value={categoryDraft} onChange={e=>setCategoryDraft(e.target.value)} required maxLength={80} placeholder="اسم القسم المعتمد"/></label>
            <label>رابط صورة القسم من ImageKit<input type="url" inputMode="url" dir="ltr" value={categoryImageDraft} onChange={e=>setCategoryImageDraft(e.target.value)} placeholder="https://ik.imagekit.io/fxkqibl4l/..." /></label>
            <div className="product-link-hint">ارفع صورة PNG بخلفية شفافة على ImageKit، ثم الصق رابطها هنا. تُحفظ الصورة مع القسم في قاعدة بيانات المتجر نفسها.</div>
            <div className="product-form-actions"><button className="secondary-action" disabled={busy}><Save size={14}/>{busy?'جارٍ الحفظ…':'إضافة القسم'}</button></div>
          </form>
          <div className="table-scroll category-table-scroll"><table className="data-table category-table"><thead><tr><th>القسم وبياناته</th><th>ترتيبه</th><th>عدد المنتجات</th><th>الحالة والإجراءات</th></tr></thead><tbody>{[...categories].sort((a,b)=>a.sort_order-b.sort_order).map(item=><tr key={item.id}>
            <td className="category-fields-cell">
              <b>{item.label}</b><small>{item.id}</small>
              <div className="category-fields">
                <label>اسم القسم<input type="text" value={categoryEdits[item.id]?.label??item.label} onChange={e=>setCategoryEdits(old=>({...old,[item.id]:{label:e.target.value,title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,sort_order:old[item.id]?.sort_order??String(item.sort_order)}}))}/></label>
                <label>عنوان القسم<input type="text" value={categoryEdits[item.id]?.title??item.title} onChange={e=>setCategoryEdits(old=>({...old,[item.id]:{label:old[item.id]?.label??item.label,title:e.target.value,description:old[item.id]?.description??item.description,sort_order:old[item.id]?.sort_order??String(item.sort_order)}}))}/></label>
                <label>وصف القسم<input type="text" value={categoryEdits[item.id]?.description??item.description} onChange={e=>setCategoryEdits(old=>({...old,[item.id]:{label:old[item.id]?.label??item.label,title:old[item.id]?.title??item.title,description:e.target.value,sort_order:old[item.id]?.sort_order??String(item.sort_order)}}))}/></label>
                <label>رابط صورة ImageKit<input type="url" inputMode="url" dir="ltr" value={categoryImageEdits[item.id]??item.image_url??''} onChange={e=>setCategoryImageEdits(old=>({...old,[item.id]:e.target.value}))} placeholder="https://ik.imagekit.io/fxkqibl4l/..."/></label>
              </div>
            </td>
            <td data-label="الترتيب"><input className="category-image-url category-sort-input" type="number" min="0" max="100000" step="1" value={categoryEdits[item.id]?.sort_order??String(item.sort_order)} onChange={e=>setCategoryEdits(old=>({...old,[item.id]:{label:old[item.id]?.label??item.label,title:old[item.id]?.title??item.title,description:old[item.id]?.description??item.description,sort_order:e.target.value}}))} aria-label={'ترتيب '+item.label}/></td>
            <td data-label="عدد المنتجات">{item.product_count}</td>
            <td className="category-actions-cell" data-label="الحالة والإجراءات">
              <span className={'status '+(item.active?'good':'neutral')}>{item.active?'نشط':'متوقف'}</span>
              <div className="product-form-actions category-actions"><button type="button" className="table-action" disabled={busy} onClick={()=>void saveCategoryRecord(item)}>حفظ الاسم والترتيب</button><button type="button" className="table-action" disabled={busy} onClick={()=>void saveCategoryImage(item.id)}>حفظ الصورة</button><button type="button" className="danger-link" disabled={busy} onClick={()=>void toggleCategory(item)}>{item.active?'إيقاف القسم':'تفعيل القسم'}</button></div>
            </td>
          </tr>)}</tbody></table></div>
          {categories.length===0&&<div className="empty-inline">لا توجد أقسام محفوظة في قاعدة البيانات.</div>}
        </section>}
        {section==='products'&&<section className="panel page-panel">
          <div className="panel-head"><div><h2>إدارة المنتجات</h2><p>التعديلات تُحفظ في قاعدة منتجات {isProductionAdmin?'المتجر':'المعاينة'}</p></div><span className="count-pill">{products.length} منتج</span></div>
          <form className="staff-create product-editor" onSubmit={saveProduct}>
            <div className="product-editor-heading"><h3>{editingProduct?'تعديل المنتج':'إضافة منتج جديد'}</h3><p>اكتب الاسم، اختار القسم، واكتب السعر فقط. رابط الصنف وترتيبه يتولدان تلقائياً.</p></div>
            <label>اسم المنتج<input value={productDraft.name} onChange={e=>setProductDraft(v=>({...v,name:e.target.value}))} required maxLength={100} placeholder="مثال: دولمة كبيرة"/></label>
            <label>تفاصيل المنتج / المكونات<textarea value={productDraft.detail} onChange={e=>setProductDraft(v=>({...v,detail:e.target.value}))} maxLength={500} rows={3} placeholder="اكتب المكونات أو تفاصيل المنتج"/></label>
            <label>القسم الرئيسي<select value={productDraft.category} onChange={e=>setProductDraft(v=>({...v,category:e.target.value}))} required><option value="">اختار القسم</option>{categories.filter(item=>item.active===1).map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
            <label>رابط صورة المنتج (ImageKit)<input type="url" inputMode="url" dir="ltr" value={productDraft.image_url} onChange={e=>setProductDraft(v=>({...v,image_url:e.target.value}))} placeholder="https://ik.imagekit.io/fxkqibl4l/..."/></label>
            {productDraft.image_url&&<div className="product-image-preview"><img src={productDraft.image_url} alt="معاينة صورة المنتج" loading="lazy"/><span>معاينة صورة المنتج</span></div>}
            <label className="product-price-field">ترتيب المنتج (اختياري)<input type="number" min="0" max="100000" step="1" value={productDraft.sort_order} onChange={e=>setProductDraft(v=>({...v,sort_order:e.target.value}))} placeholder="يُحدد تلقائياً عند الإضافة"/></label>
            <label className="product-price-field">السعر<input type="number" inputMode="numeric" min="100" max="10000000" step="1" value={productDraft.price} onChange={e=>setProductDraft(v=>({...v,price:e.target.value}))} required placeholder="مثال: 5000"/><span>د.ع</span></label>
            <div className="product-link-hint">الرابط والثمنيل وترتيب العرض يتحددون تلقائياً حسب الاسم والقسم.</div>
            <div className="product-form-actions"><button className="secondary-action" disabled={busy}><Save size={14}/>{busy?'جارٍ الحفظ…':editingProduct?'حفظ التعديلات':'إضافة المنتج'}</button>{editingProduct&&<button type="button" className="text-link" disabled={busy} onClick={resetProduct}>إلغاء التعديل</button>}</div>
          </form>
          <div className="table-scroll product-table-scroll"><table className="data-table product-table"><thead><tr><th>المنتج</th><th>القسم</th><th>السعر</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{products.map(p=><tr key={p.product_id}><td><button type="button" className="product-row-cell product-edit-trigger" onClick={()=>editProduct(p)} aria-label={'تعديل '+p.name}><img className="product-row-thumb" src={p.image_url||PRODUCT_THUMBNAILS[p.category]||PRODUCT_THUMBNAILS.dolma} alt="" loading="lazy"/><span><b>{p.name}</b><small>{p.product_id} · {p.detail||'بلا تفاصيل'}</small></span></button></td><td data-label="القسم">{categories.find(item=>item.id===p.category)?.label||'قسم غير مربوط'}</td><td data-label="السعر">{Number(p.price).toLocaleString('en-US')} د.ع</td><td data-label="الحالة"><span className={'status '+(p.active?'good':'neutral')}>{p.active?'نشط':'متوقف'}</span></td><td data-label="الإجراءات"><button className="table-action" onClick={()=>editProduct(p)}>تعديل</button><button className="danger-link" disabled={busy} onClick={()=>void toggleProduct(p)}>{p.active?'إيقاف':'تفعيل'}</button><button className="danger-link" disabled={busy} onClick={()=>void deleteProduct(p)}>حذف</button></td></tr>)}</tbody></table></div>
          {products.length===0&&<div className="empty-inline">لا توجد منتجات في قاعدة {isProductionAdmin?'المتجر':'المعاينة'}.</div>}
        </section>}
        {section==='verification'&&<section className="panel page-panel"><div className="panel-head"><div><h2>سجل التحقق وOTP</h2><p>عرض بيانات التحقق المقنّعة فقط؛ لا يتم عرض الرمز أو بصمته</p></div><span className="safe-pill"><LockKeyhole size={13}/> OTP مخفي</span></div><div className="table-scroll mobile-card-table-wrap verification-table-scroll"><table className="data-table mobile-card-table verification-table"><thead><tr><th>الوجهة</th><th>الغرض</th><th>المحاولات</th><th>الوقت</th><th>الحالة</th></tr></thead><tbody>{verifications.map(v=><tr key={v.id}><td data-label="الوجهة">{v.destination}</td><td data-label="الغرض">{v.purpose==='signup'?'إنشاء حساب':'تسجيل دخول'}</td><td data-label="المحاولات">{v.attempts}/5</td><td data-label="الوقت">{fmt(v.created_at)}</td><td data-label="الحالة"><span className={'status '+(v.status==='consumed'?'good':v.status==='expired'?'neutral':'warning')}>{v.status==='consumed'?'مستخدم':v.status==='expired'?'منتهي':'بانتظار التحقق'}</span></td></tr>)}</tbody></table></div>{verifications.length===0&&<div className="empty-inline">لا توجد سجلات OTP في قاعدة {isProductionAdmin?'العملاء':'المعاينة'}.</div>}</section>}

        {section==='mailbox'&&<Mailbox/>}

        {section==='security'&&<section className="panel page-panel"><div className="panel-head"><div><h2>إعدادات الأمان</h2><p>إدارة كلمة مرور حساب المالك الوحيد</p></div><span className="safe-pill"><LockKeyhole size={13}/> مالك واحد</span></div><form className="staff-create" onSubmit={changeOwnerPassword}><h3>تغيير كلمة مرور المالك</h3><label>كلمة المرور الحالية<input type="password" value={ownerCurrentPassword} onChange={e=>setOwnerCurrentPassword(e.target.value)} required autoComplete="current-password"/></label><label>كلمة المرور الجديدة<input type="password" value={ownerNewPassword} onChange={e=>setOwnerNewPassword(e.target.value)} minLength={14} maxLength={128} required autoComplete="new-password" placeholder="14 خانة على الأقل"/></label><button className="secondary-action" disabled={busy}>تحديث كلمة المرور</button></form></section>}

        {section==='notifications'&&<section className="panel page-panel"><div className="panel-head"><div><h2>إشعارات الإدارة</h2><p>تنبيهات محفوظة في قاعدة البيانات وتُنشأ عند العمليات الحساسة</p></div><span className="count-pill">{notifications.filter(n=>!n.read_at).length} غير مقروء</span></div>{notifications.map(n=><div className="live-list-row" key={n.id}><div><b>{n.title}</b><small>{n.body} · {fmt(n.created_at)}</small></div>{n.read_at?<span className="status neutral">مقروء</span>:<button className="table-action" onClick={()=>void markRead(n.id)}>تحديد كمقروء</button>}</div>)}{notifications.length===0&&<div className="empty-inline">لا توجد إشعارات بعد. ستظهر هنا بعد أول عملية إدارية.</div>}</section>}
        {section==='audit'&&<section className="panel page-panel"><div className="panel-head"><div><h2>سجل العمليات الإدارية</h2><p>سجل محفوظ بالخادم وليس بحالة المتصفح</p></div><span className="safe-pill"><ShieldCheck size={13}/> Audit log</span></div><div className="table-scroll mobile-card-table-wrap audit-table-scroll"><table className="data-table mobile-card-table audit-table"><thead><tr><th>العملية</th><th>الهدف</th><th>التوقيت</th></tr></thead><tbody>{audit.map(a=><tr key={a.id}><td data-label="العملية"><b>{a.action}</b></td><td data-label="الهدف">{a.target_type} · {a.target_id||'—'}</td><td data-label="التوقيت">{fmt(a.created_at)}</td></tr>)}</tbody></table></div>{audit.length===0&&<div className="empty-inline">لا توجد عمليات مسجلة بعد.</div>}</section>}
        <footer><span>ست البيت © 2026</span><span>{isProductionAdmin?'لوحة الإدارة الإنتاجية · جلسة خادم محمية':'بيئة اختبار معزولة · لا بيانات عملاء إنتاجية'}</span></footer>
      </div>
    </main>
    {confirm&&selected&&<div className="modal-overlay"><div className="confirm-modal"><button className="modal-close" onClick={()=>setConfirm(null)}><X size={18}/></button><div className="modal-icon"><Ban size={22}/></div><h2>{confirm==='ban'?'تأكيد حظر الحساب':'تأكيد رفع الحظر'}</h2><p>{confirm==='ban'?'سيتم تسجيل الحظر في قاعدة '+(isProductionAdmin?'الإنتاج':'المعاينة')+' وإنهاء جلسات الحساب الحالية.':'سيتم إزالة حالة الحظر من قاعدة '+(isProductionAdmin?'الإنتاج':'المعاينة')+'.'}</p>{confirm==='ban'&&<label className="reason-field">سبب الحظر<input value={reason} onChange={e=>setReason(e.target.value)} minLength={5} maxLength={300}/></label>}{!isProductionAdmin&&<div className="modal-note"><AlertTriangle size={15}/> لا توجد سجلات زبائن إنتاجية متصلة بهذه البيئة.</div>}<div className="modal-actions"><button className="secondary-action" onClick={()=>setConfirm(null)}>إلغاء</button><button className="primary-action" disabled={busy} onClick={()=>void actOnCustomer()}>{busy?'جارٍ التنفيذ…':'تأكيد العملية'}</button></div></div></div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
