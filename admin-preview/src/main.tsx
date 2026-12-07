import React, { FormEvent, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, AlertTriangle, ArrowUpLeft, BadgeCheck, Ban, Bell, CalendarDays,
  ChartColumnIncreasing, CheckCircle2, ChevronDown, ChevronLeft, CircleHelp,
  Filter, Fingerprint, Headset, KeyRound, Laptop, LayoutDashboard, LockKeyhole, Eye,
  LogOut, Mail, Menu, MessageSquareText, MonitorSmartphone, MoreHorizontal,
  Package, Phone, RefreshCw, Search, Send, Settings, ShieldCheck, ShoppingBag,
  Smartphone, Sparkles, Users, X, Boxes, Store
} from 'lucide-react';
import './style.css';

type Section = 'overview' | 'customers' | 'verification' | 'sessions' | 'messages' | 'orders' | 'products' | 'inventory' | 'analytics' | 'security' | 'settings';
type CustomerStatus = 'نشط' | 'محظور' | 'مقيّد';
type Customer = { id: string; name: string; phone: string; email: string; joined: string; lastSeen: string; status: CustomerStatus; orders: number; verified: boolean; };
type Session = { id: string; customer: string; device: string; browser: string; location: string; login: string; lastSeen: string; status: 'نشطة' | 'منتهية' | 'ملغاة'; icon: 'phone' | 'laptop'; };
type Thread = { id: string; customer: string; subject: string; preview: string; time: string; status: 'مفتوحة' | 'قيد المتابعة' | 'مغلقة'; messages: { from: 'customer' | 'admin'; text: string; time: string }[] };
type Audit = { action: string; target: string; time: string; result: string; };

