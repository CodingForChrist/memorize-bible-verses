import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./share-the-gospel-page";
import type { ShareTheGospelPage } from "./share-the-gospel-page";
import type { AccordionGospelVerses } from "./accordion-gospel-verses";
import type { BibleVerseFetchResult } from "../../components/bible-verse-fetch-result";
import { CUSTOM_EVENT } from "../../constants";

describe("<share-the-gospel-page>", () => {
  let element: ShareTheGospelPage;

  beforeEach(() => {
    location.hash = "#/share-the-gospel";
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );

    element = document.createElement(
      "share-the-gospel-page",
    ) as ShareTheGospelPage;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
    location.hash = "";
    vi.unstubAllGlobals();
  });

  test("scrolls verse contents into view after changing verse or reopening a section, not on initial load", async () => {
    await element.updateComplete;

    const verseResult =
      element.shadowRoot!.querySelector<BibleVerseFetchResult>(
        "bible-verse-fetch-result",
      )!;
    const accordion = element.shadowRoot!.querySelector<AccordionGospelVerses>(
      "accordion-gospel-verses",
    )!;
    const scrollSpy = vi.fn();
    verseResult.scrollIntoView = scrollSpy;
    vi.stubGlobal("innerHeight", 700);
    vi.spyOn(verseResult, "getBoundingClientRect").mockReturnValue({
      top: 500,
      bottom: 750,
      height: 250,
    } as DOMRect);

    // Initial verse load should not scroll
    verseResult.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_VERSE, {
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(scrollSpy).not.toHaveBeenCalled();

    // Selecting a different verse / opening another section scrolls once loaded
    accordion.dispatchEvent(
      new CustomEvent("change", {
        detail: { verseReference: "Romans 5:8" },
        bubbles: true,
        composed: true,
      }),
    );
    await element.updateComplete;
    expect(scrollSpy).not.toHaveBeenCalled();

    verseResult.dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.UPDATE_BIBLE_VERSE, {
        bubbles: true,
        composed: true,
      }),
    );
    await vi.waitFor(() => {
      expect(scrollSpy).toHaveBeenCalledTimes(1);
    });
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "end",
    });

    // Reopening the section with the already-loaded verse scrolls immediately
    accordion.dispatchEvent(
      new CustomEvent("section-open", { bubbles: true, composed: true }),
    );
    await vi.waitFor(() => {
      expect(scrollSpy).toHaveBeenCalledTimes(2);
    });
  });

  test("skips scrolling when the verse is already fully visible", async () => {
    await element.updateComplete;

    const verseResult =
      element.shadowRoot!.querySelector<BibleVerseFetchResult>(
        "bible-verse-fetch-result",
      )!;
    const accordion = element.shadowRoot!.querySelector<AccordionGospelVerses>(
      "accordion-gospel-verses",
    )!;
    const scrollSpy = vi.fn();
    verseResult.scrollIntoView = scrollSpy;
    vi.stubGlobal("innerHeight", 700);
    vi.spyOn(verseResult, "getBoundingClientRect").mockReturnValue({
      top: 100,
      bottom: 400,
      height: 300,
    } as DOMRect);

    accordion.dispatchEvent(
      new CustomEvent("section-open", { bubbles: true, composed: true }),
    );
    await accordion.waitForAccordionUpdate();
    await element.updateComplete;

    expect(scrollSpy).not.toHaveBeenCalled();
  });

  test("waits for accordion layout updates before measuring on section-open, including when not highlighted", async () => {
    await element.updateComplete;

    const verseResult =
      element.shadowRoot!.querySelector<BibleVerseFetchResult>(
        "bible-verse-fetch-result",
      )!;
    const accordion = element.shadowRoot!.querySelector<AccordionGospelVerses>(
      "accordion-gospel-verses",
    )!;
    const scrollSpy = vi.fn();
    verseResult.scrollIntoView = scrollSpy;
    vi.stubGlobal("innerHeight", 700);

    let resolveAccordionUpdate!: () => void;
    const accordionUpdatePromise = new Promise<void>((resolve) => {
      resolveAccordionUpdate = resolve;
    });
    vi.spyOn(accordion, "waitForAccordionUpdate").mockReturnValue(
      accordionUpdatePromise,
    );
    const getRectSpy = vi
      .spyOn(verseResult, "getBoundingClientRect")
      .mockReturnValue({
        top: 500,
        bottom: 750,
        height: 250,
      } as DOMRect);

    // Not highlighted (e.g. failed fetch state) and not loading
    expect(element.isForwardButtonHighlighted).toBe(false);
    expect(verseResult.isLoading).toBe(false);

    accordion.dispatchEvent(
      new CustomEvent("section-open", { bubbles: true, composed: true }),
    );
    await Promise.resolve();
    expect(getRectSpy).not.toHaveBeenCalled();
    expect(scrollSpy).not.toHaveBeenCalled();

    resolveAccordionUpdate();
    await vi.waitFor(() => {
      expect(scrollSpy).toHaveBeenCalledTimes(1);
    });
  });
});
