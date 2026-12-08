import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive, ArrowLeft, Bell, Check, ChevronDown, ChevronLeft, CircleAlert,
  Download, FileText, Inbox, Mail, MailOpen, Paperclip, RefreshCw, Search,
  Send, ShieldCheck, UserRound, X
} from "lucide-react";

type MailboxName = "support@dolma.cc" | "info@dolma.cc" | "mail-test@dolma.cc";
type Folder = "inbox" | "unread" | "archived" | "all";
type MailThread = {
  id: string; mailbox: MailboxName; sender_email: string; sender_name: string;
  subject: string; status: "unread" | "read" | "archived"; created_at: number;
  updated_at: number; last_message_at: number; message_count: number;
  snippet: string; last_direction: "inbound" | "outbound";
};
type MailAttachment = { id: string; filename: string; content_type: string; size_bytes: number };
type MailMessage = {
  id: string; direction: "inbound" | "outbound"; from_email: string; to_email: string;
  subject: string; text_body: string; message_id: string | null; in_reply_to: string | null;
  delivery_status: string; provider_message_id: string | null; forward_status: string;
  forward_error: string | null; created_at: number; attachments: MailAttachment[];
};
type MailSummary = Record<string, { total: number; unread: number }>;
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
    headers: { ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers }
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
  ? (bytes / 1024).toFixed(1) + " كيلوبايت" : (bytes / (1024 * 1024)).toFixed(2) + " ميغابايت";
const isImage = (mime: string) => ["image/jpeg", "image/png", "image/webp", "image/gif"].includes((mime || "").toLowerCase());

export default function Mailbox() {
  const isProduction = typeof window !== "undefined" && (
    window.location.hostname === "admin.dolma.cc" ||
    window.location.hostname === "dolma-admin.pages.dev" ||
    window.location.hostname.endsWith(".dolma-admin.pages.dev")
  );
  const availableMailboxes: MailboxName[] = isProduction
    ? ["support@dolma.cc", "info@dolma.cc"]
    : ["support@dolma.cc", "info@dolma.cc", "mail-test@dolma.cc"];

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

  const mailboxSummary = summary[mailbox] || { total: 0, unread: 0 };
  const selectedMessage = messages[0] || null;

  const loadSummary = useCallback(async () => {
    const data = await mailApi<{ summary: MailSummary }>("/api/mail/summary");
    setSummary(data.summary || {});
  }, []);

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
    try { await Promise.all([loadSummary(), loadThreads(false)]); }
    catch (e) { setError(e instanceof Error ? e.message : "تعذر تحديث صندوق البريد"); }
  }, [loadSummary, loadThreads]);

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

  const loadMore = async () => {
    if (!cursor || moreLoading) return;
    await loadThreads(true, cursor);
  };

  const closeDetail = () => { setSelectedId(null); setDetail(null); setMessages([]); };

  const folders: { id: Folder; label: string; count?: number; icon: React.ElementType }[] = [
    { id: "inbox", label: "صندوق الوارد", count: mailboxSummary.total, icon: Inbox },
    { id: "unread", label: "غير مقروءة", count: mailboxSummary.unread, icon: MailOpen },
    { id: "archived", label: "المؤرشفة", icon: Archive },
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
        <button className="mailbox-refresh" type="button" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={15} className={loading ? "mailbox-spin" : ""}/> تحديث
        </button>
      </div>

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
                  <span className="mailbox-row-tags">{thread.message_count > 1 && <em>{thread.message_count} رسائل</em>}{thread.status === "archived" && <em>مؤرشفة</em>}</span>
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
                  <button type="button" onClick={() => void runAction(detail.status === "unread" ? "unread" : "unread")} disabled={actionLoading} title="تحديد كغير مقروءة"><MailOpen size={17}/><span>غير مقروءة</span></button>
                  <button type="button" onClick={() => void refresh()} disabled={loading} title="تحديث"><RefreshCw size={17}/></button>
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
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
                <div className="mailbox-reply-disabled">
                  <div className="mailbox-reply-disabled-icon"><Send size={18}/></div>
                  <div><b>الرد من داخل صندوق البريد</b><p>واجهة الرد تُجهّز على نمط Gmail، لكن الإرسال الخارجي غير مفعّل حالياً في حساب Cloudflare. ما راح نخزن مسودة وهمية أو نظهر رسالة كأنها انرسلت.</p></div>
                  <button type="button" disabled title="بانتظار تهيئة خدمة الإرسال">إرسال الرد</button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
      {!isProduction && <div className="mailbox-footnote"><ShieldCheck size={14}/> هذه الواجهة تقرأ من قاعدة D1 ومخزن R2 المعاينين فقط، ولا تعرض أو تغيّر بريد الإنتاج.</div>}
    </section>
  );
}
