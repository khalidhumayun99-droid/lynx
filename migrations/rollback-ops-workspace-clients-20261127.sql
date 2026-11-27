-- RESTORE ONLY if rolling a Worker back to #192 (or earlier) after the
-- ops_workspace_clients table has been retired. This is a private repository
-- snapshot of historical 42 client IDs/enrollment provenance; no names, logs,
-- workbooks, campaign data or employee credentials are included.
-- Active production version after cutover MUST NOT use this table.
-- Rollback steps: restore this table/triggers before activating old Worker.
-- After restoration, run SELECT COUNT(*) FROM ops_workspace_clients; expected 42
-- plus any new clients enrolled after the snapshot (if applicable).
CREATE TABLE IF NOT EXISTS ops_workspace_clients (
 client_id INTEGER PRIMARY KEY NOT NULL REFERENCES client_registry(client_id) ON DELETE RESTRICT,
 enrollment_source TEXT NOT NULL DEFAULT 'ops_legacy_mapping_cutover_20261127',
 enrolled_at_utc TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2002,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2003,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2006,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2007,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2008,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2010,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2011,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2012,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2013,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2014,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2015,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2016,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2018,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2019,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2020,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2022,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2023,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2024,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2025,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2027,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2028,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2029,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2030,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2031,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2032,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2033,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2035,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2036,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2037,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2038,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2039,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2041,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2042,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2043,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2044,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2046,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2047,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2048,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2050,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2051,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2053,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');
INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source,enrolled_at_utc) VALUES (2055,'ops_legacy_mapping_cutover_20261127','2026-11-27T11:54:18.472Z');

-- Restore original conditional triggers (not used in the new direct registry flow).
CREATE TRIGGER IF NOT EXISTS trg_ops_auto_enroll_active_client_insert_20261127
AFTER INSERT ON client_registry
WHEN NEW.operational_active = 1
BEGIN
  INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source)
  VALUES (NEW.client_id,'auto_client_registry_active_20261127');
END;

CREATE TRIGGER IF NOT EXISTS trg_ops_auto_enroll_active_client_update_20261127
AFTER UPDATE OF operational_active ON client_registry
WHEN NEW.operational_active = 1 AND OLD.operational_active IS NOT 1
BEGIN
  INSERT OR IGNORE INTO ops_workspace_clients (client_id,enrollment_source)
  VALUES (NEW.client_id,'auto_client_registry_active_20261127');
END;
