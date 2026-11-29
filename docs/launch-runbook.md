# Release preparation V4.0
## Owner checklist
- Verify production deployment and real Telegram iOS, Android and desktop.
- Confirm app URLs, actual prices, billing duration and trial terms.
- Test payment provider sandbox and refunds; verify app access and revocation separately.
- Verify production volume backup and isolated restoration.
- Review security, customer privacy and approve final legal documents.
- Assign support owner and escalation route; test Help Center.
- Invite pilot customers only after gates are met; collect feedback.
- Approve public campaign separately. No campaign sent by this PR.
## User guide
Customer: Discover, Details, Buy or request trial, Orders, My Apps, Profile → Help Center.
Owner: switch workspace; manage listings, marketing, reviews, developers, finance, reports and monitoring.
Developer: register, await approval, submit public listing; view recorded earnings and request payout.
Sales: customer inbox, reply and close conversations.
## Rollback
Review Railway deployment history; use verified previous release if required. Never restore production data without a separate approved recovery plan.
