import { test, expect } from "@playwright/test";

import { bibleIdNKJV, bibleIdBSB } from "./helpers";
import verseReferenceRomansChapter3Verse23NKJV from "./mocks/verses/NKJV/verse-reference-romans-3-23.json" with { type: "json" };
import verseReferenceRomansChapter3Verse23BSB from "./mocks/verses/BSB/verse-reference-romans-3-23.json" with { type: "json" };
import verseReferenceJohnChapter14Verse6BSB from "./mocks/verses/BSB/verse-reference-john-14-6.json" with { type: "json" };

test.beforeEach(async ({ page }) => {
  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      await route.fulfill({ json: verseReferenceRomansChapter3Verse23NKJV });
    },
  );

  await page.route(
    `**/api/v1/bibles/${bibleIdBSB}/passages/verse-reference*`,
    async (route) => {
      const url = new URL(route.request().url());
      const verseReference = url.searchParams.get("verseReference");

      if (verseReference === "Romans 3:23") {
        await route.fulfill({ json: verseReferenceRomansChapter3Verse23BSB });
      } else if (verseReference === "John 14:6") {
        await route.fulfill({ json: verseReferenceJohnChapter14Verse6BSB });
      } else {
        await route.abort();
      }
    },
  );
});

test("page load", async ({ page }) => {
  await page.goto("/#/share-the-gospel");

  await expect(page).toHaveTitle(
    "Romans 3:23 - Verses for Sharing the Gospel - Memorize Bible Verses",
  );
  await expect(
    page.getByRole("heading", { name: "Share the Gospel" }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Bible Translation Selection" }),
  ).toHaveValue(bibleIdNKJV);

  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /for all have sinned/,
  );
  await expect(page.locator(".citation")).toHaveText(/New King James Version/);
});

test("back button", async ({ page }) => {
  await page.goto("/#/share-the-gospel");
  await page.getByRole("button", { name: "< Back" }).click();

  await expect(page).toHaveURL(/\/#\/search-options/);
  await expect(page).toHaveTitle("Search Options - Memorize Bible Verses");
});

test("auto-fill form based on query parameter values", async ({ page }) => {
  await page.goto("/#/share-the-gospel?translation=BSB&verse=John+14%3A6");
  await expect(
    page.getByRole("combobox", { name: "Bible Translation Selection" }),
  ).toHaveValue(bibleIdBSB);

  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /I am the way and the truth and the life/,
  );
  await expect(page.locator(".citation")).toHaveText(/Berean Standard Bible/);

  await expect(page).toHaveTitle(
    "John 14:6 - Verses for Sharing the Gospel - Memorize Bible Verses",
  );
});

test("select a verse", async ({ page }) => {
  await page.goto("/#/share-the-gospel");

  await page
    .getByRole("combobox", { name: "Bible Translation Selection" })
    .selectOption({ label: "BSB - Berean Standard Bible" });

  const firstSectionButton = page.getByRole("button", {
    name: "All have sinned",
  });
  const thirdSectionButton = page.getByRole("button", {
    name: "Believe in Jesus and be saved",
  });
  await expect(firstSectionButton).toHaveAttribute("aria-expanded", "true");

  await thirdSectionButton.click();
  await expect(firstSectionButton).toHaveAttribute("aria-expanded", "false");
  await expect(thirdSectionButton).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("button", { name: "Ephesians 2:8-9" }),
  ).toHaveClass(/active/);

  await page.getByRole("button", { name: "John 14:6" }).click();

  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /I am the way and the truth and the life/,
  );
  await expect(page.locator(".citation")).toHaveText(/Berean Standard Bible/);
});

test("keeps Step 2 disabled until verse finishes loading", async ({ page }) => {
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });

  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      await responseGate;
      await route.fulfill({ json: verseReferenceRomansChapter3Verse23NKJV });
    },
  );

  await page.goto("/#/share-the-gospel");
  const step2Button = page.getByRole("button", { name: "Step 2 >" });
  await expect(step2Button).toBeDisabled();
  await expect(page.getByRole("status")).toHaveText("Loading Romans 3:23…");

  releaseResponse();
  await expect(step2Button).toBeEnabled();
});

test("keeps Eph. 2:8-9 on a single line at iPad portrait width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/#/share-the-gospel");

  await page
    .getByRole("button", { name: "Believe in Jesus and be saved" })
    .click();

  const ephesiansButton = page.getByRole("button", { name: "Ephesians 2:8-9" });
  await expect(ephesiansButton).toBeVisible();

  const lineCount = await ephesiansButton.evaluate((button) => {
    const range = document.createRange();
    range.selectNodeContents(button);
    return new Set(
      [...range.getClientRects()]
        .filter((rect) => rect.width > 0)
        .map((rect) => Math.round(rect.top)),
    ).size;
  });
  expect(lineCount).toBe(1);
});
