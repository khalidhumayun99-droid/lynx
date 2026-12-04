-- Additive indexes only; no new table, no source record mutation.
-- One active attribution per canonical QBO or workbook across campaigns.
CREATE UNIQUE INDEX IF NOT EXISTS campaign_evidence_one_active_source
 ON campaign_records(json_extract(payload_json,'$.evidenceKind'),json_extract(payload_json,'$.sourceId'))
 WHERE record_type='METRIC' AND status='LINKED'
 AND json_extract(payload_json,'$.evidenceKind') IN ('QBO','WORKBOOK');
CREATE INDEX IF NOT EXISTS campaign_evidence_current
 ON campaign_records(campaign_id,status)
 WHERE record_type='METRIC' AND json_extract(payload_json,'$.evidenceKind') IN ('QBO','WORKBOOK');
CREATE TRIGGER IF NOT EXISTS campaign_evidence_validate_insert
 BEFORE INSERT ON campaign_records
 WHEN NEW.record_type='METRIC' AND json_extract(NEW.payload_json,'$.evidenceKind') IN ('QBO','WORKBOOK')
 BEGIN
 SELECT CASE WHEN NEW.status<>'LINKED'
 OR json_type(NEW.payload_json,'$.sourceId') IS NOT 'integer'
 OR json_extract(NEW.payload_json,'$.sourceId')<=0
 THEN RAISE(ABORT,'Invalid campaign evidence identity') END;
 END;
CREATE TRIGGER IF NOT EXISTS campaign_evidence_preserve_source
 BEFORE UPDATE ON campaign_records
 WHEN OLD.record_type='METRIC' AND json_extract(OLD.payload_json,'$.evidenceKind') IN ('QBO','WORKBOOK')
 BEGIN
 SELECT CASE WHEN json_extract(NEW.payload_json,'$.sourceId') IS NOT json_extract(OLD.payload_json,'$.sourceId')
 OR json_extract(NEW.payload_json,'$.evidenceKind') IS NOT json_extract(OLD.payload_json,'$.evidenceKind')
 OR OLD.status<>'LINKED' OR NEW.status<>'UNLINKED'
 THEN RAISE(ABORT,'Evidence identity or history cannot be rewritten') END;
 END;
