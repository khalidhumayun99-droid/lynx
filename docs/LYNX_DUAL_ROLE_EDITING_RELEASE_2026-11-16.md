# LYNX Admin Control — two role slots per employee

## Product rule
- Slot 1: Exactly one operational role from CHUCK org_people. No conversion to ADMIN/SUPER_ADMIN and no fabricated organization role.
- Slot 2: NONE, ADMIN, or SUPER_ADMIN derived from existing LYNX grants. `SUPER_ADMIN` implies the underlying base admin grant but represents ONE effective app role.
- The Admin Control organization tab shows both slots when the role tables are installed; otherwise displays 'Not configured' rather than fabricated assignments.
- Super Admin role assignment and other business edits share the signed three-minute session-bound preview, fresh OTP, reason, confirmation, CHUCK business validation and immutable audit.
- TL/ATL have NO Admin Control mutation rights merely from their operational role.
- Admin (second slot) initially provides read-only Admin Control; Super Admin enables audited mutation after independent release gates.
- The only allowlisted Super Admin identities are existing Karan and Humayun Slack IDs; their current operational assignments remain untouched.

## Release blockers
The production D1 check in Development Controller #43880588961 found missing LYNX full-grant and mapping-audit tables, Karan's nonconfirmed active organizational mapping, and Humayun's missing OTP/base admin grant. This is a HARD BLOCK on activation, not a reason to fabricate identity rows or weaken the security checks.

Implement and verify D1 migration order: LYNX full grant 004, owner bootstrap 005, two-person expansion 006, CHUCK mapping audit 001 and dual-role CAS 002. Restore/rollback evidence and shared bridge secret setup must be available. Only then enable `LYNX_ADMIN_FULL_WRITES_ENABLED` (and matching CHUCK bridge/write flags). `LYNX_QBO_ADMIN_WRITES_ENABLED` remains separately gated until QFR and archive/source guards are confirmed.

**This PR does not activate production editing by itself.**
