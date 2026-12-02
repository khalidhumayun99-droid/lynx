-- Additive only: versioned client QBO targets; never alters QBO, employee or client records.
CREATE TABLE IF NOT EXISTS story_client_qbo_target_versions (
 client_id INTEGER NOT NULL REFERENCES client_registry(client_id),
 month TEXT NOT NULL CHECK(length(month)=7 AND month GLOB '20[0-9][0-9]-[0-9][0-9]' AND substr(month,6,2) BETWEEN '01' AND '12'),
 version INTEGER NOT NULL CHECK(version>=1),
 target_qbos INTEGER CHECK(target_qbos IS NULL OR (typeof(target_qbos)='integer' AND target_qbos BETWEEN 0 AND 1000)),
 changed_by_user_id INTEGER NOT NULL REFERENCES user_registry(user_id),
 changed_at_utc TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 300),
 PRIMARY KEY(client_id,month,version)
) STRICT;