const nav: { id: Section; label: string; icon: React.ElementType; group: string }[] = [
  { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard, group: 'الرئيسية' },
  { id: 'orders', label: 'الطلبات', icon: ShoppingBag, group: 'إدارة المتجر' },
  { id: 'products', label: 'المنتجات والأقسام', icon: Package, group: 'إدارة المتجر' },
  { id: 'inventory', label: 'المخزون', icon: Boxes, group: 'إدارة المتجر' },
  { id: 'customers', label: 'حسابات الزبائن', icon: Users, group: 'إدارة الزبائن' },
  { id: 'verification', label: 'التحقق ورموز OTP', icon: KeyRound, group: 'إدارة الزبائن' },
  { id: 'sessions', label: 'الجلسات والأجهزة', icon: MonitorSmartphone, group: 'إدارة الزبائن' },
  { id: 'messages', label: 'رسائل الزبائن', icon: MessageSquareText, group: 'التواصل' },
  { id: 'analytics', label: 'التقارير والنشاط', icon: ChartColumnIncreasing, group: 'المتابعة' },
  { id: 'security', label: 'الأمان وسجل الإدارة', icon: ShieldCheck, group: 'النظام' },
  { id: 'settings', label: 'الإعدادات والصلاحيات', icon: Settings, group: 'النظام' }
];
const titles: Record<Section, string> = {
  overview: 'نظرة عامة', orders: 'إدارة الطلبات', products: 'المنتجات والأقسام', inventory: 'إدارة المخزون',
  customers: 'حسابات الزبائن', verification: 'التحقق ورموز OTP', sessions: 'الجلسات والأجهزة',
  messages: 'رسائل الزبائن', analytics: 'التقارير والنشاط', security: 'الأمان وسجل الإدارة', settings: 'الإعدادات والصلاحيات'
};
const seedCustomers: Customer[] = [
  { id: 'CUS-1008', name: 'زبون تجريبي 01', phone: '07•••••0001', email: 'demo01@example.test', joined: '07/12/2026', lastSeen: 'قبل 8 دقائق', status: 'نشط', orders: 6, verified: true },
  { id: 'CUS-1007', name: 'زبون تجريبي 02', phone: '07•••••0002', email: 'demo02@example.test', joined: '06/12/2026', lastSeen: 'قبل ساعة', status: 'نشط', orders: 2, verified: true },
  { id: 'CUS-1006', name: 'زبون تجريبي 03', phone: '07•••••0003', email: 'demo03@example.test', joined: '05/12/2026', lastSeen: 'أمس', status: 'مقيّد', orders: 0, verified: false },
  { id: 'CUS-1005', name: 'زبون تجريبي 04', phone: '07•••••0004', email: 'demo04@example.test', joined: '03/12/2026', lastSeen: 'قبل يومين', status: 'محظور', orders: 4, verified: true },
  { id: 'CUS-1004', name: 'زبون تجريبي 05', phone: '07•••••0005', email: 'demo05@example.test', joined: '01/12/2026', lastSeen: 'قبل 3 أيام', status: 'نشط', orders: 1, verified: true }
];
const seedSessions: Session[] = [
  { id: 'SES-2041', customer: 'زبون تجريبي 01', device: 'iPhone', browser: 'Safari على iOS', location: 'العراق · موقع تقريبي تجريبي', login: 'اليوم، 10:16 ص', lastSeen: 'الآن', status: 'نشطة', icon: 'phone' },
  { id: 'SES-2038', customer: 'زبون تجريبي 02', device: 'Windows PC', browser: 'Chrome', location: 'العراق · موقع تقريبي تجريبي', login: 'اليوم، 08:42 ص', lastSeen: 'قبل 12 دقيقة', status: 'نشطة', icon: 'laptop' },
  { id: 'SES-2031', customer: 'زبون تجريبي 03', device: 'Android', browser: 'Chrome على Android', location: 'العراق · موقع تقريبي تجريبي', login: 'أمس، 06:20 م', lastSeen: 'أمس، 06:44 م', status: 'منتهية', icon: 'phone' },
  { id: 'SES-2024', customer: 'زبون تجريبي 04', device: 'iPad', browser: 'Safari على iPadOS', location: 'العراق · موقع تقريبي تجريبي', login: '03/12/2026، 02:11 م', lastSeen: '03/12/2026، 02:35 م', status: 'ملغاة', icon: 'phone' }
];
const seedThreads: Thread[] = [
  { id: 'MSG-501', customer: 'زبون تجريبي 02', subject: 'مشكلة بوصول رمز التحقق', preview: 'طلبت الرمز أكثر من مرة وما وصلني...', time: 'قبل 6 دقائق', status: 'مفتوحة', messages: [{ from: 'customer', text: 'طلبت الرمز أكثر من مرة وما وصلني على البريد.', time: '10:22 ص' }, { from: 'admin', text: 'وصلتنا رسالتك. نراجع سجل محاولات الإرسال ونساعدك بالتحقق من الحساب.', time: '10:25 ص' }] },
  { id: 'MSG-498', customer: 'زبون تجريبي 05', subject: 'استفسار عن طلب سابق', preview: 'أريد أتأكد من حالة الطلب...', time: 'قبل 32 دقيقة', status: 'قيد المتابعة', messages: [{ from: 'customer', text: 'أريد أتأكد من حالة الطلب التجريبي.', time: '09:58 ص' }] },
  { id: 'MSG-492', customer: 'زبون تجريبي 01', subject: 'تعديل بيانات الحساب', preview: 'شلون أغير البريد المرتبط بحسابي؟', time: 'أمس', status: 'مغلقة', messages: [{ from: 'customer', text: 'شلون أغير البريد المرتبط بحسابي؟', time: 'أمس' }, { from: 'admin', text: 'تگدر تعدله من إعدادات الحساب بعد إكمال التحقق.', time: 'أمس' }] }
];
const seedAudit: Audit[] = [
  { action: 'مراجعة ملف زبون', target: 'CUS-1008', time: 'اليوم، 10:12 ص', result: 'تمت بنجاح' },
  { action: 'إنهاء جلسة تجريبية', target: 'SES-2024', time: 'اليوم، 09:46 ص', result: 'تمت بنجاح' },
  { action: 'فتح محادثة دعم', target: 'MSG-501', time: 'اليوم، 09:31 ص', result: 'تمت بنجاح' },
  { action: 'محاولة إعادة إرسال OTP', target: 'CUS-1007', time: 'اليوم، 09:10 ص', result: 'محاكاة فقط' }
];
const otpEvents = [
  { id: 'OTP-771', customer: 'زبون تجريبي 02', channel: 'البريد الإلكتروني', destination: 'd•••••02@example.test', time: 'اليوم، 10:18 ص', state: 'تعذّر التسليم', result: 'انتهت المهلة' },
  { id: 'OTP-768', customer: 'زبون تجريبي 01', channel: 'البريد الإلكتروني', destination: 'd•••••01@example.test', time: 'اليوم، 10:09 ص', state: 'تم التسليم', result: 'تحقق ناجح' },
  { id: 'OTP-764', customer: 'زبون تجريبي 03', channel: 'البريد الإلكتروني', destination: 'd•••••03@example.test', time: 'أمس، 07:44 م', state: 'تم التسليم', result: 'لم يكتمل التحقق' },
  { id: 'OTP-752', customer: 'زبون تجريبي 04', channel: 'البريد الإلكتروني', destination: 'd•••••04@example.test', time: '03/12/2026، 02:10 م', state: 'تم التسليم', result: 'تحقق ناجح' }
];

