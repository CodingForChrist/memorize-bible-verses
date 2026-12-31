import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./memorized-verses-progress";
import type { MemorizedVersesProgress } from "./memorized-verses-progress";
import type { ModalDialog } from "../../components/modal-dialog";
import { saveMemorizedVerse } from "../../services/memorized-verses-points";
import {
  createSession,
  getActiveSession,
  renameSession,
  setActiveSession,
} from "../../services/sessions";
import { CUSTOM_EVENT, PAGE_NAME } from "../../constants";

describe("<memorized-verses-progress>", () => {
  let element: MemorizedVersesProgress;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    element?.remove();
    localStorage.clear();
  });

  test("opens modal from points button even at 0 points with hint inside", async () => {
    element = document.createElement(
      "memorized-verses-progress",
    ) as MemorizedVersesProgress;
    document.body.append(element);
    await element.updateComplete;

    const pointsButton = element.shadowRoot!.querySelector(
      "button.points-badge",
    ) as HTMLButtonElement;
    expect(pointsButton.textContent?.trim()).toBe("0 points");
    expect(
      element.shadowRoot!.querySelector('[role="status"]')?.textContent?.trim(),
    ).toBe("0 points");

    const modal = element.shadowRoot!.querySelector(
      "modal-dialog",
    ) as ModalDialog;
    expect(modal.open).toBe(false);
    expect(element.shadowRoot!.querySelector(".points-hint")).toBeNull();

    pointsButton.click();
    await element.updateComplete;

    expect(modal.open).toBe(true);
    expect(modal.querySelector('[slot="heading"]')?.textContent?.trim()).toBe(
      "Memorized Verses (0 pts)",
    );
    expect(
      element.shadowRoot!.querySelector("profile-switcher"),
    ).not.toBeNull();
    expect(
      element.shadowRoot!.querySelector(".points-hint")?.textContent,
    ).toContain("Get 100% on a verse to earn your first point!");
  });

  test("shows singular/plural points, modal list, and two-step reset confirmation", async () => {
    saveMemorizedVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });

    element = document.createElement(
      "memorized-verses-progress",
    ) as MemorizedVersesProgress;
    document.body.append(element);
    await element.updateComplete;

    const pointsButton = element.shadowRoot!.querySelector(
      "button.points-badge",
    ) as HTMLButtonElement;
    expect(pointsButton.textContent?.trim()).toBe("1 point");

    pointsButton.click();
    await element.updateComplete;

    const modal = element.shadowRoot!.querySelector(
      "modal-dialog",
    ) as ModalDialog;
    expect(modal.querySelector('[slot="heading"]')?.textContent?.trim()).toBe(
      "Memorized Verses (1 pt)",
    );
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

    (
      element.shadowRoot!.querySelector(
        "button.points-badge",
      ) as HTMLButtonElement
    ).click();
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
    expect(
      element.shadowRoot!.querySelector('[role="status"]')?.textContent?.trim(),
    ).toBe("0 points");
    expect(
      (element.shadowRoot!.querySelector("modal-dialog") as ModalDialog).open,
    ).toBe(false);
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

    const pointsButton = element.shadowRoot!.querySelector(
      "button.points-badge",
    ) as HTMLButtonElement;
    expect(pointsButton.textContent?.trim()).toBe("6 points");
    pointsButton.click();
    await element.updateComplete;

    expect(
      element
        .shadowRoot!.querySelector('modal-dialog [slot="heading"]')
        ?.textContent?.trim(),
    ).toBe("Memorized Verses (6 pts)");
    expect(
      element.shadowRoot!.querySelector(".points-pill")?.textContent?.trim(),
    ).toBe("6 pts");
  });

  test("updates points and reset confirmation wording when switching profiles", async () => {
    const micah = getActiveSession();
    renameSession(micah.id, "Micah");
    saveMemorizedVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });

    const delilah = createSession("Delilah")!;
    setActiveSession(micah.id);

    element = document.createElement(
      "memorized-verses-progress",
    ) as MemorizedVersesProgress;
    document.body.append(element);
    await element.updateComplete;

    const pointsButton = element.shadowRoot!.querySelector(
      "button.points-badge",
    ) as HTMLButtonElement;
    expect(pointsButton.textContent?.trim()).toBe("Micah • 1 point");

    pointsButton.click();
    await element.updateComplete;
    (
      element.shadowRoot!.querySelector(".reset-button") as HTMLButtonElement
    ).click();
    await element.updateComplete;
    expect(element.shadowRoot!.textContent).toContain("Reset Micah's points?");

    // Switching to Delilah updates score to 0 and keeps modal open
    setActiveSession(delilah.id);
    element.shadowRoot!.querySelector("profile-switcher")!.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_SESSION, {
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;

    expect(pointsButton.textContent?.trim()).toBe("Delilah • 0 points");
    expect(
      element.shadowRoot!.querySelector('[role="status"]')?.textContent?.trim(),
    ).toBe("Delilah • 0 points");
    expect(
      (element.shadowRoot!.querySelector("modal-dialog") as ModalDialog).open,
    ).toBe(true);
    expect(
      element
        .shadowRoot!.querySelector('modal-dialog [slot="heading"]')
        ?.textContent?.trim(),
    ).toBe("Memorized Verses (0 pts)");
    expect(
      element.shadowRoot!.querySelector(".points-hint")?.textContent,
    ).toContain("Get 100% on a verse to earn your first point!");
  });

  test("navigates to advanced search with verse and translation when clicking a memorized verse", async () => {
    saveMemorizedVerse({ reference: "John 3:16", bibleAbbreviation: "BSB" });

    element = document.createElement(
      "memorized-verses-progress",
    ) as MemorizedVersesProgress;
    document.body.append(element);
    await element.updateComplete;

    const navigateHandler = vi.fn();
    element.addEventListener(CUSTOM_EVENT.NAVIGATE_TO_PAGE, navigateHandler);

    (
      element.shadowRoot!.querySelector(
        "button.points-badge",
      ) as HTMLButtonElement
    ).click();
    await element.updateComplete;

    const verseButton = element.shadowRoot!.querySelector(
      "button.verse-button",
    ) as HTMLButtonElement;
    verseButton.click();
    await element.updateComplete;

    expect(
      (element.shadowRoot!.querySelector("modal-dialog") as ModalDialog).open,
    ).toBe(false);
    expect(navigateHandler).toHaveBeenCalledTimes(1);
    expect(
      (
        navigateHandler.mock.calls[0][0] as CustomEvent<{
          pageNavigation: unknown;
        }>
      ).detail,
    ).toEqual({
      pageNavigation: {
        nextPage: PAGE_NAME.ADVANCED_SEARCH_PAGE,
        verse: "John 3:16",
        translation: "BSB",
      },
    });
  });
});
