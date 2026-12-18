import { open, run } from "../../../tests/db.mjs";
import { tables, order, columns, Data } from "../../../lib/data";
const state = globalThis as typeof globalThis & {
  demoV6?: ReturnType<typeof open>;
};
export async function POST(req: Request) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !/^localhost:|^127\.0\.0\.1:/.test(req.headers.get("host") || "") ||
    req.headers.get("origin") !== "http://" + req.headers.get("host")
  )
    return new Response(null, { status: 403 });
  try {
    const { user, f, a, p } = await req.json();
    if (![1, 2, 3, 4, 5].includes(user)) throw Error("Select an account");
    const db = await (state.demoV6 ??= open(
      process.env.CLASSFLOW_TEST === "1" ? undefined : ".demo-v6",
    ));
    if (f) {
      if (!["academic", "resources", "communicate", "manage"].includes(f))
        throw Error("Unknown operation");
      await run(db, user, "select " + f + "($1,$2)", [
        a,
        JSON.stringify(p),
      ] as never);
      await db.exec("select deliver()");
      return Response.json({});
    }
    const id = (await run(db, user, "select whoami() id"))[0].id;
    if (!id) throw Error("Account unavailable");
    const data: Data = {};
    for (const t of tables)
      data[t] = await run(
        db,
        user,
        "select " +
          columns(t) +
          " from " +
          t +
          " order by " +
          order(t).split(",").join(" desc,") +
          " desc",
      );
    return Response.json({ data, id });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
