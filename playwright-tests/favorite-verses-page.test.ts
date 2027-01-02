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

test("saves, selects from favorites list, practices, and removes a favorite verse", async ({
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
  await page.getByRole("button", { name: "Favorite Verses" }).click();

  await expect(page).toHaveURL(/\/#\/favorite-verses/);
  await expect(page).toHaveTitle(
    "John 3:16 - Favorite Verses - Memorize Bible Verses",
  );

  // Navigating from Advanced Search keeps the verse/translation query params,
  // so Favorite Verses auto-selects and loads John 3:16 (NKJV)
  const verseRowButton = page.getByRole("button", { name: /John 3:16\s*NKJV/ });
  const step2Button = page.getByRole("button", { name: "Step 2 >" });
  await expect(verseRowButton).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(step2Button).toBeEnabled();

  // Step 2 goes straight to the Speak page, and Back returns with it still selected
  await step2Button.click();
  await expect(page).toHaveURL(/\/#\/speak-verse-from-memory/);
  await page.getByRole("button", { name: "< Back" }).click();
  await expect(page).toHaveURL(/\/#\/favorite-verses/);
  await expect(verseRowButton).toHaveAttribute("aria-pressed", "true");

  // Visiting without query params starts unselected, then tapping the row loads it
  await page.goto("/#/favorite-verses");
  await expect(verseRowButton).toHaveAttribute("aria-pressed", "false");
  await expect(step2Button).toBeDisabled();
  await verseRowButton.click();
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

test("reveals search and collapsible picker when more than 10 favorites are saved", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const favorites = Array.from({ length: 12 }, (_, index) => ({
      reference: index === 11 ? "John 3:16" : `Psalm 119:${index + 1}`,
      bibleAbbreviation: index % 2 === 0 ? "BSB" : "NKJV",
      favoritedAt: new Date(2027, 0, index + 1).toISOString(),
    }));
    localStorage.setItem(
      "sessions",
      JSON.stringify({
        activeSessionId: "default",
        sessions: [
          {
            id: "default",
            name: "Player 1",
            memorizedVerses: [],
            favoriteVerses: favorites,
          },
        ],
      }),
    );
  });

  await page.goto("/#/favorite-verses");
  await expect(page.getByText("12 saved")).toBeVisible();

  const searchInput = page.getByLabel("Search favorite verses");
  await expect(searchInput).toBeVisible();
  await searchInput.fill("John 3:16");
  await expect(page.getByText("1 of 12 saved")).toBeVisible();

  await page.getByRole("button", { name: /John 3:16\s*NKJV/ }).click();
  await expect(
    page.getByRole("button", { name: "Change verse" }),
  ).toBeVisible();
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
});
