# Domain Engine Live Release — Tracking & Handoff

Last updated: 2026-10-22

## Purpose

This is the canonical release tracker for the Domain Engine work completed during the current LYNX integration cycle. It is intended to keep product, data, backend, UI, security, and deployment state in one place.

## Current source checkpoint

- LYNX V2 UI merge commit: `b8e29113b0ce267143e04a1561112d4868689b12`
- LYNX `main` before this pause checkpoint: `39ec0ba29d6b5c9021e893c5662e45018664b6e4`
- Domain-engine `main`: `eaeb10ed6c8f195d2e035420d56522300d13ebfa`
- Domain Engine V2 Worker version: `3da41094-81fa-43e7-ae8a-0d0c7f1911f3`

## Source repositories

- LYNX UI / gateway: `khalidhumayun99-droid/lynx`
- Domain Engine backend: `khalidhumayun99-droid/Domain-engine`

## Cloudflare topology

```text
Team member
  -> LYNX Worker
  -> DOMAIN_ENGINE Cloudflare Service Binding
  -> chuck-domain-engine
  -> chuck-intel-db + injcoedb
```

LYNX service binding:

- binding: `DOMAIN_ENGINE`
- service: `chuck-domain-engine`

Domain Engine deployment config:

- Worker name: `chuck-domain-engine`
- `workers_dev: false`
- `preview_urls: false`
- D1 `DB`: `chuck-intel-db`
- D1 `COE_DB`: `injcoedb`

The backend is intended to be reached through the LYNX Service Binding, not a public Domain Engine workers.dev URL.

## Permanent domain hash v1

Contract:

1. Trim and lowercase.
2. Email input resolves to the domain after `@`.
3. URL parsing accepts inputs without a scheme by prepending `https://`.
4. Hostname is lowercased.
5. Trailing dot is removed.
6. Leading `www.` is removed.
7. Other subdomains are preserved.
8. Domain must contain a dot.
9. SHA-256 of the normalized domain.
10. First 16 bytes / 128 bits.
11. Lowercase 32-character hex.
12. Hash version = 1.

The same permanent hash is used to join company intelligence and COE contacts across separate D1 databases.

## D1 schema / backfill state

### chuck-intel-db

Table: `company_commodity_dictionary`

- `domain_hash` column added.
- Indexed by `domain_hash`.
- Backfill verified:
  - total rows: 27,441
  - rows without hash: 0
  - distinct hashes: 27,441

### injcoedb

Table: `COE_MASTER`

- `domain_hash` column added.
- Indexed by `domain_hash`.
- Backfill verified:
  - total contacts: 273,440
  - contacts without hash: 5
  - valid hashed contacts: 273,435
  - distinct hashes: 31,310

The five unhashed rows are invalid/junk domain values and were intentionally left unhashed.

## Buyer Persona Priority Mapping v1

The supplied 22 active rules are embedded in the Domain Engine Worker.

Ranking order:

1. Persona matched contacts first.
2. Priority number ascending.
3. Rule order ascending.
4. Original DB order retained for ties.
5. Unmatched contacts last.

Ranking adds:

- `personaPriority`
- `personaOrder`
- `personaKeyword`
- `personaMatched`

No extra D1 query is required for ranking.

## Domain Engine API

### GET /api/domain-intel

Single-domain lookup.

Returns:

- normalized website
- permanent domain hash
- Commodity Dictionary intelligence
- ranked COE contacts
- contact count
- persona-matched count
- ranking version

### POST /api/domain-intel/batch

Live batch lookup for the LYNX UI.

Current first-release limit: 100 submitted domains.

For a batch, the backend performs:

- one indexed `company_commodity_dictionary WHERE domain_hash IN (...)` query
- one indexed `COE_MASTER WHERE domain_hash IN (...)` query
- in-memory grouping and buyer-persona ranking

This avoids one pair of D1 reads per domain.

### POST /api/verification-queue

The R2 verification queue binding is currently unavailable/disabled on this Cloudflare account.

Current behavior when R2 is absent:

- returns HTTP 503
- does not affect domain-intel lookup

### GET /api/health

Returns basic Domain Engine service health only.

## LYNX UI

The SIR / Domain Engine default workspace now uses live data.

