-- COE OPS V1: one NEW table in EXISTING Cloudflare D1 database "coecleanerdb".
-- Proposed additive migration ONLY. Never apply before reviewing the real DB
-- schema, confirming a backup and testing against a separate local D1 copy.
-- This SQL does not ALTER or DROP any existing Cleaner tables.
--
-- Keep source metadata in coe_workbooks (already exists).
-- Use coe_ops_events for all daily SIR actions and manager reporting.
-- Deliberately no foreign key to coe_workbooks until workbook_id uniqueness,
-- types, cleaner versioning and cleanup behavior are verified.

CREATE TABLE IF NOT EXISTS coe_ops_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  workbook_id TEXT NOT NULL,
  -- Auto-captured from coe_workbooks at save time so weekly reports still
  -- identify the sheet if the cleaner later renames or removes its source row.
  workbook_name_snapshot TEXT NOT NULL,
  workbook_owner_snapshot TEXT,
  campaign_snapshot TEXT,
  action_type TEXT NOT NULL CHECK (
    action_type IN ('sdr_share','client_sent','client_reply','focus_change')
  ),
  activity_date TEXT NOT NULL CHECK (length(activity_date) = 10),
  logged_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  logged_by TEXT NOT NULL CHECK (length(trim(logged_by)) > 0),

  -- Present only on actions that need them.
  recipient TEXT,
  channel TEXT,
  contacts INTEGER CHECK (contacts IS NULL OR contacts >= 0),
  follow_up_on TEXT,
  verification_id TEXT,
  reply_outcome TEXT CHECK (
    reply_outcome IS NULL OR reply_outcome IN
    ('received','approved','changes_requested','clarification','rejected')
  ),
  sheet_focus TEXT,
  importance TEXT CHECK (importance IS NULL OR importance IN ('normal','high')),
  note TEXT,

  CHECK (action_type NOT IN ('sdr_share','client_sent') OR
    (recipient IS NOT NULL AND length(trim(recipient)) > 0)),
  CHECK (action_type != 'client_reply' OR
    (verification_id IS NOT NULL AND reply_outcome IS NOT NULL)),
  CHECK (action_type != 'focus_change' OR
    (sheet_focus IS NOT NULL AND length(trim(sheet_focus)) > 0))
);

CREATE INDEX IF NOT EXISTS idx_coe_ops_events_day
  ON coe_ops_events(activity_date DESC, logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_coe_ops_events_workbook
  ON coe_ops_events(workbook_id, logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_coe_ops_events_request
  ON coe_ops_events(verification_id, logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_coe_ops_events_actor
  ON coe_ops_events(logged_by, activity_date DESC);

-- The server must validate workbook_id exists in coe_workbooks before INSERT,
-- and fill snapshot fields from the trusted DB, never from browser-provided values,
-- validate linked client_sent verification_id belongs to the same workbook,
-- authorize the actor, validate ISO dates and prevent duplicate retries.
-- Client-side "SIR" selection is not authentication.
