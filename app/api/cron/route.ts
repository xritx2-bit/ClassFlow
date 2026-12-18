import { createClient } from "@supabase/supabase-js";
import { sendNotification } from "web-push";
export async function GET(req: Request) {
  const env = process.env;
  if (
    !env.CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + env.CRON_SECRET
  )
    return new Response(null, { status: 403 });
  const db = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
  await db.rpc("deliver").throwOnError();
  if (!env.VAPID_PRIVATE_KEY) return Response.json({ push: false });
  const { data } = await db
    .from("alerts")
    .select("id,member,members!inner(active)")
    .eq("members.active", true)
    .eq("sent", false)
    .gte("at", new Date(Date.now() - 86400000).toISOString())
    .order("id")
    .limit(100)
    .throwOnError();
  for (const row of data) {
    const { data: pref } = await db
      .from("preferences")
      .select("push")
      .eq("member", row.member)
      .maybeSingle()
      .throwOnError();
    let ok = true;
    if (pref?.push) {
      const { data: devices } = await db
        .from("devices")
        .select("*")
        .eq("member", row.member)
        .throwOnError();
      for (const d of devices) {
        if (
          !/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)?push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//.test(
            d.endpoint,
          )
        )
          continue;
        try {
          await sendNotification(d, JSON.stringify({ tag: String(row.id) }), {
            vapidDetails: {
              subject: env.VAPID_CONTACT!,
              publicKey: env.NEXT_PUBLIC_VAPID_KEY!,
              privateKey: env.VAPID_PRIVATE_KEY,
            },
          });
        } catch (e) {
          if ([404, 410].includes((e as { statusCode: number }).statusCode))
            await db.from("devices").delete().eq("endpoint", d.endpoint);
          else ok = false;
        }
      }
    }
    if (ok)
      await db
        .from("alerts")
        .update({ sent: true })
        .eq("id", row.id)
        .throwOnError();
  }
  return Response.json({ processed: data.length });
}
