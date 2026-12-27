import { test, expect, type Page } from "@playwright/test";

import { bibleIdNKJV } from "./helpers";
import verseReferenceDataNKJV from "./mocks/verses/NKJV/verse-reference-john-3-16.json" with { type: "json" };

const verseReference = "John 3:16";
const verseText =
  "For God so loved the world that He gave His only begotten Son, that whoever believes in Him should not perish but have everlasting life.";
const fullExpectedRecitation = `${verseReference} ${verseText} ${verseReference}`;

async function navigateToSpeakWithJohn316(page: Page) {
  await page.goto("/#/advanced-search?translation=NKJV&verse=John+3%3A16");
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );

  await page.getByRole("button", { name: "Step 2 >" }).click();

  await expect(page).toHaveTitle("Speak John 3:16 - Memorize Bible Verses");
  await expect(page.getByRole("heading", { name: "Speak" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "John 3:16" })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.route(
    `**/api/v1/bibles/${bibleIdNKJV}/passages/verse-reference*`,
    async (route) => {
      await route.fulfill({ json: verseReferenceDataNKJV });
    },
  );
});

test("shows danger alerts when navigating directly without prior state", async ({
  page,
}) => {
  await page.goto("/#/speak-verse-from-memory");
  await expect(page.locator('alert-message[type="danger"]')).toHaveText(
    /Go back to Step 1 and select a bible verse\./,
  );
  await expect(page.getByRole("button", { name: "Step 3 >" })).toBeDisabled();

  await page.goto("/#/score");
  await expect(page.locator('alert-message[type="danger"]')).toHaveText(
    /Unable to display report\. Complete Step 1 and Step 2 first\./,
  );
});

test("scores an exact typed recitation as A+ (100%)", async ({ page }) => {
  await navigateToSpeakWithJohn316(page);

  const step3Button = page.getByRole("button", { name: "Step 3 >" });
  await expect(step3Button).toBeDisabled();

  const transcriptTextarea = page.getByLabel("Your recited text for John 3:16");
  await transcriptTextarea.fill(" ".repeat(3));
  await expect(step3Button).toBeDisabled();

  await transcriptTextarea.fill(fullExpectedRecitation);

  await expect(step3Button).toBeEnabled();
  await step3Button.click();

  await expect(page).toHaveTitle("Score John 3:16 - Memorize Bible Verses");
  await expect(page.getByRole("heading", { name: "Score" })).toBeVisible();

  const reportRows = page.locator("score-page table tr");
  await expect(reportRows.nth(0)).toContainText("Grade");
  await expect(reportRows.nth(0)).toContainText("A+ (100%)");
  await expect(reportRows.nth(1)).toContainText("Compare");
  await expect(reportRows.nth(1)).toContainText("Exact match!");
  await expect(reportRows.nth(2)).toContainText("NKJV");
  await expect(reportRows.nth(3)).toContainText("John 3:16");
  await expect(reportRows.nth(4)).toContainText(verseText);
  await expect(reportRows.nth(5)).toContainText(fullExpectedRecitation);

  const banner = page.locator("score-page alert-message[type='success']");
  await expect(banner).toContainText("+1 point! You memorized John 3:16!");
  await expect(banner).toContainText("Total score: 1 point");

  await page.getByRole("button", { name: "New Verse" }).click();
  await expect(page).toHaveTitle("Search Options - Memorize Bible Verses");
  await expect(page.locator("memorized-verses-progress")).toContainText(
    "1 point",
  );

  await page.getByRole("button", { name: "1 point" }).click();
  await expect(page.locator("memorized-verses-progress")).toContainText(
    "John 3:16",
  );
  await expect(page.locator("memorized-verses-progress")).toContainText("NKJV");

  await page.getByRole("button", { name: "Reset points" }).click();
  await page.getByRole("button", { name: "Yes, reset" }).click();
  await expect(page.locator("memorized-verses-progress")).toContainText(
    "0 points",
  );
});

