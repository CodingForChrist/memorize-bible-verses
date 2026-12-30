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

test("saves, selects from dropdown, practices, and removes a favorite verse", async ({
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
  await expect(page).toHaveTitle(
    "John 3:16 - Favorite Verses - Memorize Bible Verses",
  );

  // Navigating from Advanced Search keeps the verse/translation query params,
  // so Favorite Verses auto-selects and loads John 3:16 (NKJV)
  const verseSelect = page.getByRole("combobox", {
    name: "Favorite Verse Selection",
  });
  const step2Button = page.getByRole("button", { name: "Step 2 >" });
  await expect(verseSelect).toHaveValue("NKJV::john 3:16");
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(step2Button).toBeEnabled();

  // Step 2 goes straight to the Speak page, and Back returns with it still selected
  await step2Button.click();
  await expect(page).toHaveURL(/\/#\/speak-verse-from-memory/);
  await page.getByRole("button", { name: "< Back" }).click();
  await expect(page).toHaveURL(/\/#\/favorite-verses/);
  await expect(verseSelect).toHaveValue("NKJV::john 3:16");

  // Visiting without query params starts unselected, then dropdown selection loads it
  await page.goto("/#/favorite-verses");
  await expect(verseSelect).toHaveValue("");
  await expect(step2Button).toBeDisabled();
  await verseSelect.selectOption({ label: "John 3:16 (NKJV)" });
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(step2Button).toBeEnabled();

  // Unfavoriting via the heart button keeps the verse visible with an undo note
  await page
    .getByRole("button", { name: "Remove John 3:16 (NKJV) from favorites" })
    .click();

  await expect(
    page.getByText("Removed from favorites — tap Save to undo."),
  ).toBeVisible();
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );

  // Returning to Favorites with no saved verses shows the empty state
  await page.goto("/#/favorite-verses");
  await expect(page.getByText("No favorite verses yet.")).toBeVisible();
});
