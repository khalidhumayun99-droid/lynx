"""Schema contract for owner-exclusive LYNX Super Admin; no live database calls."""
from pathlib import Path
import sqlite3

OWNER = "U0AVDCE4CNB"
OTHER = "U0B0000000X"
ROOT = Path(__file__).resolve().parent.parent

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript("""
CREATE TABLE lynx_otp_identities (
 public_id TEXT PRIMARY KEY, slack_member_id TEXT UNIQUE, active INTEGER,
 verified_at_utc TEXT, verified_by TEXT);
CREATE TABLE org_people (member_id TEXT PRIMARY KEY, active INTEGER);
CREATE TABLE lynx_otp_access_grants (
 public_id TEXT,permission TEXT,revoked_at_utc TEXT,
 PRIMARY KEY(public_id,permission));
INSERT INTO lynx_otp_identities VALUES
 ('owner-id','U0AVDCE4CNB',1,'2026-11-13T12:00:00Z','hr'),
 ('other-id','U0B0000000X',1,'2026-11-13T12:00:00Z','hr');
INSERT INTO org_people VALUES ('U0AVDCE4CNB',1),('U0B0000000X',1);
INSERT INTO lynx_otp_access_grants VALUES
 ('owner-id','lynx.admin',NULL),('other-id','lynx.admin',NULL);
""")
db.executescript((ROOT / "migrations/lynx-admin-full-004.sql").read_text())

def rejected(statement, params=()):
    try:
        db.execute(statement, params)
    except sqlite3.IntegrityError:
        return
    raise AssertionError("Unauthorised Super Admin modification succeeded")

rejected("""INSERT INTO lynx_admin_full_grants VALUES
 ('other-id','test','invalid','2026-11-14',NULL)""")

db.executescript((ROOT / "migrations/lynx-superadmin-owner-bootstrap-005.sql").read_text())
rows = db.execute("""SELECT public_id FROM lynx_admin_full_grants
                    WHERE revoked_at_utc IS NULL""").fetchall()
assert rows == [("owner-id",)], rows

rejected("""UPDATE lynx_admin_full_grants
 SET public_id='other-id' WHERE public_id='owner-id'""")
rejected("""INSERT INTO lynx_admin_full_grants VALUES
 ('other-id','test','invalid','2026-11-14',NULL)""")

# Bootstrap is not a backdoor for reinstating an explicitly revoked grant.
db.execute("""UPDATE lynx_admin_full_grants
 SET revoked_at_utc='2026-11-14T00:00:00Z' WHERE public_id='owner-id'""")
db.executescript((ROOT / "migrations/lynx-superadmin-owner-bootstrap-005.sql").read_text())
assert db.execute("""SELECT COUNT(*) FROM lynx_admin_full_grants
 WHERE revoked_at_utc IS NULL""").fetchone()[0] == 0

# Reinstatement requires an explicitly authorized DB operator and verified owner.
db.execute("""UPDATE lynx_admin_full_grants
 SET revoked_at_utc=NULL WHERE public_id='owner-id'""")
assert db.execute("""SELECT COUNT(*) FROM lynx_admin_full_grants
 WHERE revoked_at_utc IS NULL""").fetchone()[0] == 1

# The triggers also require a valid CURRENT identity and primary admin grant.
db.execute("""UPDATE lynx_admin_full_grants
 SET revoked_at_utc='2026-11-14T00:00:00Z' WHERE public_id='owner-id'""")
db.execute("""UPDATE lynx_otp_access_grants SET revoked_at_utc='2026-11-14'
 WHERE public_id='owner-id'""")
rejected("""UPDATE lynx_admin_full_grants
 SET revoked_at_utc=NULL WHERE public_id='owner-id'""")
# Transition the historical one-owner schema to exactly two verified identities.
db.execute("""UPDATE lynx_otp_access_grants SET revoked_at_utc=NULL WHERE public_id='owner-id'""")
db.execute("""UPDATE lynx_admin_full_grants SET revoked_at_utc=NULL WHERE public_id='owner-id'""")
db.execute("""INSERT INTO lynx_otp_identities VALUES
 ('second-id','U0BGWJ4LFBM',1,'2026-11-15T12:00:00Z','hr')""")
db.execute("""INSERT INTO org_people VALUES ('U0BGWJ4LFBM',1)""")
db.execute("""INSERT INTO lynx_otp_access_grants VALUES ('second-id','lynx.admin',NULL)""")
rejected("""INSERT INTO lynx_admin_full_grants VALUES
 ('second-id','before','not yet allowed','2026-11-15',NULL)""")
second_sql=(ROOT / "migrations/lynx-superadmin-second-grant-006.sql").read_text()
db.executescript(second_sql)
allowed=db.execute("""SELECT i.slack_member_id FROM lynx_admin_full_grants g
 JOIN lynx_otp_identities i ON i.public_id=g.public_id
 WHERE g.revoked_at_utc IS NULL ORDER BY i.slack_member_id""").fetchall()
assert allowed == [('U0AVDCE4CNB',),('U0BGWJ4LFBM',)], allowed
rejected("""INSERT INTO lynx_admin_full_grants VALUES
 ('other-id','outside','unauthorized','2026-11-15',NULL)""")
rejected("""UPDATE lynx_admin_full_grants
 SET public_id='other-id' WHERE public_id='second-id'""")
db.executescript(second_sql)
assert db.execute("""SELECT COUNT(*) FROM lynx_admin_full_grants
 WHERE revoked_at_utc IS NULL""").fetchone()[0] == 2
db.execute("""UPDATE lynx_admin_full_grants SET revoked_at_utc='2026-11-16'
 WHERE public_id='second-id'""")
db.executescript(second_sql)
assert db.execute("""SELECT COUNT(*) FROM lynx_admin_full_grants
 WHERE revoked_at_utc IS NULL""").fetchone()[0] == 1
# The second operator loses full access when their underlying admin grant expires.
db.execute("""UPDATE lynx_otp_access_grants SET revoked_at_utc='2026-11-16'
 WHERE public_id='second-id'""")
rejected("""UPDATE lynx_admin_full_grants SET revoked_at_utc=NULL
 WHERE public_id='second-id'""")
db.close()
print("PASS two approved Super Admin identities; verification, no third holder, revocation")