The UI supports:

- paste domains / URLs / emails
- normalization
- duplicate and invalid-input counts
- live batch lookup
- Verified / No Intel status
- Commodity Dictionary fields
- COE contact totals
- persona-matched totals
- best ranked contact
- expandable full ranked contact table
- email display
- priority / order / keyword display
- CSV contact export

The old mock prospecting screen remains available at `/ProspectingPreview`.

The UI explicitly does not claim that the following are live yet:

- client history
- DNP / suppression
- QBO
- campaign writes
- run history

## Live test completed before merge

Real company: `10xgenomics.com`

Observed:

- Commodity Dictionary verified: true
- permanent hash: `1b3e2241583887b169df346969141bd1`
- COE contacts: 44
- persona matched: 37
- unmatched: 7
- unmatched contacts sorted after matched contacts

Priority distribution in that real sample:

- Priority 1: 36
- Priority 2: 1
- Priority 3: 0
- Unmatched: 7

## Test state before merge

Domain Engine:

- domain hash tests: 5 passed
- buyer persona tests: 4 passed
- Domain Engine Worker tests: 5 passed before batch addition
- final batch endpoint added with two new regression tests
- TypeScript typecheck passed before merge cycle
- Wrangler dry-run passed with both D1 bindings

LYNX:

- shared-shell validation: passed
- full TypeScript/Vite build: passed
- Wrangler dry-run: passed
- CQI regression tests: passed
- Market Intelligence regression tests: passed
- SDR validation: passed after Domain Engine integration was excluded from SDR-only scope enforcement

## Security state

Cloudflare Access application created:

- application: `LYNX Domain Engine`
- intended allow policy: InsideJob employees using `@insidejobsales.com`
- protected public paths include:
  - `/api/domain-intel*`
  - `/api/verification-queue*`

Because `/api/domain-intel/batch` begins with `/api/domain-intel`, it is covered by the same Access path pattern.

The separate LYNX application-level JWT-verification branch was prepared and tested but is not merged into the live UI release. Its AUD Tag / Team Domain wiring remains optional future hardening.

Important: current LYNX `main` forwards Domain Engine API routes through the Service Binding. Protection for the public LYNX API path therefore relies on the Cloudflare Access application configured at the edge.

## Deployment status

As of this document update:

- D1 schema/backfills: DONE
- Domain Engine source merged to main: DONE
- LYNX live UI source merged to main: DONE
- Domain Engine production deploy: DONE (Worker version uploaded; no public route target by design)
- LYNX production deploy: DONE (live production UI observed; Cloudflare version ID not yet recorded)
- Post-deploy live UI test: PASSED for live Domain Engine lookup/ranking path

## Deployment commands

### 1. Domain Engine

```bat
cd /d C:\projects\domain-engine-hash-test

git fetch origin main:refs/remotes/origin/main
git checkout -B main origin/main

set CLOUDFLARE_ACCOUNT_ID=9516a6377e8b5eee2c559fff3f69dd5c

npx.cmd --yes wrangler@latest deploy --config wrangler.domain-engine.jsonc
```

### 2. LYNX

Use the canonical LYNX checkout:

```bat
cd /d C:\projects\lynx-deploy

git fetch origin main:refs/remotes/origin/main
git checkout -B main origin/main

npm.cmd run build

set CLOUDFLARE_ACCOUNT_ID=9516a6377e8b5eee2c559fff3f69dd5c

npx.cmd --yes wrangler@latest deploy --config wrangler.jsonc
```

## Post-deploy verification

1. Open the production LYNX Worker URL.
2. Enter the SIR workspace.
3. Confirm the live Domain Engine screen appears.
4. Test `10xgenomics.com`.
5. Confirm:
   - verified company intel appears
   - 44 COE contacts are returned if the underlying D1 data is unchanged
   - 37 are persona matched if the underlying D1 data is unchanged
   - matched contacts are first
   - unmatched contacts are last
   - emails render
   - CSV export works
6. Confirm SDR Chat and Market Intelligence still open.
7. Confirm `/api/health` responds through LYNX.
8. Record the observed deployment/version IDs below.

## Deployment record

### Domain Engine

#### V2 deployment

