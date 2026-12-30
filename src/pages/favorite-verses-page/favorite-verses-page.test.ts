import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./favorite-verses-page";
import type { FavoriteVersesPage } from "./favorite-verses-page";
import type { VerseTextPageTemplate } from "../verse-text-page-template";
import { CUSTOM_EVENT, PAGE_NAME } from "../../constants";
import {
  getActiveSession,
  renameSession,
  toggleFavoriteVerse,
} from "../../services/sessions";
import { findBibleTranslationByAbbreviation } from "../../data/bible-translation-model";

vi.mock("../../services/api", async () => {
  const { mockApiModule } = await import("../../services/api-mock");
  return {
    ...mockApiModule,
    fetchBibleVerseWithCache: vi.fn().mockResolvedValue(undefined),
  };
});

describe("<favorite-verses-page>", () => {
  let element: FavoriteVersesPage;

  beforeEach(() => {
    localStorage.clear();
    history.replaceState({}, "", "/memorize-bible-verses/#/favorite-verses");
  });

  afterEach(() => {
    element?.remove();
    localStorage.clear();
    history.replaceState({}, "", "/memorize-bible-verses/");
    vi.restoreAllMocks();
  });

  async function mountPage() {
    element = document.createElement(
      "favorite-verses-page",
    ) as FavoriteVersesPage;
    document.body.append(element);
    await element.updateComplete;
    return element;
  }

  function getTemplate() {
    return element.shadowRoot!.querySelector(
      "verse-text-page-template",
    ) as VerseTextPageTemplate;
  }

  test("shows empty state when no favorites are saved and navigates back", async () => {
    await mountPage();

    expect(
      element.shadowRoot!.querySelector(".empty-state")?.textContent,
    ).toContain("No favorite verses yet.");
    expect(element.shadowRoot!.querySelector("select")).toBeNull();
    expect(getTemplate().disableForwardButton).toBe(true);

    const navigateHandler = vi.fn();
    element.addEventListener(CUSTOM_EVENT.NAVIGATE_TO_PAGE, navigateHandler);

    getTemplate().dispatchEvent(new Event("page-navigation-back-button-click"));

    expect(navigateHandler).toHaveBeenCalledTimes(1);
    expect((navigateHandler.mock.calls[0][0] as CustomEvent).detail).toEqual({
      pageNavigation: {
        nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE,
      },
    });
  });

  test("lists favorites newest-first, dispatches translation update on selection, and navigates to Speak on Step 2", async () => {
    renameSession(getActiveSession().id, "Micah");
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });
    toggleFavoriteVerse({ reference: "Romans 3:23", bibleAbbreviation: "BSB" });

    await mountPage();

    expect(element.shadowRoot!.textContent).toContain(
      "Pick a favorite for Micah",
    );
    expect(
      element.shadowRoot!.querySelector("label")?.textContent?.trim(),
    ).toBe("Favorite verse reference");
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("2 saved");

    const select = element.shadowRoot!.querySelector(
      "select#select-favorite-verse",
    ) as HTMLSelectElement;
    const options = [...select.querySelectorAll("option")];
    expect(options).toHaveLength(3);
    expect(options[0].textContent?.trim()).toBe("-- select a verse --");
    expect(options[1].textContent?.trim()).toBe("Romans 3:23 (BSB)");
    expect(options[2].textContent?.trim()).toBe("John 3:16 (NKJV)");

    const translationHandler = vi.fn();
    element.addEventListener(
      CUSTOM_EVENT.UPDATE_BIBLE_TRANSLATION,
      translationHandler,
    );

    select.value = options[1].value;
    select.dispatchEvent(new Event("change"));
    await element.updateComplete;

    const bsb = findBibleTranslationByAbbreviation("BSB");
    expect(translationHandler).toHaveBeenCalledTimes(1);
    expect((translationHandler.mock.calls[0][0] as CustomEvent).detail).toEqual(
      { bibleTranslation: bsb },
    );

    const fetchResult = element.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    expect(fetchResult.getAttribute("verse-reference")).toBe("Romans 3:23");
    expect(fetchResult.getAttribute("bible-id")).toBe(bsb.id);
    expect(element.pageTitle).toBe(
      "Romans 3:23 - Favorite Verses - Memorize Bible Verses",
    );

    // Forward button unlocks once the verse finishes loading
    expect(getTemplate().disableForwardButton).toBe(true);
    fetchResult.dispatchEvent(new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_VERSE));
    await element.updateComplete;
    expect(getTemplate().disableForwardButton).toBe(false);

    const navigateHandler = vi.fn();
    element.addEventListener(CUSTOM_EVENT.NAVIGATE_TO_PAGE, navigateHandler);
    getTemplate().dispatchEvent(
      new Event("page-navigation-forward-button-click"),
    );

    expect((navigateHandler.mock.calls[0][0] as CustomEvent).detail).toEqual({
      pageNavigation: {
        nextPage: PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
        previousPage: PAGE_NAME.FAVORITE_VERSES_PAGE,
      },
    });
  });

  test("keeps the same verse saved in multiple translations distinct", async () => {
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "BSB" });

    await mountPage();

    const select = element.shadowRoot!.querySelector(
      "select#select-favorite-verse",
    ) as HTMLSelectElement;
    const options = [...select.querySelectorAll("option")];
    expect(options).toHaveLength(3);
    expect(options[1].textContent?.trim()).toBe("John 3:16 (BSB)");
    expect(options[2].textContent?.trim()).toBe("John 3:16 (NKJV)");

    select.value = options[2].value;
    select.dispatchEvent(new Event("change"));
    await element.updateComplete;

    const nkjv = findBibleTranslationByAbbreviation("NKJV");
    const fetchResult = element.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    expect(fetchResult.getAttribute("bible-id")).toBe(nkjv.id);
  });

  test("keeps the previewed verse on screen when unfavorited via favorite-change", async () => {
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });
    await mountPage();

    const select = element.shadowRoot!.querySelector(
      "select#select-favorite-verse",
    ) as HTMLSelectElement;
    select.value = select.querySelectorAll("option")[1].value;
    select.dispatchEvent(new Event("change"));
    await element.updateComplete;

    const fetchResult = element.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    fetchResult.dispatchEvent(new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_VERSE));
    await element.updateComplete;

    // Simulate unfavoriting from the heart button below the loaded verse
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });
    fetchResult.dispatchEvent(
      new CustomEvent("favorite-change", { bubbles: true, composed: true }),
    );
    await element.updateComplete;

    expect(fetchResult.getAttribute("verse-reference")).toBe("John 3:16");
    expect(getTemplate().disableForwardButton).toBe(false);
    expect(element.shadowRoot!.querySelector(".empty-state")).toBeNull();
    expect(
      element.shadowRoot!.querySelector(".removed-note")?.textContent,
    ).toContain("Removed from favorites — tap Save to undo.");
    expect(
      element.shadowRoot!.querySelector(".count-pill")?.textContent?.trim(),
    ).toBe("0 saved");
    const placeholderOption = element.shadowRoot!.querySelector(
      "select#select-favorite-verse option",
    );
    expect(placeholderOption?.textContent?.trim()).toBe(
      "-- no saved verses --",
    );
  });

  test("auto-selects a favorited verse from URL query params", async () => {
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "BSB" });
    history.replaceState(
      {},
      "",
      "/memorize-bible-verses/#/favorite-verses?translation=NKJV&verse=John+3%3A16",
    );

    element = document.createElement(
      "favorite-verses-page",
    ) as FavoriteVersesPage;
    const translationHandler = vi.fn();
    element.addEventListener(
      CUSTOM_EVENT.UPDATE_BIBLE_TRANSLATION,
      translationHandler,
    );
    document.body.append(element);
    await element.updateComplete;

    const nkjv = findBibleTranslationByAbbreviation("NKJV");
    expect(translationHandler).toHaveBeenCalledTimes(1);
    expect((translationHandler.mock.calls[0][0] as CustomEvent).detail).toEqual(
      { bibleTranslation: nkjv },
    );

    const select = element.shadowRoot!.querySelector(
      "select#select-favorite-verse",
    ) as HTMLSelectElement;
    expect(select.value).toBe("NKJV::john 3:16");

    const fetchResult = element.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    expect(fetchResult.getAttribute("verse-reference")).toBe("John 3:16");
    expect(fetchResult.getAttribute("bible-id")).toBe(nkjv.id);
  });

  test("ignores URL query params when the verse is not in favorites", async () => {
    toggleFavoriteVerse({ reference: "John 3:16", bibleAbbreviation: "NKJV" });
    history.replaceState(
      {},
      "",
      "/memorize-bible-verses/#/favorite-verses?translation=BSB&verse=Romans+3%3A23",
    );

    await mountPage();

    const select = element.shadowRoot!.querySelector(
      "select#select-favorite-verse",
    ) as HTMLSelectElement;
    expect(select.value).toBe("");
    const fetchResult = element.shadowRoot!.querySelector(
      "bible-verse-fetch-result",
    )!;
    expect(fetchResult.getAttribute("verse-reference")).toBe("");
  });
});
