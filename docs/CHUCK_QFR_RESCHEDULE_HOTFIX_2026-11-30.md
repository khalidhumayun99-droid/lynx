# CHUCK QFR meeting-reschedule hotfix — 2026-11-30

## Scope and source
This is a surgical **CHUCK `chuck-automation` Worker** patch, not a LYNX frontend or Admin Control change. The canonical, unminified CHUCK sources are **not present in the connected `lynx` GitHub main tree**. The Worker was downloaded from Cloudflare version `d58c33ea-501b-4bdf-97d9-e634bd69931c` (version 440, source ETag `5bf77751d6f3c9695a802df2514d93b1a49a546beec636bef5d3738bd6612053`) and patched against exact preflight signatures. This document is a reproducible source delta, **not** a claim that this patch has been merged into CHUCK's independent original source repository.

## Root cause (Response ID 1154)
- QFR-approved Meeting was stored as **2026-11-30, 2:00 PM America/New_York**, but its computed Central/IST fields, `stage1_sdr_scheduling`, and existing activity schedule were from 9:00 AM ET.
- `applyQfrMeetingReschedule` SQL contained `NOT (a.pm_attempt_key=? AND a.pm_prospect_showed=1 AND a.pm_client_showed=1)`. With NULL PM values, SQLite three-valued logic prevents the update despite an approved non-Show meeting.
- QFR master updates fire the existing D1 triggers `trg_qbo_twotable_qfr_reschedule` (updates QBO activity, audit, stale plans) and `trg_qbo_activity_qfr_schedule_observed` (records schedule corrections). The Worker incorrectly used `GK(T)!==1` to infer failure; trigger side-effects make D1 `meta.changes` greater than 1 even on a successful master update.
- Immediate `planApprovedSdrFollowup` used `q.refresh_run_id='CHUCK_SLACK'`; therefore QFR meetings did not immediately get new upcoming reminders after rescheduling. A separate cron eventually creates due reminders, but not a complete immediate plan.

## Exact Worker patch
1. Replace the QFR-only SQL guard:
```sql
-- Before
AND NOT (a.pm_attempt_key=? AND a.pm_prospect_showed=1 AND a.pm_client_showed=1)
-- After (NULL-safe, retains same-attempt completed-Show protection)
AND NOT (COALESCE(a.pm_attempt_key,'')=? AND COALESCE(a.pm_prospect_showed,0)=1 AND COALESCE(a.pm_client_showed,0)=1)
```
2. Replace **only** the QFR failure check `GK(T)!==1?{ok:!1,message:"Meeting changed concurrently. Reopen and retry"}` with `GK(T)<1?{ok:!1,message:"Meeting changed concurrently. Reopen and retry"}`. The QFR master SQL matches one Response ID and remains optimistic-lock protected by `updated_at`, current source fields, `qbo_activity.version`, and approval/attendance conditions.
3. Replace the `planApprovedSdrFollowup` implementation (`YS`) with this source-equivalent logic:

```js
async function planApprovedSdrFollowup(env, responseId, now = new Date()) {
  if (!remindersEnabled(env)) return {planned:false, reason:'SDR_SOP_DISABLED'};
  const peopleTable = env.CHUCK_CANONICAL_OPS_READS_ENABLED==='true'
    ? 'v_canonical_org_people_current' : 'org_people';
  // Parameterize responseId. Require approved, active meeting.
  // For CHUCK_SLACK: use workflow_sdr_member_id.
  // For QFR: resolve unique active SDR by qbo_records.email.
  // Fail closed if zero/multiple matching SDR identities.
  const meeting = await loadApprovedMeetingWithUniqueSDROwner(env, responseId, peopleTable);
  if (!meeting || !await isActiveSDR(meeting.sdr_member_id))
    return {planned:false,reason:'APPROVED_SDR_NOT_FOUND'};
  const plannedStages = [];
  let cursor = now.getTime();
  for (let step=0; step<4; step++) {
    const next = nextAutomaticSdrFollowup(meeting, cursor);
    if (!next) break;
    const created = await planTwoTableReminder(env, meeting, next.stage,
      next.dueAtUtc, next.scheduleKey);
    plannedStages.push({...next,planned:Boolean(created)});
    cursor = Date.parse(next.dueAtUtc) + 60001;
  }
  return {planned:plannedStages.some(x=>x.planned),stages:plannedStages};
}
```
The deployed minified implementation uses the existing CHUCK functions `MR`, `Ne`, `c9`, `Be`, `yi`, `WR`, and `GS`, and a unique active-SDR email lookup for QFR records. It retains the existing `CHUCK_SLACK` branch. Reminder IDs are deterministic, so the cron planner and immediate planner do not create duplicate activities. The D1 trigger still atomically supersedes old pending activities, and completed activity history is retained.

