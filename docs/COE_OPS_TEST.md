# COE OPS — isolated browser prototype (not production)

## Goal
Validate the COE workflow with managers before building a live D1 integration.
The prototype is wired to the existing SIR \`/COEOps\` route **only on the
\`karan/coe-ops-local-test-20261026\` branch**. This does not deploy anything.

## Available functions (simplified pilot)
- **One page**, not three separate workflow tabs.
- Three daily summary counts: unique sheets shared today, current client replies pending, and replies received today.
- Search/filter one sheet table by name, ID, owner, campaign or focus.
- Short **SDR**, **Client / Reply**, and **Note** actions on each row. SDR distribution and client verification remain independent events.
- Quick forms for recipients, sharing channel, optional follow-up, reply outcome, targeting focus, and important notes.
- **Excel report** button creates a two-tab XLSX: `Daily Summary` and `Sheet Movements`. Today's activity only.
- **Import cleaner list** accepts CSV/XLS/XLSX with `workbook_id,workbook_name,workbook_owner` and any optional known metadata fields.
- Fictional demo records, local-browser persistence, and one-click reset.
- This is a UI-only local test. No actual file delivery, live D1 sync, multi-user tracking, authentication, or cloud writes.

## Test locally without replacing the production LYNX checkout

Windows CMD:

\`\`\`cmd
cd /d C:\projects
git clone https://github.com/khalidhumayun99-droid/lynx.git coe-ops-test
cd /d C:\projects\coe-ops-test
git fetch origin karan/coe-ops-local-test-20261026
git checkout -B coe-ops-test origin/karan/coe-ops-local-test-20261026
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
\`\`\`

Open the URL Vite prints (usually \`http://127.0.0.1:5173/COEOps\`).
**Never run \`wrangler deploy\` from this test checkout.**

## Using actual cleaner workbook metadata

In Cloudflare D1 Studio for \`coecleanerdb\`, run this read-only query:

\`\`\`sql
SELECT workbook_id, workbook_name, workbook_owner
FROM coe_workbooks
LIMIT 150;
\`\`\`

If Studio supports exporting query results as CSV, download the CSV and use
**Import coe_workbooks** in the local prototype. You can also export the entire
\`coe_workbooks\` table as CSV/XLSX, with the same three required columns.

**Do not upload contact data or API tokens to the pilot.** The browser import
does not access or modify D1. If your Studio cannot export CSV, use the built-in
sample records for initial testing. A future read-only Worker service binding
can replace this manual export once schema and access are verified.

## Acceptance tests for managers
1. Search a sample workbook and check workbook identity/owner.
2. Press **SDR** on one row; enter a recipient and save. Only SDR status should change.
3. Press **Client** on that row; enter client recipient and save. Client status should say awaiting reply.
4. Press **Reply**, select a neutral reply or outcome, and save. The pending count must decrease without changing SDR status.
5. Press **Note**, enter a focus update, optionally mark important; the row should display the new focus.
6. Press **Excel report**; check `Daily Summary` and `Sheet Movements`.
7. Refresh and verify that the browser-only test state remains.
8. Optionally import a cleaner metadata CSV, then use **Demo reset** to restore fictional rows.

## Known limitations / decisions for V1
- Cleaner completion cannot be inferred from this screenshot alone. Source
  rows are labeled "Cleaner workbook records" until a completion field is
  verified through \`PRAGMA table_info(coe_workbooks)\`.
- No live D1 read; no automatic sync; no timestamp-guaranteed cleaner events.
- No team-wide persistence or ownership/role enforcement; browser localStorage
  is not safe as a production record of client actions.
- Contacts/lead count, client, campaign, focus and accessible file URL depend
  on verified source columns. The current source screenshot confirms only
  workbook ID, name and owner.
- Manual event logging is a simulation and must not be interpreted as
  proof that a message or file was really sent.
- A shared device may expose browser-local test metadata. Clear local test
  data after testing; do not use this for confidential operational records.
- D1-based V1 will require real authentication, access controls, source-sync
  checkpoints, deduplication/idempotency and audit history.
- The saved-list feature is separately parked in LYNX issue #30.

## Feedback to collect
- Which source \`coe_workbooks\` columns actually exist?
- Is the workbook_id stable across re-cleaning/versioning?
- Where is the final cleaned file stored and how is its version referenced?
- Are owner IDs resolvable to names without exposing secrets?
- Which campaign/lead/industry metadata exists, and where?
- What fields do SIR managers still need to type manually?
- What are the minimum daily report totals and filters managers need?


## Accepted direction: weekly manager review + ONE new table in existing coecleanerdb
SIR records actions every day. Managers may review the prior 7 days (or a custom period) later.
Browser localStorage is a temporary prototype technique and MUST NOT be the source of truth.

- Keep existing cleaner identity/metadata in \`coecleanerdb.coe_workbooks\`.
- Add exactly one table \`coecleanerdb.coe_ops_events\` for SDR shares, client verification sends, client replies, and focus/priority notes.
- The additive, unexecuted table schema is in \`src/features/karan/coe-ops/001_coe_ops_schema.sql\`.
- Never modify or delete existing cleaner tables, and do not run schema SQL against live D1 without a backup, review, and local migration test.
- On each saved action, a protected server API inserts an event row with workbook ID, activity date, trusted actor identity and server timestamp. Never overwrite older days.
- To display the page, the API reads \`coe_workbooks\` and summarizes linked \`coe_ops_events\` rows by workbook ID.
- Managers choose Today, Yesterday, Last 7 Days, or Custom Range; the Excel summary and movement history come from D1, not the browser.
- Check whether \`workbook_id\` is unique and stable and verify cleaner ownership/retention before adding referential constraints. The proposed table intentionally has no FK to existing tables pending that check.
- Verify LYNX Worker and the cleaner database belong to the same Cloudflare account for a direct D1 binding; otherwise, route through a controlled cleaner Worker service binding. Do not expose the D1 credentials or general SQL to the browser.
- No cloud writes are enabled by this commit. V1 write endpoints must be fail-closed until Cloudflare Access JWT verification, role authorization, origin/CSRF protections and payload validation are ready.
- Test with a local database copy and two separate authenticated browsers. Confirm records survive 7+ days and the manager's weekly totals reconcile with saved action rows.

### Proposed safe implementation sequence
1. Read-only schema inspection: \`PRAGMA table_info(coe_workbooks);\` and \`SELECT COUNT(*) FROM coe_workbooks;\`.
2. Review database backup and the one-table migration, test locally, then schedule additive application in the existing \`coecleanerdb\` (not done yet).
3. Configure a restricted server-side D1 binding and exact operations endpoints; verify authentication before writes.
4. Replace browser-only action storage with D1 APIs and add simple manager date-range controls.
5. Confirm real cross-device persistence and reporting before production rollout.
