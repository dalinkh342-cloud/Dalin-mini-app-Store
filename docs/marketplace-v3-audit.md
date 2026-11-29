# Marketplace V3.0 — targeted source audit
Base: b8becae060004bf835ee30262dcd2605e9fd9b54
## Findings and changes
- Crowded customer/owner/developer tabs: separate workspace selector and role-appropriate navigation.
- Owner/seller customer view mixed staff records: own-scope order and thread reads/writes; authorization still enforced independently on server.
- Open and Details duplicated when platform configured: direct single-platform launch; separate platform chooser when multiple.
- My Apps had duplicate launch actions and incorrect no-link notice: use legacy activated access link first; otherwise configured public platform.
- Cached discover refresh replaced active controls: load once before rendering on refresh.
- Tighten product identifier and mutation request identifier validation.
- Automated regression tests for scope and workspace routing; HTTP tests for role boundaries.
## Release gates still open
- Real Telegram WebView device tests on iOS/Android/Desktop; authenticated visual inspection.
- Payment provider sandbox end-to-end, refunds, entitlement provisioning/revocation in each separate app; do not enable third-party checkout.
- Production volume backup/restore rehearsal, load testing and independent security review.
- Financial ledger reconciliation and approved developer terms; no automatic payout.
- Accessibility and Khmer typography checks on physical devices.
This is a targeted source audit, not a certification or a full penetration test. No live purchases or marketing sends were made.
