import { test, expect } from "@playwright/test";
test("mobile student, staff dashboards and responsive navigation", async ({
  browser,
}) => {
  for (const [role, width] of [
    ["Student", 375],
    ["Teacher", 1280],
    ["Administrator", 1440],
  ] as const) {
    const p = await browser.newPage({ viewport: { width, height: 920 } });
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await p.goto("/");
    await p
      .getByText(role + " ·", { exact: false })
      .first()
      .click();
    await p.getByText(/Hello,/).waitFor();
    await p.waitForTimeout(350);
    console.log((await p.locator("body").innerText()).slice(0, 220));
    await expect(p.getByText(/Hello,/)).toBeVisible({ timeout: 15000 });
    await p.screenshot({ path: "test-results/" + role + ".png" });
    for (const name of [
      "Attendance",
      "Tasks",
      "Groups",
      "Timetable",
      "Materials",
      "Official notices",
      "Notifications",
      ...(role === "Administrator" ? ["Administration"] : []),
    ]) {
      if (width < 900) await p.getByLabel("Open menu").click();
      await p.locator("aside nav button").filter({ hasText: name }).click();
      await expect(p.locator(".content h1").first()).toHaveText(name);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await p.close();
  }
});
test("teacher creates a task, student completes privately then submits and receives a grade", async ({
  browser,
}) => {
  const title = "Lab " + Date.now();
  const login = async (role: string) => {
    const p = await browser.newPage({ viewport: { width: 1320, height: 860 } });
    await p.goto("/");
    await p
      .getByText(role + " ·")
      .first()
      .click();
    await p.locator("aside nav button").filter({ hasText: "Tasks" }).click();
    return p;
  };
  const t = await login("Teacher");
  await t.locator("summary").filter({ hasText: "Create assignment" }).click();
  await t.getByLabel("Title").fill(title);
  await t.getByLabel("Details").fill("Describe your method");
  await t.getByLabel("Deadline").fill("2099-02-10T12:00");
  await t.getByRole("button", { name: "Create assignment" }).click();
  await expect(t.getByText(title, { exact: true })).toBeVisible();
  const s = await login("Student");
  await s.getByLabel("Complete " + title).click();
  await s.getByRole("button", { name: "Completed", exact: true }).click();
  const item = s.locator(".item").filter({ hasText: title });
  await expect(item).toBeVisible();
  await item.locator("summary").click();
  await item.getByLabel("Details").fill("Fictional answer");
  await item.getByRole("button", { name: "Submit work" }).click();
  await expect(item.getByText("Submitted", { exact: true })).toBeVisible();
  await t.reload();
  await t.locator("aside nav button").filter({ hasText: "Tasks" }).click();
  const review = t.locator(".item").filter({ hasText: title });
  await review.locator("summary").click();
  await review.getByLabel("Score").fill("9");
  await review.getByLabel("Feedback").fill("Good work");
  await review.getByRole("button", { name: "Grade submission" }).click();
  await expect(review.getByText("Score 9 · Good work")).toBeVisible();
  await s.reload();
  await s.locator("aside nav button").filter({ hasText: "Tasks" }).click();
  await s.getByRole("button", { name: "Graded", exact: true }).click();
  await expect(item.getByText("Score 9 · Good work")).toBeVisible();
  await item.getByText("Add or view skills").click();
  await item.getByLabel("Skills demonstrated").fill("Data analysis");
  await item.getByText("Send for review").click();
  await expect(item.getByText("Sent for teacher review.")).toBeVisible();
  await review.getByText("Review skills").click();
  await expect(review.getByLabel("Skills demonstrated")).toHaveValue(
    "Data analysis",
  );
  await review.getByText("Verify skills").click();
  await expect(review.getByText("Verified · Data analysis")).toBeVisible();
  await s.getByLabel("Profile", { exact: true }).click();
  await s.getByText("Create link and QR code").click();
  const proof = await browser.newPage();
  await proof.goto(await s.getByLabel("Verification link").inputValue());
  await expect(proof.getByText("Data analysis")).toBeVisible();
  // Reopen the profile to check that the link survived a new session view.
  await s.reload();
  await s.getByLabel("Profile", { exact: true }).click();
  await s.getByText("Revoke link").click();
  await expect(s.getByText("Create link and QR code")).toBeVisible();
  await proof.reload();
  await expect(proof.getByText(/invalid or no longer shared/)).toBeVisible();
  await proof.close();
  await t.close();
  await s.close();
});
test("opt-in offline timetable and sign-out cleanup", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByText("Student ·").first().click();
  await page.getByLabel("Profile", { exact: true }).click();
  await page.getByRole("button", { name: "Save times" }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.getByText(/Hello,/).waitFor();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Saved class times/)).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await page.getByLabel("Profile", { exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("classTimes")),
  ).toBeNull();
});

test("attendance report remains complete across history pages", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Student ·").first().click();
  await page
    .locator("aside nav button")
    .filter({ hasText: "Attendance" })
    .click();
  await expect(page.getByText(/68 attended of 80/)).toBeVisible();
  await page.getByRole("button", { name: "Older", exact: true }).click();
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Older", exact: true }),
  ).toBeDisabled();
  await expect(page.getByText(/68 attended of 80/)).toBeVisible();
  await expect(
    page.locator("summary").filter({ hasText: "Request correction" }),
  ).toHaveCount(30);
});
test("register persists across pages and official notice can be acknowledged", async ({
  browser,
}) => {
  const t = await browser.newPage();
  await t.goto("/");
  await t.getByText("Teacher ·").first().click();
  await t.getByRole("button", { name: "Mark attendance" }).click();
  await t.getByLabel("Avery Chen").selectOption("Late");
  const completed = t.waitForResponse(
    async (response) =>
      response.url().endsWith("/api/demo") &&
      response.request().postDataJSON()?.a === "mark",
  );
  await t.getByRole("button", { name: "Save attendance" }).click();
  expect((await completed).ok()).toBeTruthy();
  await t.reload();
  await t.getByRole("button", { name: "Mark attendance" }).click();
  await expect(t.getByLabel("Avery Chen")).toHaveValue("Late");
  await t.close();
  const student = await browser.newPage();
  await student.goto("/");
  await student.getByText("Student ·").first().click();
  await student
    .locator("aside nav button")
    .filter({ hasText: "Official notices" })
    .click();
  await student
    .getByRole("button", { name: "Acknowledge", exact: true })
    .click();
  await expect(
    student.getByText("Acknowledged", { exact: true }),
  ).toBeVisible();
  await student.close();
});
