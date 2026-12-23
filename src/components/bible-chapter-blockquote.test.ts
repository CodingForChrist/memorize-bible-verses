import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./bible-chapter-blockquote";
import type { BibleChapterBlockquote } from "./bible-chapter-blockquote";
import { findBibleTranslationByAbbreviation } from "../data/bible-translation-model";

describe("<bible-chapter-blockquote>", () => {
  const { id: bibleId } = findBibleTranslationByAbbreviation("NKJV");
  let element: BibleChapterBlockquote;

  beforeEach(() => {
    element = document.createElement(
      "bible-chapter-blockquote",
    ) as BibleChapterBlockquote;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("highlights the target verse range and marks its starting verse number for focus", async () => {
    element.bibleId = bibleId;
    element.displayVerseNumbers = true;
    element.highlightVerseStart = 16;
    element.highlightVerseEnd = 16;
    element.content = [
      {
        name: "para",
        type: "tag",
        attrs: { style: "p" },
        items: [
          {
            name: "verse",
            type: "tag",
            attrs: { number: "15", style: "v", sid: "JHN 3:15" },
            items: [{ text: "15", type: "text" }],
          },
          {
            text: "that whoever believes in Him should not perish. ",
            type: "text",
            attrs: { verseId: "JHN.3.15" },
          },
          {
            name: "verse",
            type: "tag",
            attrs: { number: "16", style: "v", sid: "JHN 3:16" },
            items: [{ text: "16", type: "text" }],
          },
          {
            name: "char",
            type: "tag",
            attrs: { style: "wj" },
            items: [
              {
                text: "For God so loved the world.",
                type: "text",
                attrs: { verseId: "JHN.3.16" },
              },
            ],
          },
          {
            name: "verse",
            type: "tag",
            attrs: { number: "17", style: "v", sid: "JHN 3:17" },
            items: [{ text: "17", type: "text" }],
          },
          {
            text: "For God did not send His Son to condemn the world.",
            type: "text",
            attrs: { verseId: "JHN.3.17" },
          },
        ],
      },
    ];

    await element.updateComplete;

    const highlightedElements = [
      ...element.shadowRoot!.querySelectorAll(".highlighted-verse"),
    ];
    const highlightedText = highlightedElements.map((node) =>
      node.textContent?.trim(),
    );
    expect(highlightedText).toEqual(["For God so loved the world."]);

    const highlightStart = element.shadowRoot!.querySelector(
      "[data-highlight-start]",
    ) as HTMLElement;
    expect(highlightStart.dataset.number).toBe("16");
    expect(highlightStart.getAttribute("tabindex")).toBe("-1");
  });
});
