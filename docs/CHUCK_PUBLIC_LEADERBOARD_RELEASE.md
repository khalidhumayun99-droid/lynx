# CHUCK public QBO leaderboard — deployment and interpretation

## Product decision
Open the public aggregate scoreboard at \`/Insights\` without a password. Move the existing client/record/SDR-detail management dashboard to \`/Insights/management\`; private APIs and sample-only hardcoded pilot codes remain separate. \`/Insights?sample=1\` stays fictional.

This scoreboard makes **names and individual SDR production counts publicly viewable on the LYNX site**. It is not confidential access. It deliberately omits client names, company names, emails, QBO Response IDs, call notes and all detailed records. For internal-only disclosure, later protect the entire general scoreboard by network/Cloudflare Access without requiring individual password entry.

## Verified calculation design
- QBO = **Approved=Yes Meeting + NDA + RFQ**. Exclude No/pending Meetings.
- Credit month is \`achievement_date\`, falling back to \`booked_date\` when the former is empty. \`actual_date\` never determines production credit.
- ATL ranking: ONLY \`qbo_records.atl\` at the time of the QBO. Blank stays **unattributed**, even if today's \`sdr_reporting_mapping\` assigns that SDR to an ATL. No historical retroattribution.
- SDR name: verified by email match to the roster **only for display**. Unknown/conflicting identity remains unmapped; no email is returned. Current ATL reporting mapping never changes QBO credit.
- Current month's QBOs, previous complete month, last 7 days, preceding 7 days, weekday pace and provisional month-end projection. Projection only when successful QFR publication is verified within 24 hours, latest attempt succeeded, at least 3 eligible weekdays, and timestamp is not in the future. Holidays, leave, headcount changes and targets are **not** modeled.
- ATL comparison shows both production totals and QBO per currently active SDR (a normalization, not a validated historical staffing adjustment).
- All aggregate queries remain in CHUCK Data Engine's own \`CHUCK_DATA_DB\` binding. LYNX calls CHUCK over the existing \`CHUCK_DATA_ENGINE\` service binding. No LYNX direct-D1 queries; legacy direct binding is preserved unchanged for unrelated production dependencies.
- Public read path is \`GET /api/chuck-leaderboard\` through LYNX, Cloudflare ratelimited. The CHUCK internal service path is \`/v1/public/qbo-leaderboard\`, with no \`workers.dev\` exposure for CHUCK Data Engine.
- No write API, D1 update, authentication bypass, or private Insights flag activation.

## Acceptance criteria
1. No-login \`/Insights\` loads live QBO aggregates with **no fictional fallback** on API failure.
2. \`/Insights/management\` still gates detailed data behind the existing secure session/password workflow (temporary pilot codes only unlock fictional sample data).
3. Historical rows missing ATL do not enter ATL leaderboards, but qualify for aggregate total when in the relevant date window.
4. Real accounts, emails, Response IDs, phone numbers and summaries never reach public response or browser leaderboard state.
5. Rejected/pending Meetings do not count as achieved QBOs.
6. \`/api/chuck-leaderboard?...\` and non-GET calls do not query CHUCK.
7. Live D1 QBO data is read-only; verify QFR freshness status and live counts separately before publishing rankings.
8. Both Workers' protected bindings and legacy routes survive deployment. Roll back both Workers if any production smoke test fails.

Do not present the previously audited **1,927 historical eligible QBOs** as this month's count. They were an all-time stored-D1 audit, not MTD.
