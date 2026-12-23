import { test, expect } from "@playwright/test";

import { bibleIdNKJV, bibleIdBSB } from "./helpers";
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

test("page load", async ({ page }) => {
  await page.goto("/#/advanced-search");

  await expect(page).toHaveTitle("Advanced Search - Memorize Bible Verses");
  await expect(
    page.getByRole("heading", { name: "Advanced Search" }),
  ).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Bible Translation Selection" }),
  ).toHaveValue(bibleIdNKJV);
  await expect(page.getByRole("button", { name: "Step 2 >" })).toBeDisabled();
});

test("back button", async ({ page }) => {
  await page.goto("/#/advanced-search");
  await page.getByRole("button", { name: "< Back" }).click();

  await expect(page).toHaveURL(/\/#\/search-options/);
  await expect(page).toHaveTitle("Search Options - Memorize Bible Verses");
});

test("search for verse", async ({ page }) => {
  await page.goto("/#/advanced-search");
  const step2Button = page.getByRole("button", { name: "Step 2 >" });
  await expect(step2Button).toBeDisabled();

  await page.getByLabel("Enter a bible verse reference").fill("John 3:16");
  await page.getByRole("button", { name: "Search" }).click();

  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(page.locator(".citation")).toHaveText(/New King James Version/);
  await expect(step2Button).toBeEnabled();

  await expect(page).toHaveTitle(
    "John 3:16 - Advanced Search - Memorize Bible Verses",
  );

  await page.getByRole("button", { name: "Search" }).click();
  await expect(step2Button).toBeEnabled();
});

test("display validation error for invalid verse reference", async ({
  page,
}) => {
  await page.goto("/#/advanced-search");
  await page
    .getByLabel("Enter a bible verse reference")
    .fill("UnknownBookName 1:1");
  await page.getByRole("button", { name: "Search" }).click();

  await expect(page.locator("search-form")).toHaveText(
    /Please enter a valid verse reference/,
  );
  await expect(page.locator("search-form")).toHaveText(/Invalid book name/);
  await expect(page.getByRole("button", { name: "Step 2 >" })).toBeDisabled();
});

test("change bible translation", async ({ page }) => {
  await page.goto("/#/advanced-search");
  await page.getByLabel("Enter a bible verse reference").fill("John 3:16");
  await page.getByRole("button", { name: "Search" }).click();
  await page
    .getByRole("combobox", { name: "Bible Translation Selection" })
    .selectOption({ label: "BSB - Berean Standard Bible" });

  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(page.locator(".citation")).toHaveText(/Berean Standard Bible/);
});

test("auto-fill form based on query parameter values", async ({ page }) => {
  await page.goto("/#/advanced-search?translation=BSB&verse=John+3%3A16");
  await expect(page.getByLabel("Enter a bible verse reference")).toHaveValue(
    "John 3:16",
  );
  await expect(
    page.getByRole("combobox", { name: "Bible Translation Selection" }),
  ).toHaveValue(bibleIdBSB);

  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
  await expect(page.locator(".citation")).toHaveText(/Berean Standard Bible/);
});

test("displays an alert when verse reference api returns invalid json content", async ({
  page,
}) => {
  await page.route(
    "**/api/v1/bibles/*/passages/verse-reference*",
    async (route) => {
      const copyOfVerseReferenceDataBSB = structuredClone(
        verseReferenceDataBSB,
      );
      copyOfVerseReferenceDataBSB.data.content[0].type = "unexpected-type-name";
      await route.fulfill({ json: copyOfVerseReferenceDataBSB });
    },
  );

  await page.goto("/#/advanced-search");
  await page.getByLabel("Enter a bible verse reference").fill("John 3:16");
  await page.getByRole("button", { name: "Search" }).click();

  const alertElement = page.locator('alert-message[type="danger"]');
  await expect(alertElement).toHaveText(/Failed to load bible verse/);
  await expect(alertElement).toHaveText(/invalid_value/);
  await expect(page.getByRole("button", { name: "Step 2 >" })).toBeDisabled();
});

test("displays an alert when verse reference api returns a 500 error", async ({
  page,
}) => {
  await page.route(
    "**/api/v1/bibles/*/passages/verse-reference*",
    async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        json: {
          error: "Internal Server Error",
          errorDescription: "some unknown error occurred",
        },
      });
    },
  );

  await page.goto("/#/advanced-search");
  await page.getByLabel("Enter a bible verse reference").fill("John 3:16");
  await page.getByRole("button", { name: "Search" }).click();

  const alertElement = page.locator('alert-message[type="danger"]');
  await expect(alertElement).toHaveText(/Failed to load bible verse/);
  await expect(alertElement).toHaveText(/response status: 500/);
  await expect(page.getByRole("button", { name: "Step 2 >" })).toBeDisabled();
});

