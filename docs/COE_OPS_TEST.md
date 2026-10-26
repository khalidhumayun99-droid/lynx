# COE OPS — isolated browser prototype (not production)

## Goal
Validate the COE workflow with managers before building a live D1 integration.
The prototype is wired to the existing SIR \`/COEOps\` route **only on the
\`karan/coe-ops-local-test-20261026\` branch**. This does not deploy anything.

## Available functions
- Searchable cleaned-workbook inbox.
- Import a **CSV, XLS, or XLSX metadata export** from existing Cloudflare D1
  \`coecleanerdb.coe_workbooks\`. Required headers:
  \`workbook_id,workbook_name,workbook_owner\`. Additional headers (if present)
  can include \`client\`, \`campaign\`, \`lead_count\`, \`focus\`,
  \`file_url\`, \`created_at\` or \`completed_at\`. Missing optional metadata
  displays as "Not supplied", not guessed from filenames.
- Log SDR sharing and client verification as **independent** events.
- Log client replies against a specific outstanding verification request.
- Log per-sheet prospecting focus/strategy changes and their priority.
- Daily KPIs, overdue verification count, searchable history and CSV reports.
- Local browser persistence for testing and fictional demo records.
- No real file transfer, messaging, user authentication or database writes.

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
1. Search a cleaned workbook by name or owner; confirm the workbook ID stays
   stable across views.
2. Log SDR delivery (two recipients). The client verification status must not
   change.
3. Log a client verification request. The SDR delivery status must not change.
4. Log a client reply tied to the pending request. Pending count must decrease,
   without deleting the prior SDR dispatch.
5. Log a high-priority focus change; verify it appears in the row and history.
6. View the Daily Report and download the activity CSV.
7. Refresh the browser: local test state can be restored. This is **not**
   shared Cloudflare storage or a multi-user operational tracker.
8. Restore fictional sample data with Demo reset.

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
