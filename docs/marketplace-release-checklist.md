# V3.7 release quality gates
- Automated tests: node test suite, browser smoke against real local catalog and synthetic signed Telegram identities; simulated Telegram API; Chromium at 320/390/1280px.
- Fix MP4 extension detection, typed field initialization, owner personal order contact redaction and request UUID type checking.
- SQLite online backup and isolated restore test using synthetic records (no live database copied).
- Production deployment status must be verified separately.
- Real Telegram WebView iOS/Android/Desktop checks, payment sandbox end-to-end, actual entitlements, refund reconciliation and third-party payment restrictions remain release gates.
- Railway volume backup schedule and restore not verified; connector reports backup tools not enabled. Do not restore production in place.
- No real payment, marketing send, or public launch performed. Browser tests are not native-device certification.