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
for (const status of ["Present", "Late"])
  await academic(2, "mark", { day: "2025-01-01", rows: { 1: status } });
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
await call(2, "resources", "material", {
  subject: 1,
  file: "2/materials/00000000-0000-0000-0000-000000000001.pdf",
  title: "Notes",
});
for (const u of [1, 5])
  assert.equal(
    (
      await sql(
        u,
        "select file_visible('2/materials/00000000-0000-0000-0000-000000000001.pdf') ok",
      )
    )[0].ok,
    u === 1,
  );
console.log("Reminders and file visibility passed");
await assert.rejects(
  call(2, "resources", "material", {
    subject: 1,
    file: "1/materials/00000000-0000-0000-0000-000000000001.pdf",
    title: "Invalid",
  }),
);
await call(3, "manage", "member", {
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
await db.close();
