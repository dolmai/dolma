import type { Msg } from "./inboxData";
import { time } from "./inboxData";

type Props = {
  message: Msg;
  imageUrl?: string;
};

export default function MessageBubble({ message, imageUrl }: Props) {
  const isImageMessage =
    message.kind === "photo"
    || (message.kind === "document" && String(message.mime_type || "").startsWith("image/"));
  const hasCaption = !!message.body && !/^\[(?:photo|document)\]$/.test(message.body);

  return (
    <div className={"message-row " + (message.direction === "out" ? "out" : "in")}>
      <article>
        {isImageMessage
          ? imageUrl
            ? (
              <>
                <a className="inbox-photo-link" href={imageUrl} target="_blank" rel="noreferrer">
                  <img className="inbox-photo" src={imageUrl} alt="فتح الصورة المرفقة بحجم كامل" />
                </a>
                {hasCaption && <span className="message-caption">{message.body}</span>}
              </>
            )
            : <span>جاري تحميل الصورة...{hasCaption ? " " + message.body : ""}</span>
          : (message.body || "مرفق")}
        <time>{time(message.created_at)}</time>
      </article>
    </div>
  );
}
