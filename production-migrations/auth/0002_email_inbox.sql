-- Email inbox tables for support@dolma.cc and info@dolma.cc.
-- Apply only after Time Travel bookmark and a staging migration test.
-- Attachments are stored in a private R2 bucket; no public object URLs are exposed.

CREATE TABLE IF NOT EXISTS inbox_threads (
  id TEXT PRIMARY KEY,
  mailbox TEXT NOT NULL CHECK (mailbox IN ('support@dolma.cc','info@dolma.cc')),
  original_message_id TEXT,
  sender_email TEXT NOT NULL,
  sender_name TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '(بدون عنوان)',
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread','read','archived')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_message_at INTEGER NOT NULL,
  message_count INTEGER NOT NULL DEFAULT 1
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_inbox_threads_source
  ON inbox_threads(mailbox, original_message_id)
  WHERE original_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inbox_threads_mailbox_status_latest
  ON inbox_threads(mailbox, status, last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_inbox_threads_sender
  ON inbox_threads(sender_email, last_message_at DESC);

CREATE TABLE IF NOT EXISTS inbox_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES inbox_threads(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('inbound','outbound')),
  from_email TEXT NOT NULL,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  text_body TEXT NOT NULL DEFAULT '',
  message_id TEXT,
  in_reply_to TEXT,
  references_header TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'received' CHECK (delivery_status IN ('received','pending','sent','failed')),
  provider_message_id TEXT,
  forward_status TEXT NOT NULL DEFAULT 'not_applicable' CHECK (forward_status IN ('not_applicable','pending','forwarded','failed')),
  forward_error TEXT,
  created_at INTEGER NOT NULL,
  created_by TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_inbox_messages_message_id
  ON inbox_messages(thread_id, message_id)
  WHERE message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inbox_messages_recipient_message_id
  ON inbox_messages(to_email, message_id)
  WHERE message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_inbox_messages_thread_created
  ON inbox_messages(thread_id, created_at ASC);

CREATE TABLE IF NOT EXISTS inbox_attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES inbox_messages(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  object_key TEXT NOT NULL UNIQUE,
  content_id TEXT,
  disposition TEXT
);

CREATE INDEX IF NOT EXISTS idx_inbox_attachments_message
  ON inbox_attachments(message_id);
