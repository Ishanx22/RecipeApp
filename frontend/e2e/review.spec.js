import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { combine } from "../src/shopping";
test("shopping totals convert compatible units and skip covered pantry amounts", () => {
  expect(
    combine(
      ["1 kg rice", "1 cup milk"],
      ["500g rice", "1 cup milk", "2 eggs", "1 l water"],
      ["4 eggs", "1000ml water"],
    ),
  ).toEqual(["1500g rice", "2 cup milk"]);
  expect(combine([], ["1/2 cup rice", "1 1/2 cups rice"], [])).toEqual([
    "2 cup rice",
  ]);
});
test("responsive kitchen, assistant, cooking, dashboard and private sharing", async ({
  page,
}) => {
  test.setTimeout(120000);
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !/401|404|502/.test(msg.text()))
      errors.push(msg.text().slice(0, 90));
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true }).first();
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() =>
      Promise.all(Array.from(document.images, (i) => i.decode())),
    );
    for (const width of [375, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 });
      await page.screenshot({
        path: "test-results/" + name + width + ".png",
        fullPage: !["chat", "detail", "cook"].includes(name),
        animations: "disabled",
        style:
          ".toast{display:none!important}.share input{color:transparent!important}",
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name + width,
      ).toBeLessThanOrEqual(width);
    }
  };
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, name] of [
    ["/", "home"],
    ["/about", "about"],
    ["/contact", "contact"],
    ["/login", "login"],
    ["/signup", "signup"],
  ]) {
    await page.goto(path);
    await page.locator("main:not(.skeleton)").waitFor();
    await shot(name);
  }
  await page
    .locator("[name=username]")
    .fill("chef" + randomBytes(5).toString("hex"));
  await page.locator("[name=password]").fill(randomBytes(12).toString("hex"));
  await button("Sign up").click();
  await button("Generate recipe").waitFor();
  await link("Profile").click();
  await button("Save preferences").waitFor();
  await page.locator("[name=diet]").selectOption("Eggetarian");
  await page.locator("[name=goal]").selectOption("High protein");
  await page.getByLabel("Eggs", { exact: true }).check();
  await expect(page.locator("[name=diet]")).toHaveValue("Eggetarian");
  await shot("profile");
  await expect(page.locator("[name=diet]")).toHaveValue("Eggetarian");
  await button("Save preferences").click();
  await page.getByText("Changes saved").waitFor();
  await link("Create").click();
  await button("Generate recipe").waitFor();
  await expect(page.locator("[name=diet]")).toHaveValue("Eggetarian");
  await page.locator("[name=diet]").selectOption("Any");
  await page.getByPlaceholder(/Type an ingredient/).fill("tomato, pasta");
  await button("Add").click();
  await page.locator("summary").click();
  await page
    .locator("input[type=date]")
    .first()
    .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  await button("Save pantry").click();
  await page.getByText("Pantry reminders").waitFor();
  await page.locator("summary").click();
  await shot("create");
  await page.route(
    "**/api/generate",
    async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.abort().catch(() => {});
    },
    { times: 1 },
  );
  await button("Generate recipe").click();
  await button("Cancel generation").click();
  await expect(page.locator(".toast")).toContainText("Generation cancelled");
  await page.route(
    "**/api/generate",
    (route) =>
      route.fulfill({ status: 502, json: { error: "Temporary error" } }),
    { times: 1 },
  );
  await button("Generate recipe").click();
  await expect(page.locator(".toast")).toContainText("Temporary error");
  await expect(page.locator("[name=goal]")).toHaveValue("High protein");
  await expect(button("tomato")).toBeVisible();
  await button("Generate recipe").click();
  await button("Save recipe").click();
  await button("Share recipe").waitFor();
  await page.locator("[name=day]").fill("2027-03-01");
  await button("Add to plan").click();
  await expect(button("Add to plan")).toBeEnabled();
  await shot("detail");
  await button("Start cooking").click();
  await button("Start timer").click();
  await button("Next step").click();
  await shot("cook");
  await button("Close").click();
  await link("Library").click();
  await button("Tomato pasta").waitFor();
  await button("Favourite").click();
  await expect(button("Favourite")).toHaveAttribute("aria-pressed", "true");
  await shot("library");
  await button("Tomato pasta").click();
  await button("Start cooking").click();
  await expect(button("Finish cooking")).toBeVisible();
  await button("Finish cooking").click();
  await button("Share recipe").click();
  await button("Create public link").click();
  const url = await page.getByLabel("Public read-only link").inputValue();
  await button("Ask Genie").click();
  await page.route(
    "**/api/assistant",
    (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 502, json: { error: "Temporary error" } })
        : route.continue(),
    { times: 1 },
  );
  await button("Explain the first step").click();
  await button("Retry").click();
  await page.getByText("Cook the pasta until tender.").waitFor();
  await button("Make a shopping list for this recipe").click();
  await button("Confirm shopping additions").waitFor();
  await shot("chat");
  await button("Confirm shopping additions").click();
  await page.getByText("Shopping list updated").waitFor();
  await button("Clear conversation").click();
  await button("Delete chat").click();
  await expect(button("Copy response")).toHaveCount(0);
  await button("Close Genie").click();
  await button("Close").click();
  await link("Plan").click();
  await page.getByRole("checkbox", { name: "basil" }).check();
  await expect(page.locator("main > fieldset")).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "basil" })).toBeChecked();
  await shot("plan");
  await link("Kitchen").click();
  await page.getByText(/1 saved/).waitFor();
  await shot("dashboard");
  await page.goto(url);
  await button("Print").waitFor();
  await shot("public");
  await link("Library").click();
  await button("Tomato pasta").click();
  await button("Revoke link").click();
  await button("Share recipe").waitFor();
  expect(errors).toEqual([]);
});
