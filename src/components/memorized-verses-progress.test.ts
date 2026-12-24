import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./memorized-verses-progress";
import type { MemorizedVersesProgress } from "./memorized-verses-progress";
import { saveMemorizedVerse } from "../services/memorized-verses-points";

describe("<memorized-verses-progress>", () => {
  let element: MemorizedVersesProgress;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    element?.remove();
    localStorage.clear();
  });

  test("shows 0 points hint when no verses are memorized", async () => {
    element = document.createElement(
      "memorized-verses-progress",
    ) as MemorizedVersesProgress;
    document.body.append(element);
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelector(".points-badge")?.textContent?.trim(),
    ).toBe("0 points");
    expect(element.shadowRoot!.querySelector("collapsible-content")).toBeNull();
    expect(
      element.shadowRoot!.querySelector(".points-hint")?.textContent,
    ).toContain("Get 100% on a verse to earn your first point!");
  });

  test("shows singular/plural points, collapsible list, and two-step reset confirmation", async () => {
    saveMemorizedVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });

    element = document.createElement(
      "memorized-verses-progress",
    ) as MemorizedVersesProgress;
    document.body.append(element);
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelector(".points-badge")?.textContent?.trim(),
    ).toBe("1 point");
    expect(
      element
        .shadowRoot!.querySelector("collapsible-content")
        ?.getAttribute("heading"),
    ).toBe("Memorized Verses (1)");
    element
      .shadowRoot!.querySelector("collapsible-content")!
      .shadowRoot!.querySelector("button")!
      .click();
    await element.updateComplete;
    expect(
      element.shadowRoot!.querySelector(".points-pill")?.textContent?.trim(),
    ).toBe("1 pt");

    saveMemorizedVerse({ reference: "Romans 3:23", bibleAbbreviation: "BSB" });
    element.remove();
    document.body.append(element);
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelector(".points-badge")?.textContent?.trim(),
    ).toBe("2 points");
    expect(element.shadowRoot!.querySelectorAll("li")).toHaveLength(0);

    element
      .shadowRoot!.querySelector("collapsible-content")!
      .shadowRoot!.querySelector("button")!
      .click();
    await element.updateComplete;
    expect(element.shadowRoot!.querySelectorAll("li")).toHaveLength(2);

    const resetButton = element.shadowRoot!.querySelector(
      ".reset-button",
    ) as HTMLButtonElement;
    resetButton.click();
    await element.updateComplete;

    const cancelButton = element.shadowRoot!.querySelector(
      "button.secondary",
    ) as HTMLButtonElement;
    cancelButton.click();
    await element.updateComplete;
    expect(element.shadowRoot!.querySelectorAll("li")).toHaveLength(2);

    (
      element.shadowRoot!.querySelector(".reset-button") as HTMLButtonElement
    ).click();
    await element.updateComplete;
    (
      element.shadowRoot!.querySelector("button.primary") as HTMLButtonElement
    ).click();
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelector(".points-badge")?.textContent?.trim(),
    ).toBe("0 points");
    expect(element.shadowRoot!.querySelector("collapsible-content")).toBeNull();
  });

  test("counts multi-verse passages by individual verse count and shows points pill", async () => {
    saveMemorizedVerse({
      reference: "Psalm 23:1-6",
      bibleAbbreviation: "NKJV",
    });

    element = document.createElement(
      "memorized-verses-progress",
    ) as MemorizedVersesProgress;
    document.body.append(element);
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelector(".points-badge")?.textContent?.trim(),
    ).toBe("6 points");
    expect(
      element
        .shadowRoot!.querySelector("collapsible-content")
        ?.getAttribute("heading"),
    ).toBe("Memorized Verses (6)");
    element
      .shadowRoot!.querySelector("collapsible-content")!
      .shadowRoot!.querySelector("button")!
      .click();
    await element.updateComplete;
    expect(
      element.shadowRoot!.querySelector(".points-pill")?.textContent?.trim(),
    ).toBe("6 pts");
  });
});
