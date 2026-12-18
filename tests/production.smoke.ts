import { test, expect } from "@playwright/test";
test("production home, disabled demo and protected scheduler", async ({
  request,
}) => {
  expect((await request.get("/")).status()).toBe(200);
  expect(
    (await request.post("/api/demo", { data: { user: 1 } })).status(),
  ).toBe(403);
  expect((await request.get("/api/cron")).status()).toBe(403);
});
