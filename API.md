# Architecture and API

The Next.js App Router serves the React interface. Geist, Tailwind, a local shadcn-style Button using Radix Slot and CVA, Lucide and Framer Motion provide the UI. lib/data.ts selects Supabase in configured builds. The alternate development route uses PGlite with a transaction-local simulated auth.uid(). SQL and lib/stats.mjs are reusable for an Expo client.

## Identity and data model
Auth users map to one members row per account. This combines the profile and membership. Roles are constrained values. Admin permissions cover one organization. A title such as HOD is descriptive. The units adjacency list models departments, courses, years, semesters and sections. Subject rows represent section offerings and carry group settings. Roster rows associate teachers and students, hold mute state and group read time. Subject and roster relationships replace redundant group and enrollment copies. The audit table includes moderation, settings and register actions. Completion records, submissions and grades have independent keys.

Use the Supabase client with the current authenticated session. Never send an actor, role assertion or organization identifier for authorization. Reads use the public Data API under RLS. Query access_state() for ready, approval, suspended, verify or mfa. Staff require aal2. Only a ready session resolves whoami(). Read only id,name,org,title,role,active from members. lib/data.ts lists the remaining tables and sort keys. Screen-specific reads use 500-row batches for supporting data. attendance_report supplies monthly counter totals, current register and a 50-row history page plus lookahead. activity supplies 50-row group, alert and audit pages plus lookahead. workload filters assignment states in SQL with 20 tasks per page, pending counts and separate pins. Each takes an options JSON object. See lib/data.ts for the exact request shapes. The dashboard re-fetches on relevant Realtime changes with a short debounce and also polls. db changes are authoritative. Keep JWTs in secure device storage when implementing mobile apps.

## Writes
Use supabase.rpc(functionName, {a: action, p: payload}). Each call executes a PostgreSQL transaction. The action functions return void. Check the returned error and reload authorized rows after success. Pass timestamps in ISO 8601 with offset. Day values are YYYY-MM-DD. Omit empty optional fields. Subject operations require subject as an integer offering ID.

| RPC | Actions and payload |
|---|---|
| manage | member takes email, a verified applicant proof UUID, name, role and optional title. suspend toggles another member by id. settings takes name, threshold, retention, late and optional logo. unit takes kind, name and optional parent id. subject takes section id and name. enroll and remove take subject and member id. |
| academic | mark takes subject, day, slot, revision (0 for a new register, otherwise the current server revision) and rows mapping student IDs to Present, Late, Absent, Excused or Cancelled. correct takes record id and body. resolve takes request id, decision and status. |
| academic | task takes title, body, due and optional publish, marks, priority, online, file. done and undo take task id. submit takes task id and body or file. grade takes submission id, score and optional feedback in body. Include subject for all. |
| communicate | post takes body, optional reply id, file and announcement. pin, delete and report take message id. report needs body. mode takes locked and slow in seconds. restrict takes student id and optional until timestamp, infinity to block, omitted to restore. seen updates the read cursor. Include subject. |
| communicate | notice takes title, body, optional unit id, publish, expires, emergency, pinned, file. ack takes notice id. |
| resources | event takes subject, teacher, room, start_at, end_at, kind and optional existing event id. material takes subject, title, chapter, topic and link or file. |
| resources | preferences takes hours array and push boolean. device takes endpoint and keys from PushSubscription. read takes optional alert id, otherwise all. |

Example for an assigned teacher

```ts
const { error } = await supabase.rpc("academic", {
  a: "mark",
  p: { subject: 1, day: "2026-12-18", slot: 2, revision: 0, rows: { "1": "Late", "4": "Present" } }
})
if (error) throw error
```

Call reserve_upload(kind,ext) for a one-use path. Upload there without overwriting. POST that exact path as text/plain to /api/scan with the session bearer token. Wait for 204 before attaching the path in the appropriate RPC. Download requires both an approved linked path and an RLS-visible record. Unlinked files are reclaimed after an hour by the scheduler. The path is memberID/tableName/random-uuid.extension. Table names are submissions, messages, tasks, notices and materials. Allowed extensions are pdf, png, jpg, docx and pptx. Use authenticated download. The bucket checks MIME and 10 MiB maximum. file_visible checks RLS-visible references. The demo POST /api/demo is a development adapter only. GET /api/cron is the sole scheduled HTTP job and invokes service-only deliver().

## Calculation and delivery defaults
Present and optionally Late add one to attended. Cancelled and Excused add nothing to either count. With attended A, conducted C and target T in percentage points, the consecutive requirement is ceil((T×C−100×A)/(100−T)), floored at zero. If T is 100 and a class was missed, the target is unreachable. Miss allowance is floor((100×A−T×C)/T) clamped at zero. Zero classes show no percentage. Amber starts ten points below target. The predictor applies upcoming counts to each displayed subject.

Deadlines use the nearest eligible interval, with a separate due-today fallback using the institution time zone (set_zone, default Asia/Kolkata) and a one-day overdue window. Browser dates use device time. Shortages generate one alert per subject per institutional day. Events generate updates on creation or revision. Notices and teacher announcements are picked up for seven days. A unique member/key pair prevents repeated in-app inserts. Private completion does not suppress official reminders. The worker creates one job per opted-in device on alert insertion. It claims batches of 24 with a three-minute lease, runs six senders, and caps work at 480 jobs per call with a time budget. Each completion must present the current claim token. Transient failures use exponential backoff with a seven-attempt ceiling. Expired endpoints are removed. unregister_device(address) removes a browser subscription at local sign-out. push_health reports outstanding and failed jobs. Audit and alert cleanup runs with delivery.