function App() {
  const [section, setSection] = useState<Section>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [customers, setCustomers] = useState(seedCustomers);
  const [sessions, setSessions] = useState(seedSessions);
  const [threads, setThreads] = useState(seedThreads);
  const [audit, setAudit] = useState(seedAudit);
  const [selectedCustomerId, setSelectedCustomerId] = useState('CUS-1008');
  const [selectedThreadId, setSelectedThreadId] = useState('MSG-501');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState('الكل');
  const [messageDraft, setMessageDraft] = useState('');
  const [modal, setModal] = useState<'ban' | 'unban' | 'assist' | 'revokeAll' | null>(null);
  const [modalReason, setModalReason] = useState('اشتباه بنشاط غير معتاد');

  const groups = Array.from(new Set(nav.map(n => n.group)));
  const selectedCustomer = customers.find(c => c.id === selectedCustomerId) || customers[0];
  const selectedThread = threads.find(t => t.id === selectedThreadId) || threads[0];
  const filteredCustomers = useMemo(() => customers.filter(c => {
    const q = customerSearch.trim().toLowerCase();
    const matches = !q || [c.name, c.id, c.phone, c.email].some(v => v.toLowerCase().includes(q));
    return matches && (customerFilter === 'الكل' || c.status === customerFilter);
  }), [customers, customerSearch, customerFilter]);

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 3800); };
  const addAudit = (action: string, target: string) => setAudit(prev => [{ action, target, time: 'الآن · معاينة', result: 'محاكاة محلية' }, ...prev]);
  const go = (id: Section) => { setSection(id); setSidebarOpen(false); setToast(''); };
  const fakeAction = (label: string, target: string) => { addAudit(label, target); notify(label + ' — تم تسجيلها كتجربة محلية فقط'); };
  const confirmModal = () => {
    if (modal === 'ban') {
      setCustomers(prev => prev.map(c => c.id === selectedCustomer.id ? { ...c, status: 'محظور' } : c));
      addAudit('حظر حساب تجريبي: ' + modalReason, selectedCustomer.id);
      notify('تم تحديث حالة الحساب التجريبي. لم يتأثر أي حساب حقيقي.');
    } else if (modal === 'unban') {
      setCustomers(prev => prev.map(c => c.id === selectedCustomer.id ? { ...c, status: 'نشط' } : c));
      addAudit('رفع حظر حساب تجريبي', selectedCustomer.id);
      notify('تم رفع الحظر عن الحساب التجريبي فقط.');
    } else if (modal === 'assist') {
      addAudit('طلب مساعدة تحقق مؤقتة بعد مراجعة الهوية', selectedCustomer.id);
      notify('تم تسجيل طلب المساعدة التجريبي. لم يتم إصدار أو إرسال رمز حقيقي.');
    } else if (modal === 'revokeAll') {
      setSessions(prev => prev.map(s => s.customer === selectedCustomer.name && s.status === 'نشطة' ? { ...s, status: 'ملغاة' } : s));
      addAudit('إنهاء كل الجلسات النشطة', selectedCustomer.id);
      notify('انتهت الجلسات التجريبية لهذا الحساب فقط.');
    }
    setModal(null);
  };
  const sendReply = (e: FormEvent) => {
    e.preventDefault();
    if (!messageDraft.trim()) return;
    setThreads(prev => prev.map(t => t.id === selectedThread.id ? { ...t, status: 'قيد المتابعة', messages: [...t.messages, { from: 'admin', text: messageDraft.trim(), time: 'الآن' }] } : t));
    addAudit('إضافة رد تجريبي إلى محادثة الدعم', selectedThread.id);
    setMessageDraft('');
    notify('انضاف الرد داخل المعاينة فقط، وما انرسل للزبون.');
  };
  const statusClass = (s: string) => s === 'نشط' || s === 'نشطة' || s === 'تم التسليم' || s === 'تحقق ناجح' ? 'good' : s === 'محظور' || s === 'ملغاة' || s === 'تعذّر التسليم' ? 'danger' : 'warning';
  const metric = (label: string, value: string, note: string, icon: React.ElementType, tone: string) => { const Icon = icon; return <div className="metric-card"><div className="metric-top"><span>{label}</span><span className={'metric-icon ' + tone}><Icon size={18} /></span></div><strong>{value}</strong><small>{note}</small></div>; };

  return <div className="app-shell" dir="rtl">
    {sidebarOpen && <button className="scrim" aria-label="إغلاق القائمة" onClick={() => setSidebarOpen(false)} />}
    <aside className={'sidebar ' + (sidebarOpen ? 'open' : '')}>
      <div className="brand"><div className="brand-mark"><Store size={21}/></div><div><strong>ست البيت</strong><span>مركز الإدارة والتحكم</span></div><button className="close-side" onClick={() => setSidebarOpen(false)}><X size={18}/></button></div>
      <div className="workspace"><div className="workspace-icon"><LockKeyhole size={17}/></div><div><b>Super Admin</b><small>مساحة إدارة مستقلة</small></div><ChevronDown size={15} className="muted"/></div>
      <nav>{groups.map(g => <div className="nav-group" key={g}><div className="group-label">{g}</div>{nav.filter(n => n.group === g).map(n => { const Icon = n.icon; return <button key={n.id} onClick={() => go(n.id)} className={'nav-link ' + (section === n.id ? 'active' : '')}><Icon size={18}/><span>{n.label}</span>{n.id === 'messages' && <em>3</em>}</button>; })}</div>)}</nav>
      <div className="sidebar-bottom"><div className="secure-note"><div className="secure-icon"><ShieldCheck size={16}/></div><div><b>وضع العرض التجريبي</b><span>بيانات وهمية · لا اتصال حي</span></div></div><div className="profile"><div className="avatar">م</div><div className="profile-copy"><b>المالك</b><span>مدير النظام · تجريبي</span></div><MoreHorizontal size={19} className="muted"/></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="top-start"><button className="mobile-menu" onClick={() => setSidebarOpen(true)}><Menu size={21}/></button><div className="crumb">لوحة الإدارة <span>/</span> <b>{titles[section]}</b></div></div><div className="top-actions"><div className="preview-chip"><span/> معاينة مستقلة</div><button className="icon-btn" onClick={() => notify('هذه نسخة تجريبية ولا توجد إشعارات حقيقية.')}><Bell size={18}/></button><div className="top-user"><div className="avatar small">م</div><ChevronDown size={14}/></div></div></header>
      <div className="content">
        <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> مركز تحكم شامل</div><h1>{section === 'overview' ? 'أهلاً بك في مركز التحكم' : titles[section]}</h1><p>{section === 'overview' ? 'إدارة حسابات الزبائن والتحقق والجلسات والتواصل من مكان واحد.' : 'واجهة تجريبية لتجربة أدوات الإدارة قبل ربطها بالبيانات الفعلية.'}</p></div><div className="sample-stamp"><span/> بيانات توضيحية غير حقيقية</div></div>
        <div className="demo-warning"><AlertTriangle size={17}/><span><b>معاينة UI فقط:</b> كل الحسابات والرسائل والأرقام تجريبية. الأزرار تحاكي الإجراء محلياً ولا ترسل OTP ولا تحظر حساباً حقيقياً.</span></div>
        {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}<button onClick={() => setToast('')}><X size={15}/></button></div>}

        {section === 'overview' && <Overview go={go} metric={metric} />}
        {section === 'customers' && <section className="panel page-panel">
          <div className="panel-head"><div><h2>إدارة حسابات الزبائن</h2><p>بحث، مراجعة الحساب، تقييد الوصول، ومتابعة التحقق</p></div><span className="count-pill">{customers.length} حسابات تجريبية</span></div>
          <div className="customer-toolbar"><div className="search-box"><Search size={16}/><input value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} placeholder="ابحث بالاسم أو رقم الحساب أو الهاتف أو البريد"/></div><div className="filter-box"><Filter size={15}/><select value={customerFilter} onChange={e => setCustomerFilter(e.target.value)}><option>الكل</option><option>نشط</option><option>محظور</option><option>مقيّد</option></select></div></div>
          <div className="customer-layout"><div className="customer-table-wrap"><table className="data-table"><thead><tr><th>الزبون</th><th>التسجيل</th><th>آخر نشاط</th><th>الحالة</th></tr></thead><tbody>{filteredCustomers.map(c => <tr key={c.id} onClick={() => setSelectedCustomerId(c.id)} className={selectedCustomerId === c.id ? 'selected-row' : ''}><td><div className="person-cell"><div className="mini-avatar">{c.name.slice(-2)}</div><div><b>{c.name}</b><small>{c.id} · {c.phone}</small></div></div></td><td>{c.joined}</td><td>{c.lastSeen}</td><td><span className={'status ' + statusClass(c.status)}>{c.status}</span></td></tr>)}</tbody></table>{filteredCustomers.length === 0 && <div className="empty-inline">ماكو حسابات تطابق البحث.</div>}</div>
            <div className="customer-detail"><div className="detail-top"><div className="detail-avatar">{selectedCustomer.name.slice(-2)}</div><div><b>{selectedCustomer.name}</b><small>{selectedCustomer.id}</small></div><span className={'status ' + statusClass(selectedCustomer.status)}>{selectedCustomer.status}</span></div><div className="detail-contact"><div><Phone size={15}/><span>{selectedCustomer.phone}</span><BadgeCheck size={14} className={selectedCustomer.verified ? 'verified' : 'unverified'}/></div><div><Mail size={15}/><span>{selectedCustomer.email}</span></div></div><div className="detail-stats"><div><small>تاريخ التسجيل</small><b>{selectedCustomer.joined}</b></div><div><small>آخر دخول</small><b>{selectedCustomer.lastSeen}</b></div><div><small>الطلبات</small><b>{selectedCustomer.orders}</b></div></div><div className="detail-actions"><button className="primary-action" onClick={() => go('verification')}><KeyRound size={15}/> التحقق وOTP</button><button className="secondary-action" onClick={() => setModal(selectedCustomer.status === 'محظور' ? 'unban' : 'ban')}><Ban size={15}/> {selectedCustomer.status === 'محظور' ? 'رفع الحظر' : 'حظر الحساب'}</button><button className="secondary-action" onClick={() => setModal('assist')}><CircleHelp size={15}/> مساعدة تحقق مؤقتة</button><button className="secondary-action" onClick={() => setModal('revokeAll')}><LogOut size={15}/> إنهاء كل الجلسات</button></div><div className="detail-note"><ShieldCheck size={15}/><span>الحظر الفعلي يجب أن يعتمد على الهاتف أو البريد الموثّق، مو على عنوان IP وحده.</span></div></div></div>
          <div className="privacy-foot"><LockKeyhole size={14}/> ما نعرض كلمات المرور أو رموز OTP الخام أو مفاتيح الجلسات في لوحة الإدارة.</div>
        </section>}

        {section === 'verification' && <div className="page-stack">
          <section className="metric-strip">{metric('طلبات التحقق اليوم','18','بيانات توضيحية',KeyRound,'purple')}{metric('وصلت بنجاح','14','بيانات توضيحية',CheckCircle2,'green')}{metric('فشل التسليم','4','تحتاج مراجعة',AlertTriangle,'amber')}{metric('محاولات متكررة','2','تحتاج تدقيقاً',RefreshCw,'blue')}</section>
          <section className="panel page-panel"><div className="panel-head"><div><h2>سجل إرسال رموز التحقق</h2><p>نعرض القناة والوجهة المقنّعة وحالة التسليم، وليس الرمز نفسه</p></div><span className="safe-pill"><LockKeyhole size={13}/> OTP مخفي</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>الزبون</th><th>القناة والوجهة</th><th>وقت الطلب</th><th>حالة الإرسال</th><th>نتيجة التحقق</th><th>إجراء</th></tr></thead><tbody>{otpEvents.map(o => <tr key={o.id}><td><b>{o.customer}</b><small>{o.id}</small></td><td><span>{o.channel}</span><small>{o.destination}</small></td><td>{o.time}</td><td><span className={'status ' + statusClass(o.state)}>{o.state}</span></td><td>{o.result}</td><td><button className="table-action" onClick={() => fakeAction('إعادة إرسال تجريبية لرمز التحقق', o.id)}><RefreshCw size={14}/> إعادة إرسال</button></td></tr>)}</tbody></table></div><div className="otp-policy"><div className="policy-icon"><KeyRound size={19}/></div><div><b>مساعدة الزبون بدون كشف OTP</b><p>بدل ما نكشف الرمز الأصلي، الإجراء الآمن هو التحقق من هوية الزبون ثم طلب تجاوز مؤقت لمرة واحدة، بمدة قصيرة وسجل تدقيق. هذا الزر تجريبي حالياً.</p></div><button className="primary-action" onClick={() => { setSection('customers'); setSelectedCustomerId('CUS-1007'); setModal('assist'); }}>طلب مساعدة آمنة</button></div></section>
        </div>}

        {section === 'sessions' && <section className="panel page-panel"><div className="panel-head"><div><h2>الجلسات والأجهزة</h2><p>متابعة وقت الدخول والنشاط وإنهاء جلسة عند الحاجة</p></div><span className="count-pill">{sessions.filter(s => s.status === 'نشطة').length} جلسات نشطة</span></div><div className="session-note"><ShieldCheck size={16}/> تظهر معلومات الجهاز والمتصفح ووقت الدخول فقط. مفاتيح الجلسات السرية لا تظهر هنا.</div><div className="sessions-grid">{sessions.map(s => <div className="session-card" key={s.id}><div className="session-card-top"><div className="device-icon">{s.icon === 'phone' ? <Smartphone size={20}/> : <Laptop size={20}/>}</div><span className={'status ' + statusClass(s.status)}>{s.status}</span></div><h3>{s.device}</h3><p>{s.customer} · {s.browser}</p><div className="session-meta"><div><small>وقت تسجيل الدخول</small><b>{s.login}</b></div><div><small>آخر نشاط</small><b>{s.lastSeen}</b></div><div><small>الموقع</small><b>{s.location}</b></div></div><div className="session-card-foot"><small>{s.id}</small>{s.status === 'نشطة' ? <button className="danger-link" onClick={() => { setSessions(prev => prev.map(x => x.id === s.id ? { ...x, status: 'ملغاة' } : x)); fakeAction('إنهاء جلسة', s.id); }}><LogOut size={14}/> إنهاء الجلسة</button> : <span className="muted-text">لا تحتاج إجراء</span>}</div></div>)}</div></section>}

        {section === 'messages' && <section className="panel page-panel"><div className="panel-head"><div><h2>صندوق رسائل خدمة الزبائن</h2><p>محادثات مرسلة من داخل المتجر فقط، وليست بريد الزبون الخاص</p></div><span className="count-pill">{threads.filter(t => t.status !== 'مغلقة').length} محادثات مفتوحة</span></div><div className="inbox-layout"><div className="thread-list">{threads.map(t => <button key={t.id} className={'thread-item ' + (t.id === selectedThreadId ? 'active' : '')} onClick={() => setSelectedThreadId(t.id)}><div className="thread-top"><b>{t.customer}</b><small>{t.time}</small></div><strong>{t.subject}</strong><p>{t.preview}</p><span className={'status ' + (t.status === 'مغلقة' ? 'neutral' : 'warning')}>{t.status}</span></button>)}</div><div className="conversation"><div className="conversation-head"><div><b>{selectedThread.subject}</b><small>{selectedThread.customer} · {selectedThread.id}</small></div><span className="safe-pill">داخل المتجر</span></div><div className="message-list">{selectedThread.messages.map((m, i) => <div key={i} className={'message-bubble ' + (m.from === 'admin' ? 'outgoing' : 'incoming')}><small>{m.from === 'admin' ? 'فريق الدعم' : selectedThread.customer} · {m.time}</small><p>{m.text}</p></div>)}</div><form className="reply-form" onSubmit={sendReply}><input value={messageDraft} onChange={e => setMessageDraft(e.target.value)} placeholder="اكتب ردّاً تجريبياً داخل المعاينة..." /><button type="submit" className="primary-action"><Send size={15}/> إرسال تجريبي</button></form><div className="reply-foot">الرد لا يغادر هذه المعاينة ولا يصل إلى الزبون.</div></div></div></section>}

        {section === 'analytics' && <div className="page-stack"><section className="metric-strip">{metric('حسابات جديدة اليوم','3','من بيانات العرض',Users,'blue')}{metric('نشطون خلال 24 ساعة','12','نشاط خلال آخر 24 ساعة',Activity,'green')}{metric('نشطون خلال 7 أيام','38','نشاط خلال آخر 7 أيام',ChartColumnIncreasing,'purple')}{metric('نشطون خلال 30 يوماً','96','نشاط خلال آخر 30 يوماً',CalendarDays,'amber')}</section><div className="analytics-grid"><section className="panel"><div className="panel-head"><div><h2>تعريف المستخدم النشط</h2><p>المعيار المقترح للحسابات الفعلية</p></div></div><div className="definition-row"><b>نشط خلال 24 ساعة</b><span>جلسة موثقة أو نشاط حساب مسجل خلال آخر 24 ساعة</span></div><div className="definition-row"><b>نشط خلال 7 أيام</b><span>نشاط واحد على الأقل خلال آخر 7 أيام</span></div><div className="definition-row"><b>نشط خلال 30 يوماً</b><span>نشاط واحد على الأقل خلال آخر 30 يوماً</span></div></section><section className="panel"><div className="panel-head"><div><h2>مؤشرات التسجيل والتحقق</h2><p>قيم توضيحية وليست أرقاماً حقيقية</p></div></div><div className="bar-stat"><span>تسجيلات جديدة</span><b>3</b><i><em style={{width:'72%'}}/></i></div><div className="bar-stat"><span>تحقق ناجح</span><b>14</b><i><em style={{width:'86%'}}/></i></div><div className="bar-stat"><span>محاولات تحقق فاشلة</span><b>4</b><i><em style={{width:'29%'}}/></i></div><div className="bar-stat"><span>جلسات نشطة</span><b>2</b><i><em style={{width:'42%'}}/></i></div></section></div></div>}

        {section === 'security' && <section className="panel page-panel"><div className="panel-head"><div><h2>سجل عمليات الإدارة</h2><p>كل إجراء حساس يجب أن يُسجّل مع المنفذ والوقت والسبب</p></div><span className="safe-pill"><ShieldCheck size={13}/> Audit log</span></div><div className="table-scroll"><table className="data-table"><thead><tr><th>العملية</th><th>الهدف</th><th>الوقت</th><th>النتيجة</th></tr></thead><tbody>{audit.map((a,i) => <tr key={i}><td><b>{a.action}</b></td><td>{a.target}</td><td>{a.time}</td><td><span className="status warning">{a.result}</span></td></tr>)}</tbody></table></div><div className="security-grid"><div className="security-tile"><Fingerprint size={20}/><b>تحقق إضافي للعمليات الحساسة</b><span>مطلوب قبل الحظر أو منح استثناءات التحقق.</span></div><div className="security-tile"><LockKeyhole size={20}/><b>صلاحيات حسب الدور</b><span>المالك، مشرف الدعم، ومشاهد التقارير.</span></div><div className="security-tile"><Eye size={20}/><b>إخفاء الأسرار</b><span>لا رموز OTP خام ولا session tokens.</span></div></div></section>}

        {section === 'settings' && <div className="page-stack"><section className="panel page-panel"><div className="panel-head"><div><h2>الأدوار والصلاحيات</h2><p>التقسيم المقترح قبل ربط حسابات المشرفين</p></div></div><div className="role-grid"><div className="role-card"><div className="role-icon owner"><LockKeyhole size={19}/></div><b>المالك — Super Admin</b><p>كل الصلاحيات، إدارة المشرفين، الحظر، وسجل العمليات.</p><span>صلاحية كاملة مع MFA</span></div><div className="role-card"><div className="role-icon support"><Headset size={19}/></div><b>مشرف خدمة الزبائن</b><p>قراءة الرسائل ومساعدة الحسابات دون الوصول للأسرار أو إعدادات النظام.</p><span>دعم ومتابعة فقط</span></div><div className="role-card"><div className="role-icon analyst"><ChartColumnIncreasing size={19}/></div><b>مشاهد التقارير</b><p>عرض المؤشرات والإحصائيات دون تعديل حسابات أو تنفيذ أوامر.</p><span>قراءة فقط</span></div></div></section><section className="panel page-panel"><div className="panel-head"><div><h2>ضوابط الحماية المقترحة</h2><p>هذه عناصر تصميم وليست إعدادات مفعّلة</p></div></div><div className="setting-row"><div><b>المصادقة متعددة العوامل للمشرفين</b><small>شرط قبل فتح لوحة الإدارة الحقيقية</small></div><span className="status warning">غير مفعّلة في المعاينة</span></div><div className="setting-row"><div><b>سجل تدقيق غير قابل للتعديل من الواجهة</b><small>تسجيل من نفذ الأمر ومتى ولماذا</small></div><span className="status warning">تصميم مقترح</span></div><div className="setting-row"><div><b>ربط منفصل عبر Worker API</b><small>لا اتصال مباشر من المتصفح إلى D1</small></div><span className="status warning">غير مربوط</span></div></section></div>}

        {(section === 'orders' || section === 'products' || section === 'inventory') && <section className="panel section-panel"><div className="panel-head"><div><h2>{titles[section]}</h2><p>تم الاحتفاظ بأقسام إدارة المتجر ضمن هيكل لوحة التحكم</p></div></div><div className="section-empty"><div className="empty-icon large">{section === 'orders' ? <ShoppingBag size={25}/> : section === 'products' ? <Package size={25}/> : <Boxes size={25}/>}</div><h3>القسم موجود ضمن هيكل الإدارة</h3><p>هذه النسخة تركّز على أدوات إدارة حسابات الزبائن والتحقق والجلسات والرسائل. ربط الطلبات والمنتجات والمخزون مرحلة منفصلة.</p><div className="empty-tags"><span>واجهة معاينة</span><span>لا اتصال بـ D1</span></div></div></section>}

        <footer><span>ست البيت © 2026</span><span>لوحة Super Admin · معاينة ثانية مستقلة</span></footer>
      </div>
    </main>
    {modal && <div className="modal-overlay"><div className="confirm-modal"><button className="modal-close" onClick={() => setModal(null)}><X size={18}/></button><div className="modal-icon">{modal === 'ban' || modal === 'unban' ? <Ban size={22}/> : modal === 'assist' ? <KeyRound size={22}/> : <LogOut size={22}/>}</div><h2>{modal === 'ban' ? 'تأكيد حظر الحساب' : modal === 'unban' ? 'تأكيد رفع الحظر' : modal === 'assist' ? 'طلب مساعدة تحقق مؤقتة' : 'إنهاء كل الجلسات النشطة'}</h2><p>{modal === 'ban' ? 'سيُسجل الحظر التجريبي على الهاتف والبريد الموثّقين لمنع إعادة التسجيل بنفس المعرفات. لا يُستخدم IP وحده.' : modal === 'unban' ? 'سيتم رفع الحظر عن الحساب التجريبي والسماح له بالتسجيل في نموذج المعاينة.' : modal === 'assist' ? 'يتطلب هذا الإجراء التحقق من هوية الزبون أولاً. لا يُعرض OTP الأصلي ولا يُرسل رمز فعلي من هذه المعاينة.' : 'سيتم إنهاء الجلسات التجريبية النشطة المرتبطة بهذا الحساب فقط.'}</p>{modal === 'ban' && <label className="reason-field">سبب الحظر<select value={modalReason} onChange={e => setModalReason(e.target.value)}><option>اشتباه بنشاط غير معتاد</option><option>إساءة استخدام متكررة</option><option>طلب من صاحب الحساب</option><option>مراجعة أمنية مطلوبة</option></select></label>}<div className="modal-note"><AlertTriangle size={15}/> إجراء محاكاة محلية فقط. لا يتأثر أي حساب أو جهاز حقيقي.</div><div className="modal-actions"><button className="secondary-action" onClick={() => setModal(null)}>إلغاء</button><button className="primary-action" onClick={confirmModal}>تأكيد داخل المعاينة</button></div></div></div>}
  </div>;
}