## Verified production rollout (Cloudflare)
- **Live deployment:** `21d99f94-6dcb-42f1-9d5a-debe25a7006f` at **100%**, Worker version `4376b4dc-8d47-4ec0-9380-9366016fd09b`, checked immediately after promotion.
- Original version remains `d58c33ea-501b-4bdf-97d9-e634bd69931c` for explicit rollback. This was a version-only Cloudflare API upload with strict binding inheritance and a controlled Versions & Deployments promotion.
- Inspected *live* bundle: NULL-safe QFR PM guard present; trigger-inclusive positive change-count check present; QFR scheduler now resolves a unique active SDR and plans all future SOP stages. All 122 original bindings match exactly, with fetch/scheduled/queue and ConversationStateDO unchanged.
- **Response 1154 production verification:** 2026-11-30 **2:00 PM America/New_York**; CT `2026-11-30T13:00:00`; IST `2026-12-01T00:30:00`. `qbo_activity.stage1_sdr_scheduling` matches the same 2 PM ET schedule. Activity version 14, with three old 9 AM keyed tasks retained (two completed, one skipped) and two new pending tasks: H2 at `2026-11-30T17:00:00.000Z`, H1 at `2026-11-30T18:00:00.000Z`. Next due `17:00Z`. Approval remains APPROVED, previous follow-up count unchanged. Reconciliation events preserve prior scheduling details.
- Four focused local Node regression tests passed for source patch safety, QFR H2/H1 future stages, fail-closed SDR identity/feature gating, and idempotent/no-future plans. Cloudflare accepted the patched Worker version.
- **Not tested:** an authenticated, real SDR Slack modal save and whether the scheduled Slack reminders are subsequently delivered. Do not conflate tasks being planned with delivered messages. The QFR workbook/calendar remains separately reconciled.
- This is an **API-based production hotfix against the deployed minified script**. The original unminified CHUCK source remains outside the connected GitHub repository. Integrate this delta back into that canonical source before its next Wrangler deployment or the bug may reappear.

## Worker version and release control
- Captured prior live version: `d58c33ea-501b-4bdf-97d9-e634bd69931c`, deployment `f29203df-cbb3-4e03-be77-aa5403f2c9b3`.
- Patched **version-only** upload: `4376b4dc-8d47-4ec0-9380-9366016fd09b`. This is not a Wrangler source tree and is not a GitHub build.
- Strict inheritance verified for **all 122 bindings** (no differences), identical `fetch`, `scheduled`, `queue` handlers, identical `ConversationStateDO` named handler, migration tag `v3.1.4-conversation-state`, compatibility date `2026-08-17`, and standard usage model.
- No QBO schema changes, D1 table additions, CHUCK_SLACK features, PM permissions, or Slack role authorizations were modified.
- Production promotion should be confirmed separately in the Cloudflare deployment record. Rollback must be an explicit 100% redeployment of the prior captured version if there is a regression.

## Response ID 1154 targeted D1 reconciliation
A guarded update corrected **2 PM ET** into `qbo_records` computed time fields:
- `meeting_datetime_ct=2026-11-30T13:00:00` and `slot_ct=1:00 PM` (CST).
- `meeting_datetime_ist=2026-12-01T00:30:00` (IST).
- Existing `qbo_activity` planning entries with old 9 AM ET schedule key remained completed/skipped, unchanged.
- Created deterministic future SOP tasks keyed to `2026-11-30T19:00:00.000Z`: H2 due `17:00Z` and H1 due `18:00Z`; no retroactive D2/D1 tasks.
- Updated `next_scheduled_action_due_at_utc` to `17:00Z`.
- `stage1_sdr_scheduling` now reflects 2 PM ET and corrected CT/IST; old stage-one value was preserved in an appended `STAGE1_SCHEDULE_RECONCILED` journey event. Additional `FOLLOWUP_PLANNED` and `SCHEDULE_ACTIVITY_RECONCILED` events were appended.
- These corrections were to the existing two D1 tables only. `reschedule_count`, previous follow-up count, PM attendance, approval status, and completed task history were not overwritten.

## Validation and known gaps
- Four local Node mock tests passed for exact source patch preconditions, QFR H2/H1 planning, missing/disabled/inactive SDR scope, and duplicate/no-future planning.
- Cloudflare compiled the patched Worker version successfully and reported 122 inherited bindings.
- Before production promotion, verify the live deployment version; after, verify counts, QFR meeting state, and deny unauthenticated writes.
- **Authenticated Slack end-to-end reschedule testing is still required**; these tests do not impersonate SDRs or rewrite a production meeting to simulate success.
- QFR workbook/calendar reconciliation remains independent of the D1 update. Do not report it as synchronized without external confirmation.
