import { css, html, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { ifDefined } from "lit/directives/if-defined.js";

import {
  BibleVerseBlockquote,
  type RenderVerseNumberOptions,
} from "./bible-verse-blockquote";

import type { BibleVerseContentItem } from "../schemas/bible-verse-schema";

@customElement("bible-chapter-blockquote")
export class BibleChapterBlockquote extends BibleVerseBlockquote {
  static override styles = [
    ...BibleVerseBlockquote.styles,
    css`
      .scripture-styles p.p {
        text-indent: 1em;
      }
      .scripture-styles .q,
      .scripture-styles .q1,
      .scripture-styles .qm,
      .scripture-styles .qm1 {
        margin-inline-start: 1em;
      }
      .scripture-styles .q2,
      .scripture-styles .qm2 {
        margin-inline-start: 1.5em;
      }
      .scripture-styles .q3,
      .scripture-styles .qm3 {
        margin-inline-start: 2em;
      }
      .scripture-styles .q4 {
        margin-inline-start: 2.5em;
      }
      .highlighted-verse {
        background-color: rgba(254, 240, 138, 0.5);
        border-radius: 0.15rem;
        padding-block: 0.05rem;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
        text-decoration: underline;
        text-decoration-color: currentColor;
        text-decoration-thickness: 2px;
        text-underline-offset: 0.2em;
      }
      [data-highlight-start]:focus,
      [data-highlight-start]:focus-visible {
        outline: none;
      }
    `,
  ];

  #isInHighlightedVerse = false;

  @property({ attribute: "highlight-verse-start", type: Number })
  highlightVerseStart?: number;

  @property({ attribute: "highlight-verse-end", type: Number })
  highlightVerseEnd?: number;

  #isVerseNumberHighlighted(verseNumber: number) {
    return (
      this.highlightVerseStart !== undefined &&
      this.highlightVerseEnd !== undefined &&
      verseNumber >= this.highlightVerseStart &&
      verseNumber <= this.highlightVerseEnd
    );
  }

  #getVerseNumberFromVerseId(verseId?: string) {
    if (!verseId) {
      return;
    }

    const parsedVerseNumber = Number(verseId.split(".").at(-1));
    return Number.isNaN(parsedVerseNumber) ? undefined : parsedVerseNumber;
  }

  #focusHighlightedVerse() {
    if (this.highlightVerseStart === undefined) {
      return;
    }

    requestAnimationFrame(() => {
      const target = this.shadowRoot?.querySelector(
        "[data-highlight-start]",
      ) as HTMLElement | null;
      if (!target) {
        return;
      }

      target.scrollIntoView?.({ block: "center" });
      target.focus({ preventScroll: true });
    });
  }

  protected override renderItemTag(
    item: BibleVerseContentItem,
  ): TemplateResult {
    if (
      item.type === "tag" &&
      typeof item.name === "string" &&
      ["char", "ref", "verse-span"].includes(item.name)
    ) {
      const wasInHighlightedVerse = this.#isInHighlightedVerse;
      const verseNumber = this.#getVerseNumberFromVerseId(item.attrs?.verseId);
      if (verseNumber !== undefined) {
        this.#isInHighlightedVerse =
          this.#isVerseNumberHighlighted(verseNumber);
      }

      try {
        return super.renderItemTag(item);
      } finally {
        this.#isInHighlightedVerse = wasInHighlightedVerse;
      }
    }

    return super.renderItemTag(item);
  }

  protected override renderItemText(
    item: BibleVerseContentItem,
  ): TemplateResult {
    const verseNumber = this.#getVerseNumberFromVerseId(item.attrs?.verseId);
    const isHighlighted =
      verseNumber === undefined
        ? this.#isInHighlightedVerse
        : this.#isVerseNumberHighlighted(verseNumber);

    if (!isHighlighted) {
      return super.renderItemText(item);
    }

    return html`<span class="highlighted-verse"
      >${super.renderItemText(item)}</span
    >`;
  }

  protected override renderVerseNumberText(
    options: RenderVerseNumberOptions,
  ): TemplateResult {
    const { attributes, items } = options;
    const { style: dynamicClassName, number, sid } = attributes ?? {};
    const verseNumber = number ? Number(number) : undefined;
    const isHighlighted =
      verseNumber !== undefined &&
      !Number.isNaN(verseNumber) &&
      this.#isVerseNumberHighlighted(verseNumber);

    if (
      !isHighlighted ||
      !dynamicClassName ||
      items.length !== 1 ||
      items[0].type !== "text"
    ) {
      return super.renderVerseNumberText(options);
    }

    const isHighlightStart = verseNumber === this.highlightVerseStart;
    const classes = {
      [dynamicClassName]: true,
      hidden: !this.displayVerseNumbers,
    };

    return html`<span
      class=${classMap(classes)}
      data-number=${ifDefined(number)}
      data-sid=${ifDefined(sid)}
      data-highlight-start=${ifDefined(isHighlightStart ? "" : undefined)}
      tabindex=${ifDefined(isHighlightStart ? "-1" : undefined)}
      >${items[0].text}</span
    >`;
  }

  override updated(changedProperties: PropertyValues<this>) {
    if (
      changedProperties.has("content") ||
      changedProperties.has("highlightVerseStart") ||
      changedProperties.has("highlightVerseEnd")
    ) {
      this.#focusHighlightedVerse();
    }
  }
}
