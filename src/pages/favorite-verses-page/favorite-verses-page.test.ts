import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./favorite-verses-page";
import type { FavoriteVersesPage } from "./favorite-verses-page";
import { CUSTOM_EVENT, PAGE_NAME } from "../../constants";
import {
  getActiveSession,
  renameSession,
  toggleFavoriteVerse,
} from "../../services/sessions";

describe("<favorite-verses-page>", () => {
  let element: FavoriteVersesPage;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    element?.remove();
    localStorage.clear();
  });

  test("shows empty state when no favorites are saved and navigates back", async () => {
    element = document.createElement(
      "favorite-verses-page",
    ) as FavoriteVersesPage;
    document.body.append(element);
    await element.updateComplete;

    expect(
      element.shadowRoot!.querySelector(".empty-state")?.textContent,
    ).toContain("No favorite verses yet.");

    const navigateHandler = vi.fn();
    element.addEventListener(CUSTOM_EVENT.NAVIGATE_TO_PAGE, navigateHandler);

    (
      element.shadowRoot!.querySelector(
        ".page-navigation button",
      ) as HTMLButtonElement
    ).click();

    expect(navigateHandler).toHaveBeenCalledTimes(1);
    expect((navigateHandler.mock.calls[0][0] as CustomEvent).detail).toEqual({
      pageNavigation: {
        nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE,
      },
    });
  });

  test("lists favorites newest-first, opens verse on click, and removes favorites", async () => {
    renameSession(getActiveSession().id, "Micah");
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });
    toggleFavoriteVerse({ reference: "Romans 3:23", bibleAbbreviation: "BSB" });

    element = document.createElement(
      "favorite-verses-page",
    ) as FavoriteVersesPage;
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot!.textContent).toContain(
      "Saved favorite verses for Micah.",
    );

    const verseButtons = element.shadowRoot!.querySelectorAll(
      "button.verse-button",
    );
    expect(verseButtons).toHaveLength(2);
    expect(verseButtons[0].textContent).toContain("Romans 3:23");
    expect(verseButtons[1].textContent).toContain("John 3:16");

    const navigateHandler = vi.fn();
    element.addEventListener(CUSTOM_EVENT.NAVIGATE_TO_PAGE, navigateHandler);
    (verseButtons[0] as HTMLButtonElement).click();

    expect((navigateHandler.mock.calls[0][0] as CustomEvent).detail).toEqual({
      pageNavigation: {
        nextPage: PAGE_NAME.ADVANCED_SEARCH_PAGE,
        verse: "Romans 3:23",
        translation: "BSB",
      },
    });

    (
      element.shadowRoot!.querySelector(
        "button.remove-button",
      ) as HTMLButtonElement
    ).click();
    await element.updateComplete;

    const remainingButtons = element.shadowRoot!.querySelectorAll(
      "button.verse-button",
    );
    expect(remainingButtons).toHaveLength(1);
    expect(remainingButtons[0].textContent).toContain("John 3:16");
  });
});
