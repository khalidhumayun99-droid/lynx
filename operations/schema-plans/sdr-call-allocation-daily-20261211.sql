-- Additive schema only. Apply after source validation and release approval.
-- Three-date rolling operational availability; existing employee identities and
-- standard allocation rows remain canonical. No new tables.
ALTER TABLE user_registry ADD COLUMN leave_dates TEXT NOT NULL DEFAULT '{}'
 CHECK(json_valid(leave_dates) AND json_type(leave_dates)='object' AND length(leave_dates)<=4096);
ALTER TABLE sdr_call_allocation ADD COLUMN daily_overrides TEXT NOT NULL DEFAULT '{}'
 CHECK(json_valid(daily_overrides) AND json_type(daily_overrides)='object' AND length(daily_overrides)<=65536);
