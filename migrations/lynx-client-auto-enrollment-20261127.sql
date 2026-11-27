-- LYNX Central Client Onboarding -> Ops Hub + Campaign Launcher.
-- ONLY existing tables: client_registry (truth) and ops_workspace_clients (eligibility).
-- No backfill: the existing 42-client scope and 16 preexisting out-of-scope
-- active clients are left unchanged, including older verified_onboarding rows.
-- A newly registered client becomes eligible only once its central registry
-- operational_active is explicitly 1. Identifiers, owners, Cleaner records,
-- employee permissions and all existing account mappings remain intact.
--
-- IMPORTANT: account_team_mapping is an existing verified onboarding entrypoint.
-- Its canonical trigger INSERTs/UPDATEs client_registry. This policy runs
-- when that entrypoint marks the central client operational_active=1.
-- R2 folders are NOT created here; they appear on the first campaign manifest.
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
