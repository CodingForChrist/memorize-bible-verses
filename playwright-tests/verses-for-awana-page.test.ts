import { test, expect } from "@playwright/test";

import { bibleIdNKJV } from "./helpers";
import verseReferenceDataNKJV from "./mocks/verses/NKJV/verse-reference-john-3-16.json" with { type: "json" };

test.beforeEach(async ({ page }) => {
  await page.route(
    "**/api/v1/awana-books/sparks-hangglider-handbook*",
    async (route) => {
      await route.fulfill({
        json: {
          id: "sparks-hangglider-handbook",
          title: "Sparks HangGlider",
          ageGroup: "Sparks",
          itemNumber: "12345",
          link: "https://example.com/sparks",
          verseList: [
            { verseReference: "John 3:16", section: "1.1" },
            { verseReference: "Romans 3:23", section: "1.2" },
          ],
        },
      });
    },
  );

  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      await route.fulfill({ json: verseReferenceDataNKJV });
    },
  );
});

test("selects an Awana book and verse, loads text, and navigates back", async ({
  page,
}) => {
  await page.goto("/#/verses-for-awana");

  await expect(page).toHaveTitle(
    "Verses for Awana Club for Kids - Memorize Bible Verses",
  );
  await expect(
    page.getByRole("heading", { name: "Awana Club for Kids" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Step 2 >" })).toBeDisabled();

  await page
    .getByRole("combobox", { name: "Awana Book Selection" })
    .selectOption("sparks-hangglider-handbook");

  await page
    .getByRole("combobox", { name: "Awana Verse Selection" })
    .selectOption("John 3:16");

  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(page).toHaveTitle(
    "John 3:16 - Verses for Awana Club for Kids - Memorize Bible Verses",
  );
  await expect(page.getByRole("button", { name: "Step 2 >" })).toBeEnabled();

  await page.getByRole("button", { name: "< Back" }).click();
  await expect(page).toHaveURL(/\/#\/search-options/);
});