function Overview({ go, metric }: { go: (id: Section) => void; metric: (label: string, value: string, note: string, icon: React.ElementType, tone: string) => React.ReactNode }) {
  return <div className="page-stack">
    <div className="metric-strip">{metric('إجمالي الحسابات','5','بيانات تجريبية',Users,'blue')}{metric('تسجيلات اليوم','3','بيانات تجريبية',CalendarDays,'purple')}{metric('نشطون خلال 24 ساعة','12','بيانات تجريبية',Activity,'green')}{metric('جلسات نشطة','2','بيانات تجريبية',MonitorSmartphone,'amber')}</div>
    <div className="overview-grid"><section className="panel"><div className="panel-head"><div><h2>نشاط حسابات الزبائن</h2><p>عرض توضيحي للحركة خلال آخر 7 أيام</p></div><span className="safe-pill">تجريبي</span></div><div className="chart-wrap"><div className="chart-y"><span>40</span><span>30</span><span>20</span><span>10</span><span>0</span></div><div className="chart-bars">{[{d:'الأحد',h:42},{d:'الإثنين',h:61},{d:'الثلاثاء',h:48},{d:'الأربعاء',h:73},{d:'الخميس',h:56},{d:'الجمعة',h:84},{d:'السبت',h:67}].map(x => <div className="chart-col" key={x.d}><i style={{height:x.h + '%'}}/><small>{x.d}</small></div>)}</div></div></section><section className="panel"><div className="panel-head"><div><h2>حالة الحسابات</h2><p>توزيع توضيحي للحسابات</p></div></div><div className="status-breakdown"><div><span className="status-dot green-dot"/><b>نشطة</b><strong>3</strong></div><div><span className="status-dot amber-dot"/><b>مقيّدة</b><strong>1</strong></div><div><span className="status-dot red-dot"/><b>محظورة</b><strong>1</strong></div></div><div className="mini-progress"><span style={{width:'60%'}}/><span style={{width:'20%'}}/><span style={{width:'20%'}}/></div><button className="text-link full-link" onClick={() => go('customers')}>فتح إدارة حسابات الزبائن <ArrowUpLeft size={14}/></button></section></div>
    <div className="quick-actions"><button onClick={() => go('customers')}><Users size={18}/><span><b>إدارة الحسابات</b><small>عرض ملف الزبون والحظر</small></span><ChevronLeft size={16}/></button><button onClick={() => go('verification')}><KeyRound size={18}/><span><b>التحقق ورموز OTP</b><small>سجل الإرسال ومساعدة التحقق</small></span><ChevronLeft size={16}/></button><button onClick={() => go('sessions')}><MonitorSmartphone size={18}/><span><b>الجلسات والأجهزة</b><small>متابعة الدخول وإنهاء الجلسات</small></span><ChevronLeft size={16}/></button><button onClick={() => go('messages')}><MessageSquareText size={18}/><span><b>رسائل الزبائن</b><small>صندوق رسائل المتجر</small></span><ChevronLeft size={16}/></button></div>
    <div className="definition-banner"><div><Activity size={18}/><b>تعريف المستخدم النشط</b></div><p>تعرض اللوحة أرقاماً منفصلة للنشاط خلال 24 ساعة و7 أيام و30 يوماً. يُحسب النشاط من جلسة موثقة أو حدث مسجل، وليس من مجرد فتح الصفحة.</p><button className="text-link" onClick={() => go('analytics')}>تفاصيل القياس <ArrowUpLeft size={14}/></button></div>
  </div>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
