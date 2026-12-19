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

export type Screen = {
  page: number;
  tab: string;
  start: string;
  end: string;
  subject: number;
  day: string;
  slot: number;
  semester: number;
  month: string | null;
  offset: number;
  search: string;
};
export function selected(page: number) {
  const groups: Record<string, number[]> = {
    sessions: [],
    records: [],
    corrections: [],
    audit: [],
    reports: [3],
    notices: [0, 6],
    receipts: [6],
    events: [0, 4, 9],
    materials: [5],
    preferences: [7],
    messages: [0],
    alerts: [0, 2, 3, 4, 5, 6, 8, 9, 1],
    tasks: [],
    completed: [],
    submissions: [],
    grades: [],
    roster: [1, 3, 8],
  };
  return tables.filter((t) => !groups[t] || groups[t].includes(page));
}
export async function report(user: number, options: Row) {
  const f = options.work
    ? "workload"
    : options.feed
      ? "activity"
      : "attendance_report";
  if (local) return request(user, f, "read", options);
  return (await client!.rpc(f, { options }).throwOnError()).data;
}
export async function request(
  user: number,
  f?: string,
  a?: string,
  p?: Row,
  screen?: Screen,
): Promise<any> {
  if (screen) {
    const base = await request(user, undefined, undefined, {
      page: screen.page,
    });
    if (base.gate) return base;
    const { data } = base;
    const current = data.subjects.some((x: Row) => x.id === screen.subject)
      ? screen.subject
      : data.subjects.at(-1)?.id;
    const opts = { ...screen, subject: current };
    const feed = (
      { 3: "messages", 7: "alerts", 8: "audit" } as Record<number, string>
    )[screen.page];
    const extra = feed
      ? await report(user, { ...opts, feed })
      : screen.page <= 1
        ? await report(
            user,
            screen.page === 0
              ? { view: "home" }
              : { ...opts, view: "register" },
          )
        : {};

    if (screen.page === 8)
      Object.assign(extra, await report(user, { view: "home" }));
    if ([0, 2, 8].includes(screen.page))
      Object.assign(
        extra,
        await report(user, {
          ...screen,
          work: true,
          tab: screen.page === 2 ? screen.tab : "Active",
          offset: screen.page === 2 ? screen.offset : 0,
        }),
      );
    const key = feed || "history";
    const more = extra[key]?.length > 50;
    if (more) extra[key] = extra[key].slice(0, 50);
    Object.assign(data, extra);
    return {
      ...base,
      more:
        screen.page === 2 ? extra.counts[0].matches > screen.offset + 20 : more,
      screen,
    };
  }

  if (local) {
    const res = await fetch("/api/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user, f, a, p }),
    });
    const result = await res.json();
    if (result?.error) throw Error(result.error);
    return result;
  }
  if (!client) throw Error("Configure Supabase first.");
  if (f) {
    await client.rpc(f, { a, p }).throwOnError();
    return;
  }
  const { data: gate } = await client.rpc("access_state").throwOnError();
  if (gate.state !== "ready") return { gate };
  const id = gate.id;
  if (!id)
    throw Error("Waiting for institutional approval or account suspended.");
  const data: Data = Object.fromEntries(tables.map((t) => [t, []]));
  await Promise.all(
    selected(p?.page ?? 0).map(async (t) => {
      const list: Row[] = [];
      for (;;) {
        let q = client!.from(t).select(columns(t));
        for (const key of order(t).split(","))
          q = q.order(key, { ascending: false });
        if (t === "alerts") q = q.eq("seen", false);
        if (t === "messages") q = q.eq("removed", false);
        const { data: rows } = await q
          .range(
            list.length,
            list.length + (t === "messages" ? 2 : t === "alerts" ? 19 : 499),
          )
          .throwOnError();
        list.push(...(rows as unknown as Row[]));
        if (rows.length < 500 || ["messages", "audit", "alerts"].includes(t))
          break;
      }
      data[t] = list;
    }),
  );
  if (!data.members.some((x) => x.id === id) || !data.institutions.length)
    throw Error("Account unavailable");
  return { id, data };
}
