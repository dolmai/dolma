-- DRAFT ONLY — do not apply without a separate explicit production approval.
-- Target: dolma-customer-auth-dev (87cd609c-e3bd-4469-9be7-10550b90e2e0)
-- This additive migration assumes the 2026-12-08 inspected schema:
-- admin_sessions exists with token_hash/created_at/expires_at/revoked_at,
-- and does NOT yet have actor_id, role, or label.
-- Verify the target database and columns again immediately before applying.

CREATE TABLE IF NOT EXISTS admin_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  read_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_created
  ON admin_notifications(created_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_admin_users_enabled
  ON admin_users(enabled,role);

CREATE TABLE IF NOT EXISTS customer_access_controls (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('banned','restricted')),
  reason TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'owner',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_customer_access_status
  ON customer_access_controls(status);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created
  ON admin_audit_log(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_login_attempts_ip_time
  ON admin_login_attempts(ip_hash,created_at);

-- One-time ALTERs. Do not rerun this file after a successful application.
ALTER TABLE admin_sessions ADD COLUMN actor_id TEXT;
ALTER TABLE admin_sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'owner';
ALTER TABLE admin_sessions ADD COLUMN label TEXT NOT NULL DEFAULT 'المالك';

CREATE INDEX IF NOT EXISTS idx_admin_sessions_actor
  ON admin_sessions(actor_id,expires_at);
