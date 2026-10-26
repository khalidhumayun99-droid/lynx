-- COE OPS dedicated Cloudflare D1 database, never apply to coecleanerdb.
-- Separate workbook identity from immutable daily operational events.
-- Apply ONLY to an approved, newly created coe-ops database.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS ops_workbooks (
  workbook_id TEXT PRIMARY KEY NOT NULL,
  workbook_name TEXT NOT NULL,
  workbook_owner TEXT NOT NULL DEFAULT '',
  client TEXT,
  campaign TEXT,
  focus TEXT,
  contacts INTEGER CHECK (contacts IS NULL OR contacts >= 0),
  file_url TEXT,
  cleaner_timestamp TEXT,
  first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_synced_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS ops_events (
  id TEXT PRIMARY KEY NOT NULL,
  workbook_id TEXT NOT NULL REFERENCES ops_workbooks(workbook_id),
  kind TEXT NOT NULL CHECK (kind IN ('sdr_share','client_sent','client_reply','focus_change')),
  occurred_on TEXT NOT NULL CHECK (length(occurred_on) = 10),
  recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  actor_id TEXT NOT NULL,
  recipient TEXT,
  channel TEXT,
  contacts INTEGER CHECK (contacts IS NULL OR contacts >= 0),
  due_on TEXT,
  request_id TEXT REFERENCES ops_events(id),
  outcome TEXT CHECK (outcome IS NULL OR outcome IN ('received','approved','changes_requested','clarification','rejected')),
  focus TEXT,
  priority TEXT CHECK (priority IS NULL OR priority IN ('normal','high')),
  note TEXT,
  CHECK (kind != 'client_reply' OR request_id IS NOT NULL),
  CHECK (kind != 'sdr_share' OR recipient IS NOT NULL),
  CHECK (kind != 'client_sent' OR recipient IS NOT NULL),
  CHECK (kind != 'focus_change' OR focus IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_ops_events_day ON ops_events(occurred_on DESC, id);
CREATE INDEX IF NOT EXISTS idx_ops_events_workbook ON ops_events(workbook_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_ops_events_kind ON ops_events(kind, occurred_on DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ops_client_reply_once ON ops_events(request_id) WHERE kind = 'client_reply';
CREATE INDEX IF NOT EXISTS idx_ops_workbooks_owner ON ops_workbooks(workbook_owner);
