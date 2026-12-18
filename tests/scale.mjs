import { open, run } from "./db.mjs";
import assert from "node:assert/strict";
const db = await open();
await db.exec(`
insert into auth.users select gen_random_uuid(),'fixture'||n||'@example.invalid',now() from generate_series(1,1000)n;
insert into members(account,org,name,role) select id,1,'Fictional student','student' from auth.users where email like 'fixture%';
insert into roster(subject,member) select 1,id from members where id>5;
insert into sessions(subject,day,slot) select 1,current_date-n,88 from generate_series(1,50)n;
insert into records(session,student,status) select s.id,m.id,case when (s.id+m.id)%5=0 then 'Absent' else 'Present' end from sessions s cross join members m where m.id>5 and s.slot=88;
insert into messages(subject,author,body) select 1,2,'Reading '||n from generate_series(1,2500)n;
analyze;`);
const rows = (await db.query("select count(*) n from records")).rows[0].n;
const projected = [];
for (let i = 0; i < 8; i++) {
  const t = performance.now();
  const r = (await run(db, 3, "select attendance_report('{}') r"))[0].r;
  projected.push(Math.round(performance.now() - t));
  assert.equal(r.history.length, 51);
  assert.equal(
    r.totals.filter((x) => x.student).reduce((n, x) => n + x.conducted, 0),
    Number(rows),
  );
  assert.equal(r.totals.find((x) => x.student === 6).attended, 40);
}
const page = (
  await run(db, 1, "select activity($1) r", [
    JSON.stringify({ feed: "messages", subject: 1, offset: 2000 }),
  ])
)[0].r;
assert.equal(page.messages.length, 51);
const plan = await run(
  db,
  1,
  "explain (analyze,format json) select * from messages where subject=1 and not removed order by id desc limit 51",
);
console.log(
  JSON.stringify({
    records: rows,
    adminReportMs: projected,
    chatPlan: JSON.stringify(plan).match(/\"Index Name\":\"[^\"]+/g),
  }),
);
await db.close();
