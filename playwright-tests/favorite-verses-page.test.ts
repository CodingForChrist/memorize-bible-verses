import { test, expect } from "@playwright/test";

import { bibleIdNKJV } from "./helpers";
import verseReferenceDataNKJV from "./mocks/verses/NKJV/verse-reference-john-3-16.json" with { type: "json" };

test.beforeEach(async ({ page }) => {
  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      await route.fulfill({ json: verseReferenceDataNKJV });
    },
  );
});

test("saves, views, reopens, and removes a favorite verse", async ({
  page,
}) => {
  await page.goto("/#/advanced-search?translation=NKJV&verse=John+3%3A16");
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );

  const favoriteButton = page.getByRole("button", {
    name: "Save John 3:16 (NKJV) to favorites",
  });
  await expect(favoriteButton).toHaveAttribute("aria-pressed", "false");
  await favoriteButton.click();

  await expect(
    page.getByRole("button", {
      name: "Remove John 3:16 (NKJV) from favorites",
    }),
  ).toHaveAttribute("aria-pressed", "true");

  // Go to Search Options -> Favorite Verses
  await page.getByRole("button", { name: "< Back" }).click();
  await page.getByRole("button", { name: "Favorite Verses (1)" }).click();

  await expect(page).toHaveURL(/\/#\/favorite-verses/);
  await expect(page).toHaveTitle("Favorite Verses - Memorize Bible Verses");
  const favoriteVerseRow = page.getByRole("button", {
    name: "John 3:16 NKJV",
    exact: true,
  });
  await expect(favoriteVerseRow).toBeVisible();

  // Clicking the favorite opens it on Advanced Search
  await favoriteVerseRow.click();
  await expect(page).toHaveURL(/\/#\/advanced-search\?/);
  const currentUrl = new URL(page.url().replace("/#/", "/"));
  expect(currentUrl.searchParams.get("verse")).toBe("John 3:16");
  expect(currentUrl.searchParams.get("translation")).toBe("NKJV");
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );

  // Return to Favorite Verses and remove it
  await page.getByRole("button", { name: "< Back" }).click();
  await page.getByRole("button", { name: "Favorite Verses (1)" }).click();
  await page
    .getByRole("button", { name: "Remove John 3:16 (NKJV) from favorites" })
    .click();

  await expect(page.getByText("No favorite verses yet.")).toBeVisible();
});
