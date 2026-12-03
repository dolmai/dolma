-- Add a durable human-support flag without changing the existing conversation states.
ALTER TABLE conversations
ADD COLUMN needs_admin INTEGER NOT NULL DEFAULT 0
CHECK (needs_admin IN (0, 1));

CREATE INDEX IF NOT EXISTS idx_conversations_admin_inbox
ON conversations (status, needs_admin, updated_at DESC, id DESC);