- deployment date/time: 2026-10-17
- Worker version/deployment ID: `3da41094-81fa-43e7-ae8a-0d0c7f1911f3`
- source merge commit: `eaeb10ed6c8f195d2e035420d56522300d13ebfa`
- result: SUCCESS — Wrangler uploaded `chuck-domain-engine` with D1 bindings `chuck-intel-db` and `injcoedb`; `No targets deployed` is expected for this service-binding-only Worker.

#### Previous deployment

- deployment date/time: 2026-10-16
- Worker version/deployment ID: `76ced9cd-5c6b-4e17-88b8-76b78e52a9e2`
- operator: Karan
- result: SUCCESS — Wrangler uploaded `chuck-domain-engine` with D1 bindings `chuck-intel-db` and `injcoedb`. Wrangler reported `No targets deployed` because `workers_dev` is disabled and no public route/custom domain is configured; the Worker remains intended for internal Service Binding invocation from LYNX.

### LYNX

#### V2 deployment

- deployment date/time: 2026-10-17
- Worker version/deployment ID: not yet captured from Wrangler output
- source merge commit: `b8e29113b0ce267143e04a1561112d4868689b12`
- operator: Karan
- result: DEPLOYMENT REPORTED COMPLETE — final live V2 smoke test still required.

#### Previous deployment

- deployment date/time: 2026-10-16
- Worker version/deployment ID: not yet recorded from Wrangler output
- operator: Karan
- result: SUCCESS OBSERVED — production LYNX UI rendered the previous live Domain Engine workspace and returned live company intelligence plus ranked COE contacts through the `DOMAIN_ENGINE` Service Binding.

### Post-deploy smoke test

- `eaton.com`: PASS — Verified company intelligence rendered; 980 COE contacts returned; 739 persona matched; best match rendered; ranked contact table rendered with names, titles, keywords, priorities, and emails.
- `caterpillar.com`: PASS — Verified company intelligence rendered; 517 COE contacts returned; 471 persona matched; best match rendered.
- `10xgenomics.com`: pre-merge real-data test already passed; not re-run in the provided production screenshots.
- SDR Chat: not re-verified in the provided screenshots.
- Market Intelligence: not re-verified in the provided screenshots.
- notes: Production screenshots confirm the browser -> LYNX -> Service Binding -> chuck-domain-engine -> D1 end-to-end path is working for multiple real domains. CSV export control is visible but export action was not explicitly smoke-tested in the screenshots.


## Production source schemas discovered for V2 export design

### COE_MASTER (injcoedb)

Real columns observed via `PRAGMA table_info(COE_MASTER)`:

- `id` — internal primary key
- `date`
- `company_name`
- `industry`
- `first_name`
- `last_name`
- `email_id`
- `job_title`
- `contact_e164`
- `contact_phone`
- `extension`
- `company_e164`
- `company_phone`
- `linkedin_url`
- `company_domain_name`
- `state`
- `country`
- `time_zone`
- `client`
- `tags`
- `product`
- `qbo`
- `email_delivery`
- `call_outcome`
- `appearances`
- `domain_hash` — internal cross-DB key

V2 export design should expose all user-meaningful fields dynamically, while keeping `id` and `domain_hash` hidden by default/internal.

### company_commodity_dictionary (chuck-intel-db)

Real columns observed via `PRAGMA table_info(company_commodity_dictionary)`:

- `id` — internal primary key
- `website`
- `what_they_make`
- `commodity`
- `materials_required`
- `manufacturing_role`
- `buyer_supplier_classification`
- `fit_note`
- `evidence_confidence`
- `domain_hash` — internal cross-DB key

V2 should expose the eight user-meaningful intelligence fields dynamically and keep internal identifiers hidden.

### V2 operator/export direction

