import { afterEach, describe, expect, test, vi } from "vitest";
import {
  getEncouragementHeadline,
  getScoreTips,
  type ScoreBanner,
} from "./score-banner";

describe("getEncouragementHeadline", () => {
  test.each([
    [99, "So close!"],
    [86, "So close!"],
    [85, "Nice try!"],
    [70, "Nice try!"],
    [69, "Good effort!"],
    [50, "Good effort!"],
    [49, "Keep going!"],
    [0, "Keep going!"],
  ])("returns the right headline for %i%%", (percentage, expected) => {
    expect(getEncouragementHeadline(percentage)).toBe(expected);
  });
});

describe("getScoreTips", () => {
  test("returns no tips when reference or recited verse is missing", () => {
    expect(getScoreTips({})).toEqual([]);
    expect(getScoreTips({ verseReference: "John 3:16" })).toEqual([]);
    expect(getScoreTips({ recitedBibleVerse: "For God so loved" })).toEqual([]);
  });

  test("returns no tips when reference is at both the beginning and end", () => {
    expect(
      getScoreTips({
        verseReference: "John 3:16",
        recitedBibleVerse:
          "John 3:16 For God so loved the world that He gave His only Son John 3:16",
      }),
    ).toEqual([]);
  });

  test("ignores case and punctuation differences when matching references", () => {
    expect(
      getScoreTips({
        verseReference: "John 3:16",
        recitedBibleVerse: "john 3:16, For God so loved the world! john 3:16.",
      }),
    ).toEqual([]);

    expect(
      getScoreTips({
        verseReference: "John 3:16",
        recitedBibleVerse: "John 3 16 For God so loved the world John 3 16",
      }),
    ).toEqual([]);
  });

  test("recommends both beginning and end when neither includes the reference", () => {
    expect(
      getScoreTips({
        verseReference: "John 3:16",
        recitedBibleVerse: "For God so loved the world",
      }),
    ).toEqual([
      "Say John 3:16 at both the beginning and the end of the verse.",
    ]);
  });

  test("recommends starting with the reference when only the end includes it", () => {
    expect(
      getScoreTips({
        verseReference: "John 3:16",
        recitedBibleVerse: "For God so loved the world John 3:16",
      }),
    ).toEqual(["Say John 3:16 at the beginning of the verse."]);
  });

  test("recommends ending with the reference when only the beginning includes it", () => {
    expect(
      getScoreTips({
        verseReference: "Romans 3:23",
        recitedBibleVerse:
          "Romans 3:23 for all have sinned and fall short of the glory of God Romans 3:24",
      }),
    ).toEqual(["Say Romans 3:23 at the end of the verse."]);
  });

  test("does not match partial verse numbers as the reference", () => {
    expect(
      getScoreTips({
        verseReference: "John 3:1",
        recitedBibleVerse: "John 3:16 For God so loved the world John 3:16",
      }),
    ).toEqual(["Say John 3:1 at both the beginning and the end of the verse."]);
  });

  test("requires separate beginning and end references when only the reference is recited", () => {
    expect(
      getScoreTips({
        verseReference: "John 3:16",
        recitedBibleVerse: "John 3:16",
      }),
    ).toEqual(["Say John 3:16 at the end of the verse."]);
  });
});

describe("<score-banner>", () => {
  let element: ScoreBanner;

  afterEach(() => {
    element?.remove();
  });

  test("renders celebratory success alert for a newly memorized verse", async () => {
    element = document.createElement("score-banner") as ScoreBanner;
    element.verseReference = "Psalm 23:1-6";
    element.totalPoints = 6;
    element.pointsEarned = 6;
    element.isPerfectScore = true;
    element.isNewlyMemorized = true;
    document.body.append(element);
    await element.updateComplete;

    const alert = element.shadowRoot!.querySelector("alert-message");
    expect(alert?.getAttribute("type")).toBe("success");
    expect(alert?.classList.contains("points-banner-celebrate")).toBe(true);
    expect(alert?.textContent).toContain(
      "+6 points! You memorized Psalm 23:1-6!",
    );
    expect(alert?.textContent).toContain("Total score: 6 points.");
  });

  test("renders repeat success alert when verse was already memorized", async () => {
    element = document.createElement("score-banner") as ScoreBanner;
    element.verseReference = "John 3:16";
    element.totalPoints = 1;
    element.isPerfectScore = true;
    element.isNewlyMemorized = false;
    document.body.append(element);
    await element.updateComplete;

    const alert = element.shadowRoot!.querySelector("alert-message");
    expect(alert?.getAttribute("type")).toBe("success");
    expect(alert?.classList.contains("points-banner-celebrate")).toBe(false);
    expect(alert?.textContent).toContain("Perfect score on John 3:16!");
    expect(alert?.textContent).toContain(
      "You already earned a point for this verse!",
    );
  });

  test("renders info alert with no-point message, try-again event, and hides tips when references are present", async () => {
    element = document.createElement("score-banner") as ScoreBanner;
    element.verseReference = "John 3:16";
    element.recitedBibleVerse =
      "John 3:16 For God so loved the world John 3:16";
    element.totalPoints = 0;
    element.scorePercentage = 90;
    document.body.append(element);
    await element.updateComplete;

    const alert = element.shadowRoot!.querySelector("alert-message");
    expect(alert?.getAttribute("type")).toBe("info");
    expect(alert?.textContent).toContain(
      "So close! You didn't get a point this time.",
    );
    expect(alert?.textContent).toContain(
      "Get 100% on John 3:16 to earn 1 point!",
    );
    expect(element.shadowRoot!.querySelector(".tips")).toBeNull();

    const handler = vi.fn();
    element.addEventListener("try-again-click", handler);
    element
      .shadowRoot!.querySelector<HTMLButtonElement>(".try-again-button")!
      .click();
    expect(handler).toHaveBeenCalledOnce();
  });

  test("uses plural no-points copy and shows tip when reference is missing", async () => {
    element = document.createElement("score-banner") as ScoreBanner;
    element.verseReference = "Psalm 23:1-6";
    element.recitedBibleVerse = "The Lord is my shepherd";
    element.totalPoints = 0;
    element.scorePercentage = 75;
    document.body.append(element);
    await element.updateComplete;

    const alert = element.shadowRoot!.querySelector("alert-message");
    expect(alert?.textContent).toContain(
      "Nice try! You didn't get any points this time.",
    );
    expect(alert?.textContent).toContain(
      "Get 100% on Psalm 23:1-6 to earn 6 points!",
    );
    expect(
      element.shadowRoot!.querySelector(".tips")?.textContent?.trim(),
    ).toBe(
      "Tip: Say Psalm 23:1-6 at both the beginning and the end of the verse.",
    );
  });
});
