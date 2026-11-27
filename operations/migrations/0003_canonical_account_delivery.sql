-- Existing ops_account_mapping is retained read-only for rollback.
-- Verified canonical client_id replaces duplicated client/SIR/ATL identity fields.
-- Live audit on 2026-11-27: no non-null delivery dates or notes were present
-- in the 42 legacy mappings, so no schedule values need copying.
CREATE TABLE IF NOT EXISTS ops_account_delivery_schedule (
  client_id INTEGER PRIMARY KEY NOT NULL,
  next_delivery_due_date TEXT CHECK(next_delivery_due_date IS NULL OR
    (length(next_delivery_due_date)=10 AND date(next_delivery_due_date)=next_delivery_due_date)),
  delivery_schedule_note TEXT,
  record_version INTEGER NOT NULL DEFAULT 1 CHECK(record_version>0),
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
