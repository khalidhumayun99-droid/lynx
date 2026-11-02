import sqlite3, pathlib, unittest
root=pathlib.Path(__file__).resolve().parents[1]
class MigrationTests(unittest.TestCase):
 def test_seed_and_constraints(self):
  db=sqlite3.connect(":memory:")
  db.execute("CREATE TABLE coe_workbooks (workbook_id TEXT PRIMARY KEY, workbook_name TEXT NOT NULL, workbook_owner TEXT NOT NULL)")
  orig=db.execute("SELECT sql FROM sqlite_master WHERE name='coe_workbooks'").fetchone()[0]
  for file in ("0001_create_ops_tables.sql","0002_seed_accounts.sql"):
   db.executescript((root/"migrations"/file).read_text())
  self.assertEqual(db.execute("SELECT COUNT(*) FROM ops_account_mapping").fetchone()[0],42)
  self.assertEqual(db.execute("SELECT COUNT(DISTINCT sir_name) FROM ops_account_mapping").fetchone()[0],8)
  self.assertEqual(db.execute("SELECT COUNT(DISTINCT atl_name) FROM ops_account_mapping").fetchone()[0],3)
  self.assertEqual(db.execute("SELECT atl_name FROM ops_account_mapping WHERE client_name='Equimin'").fetchone()[0],"KARAN HUDED")
  self.assertEqual(db.execute("SELECT aliases_json FROM ops_account_mapping WHERE client_name='Swiss Technologies'").fetchone()[0],'["Swiss"]')
  self.assertEqual(db.execute("SELECT sql FROM sqlite_master WHERE name='coe_workbooks'").fetchone()[0],orig)
  for status in ("NOT_SENT","AWAITING_REPLY","APPROVED","CHANGES_REQUESTED"):
   db.execute("INSERT INTO ops_sheet_tracking(workbook_id,client_verification_status) VALUES(?,?)",(status,status))
  with self.assertRaises(sqlite3.IntegrityError):
   db.execute("INSERT INTO ops_sheet_tracking(workbook_id,sdr_sharing_status) VALUES('invalid','PARTIAL')")
  with self.assertRaises(sqlite3.IntegrityError):
   db.execute("INSERT INTO ops_sheet_tracking(workbook_id,client_verification_status) VALUES('rejected','REJECTED')")
  db.close()
if __name__=="__main__":unittest.main()
