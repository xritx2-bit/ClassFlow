import { createClient } from "@supabase/supabase-js";
export type Row = Record<string, any>;
export type Data = Record<string, Row[]>;
export const tables = [
  "members",
  "institutions",
  "units",
  "subjects",
  "roster",
  "sessions",
  "records",
  "corrections",
  "tasks",
  "completed",
  "submissions",
  "grades",
  "messages",
  "reports",
  "notices",
  "receipts",
  "events",
  "materials",
  "preferences",
  "alerts",
  "audit",
];
export const columns = (t: string) =>
  t === "members" ? "id,name,role,title,org,active" : "*";
export const order = (t: string) =>
  (
    ({
      roster: "subject,member",
      completed: "task,student",
      grades: "submission",
      receipts: "notice,member",
      preferences: "member",
    }) as Record<string, string>
  )[t] || "id";
export const local =
  process.env.NODE_ENV === "development" &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL;
export const client = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
  : null;
export async function request(user: number, f?: string, a?: string, p?: Row) {
  if (local) {
    const res = await fetch("/api/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user, f, a, p }),
    });
    const result = await res.json();
    if (result.error) throw Error(result.error);
    return result;
  }
  if (!client) throw Error("Configure Supabase first.");
  if (f) {
    await client.rpc(f, { a, p }).throwOnError();
    return;
  }
  const { data: id } = await client.rpc("whoami").throwOnError();
  if (!id)
    throw Error("Waiting for institutional approval or account suspended.");
  const data: Data = {};
  await Promise.all(
    tables.map(async (t) => {
      const list: Row[] = [];
      for (;;) {
        let q = client!.from(t).select(columns(t));
        for (const key of order(t).split(","))
          q = q.order(key, { ascending: false });
        const { data: rows } = await q
          .range(list.length, list.length + 499)
          .throwOnError();
        list.push(...(rows as unknown as Row[]));
        if (rows.length < 500 || ["messages", "audit", "alerts"].includes(t))
          break;
      }
      data[t] = list;
    }),
  );
  return { id, data };
}
