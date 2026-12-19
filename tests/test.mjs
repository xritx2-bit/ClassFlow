import { open, run } from "./db.mjs";
import assert from "node:assert/strict";
const db = await open();
const sql = (u, q, ...args) => run(db, u, q, args);
const call = (u, f, a, p) =>
  sql(u, "select " + f + "($1,$2)", a, JSON.stringify(p));
assert.equal((await sql(1, "select * from subjects")).length, 4);
assert.equal((await sql(5, "select * from subjects")).length, 1);
assert.equal((await sql(6, "select id from members")).length, 0);
await assert.rejects(call(1, "manage", "member", { role: "admin" }));
await assert.rejects(call(3, "manage", "enroll", { subject: 5, id: 1 }));
await assert.rejects(sql(1, "update members set role='admin'"));
console.log("Identity and tenancy passed");
const academic = (u, a, p) => call(u, "academic", a, { subject: 1, ...p });
await assert.rejects(
  academic(1, "mark", { day: "2025-01-01", rows: { 1: "Present" } }),
);
for (const [revision, status] of ["Present", "Late"].entries())
  await academic(2, "mark", {
    day: "2025-01-01",
    revision,
    rows: { 1: status },
  });
assert.equal(
  (await sql(1, "select * from records where status='Late'")).length,
  1,
);
assert.equal((await sql(1, "select * from records where student=4")).length, 0);
await academic(2, "task", { title: "Test", due: "2099-01-01" });
await academic(1, "done", { id: 1 });
assert.equal((await sql(2, "select * from completed")).length, 0);
assert.equal((await sql(1, "select * from submissions")).length, 0);
await academic(1, "submit", { id: 1, body: "Answer" });
await academic(2, "grade", { id: 1, score: 8 });
assert.equal((await sql(1, "select * from grades")).length, 1);
const skills = async (u, a, p = { id: 1 }) =>
  (await sql(u, "select portfolio($1,$2) result", a, JSON.stringify(p)))[0]
    .result;
const checkProof = async (token) =>
  (await db.query("select verify_skill($1) result", [token])).rows[0].result;
await skills(1, "propose", { id: 1, skills: "SQL" });
assert.equal((await skills(2, "read")).proposal, "SQL");
await assert.rejects(skills(1, "share"));
await assert.rejects(skills(4, "read"));
await assert.rejects(skills(1, "verify", { id: 1, skills: "SQL" }));
assert.equal(await skills(1, "analyze"), "Answer");
await assert.rejects(skills(1, "analyze"));
await skills(2, "verify", { id: 1, skills: "SQL" });
assert.equal((await skills(1, "list"))[0].skills, "SQL");
await assert.rejects(skills(4, "share"));
const { token } = await skills(1, "share");
assert.equal((await skills(2, "read")).token, null);
assert.deepEqual(Object.keys(await checkProof(token)).sort(), [
  "date",
  "institution",
  "skills",
]);
await skills(1, "hide");
assert.equal(await checkProof(token), null);
const second = await skills(1, "share");
await skills(2, "withdraw");
assert.equal(await checkProof(second.token), null);
console.log("Portfolio review, sharing and withdrawal passed");
const { stats } = await import("../lib/stats.mjs");
assert.equal(stats(["Present", "Absent", "Excused", "Cancelled"], 75).need, 2);
assert.equal(stats([], 75).pct, null);
assert.equal(stats(Array(9).fill("Present"), 75).miss, 3);
assert.equal(stats(["Absent"], 100).need, Infinity);
console.log("Academics passed");
const chat = (u, a, p) => call(u, "communicate", a, { subject: 1, ...p });
await chat(1, "post", { body: "Hello" });
await chat(2, "restrict", { id: 1, until: "infinity" });
await assert.rejects(chat(1, "post", { body: "Muted" }));
assert.equal((await sql(1, "select * from tasks")).length, 4);
await assert.rejects(chat(5, "post", { body: "Foreign" }));
await assert.rejects(chat(1, "notice", { title: "No", body: "No" }));
await chat(3, "notice", { title: "Notice", body: "For department", id: 1 });
assert.equal((await sql(1, "select * from notices")).length, 2);
assert.equal((await sql(5, "select * from notices")).length, 0);
console.log("Groups and notices passed");
await db.exec("select deliver()");
const alerts = async () => (await sql(4, "select * from alerts")).length;
const before = await alerts();
assert.ok(before > 0);
await db.exec("select deliver()");
assert.equal(await alerts(), before);
await assert.rejects(sql(1, "select deliver()"));

const path = (await sql(2, "select reserve_upload('materials','pdf') k"))[0].k;
const link = () =>
  call(2, "resources", "material", { subject: 1, file: path, title: "Notes" });
await assert.rejects(
  sql(1, "insert into storage.objects values('academic',$1)", path),
);
await sql(2, "insert into storage.objects values('academic',$1)", path);
assert.equal((await sql(1, "select * from storage.objects")).length, 0);
await assert.rejects(link());
await assert.rejects(sql(2, "select scan_step($1,2,'clean',100)", path));
assert.equal((await sql(1, "select upload_pending($1) ok", path))[0].ok, false);
await db.query("select scan_step($1,2,'scanning')", [path]);
await db.query("select scan_step($1,2,'clean',100)", [path]);
await assert.rejects(
  call(2, "resources", "material", {
    subject: 1,
    file: path,
    link: "invalid",
    title: "Bad",
  }),
);
await call(2, "resources", "material", {
  subject: 1,
  file: path,
  title: "Notes",
});
for (const u of [1, 5])
  assert.equal(
    (await sql(u, "select file_visible($1) ok", path))[0].ok,
    u === 1,
  );
