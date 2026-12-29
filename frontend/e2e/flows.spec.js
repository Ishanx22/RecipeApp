import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { scale } from "../src/api";
test("quantities", () => {
  expect(scale("1 1/2 cups flour", 2)).toBe("3 cups flour");
  expect(scale("salt", 2)).toBe("salt");
});
test("cookbook journey", async ({ page }) => {
  test.setTimeout(150000);
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true }).first();
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    for (const width of [375, 768, 1440, 1920]) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 1000 });
      await page.evaluate(() =>
        Promise.all(
          Array.from(document.images)
            .filter((i) => i.loading !== "lazy")
            .map((i) => i.decode()),
        ),
      );
      await page.screenshot({
        path: "test-results/" + name + width + ".png",
        fullPage: true,
        animations: "disabled",
        style: ".toast{display:none!important}",
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name + width,
      ).toBeLessThanOrEqual(width);
    }
  };
  const username = "cook" + randomBytes(5).toString("hex"),
    password = randomBytes(12).toString("hex");
  async function auth(action) {
    await page.locator("[name=username]").fill(username);
    await page.locator("[name=password]").fill(password);
    await button(action).click();
    await button("Generate Recipe").waitFor();
  }
  for (const path of ["", "about", "contact", "login", "signup"]) {
    await page.goto("/" + path);
    await link("Sign up").waitFor();
    await page.locator("main h1,main h2").first().waitFor();
    await shot(path || "landing");
  }
  await auth("Sign up");
  await link("Profile").click();
  await button("Save preferences").waitFor();
  await page
    .getByRole("combobox", { name: "Diet", exact: true })
    .selectOption("Vegan");
  await expect(page.getByText("Chicken", { exact: true })).toHaveCount(0);
  await page.getByLabel("Lentils").check();
  await shot("profile");
  await button("Save preferences").click();
  await page.getByText("Preferences saved").waitFor();
  await link("Create Recipe").click();
  await page.getByLabel("Available ingredients").fill("pasta, tomato, basil");
  await button("Add ingredients").click();
  await button("Remove pasta").waitFor();
  await expect(page.locator("summary").first()).toContainText("Lentils");
  await shot("studio");
  await button("Generate Recipe").click();
  const title = "Tomato & basil penne";
  await page.getByRole("heading", { name: title }).waitFor();
  await shot("detail");
  await page.getByRole("checkbox").first().check();
  await button("Can I increase the protein?").click();
  await button("Confirm change").waitFor();
  await shot("chat");
  await button("Confirm change").click();
  await page
    .getByRole("heading", { name: "Tomato pasta with white beans" })
    .waitFor();
  await button("Back").click();
  await button("Save Recipe").click();
  await page.locator(".saved").waitFor();
  await button("Start Cooking").click();
  await button("Start timer").click();
  await button("Next step").click();
  await shot("cook");
  await page.keyboard.press("Escape");
  const more = async (action) => {
    await page.locator("summary[aria-label='More recipe actions']").click();
    await button(action).click();
  };
  await more("Share");
  await button("Share recipe").click();
  await button("Create public link").click();
  const url = await page.getByLabel("Public read-only link").inputValue();
  await button("Done").click();
  await page.goto(url);
  await page.getByRole("heading", { name: title }).waitFor();
  await shot("shared");
  for (const [title, ingredient] of [
    ["Lemon and pea rice", "rice"],
    ["Garlic noodles", "noodles"],
  ]) {
    const response = await page.request.post("/api/recipes", {
      data: {
        title,
        ingredients: ["200g " + ingredient],
        instructions: ["Cook until tender."],
        minutes: 25,
        diet: "Vegan",
      },
    });
    expect(response.status()).toBe(201);
  }
  await link("Saved Recipes").click();
  await button("Favourite " + title).click();
  await expect(button("Favourite " + title)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page
    .locator(".shelf img")
    .evaluateAll((images) => Promise.all(images.map((i) => i.decode())));
  await shot("library");
  await button("Favourites").click();
  await page.getByLabel("Search by title").fill("Tom");
  await button(title).waitFor();
  await page
    .locator(".shelf img")
    .first()
    .evaluate((i) => i.decode());
  await button(title).click();
  await button("Start Cooking").waitFor();
  await page.getByText(/Fold in white beans/).waitFor();
  await shot("saved");
  await button("Clear conversation").click();
  await button("Clear all").click();
  await expect(page.getByText(/Fold in white beans/)).toHaveCount(0);
  await more("Share");
  await button("Revoke link").click();
  await button("Share recipe").waitFor();
  await button("Done").click();
  await more("Delete");
  await button("Confirm deletion").click();
  await button("Favourites").waitFor();
  await button("Log out").click();
  await link("Log in").click();
  await auth("Log in");
  expect(errors).toEqual([]);
});
