# LYNX Operations Hub foundation

**Source-only feature branch; NOT deployed.** No changes to CHUCK, the LYNX website, or the existing `coe_workbooks` table.

- `operations/migrations/0001_create_ops_tables.sql` adds `ops_account_mapping` and `ops_sheet_tracking`.
- `operations/migrations/0002_seed_accounts.sql` seeds 42 approved account-to-SIR/ATL mappings, including Equimin and Swiss alias correction. Existing account rows are not overwritten on repeat.
- `operations/src/index.ts` is a standalone D1-backed API; reads only workbooks where `stage='COMPLETED' AND status='COMPLETED'`. `total_rows` is the total leads field.
- Sharing: SHARED / NOT_SHARED (manual; NULL = not recorded). Client verification: NOT_SENT / AWAITING_REPLY / APPROVED / CHANGES_REQUESTED (manual; NULL = not recorded). No Teams/OS method. Dates are manually entered.
- `next_delivery_due_date` belongs to the client; `client_followup_due_date` belongs to the workbook.
- Access verification is **fail-closed** using a signed Cloudflare Access JWT (RS256/JWKS), exact audience, issuer and company-email checks. Roles use verified employee emails, **not** SIR/SDR selector UI labels or display names.
- Manager emails, team domain and audience must be configured privately before use. The seed intentionally has no unverified employee emails; such staff cannot access their accounts until verified identities are filled.

## Private API endpoints

GET `/api/operations/accounts`, GET `/api/operations/sheets`, GET `/api/operations/summary`, PATCH `/api/operations/sheets/{workbook_id}`, PATCH `/api/operations/accounts/{account_id}`.
PATCH requires JSON `expectedVersion` for optimistic locking. ATL may edit only sheet sharing fields; assigned SIR/manager may edit verification and account deadlines.

## Migration and deployment gates

Before applying to **remote** `coecleanerdb`: take a database backup/Time Travel bookmark, confirm target table names are unused, and review migrations. No migrations are automatically applied by CI. Example: `npx wrangler d1 migrations apply coecleanerdb --remote --config operations/wrangler.jsonc` after approval. Validate 42 seeded accounts and existing source table unchanged.

**Do not deploy this Worker publicly.** `workers_dev=false`; publish behind a LYNX service binding only after employee emails and Cloudflare Access policy are verified. The private Worker requires `OPS_ACCESS_TEAM_DOMAIN`, `OPS_ACCESS_AUD`, and `OPS_MANAGER_EMAILS`; allowed email domain is `insidejobsales.com`. This branch does not add any LYNX frontend route or production deployment workflow.

**Scaling note:** initial list is capped at 2000 completed records and reports `scan_truncated`; implement indexed/cursor pagination before full-scale rollout. Client names are parsed with `CLIENT_YEAR_MONTH_WEEK_CAMPAIGN`, normalized for exact mapping; unmatched names remain explicitly marked for managers and hidden from assigned-user views.
