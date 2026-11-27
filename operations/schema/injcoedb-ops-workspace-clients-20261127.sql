-- injcoedb, NOT the Cleaner D1 database. Migration applied 2026-11-27.
-- Copy only the approved 42 Ops account memberships into CHUCK's identity DB.
-- No client/user names or assignment mappings are duplicated here.
-- Never auto-enroll all clients: the old Operations Hub only showed these 42.
CREATE TABLE IF NOT EXISTS ops_workspace_clients (
  client_id INTEGER PRIMARY KEY NOT NULL REFERENCES client_registry(client_id) ON DELETE RESTRICT,
  enrollment_source TEXT NOT NULL DEFAULT 'ops_legacy_mapping_cutover_20261127',
  enrolled_at_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- Seed completed and verified from 42 exact client-name matches with legacy Ops
-- mapping (no aliases). Deployment check: SELECT COUNT(*) FROM ops_workspace_clients = 42.
