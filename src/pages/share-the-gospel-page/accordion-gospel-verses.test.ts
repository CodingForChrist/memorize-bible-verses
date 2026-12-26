import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./accordion-gospel-verses";
import type { AccordionGospelVerses } from "./accordion-gospel-verses";
import type { CollapsibleContent } from "../../components/collapsible-content";

function clickSectionHeader(section: CollapsibleContent) {
  section.shadowRoot!.querySelector("button")!.click();
}

describe("<accordion-gospel-verses>", () => {
  let element: AccordionGospelVerses;

  beforeEach(() => {
    location.hash = "#/share-the-gospel";
    element = document.createElement(
      "accordion-gospel-verses",
    ) as AccordionGospelVerses;
    element.scrollIntoView = vi.fn();
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
    location.hash = "";
  });

  function getSections() {
    return [
      ...element.shadowRoot!.querySelectorAll<CollapsibleContent>(
        "collapsible-content",
      ),
    ];
  }

  test("opens the first section and selects its first verse by default", async () => {
    await element.updateComplete;

    const sections = getSections();
    expect(sections[0].expanded).toBe(true);
    expect(sections[1].expanded).toBe(false);
    expect(sections[2].expanded).toBe(false);
    expect(element.selectedVerseReference).toBe("Romans 3:23");
  });

  test("opening another section closes others, auto-selects its first verse, and emits change", async () => {
    await element.updateComplete;

    const changeHandler = vi.fn();
    element.addEventListener("change", changeHandler);

    const sections = getSections();
    clickSectionHeader(sections[1]);
    await element.updateComplete;

    expect(sections[0].expanded).toBe(false);
    expect(sections[1].expanded).toBe(true);
    expect(sections[2].expanded).toBe(false);
    expect(element.selectedVerseReference).toBe("Romans 5:8");
    expect(changeHandler).toHaveBeenCalledTimes(1);
    expect(
      (
        changeHandler.mock.calls[0][0] as CustomEvent<{
          verseReference: string;
        }>
      ).detail,
    ).toEqual({ verseReference: "Romans 5:8" });

    clickSectionHeader(sections[2]);
    await element.updateComplete;

    expect(sections[0].expanded).toBe(false);
    expect(sections[1].expanded).toBe(false);
    expect(sections[2].expanded).toBe(true);
    expect(element.selectedVerseReference).toBe("Ephesians 2:8-9");
    expect(changeHandler).toHaveBeenCalledTimes(2);
    expect(
      (
        changeHandler.mock.calls[1][0] as CustomEvent<{
          verseReference: string;
        }>
      ).detail,
    ).toEqual({ verseReference: "Ephesians 2:8-9" });
  });

  test("collapsing an open section keeps the current verse selected and re-opening selects the first verse", async () => {
    await element.updateComplete;

    const sections = getSections();
    const secondVerseButton =
      element.shadowRoot!.querySelector<HTMLButtonElement>(
        'button[data-verse-reference="Romans 6:23"]',
      )!;
    secondVerseButton.click();
    await element.updateComplete;
    expect(element.selectedVerseReference).toBe("Romans 6:23");

    const changeHandler = vi.fn();
    element.addEventListener("change", changeHandler);

    clickSectionHeader(sections[0]);
    await element.updateComplete;
    expect(sections[0].expanded).toBe(false);
    expect(element.selectedVerseReference).toBe("Romans 6:23");
    expect(changeHandler).not.toHaveBeenCalled();

    clickSectionHeader(sections[0]);
    await element.updateComplete;
    expect(sections[0].expanded).toBe(true);
    expect(element.selectedVerseReference).toBe("Romans 3:23");
    expect(changeHandler).toHaveBeenCalledTimes(1);
  });
});
