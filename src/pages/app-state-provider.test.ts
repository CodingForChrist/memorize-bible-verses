import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./app-state-provider";
import type { AppStateProvider } from "./app-state-provider";
import { CUSTOM_EVENT, PAGE_NAME } from "../constants";
import { fetchHealthCheck } from "../services/api";
import { logger } from "../services/logger";
import {
  getBibleTranslationFromLocalStorage,
  setBibleTranslationInLocalStorage,
} from "../services/sessions";
import type { BibleVerse } from "../schemas/bible-verse-schema";

vi.mock("../services/api", async () => {
  const { mockApiModule } = await import("../services/api-mock");
  return {
    ...mockApiModule,
    fetchHealthCheck: vi.fn().mockResolvedValue({
      status: "ok",
      version: "1.0.0",
    }),
  };
});

vi.mock("../services/sessions", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    getBibleTranslationFromLocalStorage: vi.fn(),
    setBibleTranslationInLocalStorage: vi.fn(),
  };
});

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function createSampleVerse(overrides?: Partial<BibleVerse>): BibleVerse {
  return {
    id: "JHN.3.16",
    bibleId: "bba9f40183526463-01",
    reference: "John 3:16",
    verseCount: 1,
    content: [],
    textContent: "For God so loved the world",
    citationText: "BSB",
    citationLink: undefined,
    ...overrides,
  };
}