- UI should not hard-code a fixed CSV schema.
- Add a field-catalog endpoint that reads the real D1 schemas and returns exportable fields grouped by source/category.
- Add a field picker/dropdown so the COE can choose any available user-facing fields.
- Add per-lead checkboxes plus quick selectors such as Top 5 / Top 10 / Top 25 / Top 50 / All / None.
- Keep persona ranking internal for ordering only; do not show/export persona priority, rule order, or keyword.
- Real `qbo` values observed in production: blank on 308,783 rows and `Yes` on 5 rows. The 5 `Yes` rows belong to 5 distinct companies/domains and 5 distinct domain hashes (`conveyortechltd.com`, `deveretruckbeds.com`, `hinetics.com`, `hurontechnology.com`, `kapsall.com`). This supports a domain-level rule of `QBO = true when any COE_MASTER row for the domain has qbo = 'Yes'`, pending comparison with the dedicated `qbo_records` / `QBO_NA_DB` tables before finalizing the authoritative source.
- DNP/suppression does not appear as a dedicated column in either discovered schema; its real source still needs to be identified before showing live DNP status.
- Export rows should be built from exactly: selected leads x selected fields.


## V2 locked UI scope

User-approved simplification:

- Keep **Commodity Dictionary** and **COE_MASTER** as two clearly separate UI/data sections.
- Use **DNP (suppression for QBO)** only; do not introduce additional QBO status workflows or extra QBO UI concepts.
- Keep COE_MASTER export fields **dynamic** from the real table schema.
- Let the operator choose:
  - which leads/contacts to include;
  - which COE_MASTER fields to export.
- Commodity Dictionary data stays in its own Company Intelligence section.
- COE_MASTER data stays in its own Leads / Contacts section.
- Persona priority, persona order, and persona keyword remain internal ranking mechanics and are not shown/exported.
- Internal database plumbing such as `id` and `domain_hash` stays hidden from normal operators.
- Avoid expanding scope into unrelated QBO record/activity tables unless explicitly requested later.

Target operator flow:

```text
Paste domains
  -> Run check
  -> DNP suppression status
  -> Commodity Dictionary (separate section)
  -> COE_MASTER leads (separate section)
  -> choose leads
  -> choose COE_MASTER fields dynamically
  -> export CSV
```


## V2 implementation in progress

LYNX V2 deployment reported complete on 2026-10-17 by the operator. The deployment output/version ID has not yet been captured in this tracker, so live V2 smoke testing remains the final verification step.

Backend merge completed on 2026-10-17. LYNX V2 merge completed on 2026-10-17 at `b8e29113b0ce267143e04a1561112d4868689b12`. Backend V2 was then deployed to `chuck-domain-engine` successfully. Wrangler uploaded the Worker with both D1 bindings and reported `No targets deployed` as expected because the Worker has no public route and is invoked through the LYNX Service Binding. Current backend V2 Version ID: `3da41094-81fa-43e7-ae8a-0d0c7f1911f3`.

Development is isolated from production.

- Domain Engine backend branch: `karan/domain-engine-v2-backend`
- Domain Engine PR: #3 — MERGED to main at `eaeb10ed6c8f195d2e035420d56522300d13ebfa`; dynamic COE_MASTER field catalog/export + DNP suppression
- LYNX UI branch: `karan/domain-engine-v2-ui`
- LYNX PR: #19 — MERGED to main at `b8e29113b0ce267143e04a1561112d4868689b12`; separate Commodity Dictionary / COE_MASTER UI + lead selection + dynamic CSV fields
- Production deployment: backend V2 DEPLOYED; LYNX V2 DEPLOYMENT REPORTED COMPLETE by operator; Cloudflare Version ID not yet captured
- D1 schema changes: NONE
- D1 writes for this V2 work: NONE
- Validation: PASSED — Domain Engine regression/typecheck/Wrangler dry-run, LYNX shared-shell build/regressions/Wrangler dry-run, and SDR regression validation all succeeded

Locked V2 behavior:

1. Commodity Dictionary remains a separate Company Intelligence section.
2. COE_MASTER remains a separate Leads section.
3. DNP is the suppression state; current implementation derives DNP when any COE_MASTER row for the domain has `qbo = 'Yes'`.
4. DNP leads cannot be selected/exported, with server-side export suppression as a second guard.
5. COE_MASTER export field choices are read dynamically from the actual table schema.
6. `id` and `domain_hash` stay internal.
7. Leads can be selected manually or by Top 5 / 10 / 25 / 50 / All / None.
8. Buyer-persona priority/order/keyword remain internal sorting logic and are removed from operator contact payloads/UI/CSV.
9. CSV output is exactly selected leads x selected COE_MASTER fields.

