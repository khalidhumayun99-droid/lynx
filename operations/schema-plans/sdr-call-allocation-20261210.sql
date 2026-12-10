-- Staged migration. Apply only after schema/fixture review and explicit release gate.
-- One row per planned client, plus exactly one configuration row. No date/event rows.
CREATE TABLE sdr_call_allocation (
  id INTEGER PRIMARY KEY CHECK(id>=0),
  client_id INTEGER UNIQUE REFERENCES client_registry(client_id),
  atl_id INTEGER REFERENCES user_registry(user_id),
  target_calls INTEGER CHECK(target_calls IS NULL OR target_calls BETWEEN 0 AND 1000000),
  current_allocation TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(current_allocation) AND json_type(current_allocation)='object' AND length(current_allocation)<=65536),
  allocation_history TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(allocation_history) AND json_type(allocation_history)='array' AND length(allocation_history)<=524288),
  default_sdr_capacity INTEGER CHECK(default_sdr_capacity IS NULL OR default_sdr_capacity BETWEEN 0 AND 1000000),
  sdr_capacity TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(sdr_capacity) AND json_type(sdr_capacity)='object' AND length(sdr_capacity)<=65536),
  atl_capacity TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(atl_capacity) AND json_type(atl_capacity)='object' AND length(atl_capacity)<=65536),
  capacity_history TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(capacity_history) AND json_type(capacity_history)='array' AND length(capacity_history)<=524288),
  version INTEGER NOT NULL DEFAULT 0 CHECK(version>=0),
  updated_by INTEGER REFERENCES user_registry(user_id),
  updated_at TEXT,
  write_nonce TEXT,
  CHECK((id=0 AND client_id IS NULL AND atl_id IS NULL AND target_calls IS NULL AND current_allocation='{}' AND allocation_history='[]' AND default_sdr_capacity IS NOT NULL)
    OR (id>0 AND client_id=id AND atl_id IS NOT NULL AND default_sdr_capacity IS NULL AND sdr_capacity='{}' AND atl_capacity='{}' AND capacity_history='[]' AND write_nonce IS NULL))
) STRICT;
CREATE INDEX idx_sdr_call_allocation_atl ON sdr_call_allocation(atl_id);
INSERT INTO sdr_call_allocation(id,default_sdr_capacity) VALUES(0,350);
-- Existing canonical employee/client assignment tables remain untouched.
-- JSON object keys are canonical numeric IDs serialized as strings; values are call counts.
-- All JSON member identities, role scopes and integer values are verified by the API.
