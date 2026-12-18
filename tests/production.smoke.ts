import { test, expect } from "@playwright/test";
test("production home, disabled demo and protected scheduler", async ({
  request,
}) => {
  const home = await request.get("/");
  expect(home.status()).toBe(200);
  expect(home.headers()["content-security-policy"]).toContain("'nonce-");
  expect((await request.post("/api/scan")).status()).toBe(401);
  expect(
    (await request.post("/api/demo", { data: { user: 1 } })).status(),
  ).toBe(403);
  expect((await request.get("/api/cron")).status()).toBe(403);
});

test("production login hydrates with CSP", async ({
  browserName,
  playwright,
}) => {
  const browser = await playwright[browserName].launch({ channel: "chrome" });
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:3200");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(
    page.locator("button[type=button]").filter({ hasText: "Sign in" }),
  ).toBeVisible();
  await browser.close();
});
