import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { map } from "lit/directives/map.js";
import { classMap } from "lit/directives/class-map.js";

import "../../components/collapsible-content";
import type { CollapsibleContent } from "../../components/collapsible-content";
import { breakpointsREM, buttonStyles } from "../../components/shared-styles";
import { getStateFromURL } from "../../services/router";

type VerseOption = {
  verseReference: string;
  verseLabel?: string;
};

type AccordionSection = {
  heading: string;
  verses: VerseOption[];
};

const accordionSections: AccordionSection[] = [
  {
    heading: "All have sinned",
    verses: [
      { verseReference: "Romans 3:23" },
      { verseReference: "Romans 6:23" },
      {
        verseReference: "Ecclesiastes 7:20",
        verseLabel: "Eccles. 7:20",
      },
      { verseReference: "Isaiah 53:6" },
    ],
  },
  {
    heading: "Jesus paid for our sins",
    verses: [
      { verseReference: "Romans 5:8" },
      {
        verseReference: "2 Corinthians 5:21",
        verseLabel: "2 Cor. 5:21",
      },
      { verseReference: "1 Peter 3:18" },
      { verseReference: "Romans 5:19" },
    ],
  },
  {
    heading: "Believe in Jesus and be saved",
    verses: [
      { verseReference: "Ephesians 2:8-9" },
      { verseReference: "John 3:16-17" },
      { verseReference: "John 14:6" },
      { verseReference: "Romans 10:9" },
    ],
  },
];

@customElement("accordion-gospel-verses")
export class AccordionGospelVerses extends LitElement {
  static styles = [
    buttonStyles,
    css`
      :host {
        display: block;
      }
      button.secondary {
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
      .verse-container {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
        font-size: 80%;

        @media (min-width: ${breakpointsREM.small}rem) {
          font-size: 90%;
        }
        @media (min-width: ${breakpointsREM.medium}rem) {
          font-size: 100%;
        }
        @media (min-width: ${breakpointsREM.extraLarge}rem) {
          grid-template-columns: repeat(4, 1fr);
        }
      }
      .verse-container button.secondary:active,
      .verse-container button.secondary.active {
        --secondary-color: var(--color-primary-mint-cream);
        --secondary-background-color: var(--color-primary-bright-pink);
        --secondary-border-color: var(--color-primary-bright-pink);
        --secondary-color-hover: var(--color-primary-mint-cream);
        --secondary-background-color-hover: var(
          --color-primary-bright-pink-darker-one
        );
      }
      collapsible-content:first-of-type {
        --border-top-right-radius: 1.5rem;
        --border-top-left-radius: 1.5rem;
        --border-bottom-right-radius: 0;
        --border-bottom-left-radius: 0;
      }
      collapsible-content:not(:first-of-type) {
        --border-top-right-radius: 0;
        --border-top-left-radius: 0;
        --border-bottom-right-radius: 0;
        --border-bottom-left-radius: 0;
        border-top: 0;
      }
      collapsible-content:last-of-type {
        --border-top-right-radius: 0;
        --border-top-left-radius: 0;
        --border-bottom-right-radius: 1.5rem;
        --border-bottom-left-radius: 1.5rem;
        margin-bottom: 2rem;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true })
  hidden = false;

  @state()
  selectedVerseReference =
    this.#verseReferenceFromQueryString ??
    accordionSections[0].verses[0].verseReference;

  @state()
  expandedSectionIndex?: number = this.#findSectionIndexForVerse(
    this.selectedVerseReference,
  );

  get #verseReferenceFromQueryString() {
    const verseReference = getStateFromURL()?.verse;
    const allVerses = accordionSections.flatMap((section) =>
      section.verses.map((entry) => entry.verseReference),
    );

    if (verseReference && allVerses.includes(verseReference)) {
      return verseReference;
    }
  }

  #findSectionIndexForVerse(targetReference: string) {
    const index = accordionSections.findIndex(({ verses }) =>
      verses.some(({ verseReference }) => verseReference === targetReference),
    );
    return index === -1 ? undefined : index;
  }

  #handleSectionToggle(
    index: number,
    event: CustomEvent<{ expanded: boolean }>,
  ) {
    if (!event.detail.expanded) {
      if (this.expandedSectionIndex === index) {
        this.expandedSectionIndex = undefined;
      }
      return;
    }

    this.expandedSectionIndex = index;
    const firstVerseReference =
      accordionSections[index].verses[0].verseReference;
    if (this.selectedVerseReference === firstVerseReference) {
      this.dispatchEvent(
        new CustomEvent("section-open", { bubbles: true, composed: true }),
      );
      return;
    }

    this.selectedVerseReference = firstVerseReference;
    this.#sendSelectedVerseReferenceChangeEvent();
  }

  #handleVerseButtonClick(event: Event, sectionIndex: number) {
    const selectedButtonElement = event.target as HTMLButtonElement;
    const verseReference = selectedButtonElement.dataset.verseReference;

    if (!verseReference) {
      return;
    }

    this.selectedVerseReference = verseReference;
    this.expandedSectionIndex = sectionIndex;
    this.#sendSelectedVerseReferenceChangeEvent();
  }

  #sendSelectedVerseReferenceChangeEvent() {
    if (!this.selectedVerseReference) {
      throw new Error("Failed to send event because no verse is selected");
    }

    const eventUpdateSelectedVerseReference = new CustomEvent<{
      verseReference: string;
    }>("change", {
      detail: { verseReference: this.selectedVerseReference },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(eventUpdateSelectedVerseReference);
  }

  #renderButtonGroup(verses: VerseOption[], sectionIndex: number) {
    return html`
      <div class="verse-container">
        ${map(verses, ({ verseReference, verseLabel = verseReference }) => {
          const classes = {
            active: this.selectedVerseReference === verseReference,
            secondary: true,
          };
          return html`
            <button
              type="button"
              class=${classMap(classes)}
              @click=${(event: Event) =>
                this.#handleVerseButtonClick(event, sectionIndex)}
              data-verse-reference=${verseReference}
            >
              ${verseLabel}
            </button>
          `;
        })}
      </div>
    `;
  }

  render() {
    if (this.hidden) {
      return;
    }
    return html`
      ${map(
        accordionSections,
        ({ heading, verses }, index) => html`
          <collapsible-content
            heading=${heading}
            ?expanded=${this.expandedSectionIndex === index}
            @expanded-change=${(event: CustomEvent<{ expanded: boolean }>) =>
              this.#handleSectionToggle(index, event)}
          >
            ${this.#renderButtonGroup(verses, index)}
          </collapsible-content>
        `,
      )}
    `;
  }

  async waitForAccordionUpdate() {
    await this.updateComplete;
    const sections = this.shadowRoot?.querySelectorAll<CollapsibleContent>(
      "collapsible-content",
    );
    if (sections) {
      await Promise.all(
        Array.from(sections, (section) => section.updateComplete),
      );
    }
  }

  firstUpdated() {
    this.#sendSelectedVerseReferenceChangeEvent();
  }
}
