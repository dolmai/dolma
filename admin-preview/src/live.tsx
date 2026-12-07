import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, AlertTriangle, Bell, CheckCircle2, ChevronLeft, Clock3, LayoutDashboard, LockKeyhole, LogOut, Search, ShieldCheck, UserRound, Users, X, Ban, RefreshCw, Menu, FileText, ShoppingBag, KeyRound } from 'lucide-react';
import './style.css';
import './live.css';

type Customer = { id:string; full_name:string; email:string; phone:string|null; email_verified_at:string; created_at:string; access_status:'active'|'banned'|'restricted'; reason:string|null; last_login:number|null };
type Session = { id:string; customer_id:string; created_at:number; expires_at:number; revoked_at:number|null; full_name:string; email:string };
type Notification = { id:number; kind:string; title:string; body:string; target_type:string|null; target_id:string|null; read_at:number|null; created_at:number };
type Audit = { id:number; actor:string; action:string; target_type:string; target_id:string|null; metadata_json:string; created_at:number };
type Order = { id:string; status:string; customer_name:string|null; customer_phone:string|null; customer_address:string|null; area:string|null; lines_json:string; subtotal:number; delivery_fee:number; total:number; created_at:string; updated_at:string };
type Verification = { id:string; destination:string; purpose:string; expires_at:number; attempts:number; consumed_at:number|null; created_at:number; status:string };
type AdminUser = { id:string; username:string; display_name:string; role:'support'|'orders'; enabled:number; created_at:number; last_login:number|null };
type AdminIdentity = { id:string; role:'owner'|'support'|'orders'; label:string };
type Dashboard = { customers:number; banned:number; activeSessions:number; unreadNotifications:number; orders:number; newOrders:number; activeProducts:number; active24h:number; active7d:number; active30d:number; source:string };
const fmt = (value:number|string|null) => value ? new Date(typeof value === 'number' ? value*1000 : value).toLocaleString('ar-IQ') : '—';
const orderLines = (raw:string) => { try { const value=JSON.parse(raw); return Array.isArray(value)?value.filter((line):line is string=>typeof line==='string').slice(0,6).join(' · '):'—'; } catch { return '—'; } };
async function api<T>(path:string, init:RequestInit = {}):Promise<T> {
  const response = await fetch(path, { ...init, credentials:'same-origin', headers:{ ...(init.body ? {'content-type':'application/json'} : {}), ...init.headers } });
  const data = await response.json().catch(()=>({error:'تعذر قراءة استجابة الخادم'}));
  if (!response.ok) throw new Error(data.error || 'حدث خطأ غير متوقع');
  return data as T;
}
function App(){
  const [authenticated,setAuthenticated]=useState(false);
  const [identity,setIdentity]=useState<AdminIdentity|null>(null);
  const [staff,setStaff]=useState<AdminUser[]>([]);
  const [staffName,setStaffName]=useState('');
  const [staffUsername,setStaffUsername]=useState('');
  const [staffPassword,setStaffPassword]=useState('');
  const [ownerCurrentPassword,setOwnerCurrentPassword]=useState('');
  const [ownerNewPassword,setOwnerNewPassword]=useState('');
  const [staffRole,setStaffRole]=useState<'support'|'orders'>('support');
  const [loginUsername,setLoginUsername]=useState('owner');
  const [checking,setChecking]=useState(true);
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [section,setSection]=useState<'overview'|'customers'|'orders'|'sessions'|'verification'|'notifications'|'audit'|'staff'>('overview');
  const [dashboard,setDashboard]=useState<Dashboard|null>(null);
  const [customers,setCustomers]=useState<Customer[]>([]);
  const [sessions,setSessions]=useState<Session[]>([]);
  const [notifications,setNotifications]=useState<Notification[]>([]);
  const [audit,setAudit]=useState<Audit[]>([]);
  const [orders,setOrders]=useState<Order[]>([]);
  const [verifications,setVerifications]=useState<Verification[]>([]);
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState<Customer|null>(null);
  const [reason,setReason]=useState('مراجعة أمنية مطلوبة');
  const [confirm,setConfirm]=useState<'ban'|'unban'|null>(null);
  const [toast,setToast]=useState('');
  const [loading,setLoading]=useState(false);
  const [menu,setMenu]=useState(false);

  const notify=(s:string)=>{setToast(s); window.setTimeout(()=>setToast(''),3500)};
  const load=async()=>{
    setLoading(true);
    try{
      const role=identity?.role||'owner';
      const owner=role==='owner', support=role==='support', canCustomers=owner||support, canOrders=owner||support||role==='orders';
      const [d,c,n,a,s,o,v,st]=await Promise.all([
        api<Dashboard>('/api/dashboard'),
        canCustomers?api<{customers:Customer[]}>('/api/customers'):Promise.resolve({customers:[] as Customer[]}),
        owner?api<{notifications:Notification[]}>('/api/notifications'):Promise.resolve({notifications:[] as Notification[]}),
        owner?api<{audit:Audit[]}>('/api/audit'):Promise.resolve({audit:[] as Audit[]}),
        canCustomers?api<{sessions:Session[]}>('/api/sessions'):Promise.resolve({sessions:[] as Session[]}),
        canOrders?api<{orders:Order[]}>('/api/orders'):Promise.resolve({orders:[] as Order[]}),
        owner?api<{verifications:Verification[]}>('/api/verification'):Promise.resolve({verifications:[] as Verification[]}),
        owner?api<{staff:AdminUser[]}>('/api/staff'):Promise.resolve({staff:[] as AdminUser[]})
      ]);
      setDashboard(d);setCustomers(c.customers);setNotifications(n.notifications);setAudit(a.audit);setSessions(s.sessions);setOrders(o.orders);setVerifications(v.verifications);setStaff(st.staff);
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

  const changeOwnerPassword=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);
    try{await api('/api/password',{method:'POST',body:JSON.stringify({currentPassword:ownerCurrentPassword,newPassword:ownerNewPassword})});setOwnerCurrentPassword('');setOwnerNewPassword('');notify('تم تغيير كلمة مرور المالك وإغلاق الجلسات الأخرى');}
    catch(e){notify(e instanceof Error?e.message:'تعذر تغيير كلمة المرور');}
    finally{setBusy(false);}
  };

  const createStaff=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);
    try{await api('/api/staff',{method:'POST',body:JSON.stringify({username:staffUsername,displayName:staffName,role:staffRole,password:staffPassword})});setStaffName('');setStaffUsername('');setStaffPassword('');notify('تم إنشاء حساب الموظف');await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر إنشاء الموظف');}
    finally{setBusy(false);}
  };
  const toggleStaff=async(member:AdminUser)=>{
    setBusy(true);
    try{await api('/api/staff/'+encodeURIComponent(member.id)+'/'+(member.enabled?'disable':'enable'),{method:'POST',body:JSON.stringify({})});notify(member.enabled?'تم تعطيل حساب الموظف':'تم تفعيل حساب الموظف');await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر تحديث الموظف');}
    finally{setBusy(false);}
  };

  const changeOrderStatus=async(order:Order,status:string)=>{
    setBusy(true);
    try{await api('/api/orders/'+encodeURIComponent(order.id)+'/status',{method:'POST',body:JSON.stringify({status})});notify('تم تحديث حالة الطلب');await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر تحديث الطلب');}
    finally{setBusy(false);}
  };

  const markRead=async(id:number)=>{
    try{await api(`/api/notifications/${id}/read`,{method:'POST'});await load();}
    catch(e){notify(e instanceof Error?e.message:'تعذر تحديث الإشعار');}
  };
  if(checking)return <div className="live-loading" dir="rtl">جارٍ التحقق من جلسة الإدارة…</div>;
  if(!authenticated)return <div className="live-login-wrap" dir="rtl"><form className="live-login" onSubmit={login}>
    <div className="live-login-mark"><ShieldCheck size={28}/></div><div className="eyebrow">ست البيت · مركز الإدارة</div>
    <h1>تسجيل دخول المالك</h1><p>اتصال آمن بالخادم وقاعدة بيانات المعاينة المعزولة.</p>
    <label>اسم المستخدم<input autoComplete="username" value={loginUsername} onChange={e=>setLoginUsername(e.target.value)} required minLength={3} maxLength={40} placeholder="owner أو اسم الموظف"/></label>
    <label>كلمة المرور<input autoComplete="current-password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={1} maxLength={256} placeholder="أدخل كلمة المرور"/></label>
    {error&&<div className="live-error"><AlertTriangle size={16}/>{error}</div>}
    <button className="primary-action live-submit" disabled={busy}>{busy?'جارٍ التحقق…':'دخول آمن'}</button>
    <small><LockKeyhole size={13}/> الجلسة مخزنة كـ HttpOnly Cookie ولا تصل إلى JavaScript</small>
  </form></div>;

  const nav=[['overview','نظرة عامة',LayoutDashboard],['customers','حسابات الزبائن',Users],['orders','الطلبات',ShoppingBag],['sessions','الجلسات والأجهزة',UserRound],['verification','التحقق وOTP',KeyRound],['notifications','الإشعارات',Bell],['audit','سجل العمليات',FileText],['staff','الموظفون والصلاحيات',ShieldCheck]] as const;
  const visibleNav=nav.filter(([id])=>identity?.role==='owner'||(identity?.role==='support'&&['overview','customers','orders','sessions'].includes(id))||(identity?.role==='orders'&&['overview','orders'].includes(id)));
  return <div className="app-shell live-shell" dir="rtl">
    <aside className={'sidebar '+(menu?'open':'')}>
      <div className="brand"><div className="brand-mark"><ShieldCheck size={21}/></div><div><strong>ست البيت</strong><span>مركز الإدارة والتحكم</span></div><button className="close-side" onClick={()=>setMenu(false)}><X size={18}/></button></div>
      <div className="workspace"><div className="workspace-icon"><LockKeyhole size={17}/></div><div><b>{identity?.role==='owner'?'Super Admin':identity?.role==='orders'?'إدارة الطلبات':'خدمة الزبائن'}</b><small>جلسة {identity?.label||'إدارة'} موثّقة</small></div></div>
      <nav>{visibleNav.map(([id,label,Icon])=><button key={id} onClick={()=>{setSection(id);setMenu(false)}} className={'nav-link '+(section===id?'active':'')}><Icon size={18}/><span>{label}</span>{id==='notifications'&&dashboard?.unreadNotifications? <em>{dashboard.unreadNotifications}</em>:null}</button>)}</nav>
      <div className="sidebar-bottom"><div className="secure-note"><div className="secure-icon"><ShieldCheck size={16}/></div><div><b>معاينة معزولة</b><span>بيانات اختبار معزولة</span></div></div><div className="profile"><div className="avatar">م</div><div className="profile-copy"><b>{identity?.label||"الإدارة"}</b><span>جلسة خادم محمية</span></div></div></div>
    </aside>
    {menu&&<button className="scrim" onClick={()=>setMenu(false)} aria-label="إغلاق القائمة"/>}
    <main className="main-area">
      <header className="topbar"><div className="top-start"><button className="mobile-menu" onClick={()=>setMenu(true)}><Menu size={21}/></button><div className="crumb">لوحة الإدارة <span>/</span> <b>{visibleNav.find(x=>x[0]===section)?.[1]}</b></div></div><div className="top-actions"><div className="live-chip"><span/> متصل بقاعدة المعاينة</div><button className="icon-btn" onClick={()=>setSection('notifications')}><Bell size={18}/>{dashboard?.unreadNotifications? <i/>:null}</button><button className="icon-btn" onClick={logout} title="تسجيل الخروج"><LogOut size={18}/></button></div></header>
      <div className="content">
        <div className="welcome-row"><div><div className="eyebrow"><Activity size={14}/> مركز تحكم فعلي · بيئة اختبار</div><h1>{nav.find(x=>x[0]===section)?.[1]}</h1><p>إدارة الحسابات والجلسات والإجراءات الإدارية من الخادم.</p></div><button className="secondary-action" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> تحديث البيانات</button></div>
        {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}<button onClick={()=>setToast('')}><X size={15}/></button></div>}
        {loading&&<div className="live-loading-inline">جارٍ تحديث البيانات…</div>}
        {section==='overview'&&<div className="page-stack">
          <div className="metric-strip">
            <div className="metric-card"><div className="metric-top">إجمالي الحسابات <span className="metric-icon blue"><Users size={18}/></span></div><strong>{dashboard?.customers??'—'}</strong><small>من قاعدة العملاء التجريبية</small></div>
            <div className="metric-card"><div className="metric-top">الحسابات المحظورة <span className="metric-icon amber"><Ban size={18}/></span></div><strong>{dashboard?.banned??'—'}</strong><small>حظر مسجل في قاعدة البيانات</small></div>
            <div className="metric-card"><div className="metric-top">الجلسات النشطة <span className="metric-icon green"><Activity size={18}/></span></div><strong>{dashboard?.activeSessions??'—'}</strong><small>جلسات غير منتهية وغير ملغاة</small></div>
            <div className="metric-card"><div className="metric-top">إشعارات غير مقروءة <span className="metric-icon purple"><Bell size={18}/></span></div><strong>{dashboard?.unreadNotifications??'—'}</strong><small>تنبيهات عمليات الإدارة</small></div>
          </div>
          <section className="panel page-panel"><div className="panel-head"><div><h2>حالة الاتصال</h2><p>مصدر البيانات وحالة بيئة الاختبار</p></div><span className="status good">متصل</span></div><div className="live-db-state"><ShieldCheck size={22}/><div><b>Cloudflare D1 · dolma-owner-auth-preview</b><span>قاعدة المعاينة منفصلة عن قاعدة العملاء الإنتاجية، ولا تحتوي حالياً على حسابات زبائن.</span></div></div></section>
          <section className="panel page-panel"><div className="panel-head"><div><h2>آخر العمليات الإدارية</h2><p>أحدث الأحداث المسجلة من الخادم</p></div><button className="text-link" onClick={()=>setSection('audit')}>عرض السجل <ChevronLeft size={14}/></button></div>{audit.slice(0,5).map(a=><div className="live-list-row" key={a.id}><div><b>{a.action}</b><small>{a.target_type} · {a.target_id||'—'}</small></div><time>{fmt(a.created_at)}</time></div>)}{audit.length===0&&<div className="empty-inline">لا توجد عمليات مسجلة بعد.</div>}</section>
        </div>}
        {section==='customers'&&<section className="panel page-panel">
          <div className="panel-head"><div><h2>حسابات الزبائن</h2><p>سجلات قاعدة بيانات المعاينة فقط</p></div><span className="count-pill">{customers.length} حساب</span></div>
          <div className="customer-toolbar"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="بحث بالاسم أو البريد أو الهاتف أو المعرّف"/></div></div>
          <div className="customer-layout"><div className="customer-table-wrap"><table className="data-table"><thead><tr><th>الحساب</th><th>تاريخ التسجيل</th><th>الحالة</th></tr></thead><tbody>{filtered.map(c=><tr key={c.id} onClick={()=>setSelected(c)} className={selected?.id===c.id?'selected-row':''}><td><div className="person-cell"><div className="mini-avatar">{c.full_name.slice(0,1)}</div><div><b>{c.full_name}</b><small>{c.email}</small></div></div></td><td>{fmt(c.created_at)}</td><td><span className={'status '+(c.access_status==='banned'?'danger':c.access_status==='restricted'?'warning':'good')}>{c.access_status==='banned'?'محظور':c.access_status==='restricted'?'مقيّد':'نشط'}</span></td></tr>)}</tbody></table>{filtered.length===0&&<div className="empty-inline">لا توجد حسابات في قاعدة المعاينة. هذا متوقع لأننا لم نضف بيانات زبائن.</div>}</div>
          {selected&&<div className="customer-detail"><div className="detail-top"><div className="detail-avatar">{selected.full_name.slice(0,1)}</div><div><b>{selected.full_name}</b><small>{selected.id}</small></div></div><div className="detail-contact"><div><span>{selected.email}</span></div><div><span>{selected.phone||'لا يوجد هاتف'}</span></div><div><span>{selected.email_verified_at?'البريد موثّق':'غير موثّق'}</span></div></div><div className="detail-note"><Clock3 size={14}/> آخر دخول: {fmt(selected.last_login)}</div>{selected.reason&&<div className="detail-note"><AlertTriangle size={14}/>{selected.reason}</div>}{identity?.role==='owner'&&<div className="detail-actions"><button className="primary-action" onClick={()=>setConfirm(selected.access_status==='banned'?'unban':'ban')}><Ban size={14}/>{selected.access_status==='banned'?'رفع الحظر':'حظر الحساب'}</button></div>}</div>}
          </div>
        </section>}
        {section==='sessions'&&<section className="panel page-panel"><div className="panel-head"><div><h2>الجلسات والأجهزة</h2><p>جلسات العملاء المسجلة فعلياً في قاعدة المعاينة</p></div><span className="count-pill">{sessions.length} جلسة</span></div>{sessions.map(s=><div className="live-list-row" key={s.id}><div><b>{s.full_name} · {s.email}</b><small>بدأت: {fmt(s.created_at)} · تنتهي: {fmt(s.expires_at)}</small></div>{s.revoked_at?<span className="status danger">ملغاة</span>:identity?.role==='owner'?<button className="danger-link" onClick={()=>void revoke(s.id)}><LogOut size={14}/> إنهاء الجلسة</button>:<span className="status good">نشطة</span>}</div>)}{sessions.length===0&&<div className="empty-inline">لا توجد جلسات زبائن في قاعدة المعاينة.</div>}</section>}

        {section==='orders'&&<section className="panel page-panel"><div className="panel-head"><div><h2>إدارة الطلبات</h2><p>طلبات بيئة الاختبار فقط · تحديث الحالة محفوظ في قاعدة البيانات</p></div><span className="count-pill">{orders.length} طلب</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>رقم الطلب والزبون</th><th>التفاصيل</th><th>الإجمالي</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td><b>{o.id}</b><small>{o.customer_name||'—'} · {o.customer_phone||'—'}</small></td><td><small>{o.area||'—'} · {o.customer_address||'—'}</small><small>{orderLines(o.lines_json)}</small></td><td>{Number(o.total||0).toLocaleString('en-US')} د.ع</td><td><span className={'status '+(o.status==='rejected'?'danger':o.status==='delivered'?'good':'warning')}>{({new:'جديد',accepted:'مقبول',rejected:'مرفوض',preparing:'قيد التحضير',ready:'جاهز',delivered:'تم التوصيل'} as Record<string,string>)[o.status]||o.status}</span></td><td>{identity?.role==='support'?<span className="muted-text">عرض فقط</span>:o.status==='new'?<><button className="table-action" onClick={()=>void changeOrderStatus(o,'accepted')}>قبول</button><button className="danger-link" onClick={()=>void changeOrderStatus(o,'rejected')}>رفض</button></>:o.status==='accepted'?<button className="table-action" onClick={()=>void changeOrderStatus(o,'preparing')}>بدء التحضير</button>:o.status==='preparing'?<button className="table-action" onClick={()=>void changeOrderStatus(o,'ready')}>جاهز</button>:o.status==='ready'?<button className="table-action" onClick={()=>void changeOrderStatus(o,'delivered')}>تم التوصيل</button>:<span className="muted-text">مكتمل</span>}</td></tr>)}</tbody></table></div>{orders.length===0&&<div className="empty-inline">لا توجد طلبات تجريبية حالياً. لن نضيف طلبات أو بيانات زبائن حقيقية.</div>}</section>}
        {section==='verification'&&<section className="panel page-panel"><div className="panel-head"><div><h2>سجل التحقق وOTP</h2><p>عرض بيانات التحقق المقنّعة فقط؛ لا يتم عرض الرمز أو بصمته</p></div><span className="safe-pill"><LockKeyhole size={13}/> OTP مخفي</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>الوجهة</th><th>الغرض</th><th>المحاولات</th><th>الوقت</th><th>الحالة</th></tr></thead><tbody>{verifications.map(v=><tr key={v.id}><td>{v.destination}</td><td>{v.purpose==='signup'?'إنشاء حساب':'تسجيل دخول'}</td><td>{v.attempts}/5</td><td>{fmt(v.created_at)}</td><td><span className={'status '+(v.status==='consumed'?'good':v.status==='expired'?'neutral':'warning')}>{v.status==='consumed'?'مستخدم':v.status==='expired'?'منتهي':'بانتظار التحقق'}</span></td></tr>)}</tbody></table></div>{verifications.length===0&&<div className="empty-inline">لا توجد سجلات OTP في قاعدة المعاينة.</div>}</section>}

        {section==='staff'&&identity?.role==='owner'&&<section className="panel page-panel"><div className="panel-head"><div><h2>الموظفون والصلاحيات</h2><p>حساب مستقل لكل موظف دون مشاركة كلمة مرور المالك</p></div><span className="count-pill">{staff.length} موظف</span></div><form className="staff-create" onSubmit={changeOwnerPassword}><h3>تغيير كلمة مرور المالك</h3><label>كلمة المرور الحالية<input type="password" value={ownerCurrentPassword} onChange={e=>setOwnerCurrentPassword(e.target.value)} required autoComplete="current-password"/></label><label>كلمة المرور الجديدة<input type="password" value={ownerNewPassword} onChange={e=>setOwnerNewPassword(e.target.value)} minLength={14} maxLength={128} required autoComplete="new-password" placeholder="14 خانة على الأقل"/></label><button className="secondary-action" disabled={busy}>تحديث كلمة المرور</button></form><form className="staff-create" onSubmit={createStaff}><label>اسم الموظف<input value={staffName} onChange={e=>setStaffName(e.target.value)} minLength={2} maxLength={80} required placeholder="الاسم الظاهر"/></label><label>اسم المستخدم<input value={staffUsername} onChange={e=>setStaffUsername(e.target.value)} minLength={3} maxLength={40} pattern="[a-zA-Z0-9._-]+" required placeholder="username"/></label><label>الصلاحية<select value={staffRole} onChange={e=>setStaffRole(e.target.value as 'support'|'orders')}><option value="support">خدمة الزبائن · عرض فقط</option><option value="orders">إدارة الطلبات · تحديث الحالات</option></select></label><label>كلمة المرور<input type="password" value={staffPassword} onChange={e=>setStaffPassword(e.target.value)} minLength={12} maxLength={128} required autoComplete="new-password" placeholder="12 خانة على الأقل"/></label><button className="primary-action" disabled={busy}>إنشاء حساب الموظف</button></form><div className="table-scroll"><table className="data-table"><thead><tr><th>الموظف</th><th>اسم المستخدم</th><th>الصلاحية</th><th>آخر دخول</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{staff.map(member=><tr key={member.id}><td>{member.display_name}</td><td>{member.username}</td><td>{member.role==='orders'?'إدارة الطلبات':'خدمة الزبائن'}</td><td>{fmt(member.last_login)}</td><td><span className={'status '+(member.enabled?'good':'danger')}>{member.enabled?'مفعّل':'معطّل'}</span></td><td><button className={member.enabled?'danger-link':'table-action'} onClick={()=>void toggleStaff(member)} disabled={busy}>{member.enabled?'تعطيل':'تفعيل'}</button></td></tr>)}</tbody></table></div>{staff.length===0&&<div className="empty-inline">لا يوجد موظفون. أنشئ أول حساب عند الحاجة.</div>}</section>}

        {section==='notifications'&&<section className="panel page-panel"><div className="panel-head"><div><h2>إشعارات الإدارة</h2><p>تنبيهات محفوظة في قاعدة البيانات وتُنشأ عند العمليات الحساسة</p></div><span className="count-pill">{notifications.filter(n=>!n.read_at).length} غير مقروء</span></div>{notifications.map(n=><div className="live-list-row" key={n.id}><div><b>{n.title}</b><small>{n.body} · {fmt(n.created_at)}</small></div>{n.read_at?<span className="status neutral">مقروء</span>:<button className="table-action" onClick={()=>void markRead(n.id)}>تحديد كمقروء</button>}</div>)}{notifications.length===0&&<div className="empty-inline">لا توجد إشعارات بعد. ستظهر هنا بعد أول عملية إدارية.</div>}</section>}
        {section==='audit'&&<section className="panel page-panel"><div className="panel-head"><div><h2>سجل العمليات الإدارية</h2><p>سجل محفوظ بالخادم وليس بحالة المتصفح</p></div><span className="safe-pill"><ShieldCheck size={13}/> Audit log</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>العملية</th><th>الهدف</th><th>التوقيت</th></tr></thead><tbody>{audit.map(a=><tr key={a.id}><td><b>{a.action}</b></td><td>{a.target_type} · {a.target_id||'—'}</td><td>{fmt(a.created_at)}</td></tr>)}</tbody></table></div>{audit.length===0&&<div className="empty-inline">لا توجد عمليات مسجلة بعد.</div>}</section>}
        <footer><span>ست البيت © 2026</span><span>بيئة اختبار معزولة · لا بيانات عملاء إنتاجية</span></footer>
      </div>
    </main>
    {confirm&&selected&&<div className="modal-overlay"><div className="confirm-modal"><button className="modal-close" onClick={()=>setConfirm(null)}><X size={18}/></button><div className="modal-icon"><Ban size={22}/></div><h2>{confirm==='ban'?'تأكيد حظر الحساب':'تأكيد رفع الحظر'}</h2><p>{confirm==='ban'?'سيتم تسجيل الحظر في قاعدة المعاينة وإنهاء جلسات الحساب الحالية.':'سيتم إزالة حالة الحظر من قاعدة المعاينة.'}</p>{confirm==='ban'&&<label className="reason-field">سبب الحظر<input value={reason} onChange={e=>setReason(e.target.value)} minLength={5} maxLength={300}/></label>}<div className="modal-note"><AlertTriangle size={15}/> لا توجد سجلات زبائن إنتاجية متصلة بهذه البيئة.</div><div className="modal-actions"><button className="secondary-action" onClick={()=>setConfirm(null)}>إلغاء</button><button className="primary-action" disabled={busy} onClick={()=>void actOnCustomer()}>{busy?'جارٍ التنفيذ…':'تأكيد العملية'}</button></div></div></div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
