# ClassFlow delivery log
Plan: Next.js App Router and a responsive client backed by Supabase Auth, PostgreSQL RLS for reads, transactional RPCs for writes, private Storage and Realtime. A local-only PGlite adapter runs the same policies with simulated identities. A scheduled worker handles out-of-session notifications.
Sequence: identity and tenancy → academic records → communication → resources and delivery → interface → release checks.
Pending: all six phases and external validation.
1. SQL identity, admin approval, membership, suspension and read policies passed simulated identity and isolation checks. Hosted login and UI pending.

2. Implement attendance, predictions and private task state. Academic database and calculation checks passed. Communication through release checks pending.

3. Add subject conversations, moderation and scoped official notices. Mute, retained academic access and notice visibility passed. Realtime transport and remaining phases pending.

4. Schedule alerts and add timetable, materials, push worker and Storage policies. SQL deduplication and file visibility passed. Hosted services, interface and release validation pending.

5. Build role dashboards, Supabase client, development adapter and installable shell. Type checking and Playwright navigation passed. Release checks and docs pending.

6. Final local checks passed on 18 December 2026. Added database constraints, approval and suspension coverage, an offline timetable, browser workflow tests, a production endpoint smoke test and setup documentation. See REVIEW.md for specific results, staging requirements, security gaps, scaling work and product limitations.

Current status: ready for local fictional-data evaluation. Hosted verification and release approval remain open.

## Production hardening follow-up
Added migrations 007–013, mandatory staff TOTP claims and verified applicant approval, register concurrency checks, quarantined uploads and cleanup, per-device push jobs, institutional reminder time zones, monthly attendance counters, scoped read policies and paged reports and tasks. The local database, scale, lint, type, Chrome, build, production smoke and npm audit checks passed. See REVIEW.md for the scope and STAGING.md for live requirements. The local demo now starts a fresh .demo-v13 fixture. Prior local demo directories were left intact. No hosted connection, deployment or live notification was attempted.

## Extension compatibility
The early Next.js client entry temporarily preserves the observed BIS markers outside the DOM during hydration. ClassFlow restores them at the first page effect and releases the observer. A timeout covers interrupted startup. No warning filters or React suppression flags are used. Two targeted Playwright cases reproduced the original failure before the change and passed afterward with simulated document-start injection, including a separate mismatch that React still reports. Lint, TypeScript, the production build and both production smoke tests passed. The actual third-party extension was not installed in the test profile.
