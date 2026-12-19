# ClassFlow
Your classroom, simplified.

ClassFlow is a Next.js classroom application with a PostgreSQL backend. This is a release candidate for fictional-data evaluation. Read [the engineering review](REVIEW.md) before introducing real records. See [development history](DEVELOPMENT_STATUS.md) and [the API guide](API.md).

See [staging setup and verification](STAGING.md) before configuring a hosted environment.

![ClassFlow student dashboard with fictional data](docs/dashboard.png)

## Local evaluation
Use Node 24 and npm 11. From the folder containing package.json run

    npm ci
    npm run dev

Open http://127.0.0.1:3000 with both public Supabase variables unset. With the provided working directory you can skip installation if node_modules is present. The first page load compiles Next and initializes embedded PostgreSQL. Allow a few seconds. Keep this demo on loopback. Never tunnel it or put real data in it.

* Select Avery Chen to view attendance, request a correction, check off a task and undo it. Use Tasks → Completed to submit checked work. Late work is accepted. In-person assignments have personal completion only.
* In Profile sign out, then choose Maya Rao. Open Tasks → To grade, give feedback and a score, then return to Avery’s Graded view. Use Attendance to select a class, day and period. Re-saving updates the same session. The initial register defaults to present for unmarked students. Check every row before saving.
* As Alex Reed, open Administration. Create Department → Course → Year → Semester → Section using parent selectors. Create a subject in that section and assign people. The subject roster also defines the private group. Use Official notices for scoped announcements. Demo user6@example.test is an unassigned synthetic identity for testing approval.
* The development-only route simulates identity selection and executes SQL as authenticated. It persists to .demo-v13 on one machine. Stop the server and rename that directory for a fresh fixture or after migration changes. Local changes refresh on save and on a timer. Demo delivery runs on seeding and writes. The demo omits real email, file transfers, Web Push and hosted change feeds.

## Supabase setup
Use a new, isolated staging project only after authorization. Never run tests/bootstrap.sql on Supabase. It stubs auth for local development.

1. Apply the SQL files in supabase/migrations in ascending order as the database owner. Run supabase/hosted.sql once for the private academic bucket and Realtime publication. Leave cf outside exposed API schemas. Keep RLS enabled. Use a fresh database with no permissive Storage policies. Confirm the publication doesn't already include these tables.
2. Enable verified email/password and TOTP. All staff must enroll and verify a second factor. Configure the exact site URL and approved recovery redirects. Configure an approved scanner using SCAN_URL and SCAN_TOKEN for file uploads. Configure transactional email and authentication throttling. Register and confirm a dedicated initial administrator account.
3. In the SQL editor replace the example email, then run the following in the fresh project. Confirm exactly one row was inserted before committing.

```sql
begin;
with school as (
  insert into public.institutions(name) values ('Westbridge University') returning id
)
insert into public.members(account,org,name,role,title)
select u.id,s.id,'Alex Reed','admin','Principal'
from auth.users u cross join school s
where u.email='replace@example.invalid' and u.email_confirmed_at is not null
returning id,org;
-- If successful run COMMIT. Otherwise run ROLLBACK.
```

4. Copy .env.example to .env.local. Supply the project URL and browser-safe anon key, then the server-only service role key and a random cron secret. Restart the development process. No demo chooser appears when a Supabase URL is set. Each subsequent user registers, verifies email, and privately shares their 24-hour single-use approval code with a verified administrator. Independently verify institutional affiliation before approving. Administrators assign roles and enroll members by subject. Set up a second institution with a different account using the same bootstrap procedure.
5. For a disposable hosted fixture only, use a separate empty staging project. Instead of step 3, provision five synthetic Auth accounts with emails user1@example.test through user5@example.test via the trusted Auth dashboard, confirmed with distinct random passwords. Apply supabase/seed.sql once after migrations and hosted.sql. It assumes empty tables, initial sequences, and those exact five users. Never seed an existing institution. The local fixture needs none of these steps.

## Web Push and reminders
Generate a key pair locally with the installed library. Store the output securely.

    npx web-push generate-vapid-keys

Set NEXT_PUBLIC_VAPID_KEY to the public key, VAPID_PRIVATE_KEY to its matching private key and VAPID_CONTACT to a monitored mailto address. Use HTTPS or localhost. In Notifications → Reminder settings select intervals and enable push. Each browser must consent. On platforms requiring installation, install from Profile or the browser’s Add to Home Screen command first. Messages on the lock screen are generic.

The scheduler calls GET /api/cron with an Authorization header containing Bearer followed by a space and CRON_SECRET. Schedule this every five minutes on a service that supports that cadence. The included vercel.json requests that interval. Verify scheduling entitlement before enabling it. Do not purchase anything automatically. Without a private VAPID key the route still generates in-app alerts. Test with a near deadline, call the job twice, and verify a single row per recipient and reminder stage. Check scheduler logs and monitor unsent alerts. Store secrets only in protected server environments. Never expose the cron endpoint secret in a browser.

## Deployment preparation
The source lives in the private [ClassFlow repository](https://github.com/xritx2-bit/ClassFlow). With release approval, import it into Vercel as a Next.js project. Use this folder as the root, Node 24, npm ci and npm run build. Set secrets separately for each environment. Use distinct staging and production Supabase projects. Restrict preview access and update Auth URLs before inviting testers. Verify the production demo endpoint rejects requests, verify cron authorization and perform the staging checks in REVIEW.md. Keep deployment private until an authorized release decision.

## Verification
Use an unconfigured demo checkout and stop any running Next development process in this folder before Playwright. The browser suite starts its own server on port 3100 with an in-memory fixture and requires Google Chrome.

    npm test
    npm run e2e
    npm run lint
    npm run check
    npm run build
    npm run smoke
    npm run scale
    npm audit

The smoke suite requires a completed, unconfigured local build and Chrome. The browser suite writes screenshots to test-results. Keep them out of version control. Use npm start to exercise a configured production build. Production mode never exposes the demo switcher.

## Verified skill portfolio (RP-4)

Apply supabase/migrations/014_skills.sql after 013 in hosted environments. The local demo upgrades its existing database automatically.

1. In Tasks, open a submitted or graded assignment. Choose Add or view skills, enter skill names and send for review.
2. A teacher assigned to the subject opens Review skills under the submission, checks the evidence, edits the names and verifies them. The reviewer can withdraw approval.
3. In Profile, the student can create and revoke a separate link and QR code per verified assignment. Anyone with that link sees the institution, review date and approved skill names. The link does not identify the holder. A change to verification invalidates the old link. A localhost QR link only works on that computer.

Manual review works without an AI provider. For optional text suggestions configure GEMINI_API_KEY and GEMINI_MODEL (a bare Gemini model ID supporting JSON output) on the server with Supabase configured. Set provider quotas before enabling this in a school. A student explicitly requests analysis of up to 3,000 characters of their submission. Files are excluded. One attempt per submission, including failed attempts. Students review suggestions before sending to a teacher. The local demo makes no Gemini calls.