await assert.rejects(link());
for (let i = 0; i < 5; i++)
  await sql(1, "select reserve_upload('messages','jpg')");
await assert.rejects(sql(1, "select reserve_upload('messages','jpg')"));
await db.exec("update cf.uploads set changed=now()-interval '2 hours'");
assert.equal((await db.query("select collect_uploads()")).rows.length, 5);
assert.equal((await sql(1, "select * from storage.objects")).length, 1);
assert.equal((await sql(5, "select * from storage.objects")).length, 0);
console.log("Reminders and simulated Storage RLS passed");
await assert.rejects(
  call(2, "resources", "material", {
    subject: 1,
    file: "1/materials/00000000-0000-0000-0000-000000000001.pdf",
    title: "Invalid",
  }),
);
await assert.rejects(
  academic(2, "mark", {
    revision: 1,
    day: "2025-01-01",
    rows: { 1: "Absent" },
  }),
);
await assert.rejects(
  call(3, "manage", "member", {
    email: "user6@example.test",
    role: "student",
    name: "New Student",
  }),
);
const proof = (await sql(6, "select access_state() state"))[0].state.code;
await call(3, "manage", "member", {
  proof,
  role: "student",
  name: "New Student",
  email: "user6@example.test",
});
assert.ok((await sql(6, "select whoami() id"))[0].id);
await call(3, "manage", "suspend", { id: 1 });
assert.equal((await sql(1, "select * from records")).length, 0);
await assert.rejects(academic(1, "done", { id: 2 }));
await call(3, "manage", "suspend", { id: 1 });
await academic(1, "correct", { id: 1, body: "Arrived late" });
await academic(2, "resolve", { id: 1, decision: "Approved", status: "Late" });
assert.equal(
  (await sql(1, "select status from records where id=1"))[0].status,
  "Late",
);
await call(2, "resources", "event", {
  subject: 1,
  teacher: 2,
  kind: "Exam",
  room: "Lab",
  start_at: "2099-01-01",
  end_at: "2099-01-02",
});
await db.exec("select deliver()");
assert.ok(
  (await sql(1, "select * from alerts where body like '%Exam%'")).length,
);
await assert.rejects(
  call(1, "resources", "event", {
    subject: 1,
    teacher: 2,
    kind: "Exam",
    room: "Lab",
    start_at: "2099-01-01",
    end_at: "2099-01-02",
  }),
);
console.log("Approval, suspension, corrections and timetable passed");
await (await import("./worker.mjs")).worker(db, sql, call);
const report = async (u, o) =>
  (await sql(u, "select attendance_report($1) r", JSON.stringify(o)))[0].r;
const result = await report(1, { day: "2025-01-01", subject: 1, slot: 1 });
assert.equal(result.history.length, 51);
assert.equal(result.sessions.length, 1);
assert.equal(result.totals.find((x) => x.student === 1).conducted, 81);
assert.ok(result.history.every((x) => x.student === 1));
assert.equal((await report(5, {})).history.length, 0);
assert.equal(
  (await report(2, { day: "2025-01-01", subject: 1, slot: 1 })).register.length,
  1,
);
assert.equal(
  (await report(2, { month: "2025-01-01", semester: 5 })).history.length,
  1,
);
assert.equal((await report(1, { offset: 50 })).history.length, 31);
assert.equal(
  (
    await sql(
      1,
      "select activity($1) r",
      JSON.stringify({ feed: "messages", subject: 1, search: "hello" }),
    )
  )[0].r.messages.length,
  1,
);
await sql(3, "select set_zone('UTC')");
await assert.rejects(sql(1, "select set_zone('UTC')"));
await assert.rejects(sql(3, "select set_zone('Invalid/Time')"));
console.log(
  "Scoped summaries, register, pagination, search and time zones passed",
);
const tasksFor = async (u, tab) =>
  (await sql(u, "select workload($1) r", JSON.stringify({ tab, page: 2 })))[0]
    .r;
assert.equal((await tasksFor(1, "Graded")).tasks.length, 1);
assert.equal((await tasksFor(4, "Graded")).tasks.length, 0);
assert.equal((await tasksFor(5, "Active")).counts[0].all, 0);
assert.equal((await tasksFor(2, "Active")).counts[0].all, 4);
console.log("Task dashboard and private task filters passed");
await db.exec("set app.aal='aal1'");
assert.equal(
  (await sql(2, "select access_state() state"))[0].state.state,
  "mfa",
);
assert.equal((await sql(3, "select whoami() id"))[0].id, null);
assert.equal((await sql(2, "select * from subjects")).length, 0);
assert.equal((await sql(1, "select whoami() id"))[0].id, 1);
await assert.rejects(sql(2, "select attendance_report($1)", "{}"));
await assert.rejects(sql(3, "select manage_core('member','{}')"));
console.log(
  "Staff assurance, verified approval and stale register rejection passed",
);
await db.close();
