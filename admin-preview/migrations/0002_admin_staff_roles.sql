-- Apply only to dolma-owner-auth-preview.
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('owner','support','orders')),
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_login INTEGER
);
ALTER TABLE admin_sessions ADD COLUMN actor_id TEXT;
ALTER TABLE admin_sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'owner';
ALTER TABLE admin_sessions ADD COLUMN label TEXT NOT NULL DEFAULT 'المالك';
CREATE INDEX IF NOT EXISTS idx_admin_sessions_actor ON admin_sessions(actor_id,expires_at);
CREATE INDEX IF NOT EXISTS idx_admin_users_enabled ON admin_users(enabled,role);
