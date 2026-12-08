import PostalMime from "postal-mime";

const ALLOWED_MAILBOXES = new Set(["support@dolma.cc", "info@dolma.cc"]);
const MAX_MESSAGE_BYTES = 25 * 1024 * 1024;
const MAX_BODY_CHARS = 350_000;

const toHex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
const sha256 = async (value) => toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const randomId = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

export function htmlToText(html = "") {
  return String(html)
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .trim()
    .slice(0, MAX_BODY_CHARS);
}

function safeFilename(value, index) {
  const name = String(value || `attachment-${index + 1}`)
    .replaceAll("/", "_")
    .replaceAll("\\", "_")
    .replace(/[\x00-\x1f\x7f]/g, "_")
    .replace(/\.\./g, "_")
    .trim()
    .slice(0, 150);
  return name || `attachment-${index + 1}`;
}

export default {
  async email(message, env) {
    const mailbox = String(message.to || "").trim().toLowerCase();
    if (!ALLOWED_MAILBOXES.has(mailbox)) {
      message.setReject("This address is not configured for the Dolma inbox");
      return;
    }
    if (message.rawSize > MAX_MESSAGE_BYTES) {
      message.setReject("Message exceeds the supported size");
      return;
    }
    if (!env.MAIL_DB || !env.MAIL_ATTACHMENTS || !env.FORWARD_TO_EMAIL) {
      throw new Error("Mailbox Worker bindings are incomplete");
    }

    // raw is a single-use stream; parse it exactly once.
    const parsed = await PostalMime.parse(message.raw);
    const messageId = String(message.headers.get("message-id") || "").trim().slice(0, 998);
    const normalizedMessageId = messageId || null;
    const threadId = normalizedMessageId
      ? (await sha256(mailbox + "\0" + normalizedMessageId)).slice(0, 32)
      : randomId();

    let existing = null;
    if (normalizedMessageId) {
      existing = await env.MAIL_DB.prepare(
        "SELECT id FROM inbox_threads WHERE mailbox=? AND original_message_id=?"
      ).bind(mailbox, normalizedMessageId).first();
    }

    let firstMessageId = null;
    if (existing) {
      const row = await env.MAIL_DB.prepare(
        "SELECT id,forward_status FROM inbox_messages WHERE thread_id=? AND direction='inbound' ORDER BY created_at LIMIT 1"
      ).bind(existing.id).first();
      firstMessageId = row?.id || null;
      if (row?.forward_status === "forwarded") return;
    } else {
      const actualThreadId = threadId;
      const inboundId = randomId();
      const now = Math.floor(Date.now() / 1000);
      const senderEmail = String(message.from || parsed.from?.address || "").trim().slice(0, 254);
      const senderName = String(parsed.from?.name || "").trim().slice(0, 160);
      const subject = String(parsed.subject || message.headers.get("subject") || "(بدون عنوان)").slice(0, 500);
      const textBody = String(parsed.text || htmlToText(parsed.html || "")).slice(0, MAX_BODY_CHARS);
      const referencesHeader = String(message.headers.get("references") || "").slice(0, 4000);
      const inReplyTo = String(message.headers.get("in-reply-to") || "").slice(0, 998);
      const attachments = Array.isArray(parsed.attachments) ? parsed.attachments : [];

      const attachmentRows = [];
      for (let index = 0; index < attachments.length; index++) {
        const attachment = attachments[index];
        const content = attachment.content instanceof Uint8Array
          ? attachment.content
          : new Uint8Array(attachment.content || []);
        const filename = safeFilename(attachment.filename, index);
        const attachmentId = (await sha256(actualThreadId + "|" + index + "|" + filename)).slice(0, 32);
        const objectKey = `inbox/${actualThreadId}/${attachmentId}-${filename}`;
        await env.MAIL_ATTACHMENTS.put(objectKey, content, {
          httpMetadata: { contentType: "application/octet-stream" },
          customMetadata: { messageId: inboundId, originalType: String(attachment.mimeType || "application/octet-stream").slice(0, 120) }
        });
        attachmentRows.push({
          id: attachmentId,
          filename,
          contentType: String(attachment.mimeType || "application/octet-stream").slice(0, 120),
          size: content.byteLength,
          objectKey,
          contentId: attachment.contentId ? String(attachment.contentId).slice(0, 250) : null,
          disposition: attachment.disposition ? String(attachment.disposition).slice(0, 40) : null
        });
      }

      const statements = [
        env.MAIL_DB.prepare(
          "INSERT INTO inbox_threads(id,mailbox,original_message_id,sender_email,sender_name,subject,status,created_at,updated_at,last_message_at,message_count) VALUES(?,?,?,?,?,?,'unread',?,?,?,1)"
        ).bind(actualThreadId, mailbox, normalizedMessageId, senderEmail, senderName, subject, now, now, now),
        env.MAIL_DB.prepare(
          "INSERT INTO inbox_messages(id,thread_id,direction,from_email,to_email,subject,text_body,message_id,in_reply_to,references_header,delivery_status,forward_status,created_at) VALUES(?,?,'inbound',?,?,?,?,?,?,?,'received','pending',?)"
        ).bind(inboundId, actualThreadId, senderEmail, mailbox, subject, textBody, normalizedMessageId, inReplyTo, referencesHeader, now),
        ...attachmentRows.map((a) => env.MAIL_DB.prepare(
          "INSERT INTO inbox_attachments(id,message_id,filename,content_type,size_bytes,object_key,content_id,disposition) VALUES(?,?,?,?,?,?,?,?)"
        ).bind(a.id, inboundId, a.filename, a.contentType, a.size, a.objectKey, a.contentId, a.disposition))
      ];
      await env.MAIL_DB.batch(statements);
      firstMessageId = inboundId;
    }

    // Preserve the current Gmail forwarding destination. Persist first, forward second.
    // If forwarding fails, throw so the sending server can retry; do not silently lose mail.
    await message.forward(env.FORWARD_TO_EMAIL);
    if (firstMessageId) {
      await env.MAIL_DB.prepare(
        "UPDATE inbox_messages SET forward_status='forwarded',forward_error=NULL WHERE id=?"
      ).bind(firstMessageId).run();
    }
  }
};

export { MAX_BODY_CHARS, MAX_MESSAGE_BYTES, safeFilename };
