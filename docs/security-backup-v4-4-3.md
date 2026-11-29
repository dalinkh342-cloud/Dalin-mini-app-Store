# V4.4.3 security and recovery
No production backup has been verified. Railway volume backup tools are unavailable for this account. No backup schedule or production restore was executed.

## Operator procedure
Use Railway volume backups when enabled, including marketplace-media. Alternatively run the SQLite-only offline destination command from an authorized shell with the mounted source available:
npm run backup:sqlite -- /data/sales.sqlite /private-backup/sales-YYYY-MM-DD.sqlite
Destination directory must exist, be restricted, have enough free space, and ideally be on separate storage. Never use a public media folder. The command uses SQLite online backup, exclusive file creation and integrity verification. It does not copy media, encrypt, upload, schedule or rotate backups. Transfer using approved encrypted storage; separately protect marketplace-media and configuration credentials. Never commit backup files to Git.
Restore only to an isolated environment first with workers and outbound Telegram/payment integrations disabled. Verify integrity, trial/order/job records and media. Production restore needs separate authorization and reconciliation of transactions since backup; never overwrite live DB while running.
Security changes: cap signed initData length, restrict unused camera/mic/geolocation permissions, test forged duplicate auth fields and owner-only trial reads. Existing authentication and roles remain. This is targeted hardening, not a penetration test.
