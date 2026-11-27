-- Retirement migration; apply to remote injcoedb ONLY after LYNX Worker
-- that no longer queries ops_workspace_clients is deployed and smoke-checked.
-- GitHub source-of-truth: docs/CLIENT_REGISTRY_DIRECT_CUTOVER_20261127.md
--
-- Preconditions:
-- 1. Cloudflare's current LYNX Worker has no SQL references to this table.
-- 2. Current client_registry entries remain operationally active/inactive as verified.
-- 3. Relevant client_team_assignments and reporting lines remain unchanged.
-- 4. Legacy coecleanerdb.ops_account_mapping is separate; do NOT touch it.
-- 5. Keep the previous LYNX Worker for rollback, but note that v192 queries
--    this table and cannot safely be restored after it is dropped.
--
-- Existing 42 enrollment rows were a temporary visibility snapshot, not
-- the canonical client registry. No client ID or client record is deleted.
DROP TRIGGER IF EXISTS trg_ops_auto_enroll_active_client_insert_20261127;
DROP TRIGGER IF EXISTS trg_ops_auto_enroll_active_client_update_20261127;
DROP TABLE IF EXISTS ops_workspace_clients;
