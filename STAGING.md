# ClassFlow staging handoff

Use a new, isolated Supabase staging project with fictional data. Do not point this build at a live school database. No Supabase management connection is configured in this checkout.

## What to provide

1. Identify the staging project and authorize database and bucket changes there. For schema setup use an authenticated Supabase CLI or dashboard session with SQL editor access, or apply the SQL below with the project owner. An application API key alone does not install migrations. No database password is needed in chat.
2. Configure .env.local in the project folder or use a protected environment store. The template lists the exact names. Keep secrets out of chat, commits, screenshots and public variables. Tell the operator when the values are set.
3. Choose the exact site origin, an approved scanner and a test mailbox or test mail sink. Authorize test emails, synthetic attachment scans, and device notifications separately. Confirm the test device and browser, approval to use disposable accounts, and whether temporary fixture records should remain afterward. For mobile installation and push testing supply a private HTTPS origin accessible from that device. No public launch or paid plan is required for local tests.
4. Decide the campus time zone, upload allowance and record retention with the institution. Schedule the worker on an approved backend. For an initial smoke test the operator can call it manually on loopback. Select a second browser context or device to verify partial delivery and sign-out.

| Variable | Store | Purpose |
| --- | --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Browser and server | Exact API origin of staging project |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Browser and server | Publishable or legacy anon key for that project |
| SUPABASE_SERVICE_ROLE_KEY | Server only | Project secret or legacy service role key, used by scanner and scheduler |
| CRON_SECRET | Server only | Random high-entropy bearer secret shared with the approved scheduler |
| NEXT_PUBLIC_VAPID_KEY | Browser and server | Public Web Push application server key |
| VAPID_PRIVATE_KEY | Server only | Matching private key |
| VAPID_CONTACT | Server only | Monitored mailto address |
| SCAN_URL | Server only | Approved HTTPS scanner endpoint |
| SCAN_TOKEN | Server only | Scanner bearer credential |

Generate the VAPID pair locally once with the installed web-push CLI and store it privately. Never send a private key to a tester. The scanner receives raw application/octet-stream bytes on POST with bearer authentication. It must return a 2xx JSON response with the boolean field clean set to true within 20 seconds for accepted files. Reject unknown, malformed, encrypted or unsupported content according to campus policy. The scanner must enforce archive expansion limits. No scanner vendor was selected and no bytes were sent externally by local tests. Use an approved processor with suitable retention and data residency commitments.

## Provisioning

* In a new project apply migrations 001 through 013 in order as the database owner, then supabase/hosted.sql once. Storage must already have its standard storage.objects table when 007 runs. Verify academic_upload and academic_download policies exist and no other permissive policies apply to academic. Keep cf private. Confirm the academic bucket is private, the object size limit is 10 MiB, and Realtime publication includes the six tables listed in hosted.sql. Use the default public Data API schema only for ClassFlow's exposed objects.
* For a previously initialized staging database, back it up first, rehearse the restore, stop writes and apply only unapplied migrations. Do not rerun seed or hosted.sql. Rollup backfill and index creation need a maintenance window. Migration 007 denies reads of legacy objects without linked scan records. Inventory, scan and reattach any legacy objects in a disposable copy before upgrading an occupied installation. Existing queued pre-upgrade alerts are not backfilled. Do not deploy an older client against these RPCs. Reverting requires a coordinated database restore and previous build.
* Enable verified email, recovery redirects restricted to the exact app origin, and authenticator (TOTP) enrollment and verification. Set authentication limits and email delivery for test addresses only. Use README for first admin bootstrap or the disposable fixture. Staff must complete TOTP before any school data loads. Each new verified applicant copies their short-lived approval code to a trusted administrator by an approved private channel. Staff must check institutional affiliation separately. The code proves account participation only. Require a documented identity recovery process before enforcing MFA on existing staff.
* Configure rate limits for authentication, direct Supabase REST and Storage, plus the hosting edge for /api/scan. Configure request-size limits, provider quotas and alerts. Protect /api/cron with the server-only secret and a five-minute schedule. App-origin middleware alone cannot throttle direct provider requests. Verify both origins. Keep school logos in a separate project-owned public branding bucket with restricted writers. Never make academic public.
* Set the institutional reminder zone in Administration. Default is Asia/Kolkata. Set approved site URLs and rebuild after public variable changes. Local development uses http://127.0.0.1:3000. Production mode disables demo access.

## Evidence to collect before sign-off

| Exercise | Expected evidence |
| --- | --- |
| Identity lifecycle | Confirmation and recovery links work. Unapproved applicant has no data. Incorrect or reused approval code is rejected. Staff require the second factor. Refresh, expiry, suspension and sign-out clear protected views. |
| Tenant and subject boundaries | Separate fictional accounts see only their institution, assigned classes, permitted columns and files. Removing enrollment revokes subsequent access. Repeat across REST, Realtime and Storage. |
| Two open clients | New message and attendance correction appear without reload. Disconnect, reconnect, and check the result. A stale register submission is rejected. |
| Storage and scan | Approved small PNG, PDF and Office examples download only for authorized users. Scanner rejection, timeout, mismatched content and unlinked uploads remain inaccessible. Let the cleanup job run after one hour and check bucket and database reconciliation. |
| Reminders | Set a near deadline, a scheduled emergency notice and an exam. Run the job twice. Check one alert per stage, scheduled visibility, receipt, delivery to two browsers, preference changes and device removal. Confirm failed queue counts and recovery after downtime. |
| Device and operations | Install on representative phones over HTTPS, verify background push and opt-in offline times. Run concurrent workload tests with expected institution sizes and direct provider controls. Record latency, errors, resource usage, backups and restoration evidence. |

Do not record session tokens, MFA secrets, private keys, private file paths or real student information in test evidence. Obtain institutional privacy and security review before any real records.

Reference guides from Supabase cover [API keys](https://supabase.com/docs/guides/api/api-keys), [multifactor authentication](https://supabase.com/docs/guides/auth/auth-mfa), and [Storage access control](https://supabase.com/docs/guides/storage/security/access-control).
