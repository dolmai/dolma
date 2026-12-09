import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive, ArrowLeft, Check, ChevronDown, CircleAlert,
  Download, FileText, Inbox, Mail, MailOpen, Paperclip, RefreshCw, Search,
  Send, ShieldCheck, Trash2, X
} from "lucide-react";

type MailboxName = "support@dolma.cc" | "info@dolma.cc" | "mail-test@dolma.cc";
type Folder = "inbox" | "unread" | "archived" | "all";
type MailThread = {
  id: string; mailbox: MailboxName; sender_email: string; sender_name: string;
  subject: string; status: "unread" | "read" | "archived"; created_at: number;
  updated_at: number; last_message_at: number; message_count: number; attachment_count: number;
  snippet: string; last_direction: "inbound" | "outbound";
};
type MailAttachment = { id: string; filename: string; content_type: string; size_bytes: number };
type MailMessage = {
  id: string; direction: "inbound" | "outbound"; from_email: string; to_email: string;
  subject: string; text_body: string; message_id: string | null; in_reply_to: string | null;
  delivery_status: string; provider_message_id: string | null; forward_status: string;
  forward_error: string | null; created_at: number; attachments: MailAttachment[];
};
type MailSummary = Record<string, { total: number; unread: number; archived: number }>;
type R2Storage = {
  bucket: string; storageClass: string; objectCount: number; payloadBytes: number;
  attachmentRows: number; attachmentBytes: number; freeTierBytes: number;
  remainingBytes: number; usedPercent: number; complete: boolean; pagesScanned: number; updatedAt: number;
};
type DeleteTarget = { kind: "thread" | "message" | "attachment"; id: string; label: string };

type MailThreadDetail = {
  id: string; mailbox: MailboxName; sender_email: string; sender_name: string;
  subject: string; status: "unread" | "read" | "archived"; created_at: number;
  updated_at: number; last_message_at: number; message_count: number;
};

async function mailApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: { ...(init.body && !(init.body instanceof FormData) ? { "content-type": "application/json" } : {}), ...init.headers }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "تعذر تحميل بيانات صندوق البريد");
  return data as T;
}

const formatMailDate = (stamp: number) => {
  if (!stamp) return "—";
  const date = new Date(stamp * 1000);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat("ar-IQ", {
    timeZone: "Asia/Baghdad",
    ...(sameDay ? {} : { day: "numeric", month: "short" }),
    hour: "numeric", minute: "2-digit"
  }).format(date);
};
const formatFullDate = (stamp: number) => new Intl.DateTimeFormat("ar-IQ", {
  timeZone: "Asia/Baghdad", dateStyle: "full", timeStyle: "short"
}).format(new Date(stamp * 1000));
const formatBytes = (bytes: number) => bytes < 1024 ? bytes + " بايت" : bytes < 1024 * 1024
  ? (bytes / 1024).toFixed(1) + " كيلوبايت" : bytes < 1_000_000_000
    ? (bytes / (1024 * 1024)).toFixed(2) + " ميغابايت" : (bytes / 1_000_000_000).toFixed(3) + " GB";
const isImage = (mime: string) => ["image/jpeg", "image/png", "image/webp", "image/gif"].includes((mime || "").toLowerCase());


function R2Gauge({ label, value, suffix, percent, severityPercent = percent, hint, compact = false }: {
  label: string; value: string; suffix: string; percent: number; severityPercent?: number; hint: string; compact?: boolean
}) {
  const safePercent = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const safeSeverity = Math.max(0, Math.min(100, Number.isFinite(severityPercent) ? severityPercent : 0));
  const displayPercent = safePercent > 0 && safePercent < 0.001
    ? "<0.001%"
    : safePercent < 1
      ? safePercent.toFixed(3) + "%"
      : safePercent.toFixed(1) + "%";
  const tone = safeSeverity < 25 ? "green" : safeSeverity < 50 ? "yellow" : safeSeverity < 75 ? "orange" : safeSeverity < 90 ? "deep-orange" : "red";
  const circumference = 2 * Math.PI * 45;
  const arcLength = circumference * 0.75;
  const offset = arcLength * (1 - safePercent / 100);
  return (
    <div className={"r2-gauge " + (compact ? "compact" : "")} data-tone={tone}>
      <div className="r2-gauge-dial">
        <svg viewBox="0 0 120 120" role="img" aria-label={label + ": " + displayPercent + " · " + value}>
          <circle className="r2-gauge-track" cx="60" cy="60" r="45"/>
          <circle className="r2-gauge-progress" cx="60" cy="60" r="45"
            style={{ strokeDasharray: arcLength + " " + (circumference - arcLength), strokeDashoffset: offset }}/>
          <circle className="r2-gauge-sweep" cx="60" cy="60" r="45"/>
          <g className="r2-gauge-needle" style={{ transform: "rotate(" + (safePercent * 3.6) + "deg)" }}>
            <line x1="60" y1="60" x2="60" y2="24"/>
          </g>
          <circle className="r2-gauge-hub" cx="60" cy="60" r="3.5"/>
        </svg>
        <div className="r2-gauge-center">
          <strong>{displayPercent}</strong>
          <small>{suffix}</small>
        </div>
      </div>
      <div className="r2-gauge-copy">
        <b>{label}</b>
        <span className="r2-gauge-value">{value}</span>
        <span>{hint}</span>
      </div>
    </div>
  );
}

