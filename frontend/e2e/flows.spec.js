import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { scale } from "../src/api";
test("quantities", () => {
  expect(scale("1 1/2 cups flour", 2)).toBe("3 cups flour");
  expect(scale("salt", 2)).toBe("salt");
});
test("kitchen journey", async ({ page }) => {
  const username = "cook" + randomBytes(5).toString("hex"),
    password = randomBytes(12).toString("hex");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true });
  const shot = async (name, width) => {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "test-results/" + name + ".png",
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  };
  await page.goto("/");
  await link("Sign up").waitFor();
  await page.locator("img").evaluate((img) => img.decode());
  for (const width of [375, 768, 1440]) await shot("landing" + width, width);
  await page.getByPlaceholder("Tomatoes, pasta, basil…").fill("tomato, pasta");
  await button("Start cooking").click();
  for (const action of ["Sign up", "Log in"]) {
    await page.locator("[name=username]").fill(username);
    await page.locator("[name=password]").fill(password);
    await button(action).click();
    await button("Generate recipe").waitFor();
    if (action === "Sign up") {
      await button("Log out").click();
      await link("Log in").click();
    }
  }
  await page
    .getByPlaceholder("Type an ingredient and press Enter")
    .fill("tomato, pasta");
  await button("Add").click();
  for (const width of [375, 768, 1440]) await shot("studio" + width, width);
  await button("Generate recipe").click();
  await button("Save recipe").click();
  await button("Add to plan").waitFor();
  await button("Add to shopping list").click();
  await page.locator("[name=day]").fill("2027-03-01");
  await button("Add to plan").click();
  await button("Close").click();
  await link("Plan").click();
  await expect(page.getByText(/2027-03-01/)).toBeVisible();
  await expect(page.getByText("2 tomatoes")).toBeVisible();
  await link("Create").click();
  await button("Find matches").click();
  await expect(page.getByText("100% match")).toBeVisible();

  await link("Library").click();
  await page.getByRole("searchbox").fill("Tom");
  await button("Tomato pasta").waitFor();
  await button("Favourite").click();
  await expect(button("Favourite")).toHaveAttribute("aria-pressed", "true");
  await button("Delete").click();
  await button("Confirm deletion").click();
  await expect(page.getByText(/No recipes here/)).toBeVisible();
  await button("Log out").click();
  await expect(button("Log in")).toBeVisible();
});
