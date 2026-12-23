# Security staging checklist

The Express, FastAPI and PostgreSQL integration and Selenium browser tests
exercise synthetic users, authentication and owner/staff record boundaries.
The Firestore emulator test is deliberately limited to a demo project on
loopback; it verifies guest denial, owner-only reads, staff custom-claim
access, owner-scoped queries, rejection of forged creator/role fields,
unauthorized mutations and messaging-token isolation. It never uses a live
project, data or credentials.

Before enabling a real pilot, the operator must verify:

- Create a separate staging Firebase project with no imported real records;
  use test accounts and server-assigned custom claims. Ensure profile roles
  are not editable by clients. Deploy and verify tested rules and indexes
  only through a separately approved process.
- Independently exercise all roles through both Express and Firebase
  interfaces, checking no other-user location, contact, notification or
  incident appears in results or browser caches.
- Provision strong independent session and backend signing secrets through
  a deployment secret manager. Rotate the old session secret and invalidate
  existing sessions; verify no legacy demo accounts remain. Never use the
  demo defaults in real deployments.
- Use TLS, private database credentials, appropriate network policy and a
  shared/distributed login-failure limit before scaling beyond a single
  process. Verify the configured reverse-proxy trust path.
- Keep the StarRez integration disabled until a separately approved service
  account, fixed vendor origin, secure token handling and authorized data
  sharing are available. Do not put user passwords into sessions.
- Review incident retention, access logs, emergency workflow operational
  checks and rollback/restore with the campus authority.

No provider settings or real records were changed in the verification phase.
