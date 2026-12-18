import { createClient } from "@supabase/supabase-js";
import { sendNotification } from "web-push";
import { dispatch } from "../../../lib/push.mjs";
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
  const rpc = async (name: string, args = {}) =>
    (await db.rpc(name, args).throwOnError()).data;
  await rpc("deliver");
  const paths = await rpc("collect_uploads");
  if (paths.length) {
    const result = await db.storage.from("academic").remove(paths);
    if (result.error) throw Error("Storage cleanup failed");
    await rpc("forget_uploads", { paths });
  }
  const {
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_CONTACT: subject,
    NEXT_PUBLIC_VAPID_KEY: publicKey,
  } = env;
  if (!privateKey || !subject || !publicKey)
    return Response.json({ push: false });
  let processed = 0;
  const start = Date.now();
  do {
    const batch = await rpc("claim_push");
    if (!batch.length) break;
    processed += batch.length;
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        while (batch.length) {
          const item = batch.pop();
          const outcome = await dispatch(
            item,
            (sub: Parameters<typeof sendNotification>[0], payload: string) =>
              sendNotification(sub, payload, {
                timeout: 5000,
                TTL: 3600,
                vapidDetails: { subject, publicKey, privateKey },
              }),
          );
          await rpc("finish_push", {
            job: item.job,
            token: item.token,
            outcome,
          });
        }
      }),
    );
  } while (Date.now() - start < 20000 && processed < 480);
  return Response.json({ processed, ...(await rpc("push_health")) });
}
