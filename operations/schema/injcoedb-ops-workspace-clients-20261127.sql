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

-- Immutable central numeric IDs, resolved one-to-one against 42 legacy Ops
-- account names at the Nov 27 audit. This is an idempotent seed, not a new
-- account/employee mapping. It does not mutate client_registry.
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source)
SELECT c.client_id,'ops_legacy_mapping_cutover_20261127'
FROM client_registry c
WHERE c.operational_active=1
  AND c.client_id IN (2002,2003,2006,2007,2008,2010,2011,2012,2013,2014,2015,2016,2018,2019,2020,2022,2023,2024,2025,2027,2028,2029,2030,2031,2032,2033,2035,2036,2037,2038,2039,2041,2042,2043,2044,2046,2047,2048,2050,2051,2053,2055);
