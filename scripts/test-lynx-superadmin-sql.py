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
db.close()
print("PASS singleton Super Admin: sole verified owner, one active, no regrant, revocable")
