import { test, expect } from "@playwright/test";

import { bibleIdBSB, bibleIdNKJV } from "./helpers";
import verseOfTheDayData from "./mocks/verses/NKJV/verse-of-the-day-2-peter-3-7.json" with { type: "json" };
import verseReferenceDataBSB from "./mocks/verses/BSB/verse-reference-john-3-16.json" with { type: "json" };

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/bibles/*/verse-of-the-day*", async (route) => {
    await route.fulfill({ json: verseOfTheDayData });
  });
});

test("page load", async ({ page }) => {
  await page.goto("/#/verse-of-the-day");

  await expect(page).toHaveTitle(
    "2 Peter 3:7 - Verse of the Day - Memorize Bible Verses",
  );
  await expect(
    page.getByRole("heading", { name: "Verse of the Day" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "2 Peter 3:7" }),
  ).toBeVisible();
  await expect(page).toHaveURL(
    /\/#\/verse-of-the-day\?translation=NKJV&verse=2\+Peter\+3%3A7/,
  );
});

test("default date for verse of the day", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2025-11-26T20:30:00"));

  const requestPromise = page.waitForRequest(
    "**/api/v1/bibles/*/verse-of-the-day*",
  );
  await page.goto("/#/verse-of-the-day");

  const interceptedRequest = await requestPromise;

  await expect(
    page.getByRole("textbox", { name: "Date for Verse of the Day" }),
  ).toHaveValue("2025-11-26");

  await expect(page.locator("#page-heading-date")).toHaveText(
    /Wednesday, November 26, 2025/,
  );

  const url = new URL(interceptedRequest.url());
  expect(url.searchParams.get("date")).toMatch(/2025-11-26/);
});

test("navigates days with previous and next buttons and date picker", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2025-11-26T12:00:00"));
  await page.goto("/#/verse-of-the-day");

  const datePicker = page.getByRole("textbox", {
    name: "Date for Verse of the Day",
  });
  await expect(datePicker).toHaveValue("2025-11-26");

  await page
    .getByRole("button", { name: "show verse for previous day" })
    .click();
  await expect(datePicker).toHaveValue("2025-11-25");

  await page.getByRole("button", { name: "show verse for next day" }).click();
  await expect(datePicker).toHaveValue("2025-11-26");

  await datePicker.fill("2026-01-15");
  await expect(page.locator("#page-heading-date")).toHaveText(
    /Thursday, January 15, 2026/,
  );
  await expect(
    page.getByRole("button", { name: "Verse List for 2026" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Today" }).click();
  await expect(datePicker).toHaveValue("2025-11-26");

  await datePicker.fill("2025-01-01");
  await expect(
    page.getByRole("button", { name: "show verse for previous day" }),
  ).toBeDisabled();

  await datePicker.fill("2027-12-31");
  await expect(
    page.getByRole("button", { name: "Verse List for 2027" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "show verse for next day" }),
  ).toBeDisabled();
});

test("switches bible translation and selects a verse from the verse list modal", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2025-11-26T12:00:00"));

  await page.route(
    `**/api/v1/bibles/${bibleIdBSB}/verse-of-the-day*`,
    async (route) => {
      await route.fulfill({ json: verseReferenceDataBSB });
    },
  );

  await page.route("**/api/v1/verse-of-the-day/verse-list*", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("year")).toBe("2025");
    await route.fulfill({
      json: [
        {
          date: "2025-12-01",
          formattedDate: "Mon, Dec 01, 2025",
          verse: "John 3:16",
        },
        {
          date: "2025-12-02",
          formattedDate: "Tue, Dec 02, 2025",
          verse: "Romans 8:28",
        },
      ],
    });
  });

  await page.goto("/#/verse-of-the-day");

  await page
    .getByRole("combobox", { name: "Bible Translation Selection" })
    .selectOption({ label: "BSB - Berean Standard Bible" });
  await expect(page.locator(".citation")).toHaveText(/Berean Standard Bible/);
  await expect(
    page.getByRole("combobox", { name: "Bible Translation Selection" }),
  ).toHaveValue(bibleIdBSB);

  await page.getByRole("button", { name: "Verse List for 2025" }).click();
  await expect(
    page.getByRole("heading", { name: "2025 Verse List" }),
  ).toBeVisible();

  const filterInput = page.getByRole("searchbox", {
    name: "Filter verse list",
  });
  await filterInput.fill("John");
  await expect(page.getByText("1 verse found")).toBeVisible();
  await expect(page.getByRole("button", { name: "Romans 8:28" })).toHaveCount(
    0,
  );

  await page.getByRole("button", { name: "John 3:16", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Date for Verse of the Day" }),
  ).toHaveValue("2025-12-01");
  await expect(
    page.getByRole("combobox", { name: "Bible Translation Selection" }),
  ).not.toHaveValue(bibleIdNKJV);

  await page.getByRole("button", { name: "Verse List for 2025" }).click();
  await expect(
    page.getByRole("button", { name: "John 3:16", exact: true }),
  ).toHaveAttribute("aria-current", "date");
});

test("keeps Step 2 disabled until verse of the day finishes loading", async ({
  page,
}) => {
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });

  await page.route("**/api/v1/bibles/*/verse-of-the-day*", async (route) => {
    await responseGate;
    await route.fulfill({ json: verseOfTheDayData });
  });

  await page.goto("/#/verse-of-the-day");
  const step2Button = page.getByRole("button", { name: "Step 2 >" });
  await expect(step2Button).toBeDisabled();

  releaseResponse();
  await expect(step2Button).toBeEnabled();
});

test("disables Step 2 again while loading a newly selected date", async ({
  page,
}) => {
  let releaseNextResponse!: () => void;
  let requestCount = 0;

  await page.route("**/api/v1/bibles/*/verse-of-the-day*", async (route) => {
    requestCount += 1;
    if (requestCount === 2) {
      await new Promise<void>((resolve) => {
        releaseNextResponse = resolve;
      });
    }
    await route.fulfill({ json: verseOfTheDayData });
  });

  await page.clock.setFixedTime(new Date("2025-11-26T12:00:00"));
  await page.goto("/#/verse-of-the-day");

  const step2Button = page.getByRole("button", { name: "Step 2 >" });
  await expect(step2Button).toBeEnabled();

  await page
    .getByRole("button", { name: "show verse for previous day" })
    .click();
  await expect(step2Button).toBeDisabled();

  releaseNextResponse();
  await expect(step2Button).toBeEnabled();
});
