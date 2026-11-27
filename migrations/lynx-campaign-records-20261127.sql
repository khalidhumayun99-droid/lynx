-- LYNX Ops Hub / Campaign Launcher, single new table in injcoedb.
-- Root campaign, task, employee note, metric, member, document and audit event
-- are differentiated by record_type. These are NOT separate SQL tables.
-- This migration is additive. Existing Cleaner data is untouched.
CREATE TABLE IF NOT EXISTS campaign_records (
  record_id TEXT PRIMARY KEY NOT NULL,
  campaign_id TEXT NOT NULL REFERENCES campaign_records(record_id) ON DELETE RESTRICT,
  client_id INTEGER NOT NULL REFERENCES client_registry(client_id) ON DELETE RESTRICT,
  record_type TEXT NOT NULL CHECK(record_type IN
    ('CAMPAIGN','TASK','NOTE','EVENT','METRIC','MEMBER','DOCUMENT')),
  title TEXT NOT NULL DEFAULT '' CHECK(length(title)<=300),
  owner_user_id INTEGER REFERENCES user_registry(user_id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(length(status) BETWEEN 1 AND 40),
  due_date TEXT CHECK(due_date IS NULL OR
    (due_date GLOB '[12][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'
      AND date(due_date)=due_date)),
  payload_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(payload_json) AND length(payload_json)<=65536),
  record_version INTEGER NOT NULL DEFAULT 0 CHECK(record_version>=0),
  created_by_user_id INTEGER NOT NULL REFERENCES user_registry(user_id) ON DELETE RESTRICT,
  updated_by_user_id INTEGER REFERENCES user_registry(user_id) ON DELETE RESTRICT,
  created_at_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK(record_type!='CAMPAIGN' OR record_id=campaign_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS campaign_records_single_root
  ON campaign_records(campaign_id) WHERE record_type='CAMPAIGN';
CREATE INDEX IF NOT EXISTS campaign_records_by_campaign
  ON campaign_records(campaign_id,record_type,created_at_utc);
CREATE INDEX IF NOT EXISTS campaign_records_tasks_by_owner
  ON campaign_records(record_type,owner_user_id,status,due_date);
CREATE INDEX IF NOT EXISTS campaign_records_client
  ON campaign_records(client_id,record_type);
-- Idempotent submissions prevent a lost HTTP response from creating a second campaign.
CREATE UNIQUE INDEX IF NOT EXISTS campaign_records_request_id
  ON campaign_records(created_by_user_id,json_extract(payload_json,'$.requestId'))
  WHERE record_type='CAMPAIGN' AND json_extract(payload_json,'$.requestId') IS NOT NULL;
-- Enforce same-client references so a child cannot be attached to another client's campaign.
CREATE TRIGGER IF NOT EXISTS campaign_records_client_match
BEFORE INSERT ON campaign_records WHEN NEW.record_type!='CAMPAIGN'
BEGIN
  SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM campaign_records parent
    WHERE parent.record_id=NEW.campaign_id
      AND parent.record_type='CAMPAIGN'
      AND parent.client_id=NEW.client_id
  ) THEN RAISE(ABORT,'Campaign client mismatch or missing parent') END;
END;
-- Historical events are immutable, and no row is hard-deleted.
CREATE TRIGGER IF NOT EXISTS campaign_records_immutable_events
BEFORE UPDATE ON campaign_records WHEN OLD.record_type='EVENT'
BEGIN SELECT RAISE(ABORT,'Campaign event history is immutable'); END;
CREATE TRIGGER IF NOT EXISTS campaign_records_no_delete
BEFORE DELETE ON campaign_records
BEGIN SELECT RAISE(ABORT,'Archive campaigns or tasks; do not delete history'); END;
CREATE TRIGGER IF NOT EXISTS campaign_records_protect_identity
BEFORE UPDATE ON campaign_records
WHEN OLD.record_id!=NEW.record_id OR OLD.campaign_id!=NEW.campaign_id OR
     OLD.client_id!=NEW.client_id OR OLD.record_type!=NEW.record_type OR
     OLD.created_by_user_id!=NEW.created_by_user_id OR
     OLD.created_at_utc!=NEW.created_at_utc
BEGIN SELECT RAISE(ABORT,'Campaign identity and provenance cannot change'); END;