describe("<app-state-provider>", () => {
  let provider: AppStateProvider;
  const baseHref = "http://localhost:3000/memorize-bible-verses/";

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    delete document.documentElement.dataset.viewTransition;
    Reflect.deleteProperty(document, "startViewTransition");
    history.replaceState({}, "", "/memorize-bible-verses/");
    vi.spyOn(globalThis, "scrollTo").mockImplementation(() => {});

    if (!HTMLElement.prototype.attachInternals) {
      HTMLElement.prototype.attachInternals = vi.fn(
        () =>
          ({
            form: undefined,
            shadowRoot: undefined,
            states: new Set(),
            labels: [],
            validationMessage: "",
            validity: { valid: true },
            willValidate: true,
            checkValidity: vi.fn(() => true),
            reportValidity: vi.fn(() => true),
            setFormValue: vi.fn(),
            setValidity: vi.fn(),
          }) as unknown as ElementInternals,
      );
    }
  });

  afterEach(() => {
    provider?.remove();
    delete document.documentElement.dataset.viewTransition;
    vi.unstubAllGlobals();
  });

  async function mountProvider() {
    provider = document.createElement("app-state-provider") as AppStateProvider;
    document.body.append(provider);
    await provider.updateComplete;
    return provider;
  }

  test("strips unknown URL parameters before falling back to instructions page", async () => {
    history.replaceState({}, "", `${baseHref}#/unknown?foo=bar`);

    await mountProvider();

    expect(provider.currentPage).toBe(PAGE_NAME.INSTRUCTIONS_PAGE);
    expect(location.hash).toBe("#/instructions");
    expect(
      provider.shadowRoot!.querySelector("instructions-page"),
    ).toBeTruthy();
  });

  test("updates recitedBibleVerse including clearing it to an empty string", async () => {
    await mountProvider();

    provider.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_RECITED_BIBLE_VERSE, {
        detail: { recitedBibleVerse: "For God so loved" },
      }),
    );
    expect(provider.recitedBibleVerse).toBe("For God so loved");

    provider.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_RECITED_BIBLE_VERSE, {
        detail: { recitedBibleVerse: "" },
      }),
    );
    expect(provider.recitedBibleVerse).toBe("");
  });

  test("does not copy a stale selectedBibleVerse into the URL on translation update", async () => {
    await mountProvider();

    provider.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_VERSE, {
        detail: { bibleVerse: createSampleVerse() },
      }),
    );
    expect(location.hash).toContain("verse=John+3%3A16");

    // Simulate navigating to a fresh page URL without a verse param
    history.replaceState({}, "", "/memorize-bible-verses/#/verse-of-the-day");
    provider.currentPage = PAGE_NAME.VERSE_OF_THE_DAY_PAGE;

    provider.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_TRANSLATION, {
        detail: {
          bibleTranslation: { id: "new-id", abbreviation: "BSB" },
        },
      }),
    );

    expect(location.hash).toBe("#/verse-of-the-day?translation=BSB");
    expect(setBibleTranslationInLocalStorage).toHaveBeenCalledWith({
      id: "new-id",
      abbreviation: "BSB",
    });
  });

  test("syncs selectedBibleTranslation and URL translation on update-session", async () => {
    await mountProvider();
    history.replaceState(
      {},
      "",
      "/memorize-bible-verses/#/search-options?translation=BSB",
    );
    provider.currentPage = PAGE_NAME.SEARCH_OPTIONS_PAGE;

    vi.mocked(getBibleTranslationFromLocalStorage).mockReturnValueOnce({
      id: "63097d2a0a2f7db3-01",
      abbreviation: "NKJV",
    });
    provider.dispatchEvent(new CustomEvent(CUSTOM_EVENT.UPDATE_SESSION));

    expect(provider.selectedBibleTranslation?.abbreviation).toBe("NKJV");
    expect(location.hash).toBe("#/search-options?translation=NKJV");

    vi.mocked(getBibleTranslationFromLocalStorage).mockReturnValueOnce(
      undefined,
    );
    provider.dispatchEvent(new CustomEvent(CUSTOM_EVENT.UPDATE_SESSION));

    expect(provider.selectedBibleTranslation).toBeUndefined();
    expect(location.hash).toBe("#/search-options");
  });

  test("sets and clears data-view-transition around startViewTransition", async () => {
    const ready = createDeferred<void>();
    const finished = createDeferred<void>();
    let flagDuringCallback: boolean | undefined;

    document.startViewTransition = vi.fn((callback?: () => void) => {
      flagDuringCallback = "viewTransition" in document.documentElement.dataset;
      callback?.();
      return {
        ready: ready.promise,
        finished: finished.promise,
        updateCallbackDone: Promise.resolve(),
        skipTransition: vi.fn(),
        types: new Set(),
      } as unknown as ViewTransition;
    });

    await mountProvider();

    provider.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.NAVIGATE_TO_PAGE, {
        detail: {
          pageNavigation: {
            nextPage: PAGE_NAME.PSALM_23_PAGE,
            previousPage: PAGE_NAME.SEARCH_OPTIONS_PAGE,
          },
        },
      }),
    );

    expect(flagDuringCallback).toBe(true);
    expect("viewTransition" in document.documentElement.dataset).toBe(true);
    expect(provider.currentPage).toBe(PAGE_NAME.PSALM_23_PAGE);
    expect(provider.previousPage).toBe(PAGE_NAME.SEARCH_OPTIONS_PAGE);

    ready.resolve();
    finished.resolve();
    await vi.waitFor(() => {
      expect("viewTransition" in document.documentElement.dataset).toBe(false);
    });
  });

  test("sets verse and translation query params when navigate-to-page includes them", async () => {
    await mountProvider();

    provider.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.NAVIGATE_TO_PAGE, {
        detail: {
          pageNavigation: {
            nextPage: PAGE_NAME.ADVANCED_SEARCH_PAGE,
            verse: "John 3:16",
            translation: "BSB",
          },
        },
      }),
    );

    expect(provider.currentPage).toBe(PAGE_NAME.ADVANCED_SEARCH_PAGE);
    expect(location.hash).toBe(
      "#/advanced-search?translation=BSB&verse=John+3%3A16",
    );
  });

  test("cleans up data-view-transition and logs error message when View Transition rejects", async () => {
    const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});
    document.startViewTransition = vi.fn(() => {
      throw new Error("Transition aborted");
    });

    await mountProvider();

    provider.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.NAVIGATE_TO_PAGE, {
        detail: {
          pageNavigation: { nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE },
        },
      }),
    );

    await vi.waitFor(() => {
      expect("viewTransition" in document.documentElement.dataset).toBe(false);
      expect(errorSpy).toHaveBeenCalledWith({
        message: "Transition API promise rejected",
        payload: { errorMessage: "Transition aborted" },
      });
    });
  });

  test("removes global popstate listener when disconnected", async () => {
    await mountProvider();
    expect(provider.currentPage).toBe(PAGE_NAME.INSTRUCTIONS_PAGE);

    provider.remove();

    history.replaceState({}, "", "/memorize-bible-verses/#/psalm-23");
    dispatchEvent(new PopStateEvent("popstate"));

    expect(provider.currentPage).toBe(PAGE_NAME.INSTRUCTIONS_PAGE);
  });

  test("logs health check error message string when health check fails", async () => {
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
    vi.mocked(fetchHealthCheck).mockRejectedValueOnce(new Error("API offline"));

    await mountProvider();

    await vi.waitFor(() => {
      expect(warnSpy).toHaveBeenCalledWith({
        message: "health check failed",
        payload: { errorMessage: "API offline" },
      });
    });
  });
});