export default function Mailbox() {
  const isProduction = typeof window !== "undefined" && (
    window.location.hostname === "admin.dolma.cc" ||
    window.location.hostname === "dolma-admin.pages.dev" ||
    window.location.hostname.endsWith(".dolma-admin.pages.dev")
  );
  const availableMailboxes: MailboxName[] = isProduction
    ? ["support@dolma.cc", "info@dolma.cc"]
    : ["support@dolma.cc", "info@dolma.cc"];
  const senderMailboxes: MailboxName[] = ["support@dolma.cc", "info@dolma.cc"];

  const [mailbox, setMailbox] = useState<MailboxName>(isProduction ? "support@dolma.cc" : "mail-test@dolma.cc");
  const [folder, setFolder] = useState<Folder>("inbox");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [summary, setSummary] = useState<MailSummary>({});
  const [threads, setThreads] = useState<MailThread[]>([]);
  const [total, setTotal] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<MailThreadDetail | null>(null);
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [storage, setStorage] = useState<R2Storage | null>(null);
  const [storageLoading, setStorageLoading] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [replyText, setReplyText] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeMailbox, setComposeMailbox] = useState<MailboxName>("support@dolma.cc");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeText, setComposeText] = useState("");
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [composeFiles, setComposeFiles] = useState<File[]>([]);
  const [composeFeedback, setComposeFeedback] = useState("");


  const mailboxSummary = summary[mailbox] || { total: 0, unread: 0, archived: 0 };


  const loadStorage = useCallback(async () => {
    setStorageLoading(true);
    setStorageError("");
    try {
      const data = await mailApi<R2Storage>("/api/mail/storage");
      setStorage(data);
    } catch (e) {
      setStorageError(e instanceof Error ? e.message : "تعذر قراءة استهلاك R2");
    } finally {
      setStorageLoading(false);
    }
  }, [isProduction]);

  const loadSummary = useCallback(async () => {
    const data = await mailApi<{ summary: MailSummary }>("/api/mail/summary");
    setSummary(data.summary || {});
  }, []);

  useEffect(() => { void loadStorage(); }, [loadStorage]);

  const queryString = useMemo(() => new URLSearchParams({
    mailbox, folder, search: debouncedSearch, limit: "30"
  }).toString(), [mailbox, folder, debouncedSearch]);

  const loadThreads = useCallback(async (append = false, nextCursor?: string | null) => {
    if (append) setMoreLoading(true); else setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams(queryString);
      if (append && nextCursor) params.set("cursor", nextCursor);
      const data = await mailApi<{ items: MailThread[]; total: number; next_cursor: string | null }>("/api/mail/threads?" + params.toString());
      setThreads(current => append ? [...current, ...(data.items || [])] : (data.items || []));
      setTotal(Number(data.total || 0));
      setCursor(data.next_cursor || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر تحميل الرسائل");
      if (!append) setThreads([]);
    } finally {
      setLoading(false);
      setMoreLoading(false);
    }
  }, [queryString]);

  const refresh = useCallback(async () => {
    try { await Promise.all([loadSummary(), loadThreads(false), loadStorage()]); }
    catch (e) { setError(e instanceof Error ? e.message : "تعذر تحديث صندوق البريد"); }
  }, [loadSummary, loadThreads, loadStorage]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      mailApi<{ summary: MailSummary }>("/api/mail/summary"),
      mailApi<{ items: MailThread[]; total: number; next_cursor: string | null }>("/api/mail/threads?" + queryString)
    ]).then(([summaryData, listData]) => {
      if (!active) return;
      setSummary(summaryData.summary || {});
      setThreads(listData.items || []);
      setTotal(Number(listData.total || 0));
      setCursor(listData.next_cursor || null);
      setError("");
    }).catch(e => {
      if (!active) return;
      setError(e instanceof Error ? e.message : "تعذر تحميل صندوق البريد");
      setThreads([]);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [queryString]);

  const openThread = async (thread: MailThread) => {
    setSelectedId(thread.id);
    setDetailLoading(true);
    setDetailsExpanded(false);
    setNotice("");
    try {
      const data = await mailApi<{ thread: MailThreadDetail; messages: MailMessage[] }>("/api/mail/threads/" + encodeURIComponent(thread.id));
      setDetail(data.thread);
      setMessages(data.messages || []);
      if (thread.status === "unread") {
        await mailApi("/api/mail/threads/" + encodeURIComponent(thread.id) + "/read", { method: "POST", body: "{}" });
        setThreads(current => current.map(item => item.id === thread.id ? { ...item, status: "read" } : item));
        await loadSummary();
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "تعذر فتح الرسالة");
    } finally { setDetailLoading(false); }
  };

  const runAction = async (action: "unread" | "archive" | "restore") => {
    if (!selectedId) return;
    setActionLoading(true);
    try {
      const data = await mailApi<{ status: MailThreadDetail["status"] }>(
        "/api/mail/threads/" + encodeURIComponent(selectedId) + "/" + action,
        { method: "POST", body: "{}" }
      );
      if (detail) setDetail({ ...detail, status: data.status });
      if (action === "archive") {
        setSelectedId(null); setDetail(null); setMessages([]);
      }
      await Promise.all([loadSummary(), loadThreads(false)]);
      setNotice(action === "archive" ? "تمت أرشفة المحادثة" : action === "restore" ? "تمت استعادة المحادثة" : "تم تحديد المحادثة كغير مقروءة");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "تعذر تنفيذ الإجراء");
    } finally { setActionLoading(false); }
  };


  const confirmPermanentDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    setNotice("");
    try {
      if (deleteTarget.kind === "thread") {
        const result = await mailApi<{deletedMessages:number;deletedAttachments:number;deletedBytes:number}>(
          "/api/mail/threads/" + encodeURIComponent(deleteTarget.id) + "/delete",
          { method: "POST", body: "{}" }
        );
        setSelectedId(null); setDetail(null); setMessages([]);
        setNotice("تم حذف المحادثة نهائياً و" + result.deletedAttachments + " مرفق من R2. حُررت " + formatBytes(result.deletedBytes) + ".");
      } else if (deleteTarget.kind === "message") {
        const result = await mailApi<{threadDeleted:boolean;deletedAttachments:number;deletedBytes:number}>(
          "/api/mail/messages/" + encodeURIComponent(deleteTarget.id) + "/delete",
          { method: "POST", body: "{}" }
        );
        if (result.threadDeleted) {
          setSelectedId(null); setDetail(null); setMessages([]);
          setNotice("تم حذف الرسالة الأخيرة والمحادثة التابعة لها، مع " + result.deletedAttachments + " مرفق من R2.");
        } else if (selectedId) {
          const refreshed = await mailApi<{thread:MailThreadDetail;messages:MailMessage[]}>("/api/mail/threads/" + encodeURIComponent(selectedId));
          setDetail(refreshed.thread); setMessages(refreshed.messages || []);
          setNotice("تم حذف الرسالة ومرفقاتها من R2. حُررت " + formatBytes(result.deletedBytes) + ".");
        }
      } else {
        const result = await mailApi<{deletedBytes:number}>(
          "/api/mail/attachments/" + encodeURIComponent(deleteTarget.id) + "/delete",
          { method: "POST", body: "{}" }
        );
        if (selectedId) {
          const refreshed = await mailApi<{thread:MailThreadDetail;messages:MailMessage[]}>("/api/mail/threads/" + encodeURIComponent(selectedId));
          setDetail(refreshed.thread); setMessages(refreshed.messages || []);
        }
        setNotice("تم حذف المرفق نفسه من R2 وسجله من D1. حُررت " + formatBytes(result.deletedBytes) + ".");
      }
      setDeleteTarget(null);
      await Promise.all([loadSummary(), loadThreads(false), loadStorage()]);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "تعذر إكمال الحذف");
    } finally {
      setActionLoading(false);
    }
  };

  const sendReply = async () => {
    if (!selectedId || (!replyText.trim() && !replyFiles.length) || actionLoading) return;
    setActionLoading(true); setNotice("");
    try {
      const payload = new FormData();
      payload.set("text", replyText);
      replyFiles.forEach(file => payload.append("attachments", file, file.name));
      await mailApi("/api/mail/threads/" + encodeURIComponent(selectedId) + "/reply", {method:"POST",body:payload});
      setReplyText(""); setReplyFiles([]);
      const refreshed = await mailApi<{thread:MailThreadDetail;messages:MailMessage[]}>("/api/mail/threads/" + encodeURIComponent(selectedId));
      setDetail(refreshed.thread); setMessages(refreshed.messages || []);
      await Promise.all([loadSummary(),loadThreads(false)]);
      setNotice("تم إرسال الرد عبر Resend.");
    } catch(e) { setNotice(e instanceof Error ? e.message : "تعذر إرسال الرد"); }
    finally { setActionLoading(false); }
  };

  const sendNewMail = async () => {
    if (!composeTo.trim() || !composeSubject.trim() || (!composeText.trim() && !composeFiles.length) || actionLoading) return;
    setActionLoading(true); setComposeFeedback(""); setNotice("");
    try {
      const payload = new FormData();
      payload.set("mailbox",composeMailbox); payload.set("to",composeTo);
      payload.set("subject",composeSubject); payload.set("text",composeText);
      composeFiles.forEach(file => payload.append("attachments",file,file.name));
      const result = await mailApi<{threadId:string;fromEmail:string}>("/api/mail/send",{method:"POST",body:payload});
      setComposeOpen(false); setComposeTo(""); setComposeSubject(""); setComposeText(""); setComposeFiles([]);
      setMailbox(composeMailbox); setFolder("all"); setSelectedId(null);
      await Promise.all([loadSummary(),loadThreads(false),loadStorage()]);
      setComposeFeedback("نجح الإرسال من " + result.fromEmail + " عبر Resend. رقم المحادثة: " + result.threadId);
    } catch(e) { setComposeFeedback(e instanceof Error ? e.message : "تعذر إرسال الرسالة"); }
    finally { setActionLoading(false); }
  };

  const loadMore = async () => {
    if (!cursor || moreLoading) return;
    await loadThreads(true, cursor);
  };

  const closeDetail = () => { setSelectedId(null); setDetail(null); setMessages([]); };

  const folders: { id: Folder; label: string; count?: number; icon: React.ElementType }[] = [
    { id: "inbox", label: "صندوق الوارد", count: Math.max(0, mailboxSummary.total - mailboxSummary.archived), icon: Inbox },
    { id: "unread", label: "غير مقروءة", count: mailboxSummary.unread, icon: MailOpen },
    { id: "archived", label: "المؤرشفة", count: mailboxSummary.archived, icon: Archive },
    { id: "all", label: "كل الرسائل", icon: Mail }
  ];

  return (
    <section className="panel page-panel mailbox-panel" dir="rtl">
      <div className="mailbox-heading">
        <div>
          <div className="mailbox-eyebrow"><ShieldCheck size={13}/> صندوق البريد الرسمي</div>
          <h2>البريد الوارد</h2>
          <p>إدارة الرسائل والمرفقات الخاصة بعناوين ست البيت من مكان واحد</p>
        </div>
        <button className="mailbox-refresh" type="button" onClick={() => { setComposeMailbox(senderMailboxes.includes(mailbox) ? mailbox : "support@dolma.cc"); setComposeFeedback(""); setComposeOpen(true); }}><Send size={15}/> رسالة جديدة</button>
        <button className="mailbox-refresh" type="button" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={15} className={loading ? "mailbox-spin" : ""}/> تحديث
        </button>
      </div>

      
      {<section className="r2-storage-panel" aria-label="استهلاك R2">
        <div className="r2-storage-heading">
          <div><span className="mailbox-eyebrow"><ShieldCheck size={13}/> مراقبة التخزين</span><h3>مساحة المرفقات في R2</h3><p>قراءة مباشرة من مخزن المرفقات الخاص</p></div>
          <button type="button" className="mailbox-storage-refresh" onClick={() => void loadStorage()} disabled={storageLoading}>
            <RefreshCw size={14} className={storageLoading ? "mailbox-spin" : ""}/> تحديث القياس
          </button>
        </div>
        {storageError && <div className="mailbox-inline-error"><CircleAlert size={14}/>{storageError}</div>}
        {storage ? (
          <>
            <div className="r2-gauges">
              <R2Gauge label="المساحة المستهلكة" value={formatBytes(storage.payloadBytes)} suffix="مستخدم" percent={storage.usedPercent} hint={"من 10 GB-month المجانية · " + storage.usedPercent.toFixed(3) + "%"} />
              <R2Gauge label="المساحة المتبقية تقديرياً" value={formatBytes(storage.remainingBytes)} suffix="متبقي" percent={100-storage.usedPercent} severityPercent={storage.usedPercent} hint="لون المؤشر يوضح مستوى امتلاء المخزن" />
              <div className="r2-storage-count">
                <div className="r2-count-circle"><span>{storage.objectCount.toLocaleString("en-US")}</span><small>ملف</small></div>
                <b>عدد الملفات في R2</b><span>{storage.attachmentRows.toLocaleString("en-US")} سجل مرفق في D1</span>
              </div>
            </div>
            {!storage.complete && <div className="r2-storage-warning"><CircleAlert size={14}/> تم فحص أول {storage.pagesScanned * 1000} عنصر فقط؛ الأرقام جزئية لأن المخزن أكبر من حد القراءة الواحدة.</div>}
            {storage.complete && storage.objectCount !== storage.attachmentRows && <div className="r2-storage-warning"><CircleAlert size={14}/> عدد كائنات R2 يختلف عن سجلات المرفقات في D1. قد توجد ملفات غير مرتبطة برسالة أو عملية تنظيف معلّقة.</div>}
            <div className="r2-storage-foot"><span>آخر قياس: {formatFullDate(storage.updatedAt)}</span><span>Bucket: <b dir="ltr">{storage.bucket}</b></span></div>
          </>
        ) : !storageLoading && !storageError ? <div className="r2-storage-loading">اضغط «تحديث القياس» لقراءة حجم المخزن.</div> : null}
        <p className="r2-storage-note">هذا قياس لحظي لحجم بيانات الملفات في مخزن مرفقات البريد، وليس قراءة فاتورة Cloudflare. احتساب التخزين يتم بوحدة GB-month على متوسط مدة الفوترة، وقد تختلف المساحة المفوترة قليلاً بسبب بيانات metadata وبقية مخازن الحساب.</p>
      </section>}

<div className="mailbox-account-switch" role="group" aria-label="اختيار عنوان البريد">
        {availableMailboxes.map(address => (
          <button key={address} type="button" className={mailbox === address ? "active" : ""} onClick={() => {
            setMailbox(address); setFolder("inbox"); closeDetail(); setSearch("");
          }}>
            <span className="mailbox-account-dot"/>
            <span>{address}</span>
            {address === "mail-test@dolma.cc" && <em>اختبار</em>}
            {!!summary[address]?.unread && <b>{summary[address].unread}</b>}
          </button>
        ))}
      </div>

      {!isProduction && mailbox === "mail-test@dolma.cc" && (
        <div className="mailbox-test-note"><CircleAlert size={15}/> هذا صندوق اختبار معزول؛ رسائله لا تدخل إلى صندوق الزبائن في الإنتاج.</div>
      )}

      <div className={"mailbox-layout " + (selectedId ? "has-selection" : "")}>
        <aside className="mailbox-folders">
          <div className="mailbox-folders-title">المجلدات</div>
          {folders.map(item => {
            const Icon = item.icon;
            return <button key={item.id} type="button" className={folder === item.id ? "active" : ""} onClick={() => {
              setFolder(item.id); closeDetail();
            }}>
              <Icon size={17}/><span>{item.label}</span>{item.count !== undefined && item.count > 0 && <b>{item.count}</b>}
            </button>;
          })}
          <div className="mailbox-storage-hint"><ShieldCheck size={14}/><span>المرفقات محفوظة في تخزين خاص وغير عام</span></div>
        </aside>

        <section className="mailbox-list">
          <div className="mailbox-list-toolbar">
            <div className="mailbox-search"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث في المرسل أو العنوان أو محتوى الرسالة" aria-label="بحث في البريد"/></div>
            <span>{total.toLocaleString("en-US")} رسالة</span>
          </div>
          {error && <div className="mailbox-inline-error"><CircleAlert size={15}/>{error}</div>}
          {notice && <div className="mailbox-inline-notice"><Check size={14}/><span>{notice}</span><button type="button" onClick={() => setNotice("")} aria-label="إغلاق التنبيه"><X size={14}/></button></div>}
          <div className="mailbox-thread-list">
            {loading && <div className="mailbox-empty"><RefreshCw size={20} className="mailbox-spin"/><span>جارٍ تحميل الرسائل…</span></div>}
            {!loading && threads.map(thread => (
              <button key={thread.id} type="button" className={"mailbox-thread-row " + (selectedId === thread.id ? "selected " : "") + (thread.status === "unread" ? "unread" : "")} onClick={() => void openThread(thread)}>
                <span className="mailbox-row-avatar">{(thread.sender_name || thread.sender_email || "?").slice(0,1).toLocaleUpperCase("ar-IQ")}</span>
                <span className="mailbox-row-copy">
                  <span className="mailbox-row-top"><b>{thread.sender_name || thread.sender_email}</b><time>{formatMailDate(thread.last_message_at)}</time></span>
                  <strong>{thread.subject || "(بدون عنوان)"}</strong>
                  <small>{thread.last_direction === "outbound" ? "أنت: " : ""}{(thread.snippet || "").replace(/\s+/g," ").trim() || "لا يوجد نص؛ قد تحتوي الرسالة على مرفق فقط"}</small>
                  <span className="mailbox-row-tags">{thread.attachment_count > 0 && <em className="mailbox-row-attachments" title={thread.attachment_count + " مرفق"} aria-label={thread.attachment_count + " مرفق"}><Paperclip size={11}/><span>{thread.attachment_count}</span></em>}{thread.message_count > 1 && <em>{thread.message_count} رسائل</em>}{thread.status === "archived" && <em>مؤرشفة</em>}</span>
                </span>
                {thread.status === "unread" && <span className="mailbox-unread-dot" aria-label="غير مقروءة"/>}
              </button>
            ))}
            {!loading && !threads.length && !error && <div className="mailbox-empty"><Mail size={26}/><b>ماكو رسائل بهذا المجلد</b><span>راح تظهر هنا الرسائل الواردة إلى {mailbox}</span></div>}
          </div>
          {cursor && <button className="mailbox-load-more" type="button" onClick={() => void loadMore()} disabled={moreLoading}>{moreLoading ? "جارٍ التحميل…" : "تحميل رسائل أقدم"}</button>}
        </section>

        <section className="mailbox-reader">
          {!selectedId && <div className="mailbox-reader-empty"><Mail size={42}/><b>اختار رسالة حتى تفتحها</b><span>تظهر تفاصيل المرسل والمحتوى والمرفقات هنا، مثل تجربة Gmail.</span></div>}
          {selectedId && detailLoading && <div className="mailbox-empty"><RefreshCw size={20} className="mailbox-spin"/> جارٍ فتح الرسالة…</div>}
          {selectedId && !detailLoading && detail && (
            <>
              <header className="mailbox-reader-toolbar">
                <button type="button" className="mailbox-back" onClick={closeDetail}><ArrowLeft size={17}/> رجوع للقائمة</button>
                <div className="mailbox-reader-actions">
                  {detail.status === "archived"
                    ? <button type="button" onClick={() => void runAction("restore")} disabled={actionLoading} title="استعادة من الأرشيف"><Inbox size={17}/><span>استعادة</span></button>
                    : <button type="button" onClick={() => void runAction("archive")} disabled={actionLoading} title="أرشفة"><Archive size={17}/><span>أرشفة</span></button>}
                  <button type="button" onClick={() => void runAction("unread")} disabled={actionLoading} title="تحديد كغير مقروءة"><MailOpen size={17}/><span>غير مقروءة</span></button>
                  <button type="button" onClick={() => void refresh()} disabled={loading} title="تحديث"><RefreshCw size={17}/></button>
                  {<button type="button" className="mailbox-delete-action" onClick={() => setDeleteTarget({kind:"thread",id:detail.id,label:detail.subject || "هذه المحادثة"})} disabled={actionLoading} title="حذف المحادثة نهائياً"><Trash2 size={17}/><span>حذف المحادثة</span></button>}

                </div>
              </header>
              <div className="mailbox-reading-scroll">
                <h3 className="mailbox-subject">{detail.subject || "(بدون عنوان)"}</h3>
                <div className="mailbox-labels"><span className="mailbox-label-inbox">{detail.status === "archived" ? "المؤرشفة" : "صندوق الوارد"}</span><span>{detail.mailbox}</span></div>
                {messages.map((message, index) => (
                  <article key={message.id} className="mailbox-message">
                    <div className="mailbox-message-head">
                      <span className="mailbox-message-avatar">{(message.direction === "outbound" ? "س" : detail.sender_name || detail.sender_email).slice(0,1).toLocaleUpperCase("ar-IQ")}</span>
                      <div className="mailbox-message-from">
                        <b>{message.direction === "outbound" ? "ست البيت" : (detail.sender_name || message.from_email)}</b>
                        <small dir="ltr">{message.from_email}</small>
                      </div>
                      <time>{formatMailDate(message.created_at)}</time>
                      <button type="button" className="mailbox-details-toggle" onClick={() => setDetailsExpanded(v => !v)} aria-label="تفاصيل الرسالة"><ChevronDown size={16}/></button>
                      {<button type="button" className="mailbox-message-delete" onClick={() => setDeleteTarget({kind:"message",id:message.id,label:message.subject || detail.subject || "هذه الرسالة"})} disabled={actionLoading} aria-label="حذف الرسالة نهائياً" title="حذف الرسالة ومرفقاتها نهائياً"><Trash2 size={15}/></button>}

                    </div>
                    {detailsExpanded && (
                      <div className="mailbox-message-details">
                        <div><b>من</b><span dir="ltr">{message.from_email}</span></div>
                        <div><b>إلى</b><span dir="ltr">{message.to_email}</span></div>
                        <div><b>التاريخ</b><span>{formatFullDate(message.created_at)}</span></div>
                        {message.message_id && <div><b>معرّف الرسالة</b><span dir="ltr">{message.message_id}</span></div>}
                        {message.forward_status === "forwarded" && <div><b>تحويل Gmail</b><span className="mailbox-status-ok"><Check size={13}/> تم التحويل</span></div>}
                        {message.forward_status === "failed" && <div><b>تحويل Gmail</b><span className="mailbox-status-failed">تعذر التحويل</span></div>}
                      </div>
                    )}
                    <div className="mailbox-message-body">{message.text_body?.trim() || <span className="mailbox-no-text">لا يوجد نص مكتوب في هذه الرسالة.</span>}</div>
                    {!!message.attachments?.length && (
                      <div className="mailbox-attachments">
                        <div className="mailbox-attachments-heading"><Paperclip size={15}/><b>{message.attachments.length} مرفق</b></div>
                        <div className="mailbox-attachment-grid">
                          {message.attachments.map(file => (
                            <div className="mailbox-attachment" key={file.id}>
                              {isImage(file.content_type) ? <a href={"/api/mail/attachments/"+encodeURIComponent(file.id)+"?view=1"} target="_blank" rel="noreferrer" className="mailbox-attachment-preview"><img src={"/api/mail/attachments/"+encodeURIComponent(file.id)+"?view=1"} alt={file.filename} loading="lazy"/></a> : <div className="mailbox-attachment-file"><FileText size={26}/></div>}
                              <div className="mailbox-attachment-info"><b title={file.filename}>{file.filename}</b><small>{formatBytes(file.size_bytes)}</small></div>
                              <a className="mailbox-download" href={"/api/mail/attachments/"+encodeURIComponent(file.id)} download={file.filename}><Download size={15}/> تنزيل</a>
                              {<button type="button" className="mailbox-attachment-delete" onClick={() => setDeleteTarget({kind:"attachment",id:file.id,label:file.filename})} disabled={actionLoading} title="حذف المرفق نهائياً"><Trash2 size={14}/> حذف المرفق</button>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
                { (
                  <div className="mail-composer mail-composer-reply">
                    <div className="mail-composer-heading"><span className="mail-composer-icon"><Send size={17}/></span><div><b>اكتب ردك</b><small dir="ltr">{detail.sender_email}</small></div></div>
                    <textarea className="mail-composer-body" value={replyText} onChange={event => setReplyText(event.target.value)} rows={5} maxLength={100000} placeholder="اكتب ردك هنا…"/>
                    <div className="mail-composer-bottom">
                      <label className="mail-attach-button"><Paperclip size={16}/> إرفاق ملفات<input type="file" multiple onChange={event=>{const picked=Array.from(event.target.files||[]);setReplyFiles(current=>[...current,...picked].slice(0,5));event.currentTarget.value="";}}/></label>
                      <span className="mail-composer-limit">5 ملفات · 20 MB إجمالي</span>
                      <button type="button" className="mail-send-button" onClick={() => void sendReply()} disabled={actionLoading || (!replyText.trim() && !replyFiles.length)}>{actionLoading ? "جارٍ الإرسال…" : <><Send size={15}/> إرسال الرد</>}</button>
                    </div>
                    {!!replyFiles.length && <div className="mail-selected-files">{replyFiles.map((file,index)=><span key={index}><FileText size={14}/>{file.name}<small>{formatBytes(file.size)}</small><button type="button" onClick={()=>setReplyFiles(current=>current.filter((_,i)=>i!==index))} aria-label="إزالة المرفق"><X size={13}/></button></span>)}</div>}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {composeOpen && (
        <div className="mailbox-delete-overlay mail-compose-overlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!actionLoading)setComposeOpen(false);}}>
          <section className="mail-compose-dialog" role="dialog" aria-modal="true" aria-labelledby="mailbox-compose-title">
            <header className="mail-compose-header"><span className="mail-composer-icon"><Mail size={19}/></span><div><h3 id="mailbox-compose-title">رسالة جديدة</h3><p>إرسال من عنوان ست البيت المحدد إلى المستلم</p></div><button type="button" onClick={()=>setComposeOpen(false)} disabled={actionLoading} aria-label="إغلاق"><X size={18}/></button></header>
            {composeFeedback && <div role="status" aria-live="polite" className={composeFeedback.startsWith("نجح الإرسال") ? "mailbox-inline-notice" : "mailbox-inline-error"}>{composeFeedback}</div>}
            <div className="mail-compose-fields">
              <div className="mail-sender-picker" role="group" aria-label="اختيار عنوان المرسل">
                <span className="mail-sender-picker-title">المرسل الفعلي للرسالة</span>
                <div className="mail-sender-options">
                  {senderMailboxes.map(address => {
                    const isInfo = address === "info@dolma.cc";
                    const selected = composeMailbox === address;
                    return <button key={address} type="button" aria-pressed={selected}
                      onClick={() => setComposeMailbox(address)}
                      style={{flex:1,minWidth:0,padding:"13px 12px",borderRadius:14,border:selected?"2px solid #78834a":"1px solid #dfe3d5",background:selected?"linear-gradient(135deg,#f7f8ed,#ffffff)":"#fff",color:"#303522",textAlign:"right",cursor:"pointer",boxShadow:selected?"0 5px 16px rgba(93,105,55,.12)":"none"}}>
                      <span style={{display:"flex",alignItems:"center",gap:8,fontWeight:800}}>
                        <span aria-hidden="true" style={{width:10,height:10,borderRadius:20,background:selected?"#78834a":"#c6cbb8",display:"inline-block"}}/>
                        {isInfo?"المعلومات العامة":"دعم الزبائن"}
                        {selected && <span style={{marginInlineStart:"auto",fontSize:11,color:"#66723e"}}>محدد</span>}
                      </span>
                      <span dir="ltr" style={{display:"block",fontSize:12,marginTop:7,opacity:.78,textAlign:"left"}}>{address}</span>
                    </button>;
                  })}
                </div>
                <small style={{display:"block",marginTop:7,color:"#65704c"}}>سيظهر هذا العنوان في خانة «من» لدى المستلم.</small>
              </div>
              <label><span>إلى</span><input type="email" dir="ltr" value={composeTo} onChange={event=>setComposeTo(event.target.value)} placeholder="recipient@example.com" autoComplete="off"/></label>
              <label><span>الموضوع</span><input value={composeSubject} onChange={event=>setComposeSubject(event.target.value)} maxLength={500} placeholder="عنوان الرسالة"/></label>
            </div>
            <label className="mail-compose-message-label"><span>نص الرسالة</span><textarea className="mail-composer-body" value={composeText} onChange={event=>setComposeText(event.target.value)} rows={7} maxLength={100000} placeholder="اكتب رسالتك هنا…"/></label>
            <div className="mail-compose-attachments"><label className="mail-attach-button"><Paperclip size={17}/> إرفاق ملفات<input type="file" multiple onChange={event=>{const picked=Array.from(event.target.files||[]);setComposeFiles(current=>[...current,...picked].slice(0,5));event.currentTarget.value="";}}/></label><small>صور ومستندات وملفات · 5 ملفات كحد أقصى · 20 MB إجمالي</small></div>
            {!!composeFiles.length && <div className="mail-selected-files">{composeFiles.map((file,index)=><span key={index}><FileText size={14}/>{file.name}<small>{formatBytes(file.size)}</small><button type="button" onClick={()=>setComposeFiles(current=>current.filter((_,i)=>i!==index))} aria-label="إزالة المرفق"><X size={13}/></button></span>)}</div>}
            <footer className="mail-compose-footer"><button type="button" className="mail-compose-cancel" disabled={actionLoading} onClick={()=>setComposeOpen(false)}>إلغاء</button><button type="button" className="mail-send-button" disabled={actionLoading || !composeTo.trim() || !composeSubject.trim() || (!composeText.trim()&&!composeFiles.length)} onClick={()=>void sendNewMail()}>{actionLoading ? "جارٍ الإرسال…" : <><Send size={16}/> إرسال عبر Resend</>}</button></footer>
          </section>
        </div>
      )}
      {deleteTarget && (
        <div className="mailbox-delete-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !actionLoading) setDeleteTarget(null); }}>
          <section className="mailbox-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="mailbox-delete-title">
            <div className="mailbox-delete-icon"><Trash2 size={21}/></div>
            <h3 id="mailbox-delete-title">{deleteTarget.kind === "thread" ? "حذف المحادثة نهائياً؟" : deleteTarget.kind === "message" ? "حذف الرسالة نهائياً؟" : "حذف المرفق نهائياً؟"}</h3>
            <p>{deleteTarget.kind === "attachment" ? "راح ينحذف الملف نفسه من R2 وسجلّه من D1، وتبقى الرسالة وبقية المرفقات. الحذف نهائي وماكو استعادة من داخل لوحة الإدارة." : "راح ينحذف المحتوى من قاعدة D1، وتنحذف ملفاته المرتبطة فعلياً من R2. الحذف نهائي وماكو استعادة من داخل لوحة الإدارة."}</p>
            <div className="mailbox-delete-subject">{deleteTarget.label}</div>
            <div className="mailbox-delete-actions">
              <button type="button" className="mailbox-delete-cancel" disabled={actionLoading} onClick={() => setDeleteTarget(null)}>إلغاء</button>
              <button type="button" className="mailbox-delete-confirm" disabled={actionLoading} onClick={() => void confirmPermanentDelete()}>{actionLoading ? "جارٍ الحذف من D1 وR2…" : "تأكيد الحذف النهائي"}</button>
            </div>
          </section>
        </div>
      )}
      <div className="mailbox-footnote"><ShieldCheck size={14}/> {isProduction ? "هذه الواجهة تتصل بقاعدة بريد الإنتاج ومخزن R2 الإنتاجي." : "هذه الواجهة تقرأ من قاعدة D1 ومخزن R2 المعاينين فقط."}</div>
    </section>
  );
}
