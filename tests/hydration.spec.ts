import { test, expect, type Page } from "@playwright/test";

// Model the extension at document_start, including Next's hidden metadata div.
async function visit(page: Page, mismatch: boolean) {
  const warnings: string[] = [];
  page.on("console", (msg) => {
    if (/hydrated|hydration|did not match/i.test(msg.text()))
      warnings.push(msg.text());
  });
  await page.addInitScript((mismatch) => {
    const marked = new WeakSet<Element>();
    const reapplied = new WeakSet<Element>();
    new MutationObserver((records) => {
      for (const { target } of records) {
        if (
          target instanceof HTMLDivElement &&
          !target.hasAttribute("bis_skin_checked") &&
          !reapplied.has(target)
        ) {
          reapplied.add(target);
          target.setAttribute("bis_skin_checked", "1");
        }
      }
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["bis_skin_checked"],
    });
    const inject = () => {
      for (const el of document.querySelectorAll(
        "html, body, div[hidden], .logo",
      )) {
        if (marked.has(el)) continue;
        marked.add(el);
        el.setAttribute("bis_skin_checked", "1");
        if (el === document.body) {
          el.setAttribute("bis_register", "fixture");
          el.setAttribute(
            "__processed_98f08e1c-ad5e-4d9a-96b6-e17ce95fe737__",
            "true",
          );
          if (mismatch) el.setAttribute("data-classflow-theme", "incorrect");
        }
      }
    };
    new MutationObserver(inject).observe(document, {
      childList: true,
      subtree: true,
    });
    inject();
  }, mismatch);
  await page.goto("/");
  await page.getByText("Student ·").first().click();
  await expect(page.getByText("Hello, Avery!")).toBeVisible({ timeout: 20000 });
  return warnings;
}

test("extension markers survive hydration without React warnings", async ({
  page,
}) => {
  const warnings = await visit(page, false);
  await expect(page.locator("body")).toHaveAttribute("bis_register", "fixture");
  await expect(page.locator("html")).toHaveAttribute("bis_skin_checked", "1");
  await expect(page.locator("body")).toHaveAttribute(
    "__processed_98f08e1c-ad5e-4d9a-96b6-e17ce95fe737__",
    "true",
  );
  expect(warnings).toEqual([]);
});

test("React still reports unrelated attribute mismatches", async ({ page }) => {
  const warnings = await visit(page, true);
  expect(warnings.join("\n")).toContain("data-classflow-theme");
  expect(warnings.join("\n")).not.toContain("bis_skin_checked");
});
