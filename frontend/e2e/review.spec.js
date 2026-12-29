import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
test("a failed request preserves ingredients and chat opens without inference", async ({
  page,
}) => {
  await page.goto("/signup");
  await page
    .locator("[name=username]")
    .fill("cook" + randomBytes(5).toString("hex"));
  await page.locator("[name=password]").fill(randomBytes(12).toString("hex"));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Sign up");
  let calls = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/assistant")) calls++;
  });
  await click("Ask Genie");
  await page.getByLabel("Ask a cooking question").waitFor();
  await page.keyboard.press("Escape");
  expect(calls).toBe(0);
  await page.getByLabel("Available ingredients").fill("pasta, tomato");
  await click("Add ingredients");
  await page.locator("summary").first().click();
  await page.getByLabel("Min protein per serving (g)").fill("30");
  await page.getByLabel("Max kcal per serving").fill("100");
  await click("Generate Recipe");
  await expect(page.getByText(/protein target alone/i).first()).toBeVisible();
  await page.getByLabel("Max kcal per serving").fill("600");
  await page.route("**/api/generate", (route) =>
    route.fulfill({ status: 502, json: { error: "Provider unavailable" } }),
  );
  await click("Generate Recipe");
  await expect(
    page.getByRole("button", { name: "Remove pasta" }),
  ).toBeVisible();
  await expect(page.getByText(/try again/i).first()).toBeVisible();
});