test("auto-suggest combobox supports typing, keyboard navigation, and selection", async ({
  page,
}) => {
  await page.route(`**/api/v1/bibles/${bibleIdNKJV}/books*`, async (route) => {
    await route.fulfill({
      json: {
        data: [
          {
            id: "JHN",
            name: "John",
            chapters: [{ id: "JHN.3", number: "3" }],
          },
        ],
      },
    });
  });

  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/chapters/JHN.3/verses*`,
    async (route) => {
      await route.fulfill({
        json: {
          data: [
            { id: "JHN.3.15", reference: "John 3:15" },
            { id: "JHN.3.16", reference: "John 3:16" },
          ],
        },
      });
    },
  );

  await page.goto("/#/advanced-search");
  const input = page.getByRole("combobox", {
    name: "Enter a bible verse reference",
  });
  await input.fill("John 3:1");

  const option = page.getByRole("option", { name: "John 3:16" });
  await expect(option).toBeVisible();

  for (let step = 0; step < 10; step++) {
    await input.press("ArrowDown");
    if ((await option.getAttribute("aria-selected")) === "true") {
      break;
    }
  }
  await expect(option).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");

  await expect(input).toHaveValue("John 3:16");
});

test("opens Read more modal with full chapter, highlights selected verse, and focuses it", async ({
  page,
}) => {
  const requestedReferences: string[] = [];

  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/chapters/JHN.3/verses*`,
    async (route) => {
      await route.fulfill({
        json: {
          data: Array.from({ length: 36 }, (_value, index) => ({
            id: `JHN.3.${index + 1}`,
            reference: `John 3:${index + 1}`,
          })),
        },
      });
    },
  );

  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      const url = new URL(route.request().url());
      const reference = url.searchParams.get("verseReference") ?? "";
      requestedReferences.push(reference);

      if (reference === "John 3:1-36") {
        await route.fulfill({
          json: {
            data: {
              id: "JHN.3.1-JHN.3.36",
              orgId: "JHN.3.1-JHN.3.36",
              bibleId: bibleIdNKJV,
              bookId: "JHN",
              chapterIds: ["JHN.3"],
              reference: "John 3:1-36",
              verseCount: 36,
              content: [
                {
                  name: "para",
                  type: "tag",
                  attrs: { style: "p" },
                  items: [
                    {
                      name: "verse",
                      type: "tag",
                      attrs: { number: "15", style: "v", sid: "JHN 3:15" },
                      items: [{ text: "15", type: "text" }],
                    },
                    {
                      text: "that whoever believes in Him should not perish. ",
                      type: "text",
                      attrs: { verseId: "JHN.3.15" },
                    },
                    {
                      name: "verse",
                      type: "tag",
                      attrs: { number: "16", style: "v", sid: "JHN 3:16" },
                      items: [{ text: "16", type: "text" }],
                    },
                    {
                      name: "char",
                      type: "tag",
                      attrs: { style: "wj" },
                      items: [
                        {
                          text: "For God so loved the world that He gave His only begotten Son.",
                          type: "text",
                          attrs: { verseId: "JHN.3.16" },
                        },
                      ],
                    },
                    {
                      name: "verse",
                      type: "tag",
                      attrs: { number: "36", style: "v", sid: "JHN 3:36" },
                      items: [{ text: "36", type: "text" }],
                    },
                    {
                      text: "He who believes in the Son has everlasting life.",
                      type: "text",
                      attrs: { verseId: "JHN.3.36" },
                    },
                  ],
                },
              ],
            },
          },
        });
        return;
      }

      await route.fulfill({ json: verseReferenceDataNKJV });
    },
  );

  await page.goto("/#/advanced-search?translation=NKJV&verse=John+3%3A16");
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );

  await page.getByRole("button", { name: /Read the full chapter/ }).click();

  const readFullChapter = page.locator("read-full-chapter");
  const dialog = page.getByRole("dialog", { name: "John 3" });
  await expect(dialog).toBeVisible();

  const chapterBlockquote = readFullChapter.locator("bible-chapter-blockquote");
  await expect(chapterBlockquote).toContainText("He who believes in the Son");
  expect(requestedReferences).toContain("John 3:1-36");

  const highlightStart = chapterBlockquote.locator("[data-highlight-start]");
  await expect(highlightStart).toHaveAttribute("data-number", "16");
  await expect(highlightStart).toBeFocused();
  await expect(chapterBlockquote.locator(".highlighted-verse")).toHaveCount(1);

  await page.getByRole("button", { name: "close dialog" }).click();
  await expect(dialog).toBeHidden();
});
