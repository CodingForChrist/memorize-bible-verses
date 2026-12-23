import { test, expect } from "@playwright/test";

import { bibleIdBSB, bibleIdNKJV } from "./helpers";
import verseReferenceDataNKJV from "./mocks/verses/NKJV/verse-reference-john-3-16.json" with { type: "json" };
import verseReferenceDataBSB from "./mocks/verses/BSB/verse-reference-john-3-16.json" with { type: "json" };

test.beforeEach(async ({ page }) => {
  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      await route.fulfill({ json: verseReferenceDataNKJV });
    },
  );
  await page.route(
    `**/api/v1/bibles/${bibleIdBSB}/passages/verse-reference*`,
    async (route) => {
      await route.fulfill({ json: verseReferenceDataBSB });
    },
  );
});

test("loads Psalm 23, switches translation, and navigates back", async ({
  page,
}) => {
  await page.goto("/#/psalm-23");

  await expect(page).toHaveTitle("Psalm 23 - Memorize Bible Verses");
  await expect(page.getByRole("heading", { name: "Psalm 23" })).toBeVisible();
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(page.locator(".citation")).toHaveText(/New King James Version/);
  await expect(
    page.getByRole("button", { name: /Read the full chapter/ }),
  ).toBeHidden();

  await page
    .getByRole("combobox", { name: "Bible Translation Selection" })
    .selectOption({ label: "BSB - Berean Standard Bible" });
  await expect(page.locator(".citation")).toHaveText(/Berean Standard Bible/);

  await page.getByRole("button", { name: "Step 2 >" }).click();
  await expect(page).toHaveURL(/\/#\/speak-verse-from-memory/);

  await page.getByRole("button", { name: "< Back" }).click();
  await expect(page).toHaveURL(/\/#\/psalm-23/);

  await page.getByRole("button", { name: "< Back" }).click();
  await expect(page).toHaveURL(/\/#\/search-options/);
});

test("keeps Step 2 disabled until Psalm 23 finishes loading", async ({
  page,
}) => {
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });

  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      await responseGate;
      await route.fulfill({ json: verseReferenceDataNKJV });
    },
  );

  await page.goto("/#/psalm-23");
  const step2Button = page.getByRole("button", { name: "Step 2 >" });
  await expect(step2Button).toBeDisabled();

  releaseResponse();
  await expect(step2Button).toBeEnabled();
});
