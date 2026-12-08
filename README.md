# LYNX historical archive — 2026-12-08

**ARCHIVE ONLY. DO NOT MERGE, BUILD, DEPLOY OR REBASE THIS REF.**

This ref contains a metadata-only tree; its synthetic parent commits retain the exact original Git ancestry of the archived cleanup candidates. It is NOT a release, a code consolidation, or a production rollback target. Main is unchanged by the archive. Unreconciled and open-PR branches remain on their original refs. No raw customer records or credentials are copied into the ledger.

Source main: `e57bd393a14b7a0e1235dcd7ef8637b64d7ec28e`

- 257 original branch refs inventoried, 216 pull requests catalogued, 212 candidate branch heads anchored (211 unique non-main SHAs).
- Classification: {"ARCHIVED_CLEANUP_CANDIDATE":203,"KEEP_UNRECONCILED":27,"HOLD_WORKFLOW_REFERENCE":9,"KEEP_OPEN_PR":17,"KEEP_MAIN":1}.
- branch-manifest.json: every original branch name, SHA, PR links, decision and workflow-reference hold.
- pull-request-ledger.json: chronological PR metadata and merge evidence, not production acceptance evidence.

Recreate an archived branch with `git fetch origin archive/history-2026-12-08-do-not-merge && git branch recovered/name <head_sha>`. To restore its original remote name, check for conflicts and push the recovered ref deliberately. Never merge this metadata-only history anchor into main. Do not delete this archive before replacing it with a verified durable Git tag or equivalent backup.

Deletion gate: verify current branch SHA still matches the manifest, no open head/base PR, no protection, no running/required workflow or preview/deployment dependency, and confirm ancestry in this archive. HOLD_WORKFLOW_REFERENCE requires separate retirement of the legacy workflow dependency. An exact merged PR is not proof of production deployment; use the release ledger for that. No deletions are authorized by the file itself.

Historical production milestones: PR #215 workspace consolidation; #216 client intelligence canvas; #217 assignment compatibility; #218 Campaign Studio; #220 PM campaign portfolio access. PR #219 is still pending per latest handoff; production acceptance remains separate from code archival.
