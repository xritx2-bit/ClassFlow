import { inspect } from "../lib/files.mjs";
import { dispatch } from "../lib/push.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const png = new Blob([fs.readFileSync("public/small.png")], {
  type: "image/png",
});
for (const clean of [true, false])
  assert.equal(
    await inspect(
      png,
      "file.png",
      "https://example.invalid",
      "fixture",
      async () => Response.json({ clean }),
    ),
    clean,
  );
assert.equal(
  await inspect(
    png,
    "file.pdf",
    "https://example.invalid",
    "fixture",
    async () => Response.json({ clean: true }),
  ),
  false,
);
const item = { address: "https://fcm.googleapis.com/test", notification: 1 };
assert.equal(await dispatch(item, async () => {}), "sent");
for (const statusCode of [410, 503])
  assert.equal(
    await dispatch(item, async () => {
      throw { statusCode };
    }),
    statusCode === 410 ? "gone" : "retry",
  );
assert.equal(
  await dispatch({ address: "https://example.invalid/test" }, async () => {}),
  "invalid",
);
console.log("Mock scan and push transport passed");
export async function worker(db, sql, call) {
  await call(4, "resources", "preferences", { push: true, hours: [24] });
  for (const name of ["one", "two"])
    await call(4, "resources", "device", {
      endpoint: "https://fcm.googleapis.com/" + name,
      keys: { auth: "fixture", p256dh: "fixture" },
    });
  await db.exec("insert into alerts(member,key,body) values(4,'test','test')");
  const claim = async () => (await db.query("select * from claim_push()")).rows;
  const finish = async (x, r) =>
    (await db.query("select finish_push($1,$2,$3) ok", [x.job, x.token, r]))
      .rows[0].ok;
  await assert.rejects(sql(4, "select * from claim_push()"));
  const batch = await claim();
  assert.equal(batch.length, 2);
  assert.equal((await claim()).length, 0);
  assert.ok(await finish(batch[0], "sent"));
  assert.ok(await finish(batch[1], "retry"));
  assert.equal((await claim()).length, 0);
  await db.exec("update cf.jobs set ready=now()");
  const [retry] = await claim();
  assert.equal(retry.job, batch[1].job);
  await db.exec("update cf.jobs set ready=now()");
  const [recovered] = await claim();
  assert.equal(await finish(retry, "sent"), false);
  assert.ok(await finish(recovered, "sent"));
  assert.equal((await claim()).length, 0);
  await sql(4, "select unregister_device($1)", recovered.address);
  assert.equal((await db.query("select * from devices")).rows.length, 1);
  console.log(
    "Push claims, partial failure, lease recovery and sign-out passed",
  );
}