test("does not award duplicate points for the same verse", async ({ page }) => {
  await navigateToSpeakWithJohn316(page);
  await page
    .getByLabel("Your recited text for John 3:16")
    .fill(fullExpectedRecitation);
  await page.getByRole("button", { name: "Step 3 >" }).click();

  await expect(
    page.locator("score-page alert-message[type='success']"),
  ).toContainText("+1 point! You memorized John 3:16!");

  await page.getByRole("button", { name: "< Back" }).click();
  await page
    .getByLabel("Your recited text for John 3:16")
    .fill(fullExpectedRecitation);
  await page.getByRole("button", { name: "Step 3 >" }).click();

  const banner = page.locator("score-page alert-message[type='success']");
  await expect(banner).toContainText("Perfect score on John 3:16!");
  await expect(banner).toContainText("You already earned a point");
  await expect(banner).toContainText("Total score: 1 point");
});

test("shows diff highlights for mistakes and preserves navigation state", async ({
  page,
}) => {
  await navigateToSpeakWithJohn316(page);

  const recitedWithMistakes = `${verseReference} For God so loved the world that He gave His very begotten Son, that whoever believes in Him should not perish but have everlasting life. ${verseReference}`;
  const transcriptTextarea = page.getByLabel("Your recited text for John 3:16");
  await transcriptTextarea.fill(recitedWithMistakes);

  await page.getByRole("button", { name: "Step 3 >" }).click();

  await expect(page).toHaveTitle("Score John 3:16 - Memorize Bible Verses");
  await expect(
    page.locator("score-recited-bible-verse ins.added"),
  ).toContainText("only");
  await expect(
    page.locator("score-recited-bible-verse del.removed"),
  ).toContainText("very");
  await expect(
    page.locator('score-recited-bible-verse[type="grade"]'),
  ).not.toContainText("A+ (100%)");
  await expect(
    page.locator("score-page alert-message[type='info']"),
  ).toContainText("So close! You didn't get a point this time.");
  await expect(page.locator("score-banner .tips")).toHaveCount(0);

  await page.getByRole("button", { name: "< Back" }).click();
  await expect(page).toHaveTitle("Speak John 3:16 - Memorize Bible Verses");
  await expect(transcriptTextarea).toHaveValue("");
  await expect(page.getByRole("button", { name: "Step 3 >" })).toBeDisabled();

  await transcriptTextarea.fill(verseText);
  await page.getByRole("button", { name: "Step 3 >" }).click();
  await expect(
    page.locator("score-page alert-message[type='info']"),
  ).toContainText(
    "Tip: Say John 3:16 at both the beginning and the end of the verse.",
  );

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page).toHaveTitle("Speak John 3:16 - Memorize Bible Verses");
  await expect(transcriptTextarea).toHaveValue("");
  await expect(page.getByRole("button", { name: "Step 3 >" })).toBeDisabled();

  await transcriptTextarea.fill(recitedWithMistakes);
  await page.getByRole("button", { name: "Step 3 >" }).click();
  await page.getByRole("button", { name: "New Verse" }).click();
  await expect(page).toHaveTitle("Search Options - Memorize Bible Verses");
});

test("navigates back from Speak page to Advanced Search", async ({ page }) => {
  await navigateToSpeakWithJohn316(page);

  await page.getByRole("button", { name: "< Back" }).click();
  await expect(page).toHaveTitle(/Advanced Search - Memorize Bible Verses/);
});

