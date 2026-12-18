# ClassFlow delivery log
Plan: Next.js App Router and a responsive client backed by Supabase Auth, PostgreSQL RLS for reads, transactional RPCs for writes, private Storage and Realtime. A local-only PGlite adapter runs the same policies with simulated identities. A scheduled worker handles out-of-session notifications.
Sequence: identity and tenancy → academic records → communication → resources and delivery → interface → release checks.
Pending: all six phases and external validation.
1. SQL identity, admin approval, membership, suspension and read policies passed simulated identity and isolation checks. Hosted login and UI pending.

2. Implement attendance, predictions and private task state. Academic database and calculation checks passed. Communication through release checks pending.

3. Add subject conversations, moderation and scoped official notices. Mute, retained academic access and notice visibility passed. Realtime transport and remaining phases pending.

4. Schedule alerts and add timetable, materials, push worker and Storage policies. SQL deduplication and file visibility passed. Hosted services, interface and release validation pending.

5. Build role dashboards, Supabase client, development adapter and installable shell. Type checking and Playwright navigation passed. Release checks and docs pending.
