import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
export async function open(path) {
  const db = new PGlite(path);
  if (!(await db.query("select to_regclass('public.members') t")).rows[0].t) {
    const read = (f) => fs.readFileSync(f, "utf8");
    await db.exec(
      [
        "begin",
        read("tests/bootstrap.sql"),
        ...fs
          .readdirSync("supabase/migrations")
          .sort()
          .map((f) => read("supabase/migrations/" + f)),
        read("supabase/seed.sql"),
        "commit",
      ].join(";\n"),
    );
  }
  if (!(await db.query("select to_regclass('cf.skills') t")).rows[0].t)
    await db.exec(
      fs.readFileSync("supabase/migrations/014_skills.sql", "utf8"),
    );
  return db;
}
export function run(db, user, q, args = []) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('app.uid',$1,true)", [
      "00000000-0000-0000-0000-00000000000" + user,
    ]);
    return (await tx.query(q, args)).rows;
  });
}