## Next planned work after release

1. Finish Access JWT verification inside LYNX if desired.
2. Restore/reconfigure R2 verification queue.
3. Add client history / DNP / QBO integrations.
4. Add persistence and run history.
5. Decide whether API/UI should return all contacts or a user-approved top-N default.
6. Add client/campaign context and downstream campaign write flow.


## PAUSE CHECKPOINT — 2026-10-17

Work is intentionally stopped here.

Saved state:

- Domain Engine V2 backend PR #3: MERGED.
- Domain Engine backend main: `eaeb10ed6c8f195d2e035420d56522300d13ebfa`.
- Domain Engine V2 production Worker version: `3da41094-81fa-43e7-ae8a-0d0c7f1911f3`.
- LYNX V2 UI PR #19: MERGED.
- LYNX V2 UI merge commit: `b8e29113b0ce267143e04a1561112d4868689b12`.
- LYNX production deployment: operator reported complete on 2026-10-17.
- LYNX Cloudflare Version ID: not captured yet.
- V2 CI: PASSED for backend regression/typecheck/Wrangler dry-run and LYNX build/regressions/Wrangler dry-run.
- D1 schema changes for V2: NONE.
- D1 writes for V2 implementation/deployment: NONE.

Locked product scope at pause:

1. Commodity Dictionary is a separate Company Intelligence section.
2. COE_MASTER is a separate Leads section.
3. DNP is the suppression state used for QBO suppression.
4. COE_MASTER fields are dynamic from the live schema.
5. Lead selection supports manual selection and Top 5 / 10 / 25 / 50 / All / None.
6. `id` and `domain_hash` remain hidden from normal operators.
7. Persona priority/order/keyword remain internal and are not shown/exported.
8. CSV output is selected leads x selected COE_MASTER fields.

When work resumes, do NOT rebuild or re-discover the architecture first. Start with the remaining production verification only:

- capture the current LYNX Cloudflare Version ID if available;
- smoke-test `eaton.com` for separate Commodity Dictionary and COE_MASTER sections;
- smoke-test the dynamic field picker and selected-lead CSV;
- smoke-test a known DNP domain such as `hinetics.com`;
- confirm `/SDRChat` and `/MarketIntelligence` still open.

No further merge, deployment, schema change, or DB write is pending or authorized at this pause point.


## V3 SDR workbook export — finalized implementation scope

Development branch: `karan/domain-engine-workbook-v3`
Draft PR: #22

This work extends the Domain Engine page without changing the Commodity Dictionary / COE_MASTER separation.

### Final Default Format workflow

1. Run Domain Engine.
2. Select COE_MASTER leads.
3. Upload the cleaned Seamless workbook.
4. Upload the existing domain mapping file.
5. Choose **Default format**.
6. Export one final XLSX workbook.

The cleaned Seamless workbook is not cleaned, remapped, deduplicated, or rewritten. Domain Engine rows are appended after the existing Seamless rows.

### Cleaned Seamless workbook

Required sheets:

- `CALL_DATA`
- `EMAIL_DATA`

Existing Seamless data remains unchanged.

The following campaign-level values are read from Seamless `CALL_DATA` and copied into every new Domain Engine row:

- Campaign
- Week Number
- Month
- Year
- Client
- Tags
- Manufacturing Process

Each of those fields must have one consistent nonblank value across the cleaned Seamless CALL_DATA file. If conflicting values are present, export stops instead of guessing.

`Industry` and `Product` are NOT copied from Seamless into Domain Engine rows.

`Special Lead Set` is always blank for Domain Engine-generated rows.

### Domain mapping file

Accepted formats:

- CSV
- XLSX / XLS

Required columns, in this exact order:

`DOMAIN | INDUSTRY | PRODUCT`

Behavior:

- domains are normalized before matching;
- `COE_MASTER.company_domain_name` is matched to `DOMAIN`;
- matching Domain Engine rows receive `INDUSTRY` and `PRODUCT`;
- extra domains in the uploaded mapping are allowed and ignored when not needed;
- duplicate normalized domains with the same values are allowed;
- conflicting duplicate values for the same normalized domain are rejected;
- if a selected Domain Engine domain is missing from the mapping, Industry/Product remain blank and the export reports the missing-domain count.

