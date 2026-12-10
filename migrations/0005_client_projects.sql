CREATE TABLE IF NOT EXISTS client_accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS client_projects (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  revision TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS client_projects_owner ON client_projects(client_id, updated_at);
CREATE TABLE IF NOT EXISTS client_sessions (
  digest TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
  key_version TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS client_sessions_expiry ON client_sessions(expires);
CREATE INDEX IF NOT EXISTS client_sessions_owner ON client_sessions(client_id);
