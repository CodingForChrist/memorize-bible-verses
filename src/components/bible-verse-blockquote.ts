import { LitElement, css, html, unsafeCSS, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { map } from "lit/directives/map.js";
import { classMap } from "lit/directives/class-map.js";
import { ifDefined } from "lit/directives/if-defined.js";

import scriptureStyles from "./scripture-styles.css?inline";

import { findBibleTranslationByAbbreviation } from "../data/bible-translation-model";
import { hyperlinkStyles } from "./shared-styles";

import type {
  BibleVerse,
  BibleVerseContentItem,
} from "../schemas/bible-verse-schema";

const { id: bibleIdNKJV } = findBibleTranslationByAbbreviation("NKJV");

export type RenderVerseNumberOptions = {
  type: BibleVerseContentItem["type"];
  items: BibleVerseContentItem[];
  attributes: BibleVerseContentItem["attrs"];
};

@customElement("bible-verse-blockquote")
export class BibleVerseBlockquote extends LitElement {
  static styles = [
    hyperlinkStyles,
    unsafeCSS(scriptureStyles),
    css`
      :host {
        display: block;
      }
      blockquote {
        margin: 0;
      }
      .scripture-styles p {
        text-wrap: pretty;
      }
      .scripture-styles p.p {
        text-indent: 0;
      }
      .scripture-styles .q,
      .scripture-styles .q1,
      .scripture-styles .qm,
      .scripture-styles .qm1 {
        margin-inline-start: 0;
      }
      .scripture-styles .q2,
      .scripture-styles .qm2 {
        margin-inline-start: 0.5em;
      }
      .scripture-styles .q3,
      .scripture-styles .qm3 {
        margin-inline-start: 1em;
      }
      .scripture-styles .q4 {
        margin-inline-start: 1.5em;
      }
      .citation {
        font-size: 0.75rem;
        margin-top: 3rem;
        margin-bottom: 0;
      }
      @keyframes fade-in {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
      .fade-in {
        animation: fade-in 1000ms ease-in-out both;
      }
      @media (prefers-reduced-motion: reduce) {
        .fade-in {
          animation: none;
        }
      }
    `,
  ];

  #hasRenderedContent = false;
  #skipFadeIn = false;

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property({ type: Array })
  content?: BibleVerse["content"];

  @property({
    attribute: "display-verse-numbers",
    reflect: true,
    type: Boolean,
  })
  displayVerseNumbers: boolean = false;

  @property({
    attribute: "include-chapter-labels",
    reflect: true,
    type: Boolean,
  })
  includeChapterLabels: boolean = false;

  @property({ attribute: "citation-text", reflect: true })
  citationText?: string;

  @property({ attribute: "citation-link", reflect: true })
  citationLink?: string;

  #trimContent(content: BibleVerse["content"]) {
    // prevent blank line from rendering at the beginning of the verse
    // ex: { name: "para", type: "tag", attrs: { style: "b" }, items: [] }
    if (content[0]?.name === "para" && content[0].items?.length === 0) {
      // remove first item from the array
      const [, ...newContent] = content;
      return newContent;
    }
    return content;
  }

  #renderCitation() {
    if (!this.citationText) {
      return;
    }

    if (this.citationLink) {
      return html`
        <p class="citation">
          ${this.citationText}
          <a
            href="${this.citationLink}"
            target="_blank"
            rel="noopener noreferrer"
            >${this.citationLink}</a
          >
        </p>
      `;
    }

    return html`<p class="citation">${this.citationText}</p>`;
  }

  protected renderItemTag({
    type,
    name,
    attrs,
    items,
  }: BibleVerseContentItem): TemplateResult {
    if (type === "tag" && name === "optbreak") {
      return html`<wbr />`;
    }

    if (type !== "tag" || !items || !attrs) {
      throw new Error('unexpected data for item type "tag"');
    }

    const { style: className = "" } = attrs;

    if (name === "para") {
      const shouldHideParagraph =
        className === "cl" && !this.includeChapterLabels;
      const classes = shouldHideParagraph ? `${className} hidden` : className;

      return html`<p class=${classes}>${this.renderItems(items)}</p>`;
    }

    if (
      typeof name === "string" &&
      ["char", "ref", "verse-span"].includes(name)
    ) {
      return html`<span class=${className}>${this.renderItems(items)}</span>`;
    }

    if (name === "verse") {
      return this.renderVerseNumberText({ type, items, attributes: attrs });
    }

    throw new Error(`Unexpected item type name: ${name}`);
  }

  protected renderItems(items: BibleVerseContentItem[]): TemplateResult[] {
    return items.map((item) => {
      if (item.type === "tag") {
        return this.renderItemTag(item);
      }
      if (item.type === "text") {
        return this.renderItemText(item);
      }
      throw new Error("Unexpected item type");
    });
  }

  protected renderItemText({
    type,
    text,
  }: BibleVerseContentItem): TemplateResult {
    if (type !== "text") {
      throw new Error('unexpected data for item type "text"');
    }

    if (this.bibleId === bibleIdNKJV && !text?.endsWith(" ")) {
      const whitespace = " ";
      return html`<span>${text}${whitespace}</span>`;
    }

    return html`<span>${text}</span>`;
  }

  protected renderVerseNumberText({
    type,
    items,
    attributes,
  }: RenderVerseNumberOptions): TemplateResult {
    if (type !== "tag" || !attributes?.style) {
      throw new Error('unexpected data for item type "tag"');
    }
    const { style: dynamicClassName, number, sid } = attributes;

    const classes = {
      [dynamicClassName]: true,
      hidden: !this.displayVerseNumbers,
    };

    if (items.length === 1 && items[0].type === "text") {
      return html`<span
        class=${classMap(classes)}
        data-number=${ifDefined(number)}
        data-sid=${ifDefined(sid)}
        >${items[0].text}</span
      >`;
    }

    throw new Error("Unexpected format for items array for verse numbers");
  }

  render() {
    if (!this.content) {
      return;
    }

    const trimmedContent = this.#trimContent(this.content);

    return html`
      <div class=${classMap({ "fade-in": !this.#skipFadeIn })}>
        <blockquote class="scripture-styles">
          ${map(trimmedContent, (itemTag) => this.renderItemTag(itemTag))}
        </blockquote>
        <slot></slot>
        ${this.#renderCitation()}
      </div>
    `;
  }

  willUpdate() {
    if (this.#hasRenderedContent || !this.content) {
      return;
    }

    this.#hasRenderedContent = true;
    this.#skipFadeIn = "viewTransition" in document.documentElement.dataset;
  }
}