test("records spoken verse using mocked SpeechRecognition and scores it", async ({
  page,
}) => {
  await page.addInitScript((spokenTranscript: string) => {
    class MockSpeechRecognition extends EventTarget {
      continuous = false;
      lang = "";
      interimResults = false;
      maxAlternatives = 1;

      start() {
        queueMicrotask(() => {
          this.dispatchEvent(new Event("start"));
          this.dispatchEvent(new Event("audiostart"));

          const resultEvent = new Event("result") as Event & {
            resultIndex: number;
            results: unknown[];
          };
          const alternative = {
            transcript: spokenTranscript,
            confidence: 0.99,
          };
          const result = Object.assign([alternative], { isFinal: true });
          resultEvent.resultIndex = 0;
          resultEvent.results = [result];
          this.dispatchEvent(resultEvent);
        });
      }

      stop() {
        queueMicrotask(() => {
          this.dispatchEvent(new Event("end"));
        });
      }

      abort() {
        queueMicrotask(() => {
          this.dispatchEvent(new Event("end"));
        });
      }
    }

    Object.defineProperties(globalThis, {
      SpeechRecognition: {
        value: MockSpeechRecognition,
        configurable: true,
      },
      webkitSpeechRecognition: {
        value: MockSpeechRecognition,
        configurable: true,
      },
    });
  }, fullExpectedRecitation);

  await navigateToSpeakWithJohn316(page);

  await page.getByRole("button", { name: "Record" }).click();
  await expect(page.locator('alert-message[type="info"]')).toContainText(
    "Recording in progress",
  );
  await expect(page.getByLabel("Your recited text for John 3:16")).toHaveValue(
    fullExpectedRecitation,
  );

  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.locator('alert-message[type="success"]')).toContainText(
    "Recording complete!",
  );

  const step3Button = page.getByRole("button", { name: "Step 3 >" });
  await expect(step3Button).toBeEnabled();
  await step3Button.click();

  await expect(page).toHaveTitle("Score John 3:16 - Memorize Bible Verses");
  await expect(
    page.locator('score-recited-bible-verse[type="grade"]'),
  ).toContainText("A+ (100%)");
  await expect(
    page.locator('score-recited-bible-verse[type="diff"]'),
  ).toContainText("Exact match!");
});

test("keeps scores separate across multiple kid profiles", async ({ page }) => {
  await page.goto("/#/search-options");

  await page.getByRole("button", { name: "0 points" }).click();
  await page.getByRole("button", { name: "Manage" }).click();
  await page.getByLabel("Rename active profile").fill("Micah");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByLabel("Active profile", { exact: true }),
  ).toContainText("Micah");

  await page.getByLabel("Add a new profile").fill("Delilah");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.locator("memorized-verses-progress")).toContainText(
    "Delilah • 0 points",
  );
  await page.getByRole("button", { name: "Done" }).click();

  // Delilah memorizes John 3:16
  await navigateToSpeakWithJohn316(page);
  await page
    .getByLabel("Your recited text for John 3:16")
    .fill(fullExpectedRecitation);
  await page.getByRole("button", { name: "Step 3 >" }).click();

  await expect(page.locator("score-page .profile-badge")).toHaveText("Delilah");
  await expect(
    page.locator("score-page alert-message[type='success']"),
  ).toContainText("Total score: 1 point");

  // Back to Search Options: Delilah has 1 point, Micah still has 0 points
  await page.getByRole("button", { name: "New Verse" }).click();
  await expect(page.locator("memorized-verses-progress")).toContainText(
    "Delilah • 1 point",
  );

  await page.getByRole("button", { name: "Delilah • 1 point" }).click();
  await page
    .getByLabel("Active profile", { exact: true })
    .selectOption({ label: "Micah" });
  await expect(page.locator("memorized-verses-progress")).toContainText(
    "Micah • 0 points",
  );

  await page
    .getByLabel("Active profile", { exact: true })
    .selectOption({ label: "Delilah" });
  await expect(page.locator("memorized-verses-progress")).toContainText(
    "Delilah • 1 point",
  );

  // Clicking a memorized verse opens it on the Advanced Search page
  await page.getByRole("button", { name: /John 3:16/ }).click();
  await expect(page).toHaveURL(/\/#\/advanced-search\?/);
  const currentUrl = new URL(page.url().replace("/#/", "/"));
  expect(currentUrl.searchParams.get("translation")).toBe("NKJV");
  expect(currentUrl.searchParams.get("verse")).toBe("John 3:16");
  await expect(page).toHaveTitle(
    "John 3:16 - Advanced Search - Memorize Bible Verses",
  );
  await expect(page.locator("bible-verse-blockquote")).toHaveText(
    /For God so loved the world/,
  );
});