The domain mapping is applied only to newly generated Domain Engine rows. Existing Seamless rows keep their already-populated Industry/Product values unchanged.

### CALL_DATA output

24 columns, in order:

1. Date
2. Company Name
3. Industry
4. First Name
5. Last Name
6. Email ID
7. Job Title
8. Contact Phone
9. Extension
10. Company Phone
11. LinkedIn URL
12. Company Domain Name
13. State
14. Country
15. Time zone
16. Campaign
17. Week Number
18. Month
19. Year
20. Special Lead Set
21. Client
22. Tags
23. Product
24. Manufacturing Process

Domain Engine source mapping:

- Date, Company Name, First Name, Last Name, Email ID, Job Title, Contact Phone, Extension, Company Phone, LinkedIn URL, Company Domain Name, State, Country, Time zone -> COE_MASTER
- Industry -> domain mapping file
- Campaign, Week Number, Month, Year, Client, Tags, Manufacturing Process -> cleaned Seamless CALL_DATA campaign-level values
- Product -> domain mapping file
- Special Lead Set -> always blank

All selected, non-DNP Domain Engine contacts enter CALL_DATA.

### EMAIL_DATA output

Exactly 8 columns:

1. Company Name
2. First Name
3. Last Name
4. Email ID
5. Job Title
6. Company Website
7. Campaign
8. Product

Columns 9 and 10 from the supplied historical sample are not part of the final format.

Domain Engine source mapping:

- Company Name, First Name, Last Name, Email ID, Job Title, Company Website -> COE_MASTER
- Campaign -> cleaned Seamless CALL_DATA campaign-level value
- Product -> domain mapping file

Only selected Domain Engine contacts with a non-empty syntactically valid `email_id` enter EMAIL_DATA.

### Final merge

```text
FINAL CALL_DATA
=
existing Seamless CALL_DATA unchanged
+
new enriched Domain Engine CALL_DATA rows
```

```text
FINAL EMAIL_DATA
=
existing Seamless EMAIL_DATA unchanged
+
new enriched Domain Engine EMAIL_DATA rows
```

Trailing EMAIL_DATA columns after Product are accepted only when entirely blank; the final workbook is trimmed to the approved 8-column EMAIL_DATA format. Non-empty unexpected trailing data is rejected rather than silently removed.

### Custom export remains available

The existing dynamic COE_MASTER field picker and custom CSV export remain available separately from Default Format.

### V3 safety state

- no D1 schema changes;
- no D1 writes;
- no Domain Engine backend change required;
- no production deployment performed;
- implementation isolated on the V3 branch pending CI/review.


### V3 Domain Results usability — 22 October 2026

The Domain Engine result row has independent actions alongside each domain name before the Company Intelligence verification badge:

- **Add to List** selects the first ranked COE_MASTER contacts for that domain, defaulting to five.
- Adjacent count selector supports **5 / 10 / 15 / 20 / 25**. Reusing **Update List** replaces that domain's selection without disturbing other domains.
- DNP-suppressed domains or domains with zero contacts cannot be added. Expanded details and individual contact checkboxes remain.
- Expanded row toggling is separate from row action controls.

A **Seamless List** is derived from live lookup results and contains **non-DNP domains with zero COE_MASTER contacts**. The page shows a count, a view/hide toggle, and a one-column DOMAIN CSV download for follow-up prospecting through Seamless. It resets on a new run or Clear. DNP domains are excluded; missing Commodity Dictionary verification alone is not a reason to include a domain when it has contacts.

No database, service binding, or production changes are part of this addition.


### V3 page sequencing — 22 October 2026

The Domain Engine interface now follows a results-first storytelling order: input and run -> summary KPIs -> Results (including inline Add to List and expanded ranked COE leads) -> Seamless List for domains with no COE contacts -> Final SDR Workbook Preparation (cleaned Seamless workbook and DOMAIN/INDUSTRY/PRODUCT file uploads) -> final export controls. Uploaders and export controls are deliberately placed after all domain and lead review content, not inside the Results toolbar above the leads. Export rules and custom CSV support are unchanged. Changes are confined to the feature page; no backend or production modifications.
