import { open, run } from "../../../tests/db.mjs";
import { tables, selected, order, columns, Data } from "../../../lib/data";
const state = globalThis as typeof globalThis & {
  demoV14?: ReturnType<typeof open>;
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
    const db = await (state.demoV14 ??= open(
      process.env.CLASSFLOW_TEST === "1" ? undefined : ".demo-v13",
    ));
    if (f === "portfolio" || f === "verify_skill") {
      const rows =
        f === "portfolio"
          ? await run(db, user, "select portfolio($1,$2) r", [
              a,
              JSON.stringify(p),
            ] as never)
          : await run(db, user, "select verify_skill($1) r", [p.code] as never);
      return Response.json(rows[0].r);
    }
    if (f === "workload" || f === "attendance_report" || f === "activity") {
      const rows = await run(db, user, "select " + f + "($1) r", [
        JSON.stringify(p),
      ] as never);
      return Response.json(rows[0].r);
    }
    if (f === "set_zone") {
      await run(db, user, "select set_zone($1)", [p.zone] as never);
      return Response.json({});
    }
    if (f === "manage" && a === "member" && p.email === "user6@example.test") {
      const gate = (
        await run(db, 6, "select access_state()->>'code' proof")
      )[0];
      p.proof = gate.proof;
    }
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
    const data: Data = Object.fromEntries(tables.map((t) => [t, []]));
    for (const t of selected(p?.page ?? 0))
      data[t] = await run(
        db,
        user,
        "select " +
          columns(t) +
          " from " +
          t +
          (t === "alerts"
            ? " where not seen"
            : t === "messages"
              ? " where not removed"
              : "") +
          " order by " +
          order(t).split(",").join(" desc,") +
          " desc" +
          (t === "messages" ? " limit 3" : t === "alerts" ? " limit 20" : ""),
      );
    return Response.json({ data, id });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
