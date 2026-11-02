-- LYNX Operations Hub. Separate tables only. Does not modify coe_workbooks.
-- D1 migration 0001.
CREATE TABLE ops_account_mapping (
 account_id TEXT PRIMARY KEY,
 client_name TEXT NOT NULL,
 client_key TEXT NOT NULL UNIQUE,
 aliases_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(aliases_json) AND json_type(aliases_json)='array'),
 sir_name TEXT NOT NULL,
 atl_name TEXT NOT NULL,
 sir_email TEXT,
 atl_email TEXT,
 next_delivery_due_date TEXT CHECK(next_delivery_due_date IS NULL OR
   (length(next_delivery_due_date)=10 AND next_delivery_due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
 delivery_schedule_note TEXT,
 is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN(0,1)),
 record_version INTEGER NOT NULL DEFAULT 1 CHECK(record_version>=1),
 updated_by TEXT,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX idx_ops_account_client_name ON ops_account_mapping(client_name COLLATE NOCASE);
CREATE INDEX idx_ops_account_sir ON ops_account_mapping(sir_name,is_active);
CREATE INDEX idx_ops_account_atl ON ops_account_mapping(atl_name,is_active);
CREATE INDEX idx_ops_account_next_delivery ON ops_account_mapping(is_active,next_delivery_due_date);

-- Sparse manual state: NULL = not recorded; not a third sharing option.
-- Deliberately no physical FK to CHUCK-owned coe_workbooks.
CREATE TABLE ops_sheet_tracking (
 workbook_id TEXT PRIMARY KEY,
 sdr_sharing_status TEXT CHECK(sdr_sharing_status IS NULL OR sdr_sharing_status IN('SHARED','NOT_SHARED')),
 sdr_shared_date TEXT CHECK(sdr_shared_date IS NULL OR
   (length(sdr_shared_date)=10 AND sdr_shared_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
 shared_to_atl_name TEXT,
 client_verification_status TEXT CHECK(client_verification_status IS NULL OR
   client_verification_status IN('NOT_SENT','AWAITING_REPLY','APPROVED','CHANGES_REQUESTED')),
 client_shared_date TEXT CHECK(client_shared_date IS NULL OR
   (length(client_shared_date)=10 AND client_shared_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
 client_response_date TEXT CHECK(client_response_date IS NULL OR
   (length(client_response_date)=10 AND client_response_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
 client_followup_due_date TEXT CHECK(client_followup_due_date IS NULL OR
   (length(client_followup_due_date)=10 AND client_followup_due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
 campaign_focus TEXT,
 priority_notes TEXT,
 manager_notes TEXT,
 record_version INTEGER NOT NULL DEFAULT 1 CHECK(record_version>=1),
 updated_by TEXT,
 created_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT(strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_ops_sheet_sharing ON ops_sheet_tracking(sdr_sharing_status);
CREATE INDEX idx_ops_sheet_client_status ON ops_sheet_tracking(client_verification_status);
CREATE INDEX idx_ops_sheet_followup ON ops_sheet_tracking(client_followup_due_date);
