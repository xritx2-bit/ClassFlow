import { createClient } from "@supabase/supabase-js";
import { inspect } from "../../../lib/files.mjs";
export async function POST(req: Request) {
  const env = process.env,
    authorization = req.headers.get("authorization");
  const deny = (status: number) => new Response(null, { status });
  if (!authorization?.startsWith("Bearer ")) return deny(401);
  if (!env.SCAN_URL || !env.SCAN_TOKEN) return deny(503);
  if (
    !Number(req.headers.get("content-length")) ||
    Number(req.headers.get("content-length")) > 160
  )
    return deny(413);
  const k = await req.text();
  if (
    !/^[0-9]+\/(tasks|materials|messages|submissions|notices)\/[a-f0-9-]{36}\.(jpg|pdf|png|pptx|docx)$/.test(
      k,
    )
  )
    return deny(400);
  const auth = { persistSession: false, autoRefreshToken: false };
  const user = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth, global: { headers: { authorization } } },
  );
  const { data: owner_key } = await user.rpc("whoami");
  if (!owner_key || !k.startsWith(owner_key + "/")) return deny(403);
  const service = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth },
  );
  const step = async (step: string, n?: number) =>
    (await service.rpc("scan_step", { k, owner_key, step, n }).throwOnError())
      .data;
  try {
    if (!(await step("scanning"))) return deny(409);
    const { data } = await service.storage.from("academic").download(k);
    if (!data || !(await inspect(data, k, env.SCAN_URL, env.SCAN_TOKEN)))
      return deny(422);
    return deny((await step("clean", data.size)) ? 204 : 409);
  } catch {
    return deny(503);
  }
}
