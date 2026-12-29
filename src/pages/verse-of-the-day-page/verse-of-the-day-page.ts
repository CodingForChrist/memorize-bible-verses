import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { when } from "lit/directives/when.js";

import { BasePage } from "../base-page-mixin";
import { PAGE_NAME } from "../../constants";
import {
  formControlStyles,
  buttonStyles,
} from "../../components/shared-styles";
import {
  formatDate,
  parseDate,
  addDays,
  subtractDays,
} from "./date-time-utility";
import type { BibleVerse } from "../../schemas/bible-verse-schema";

import "./bible-verse-of-the-day-fetch-result";
import "./verse-list-fetch-result";
import "../verse-text-page-template";
import "../../components/bible-translation-drop-down-list";
import "../../components/modal-dialog";

const MIN_VERSE_DATE = "2025-01-01";
const MAX_VERSE_DATE = "2026-12-31";

@customElement("verse-of-the-day-page")
export class VerseOfTheDayPage extends BasePage(LitElement) {
  static defaultPageTitle = "Verse of the Day";

  static styles = [
    formControlStyles,
    buttonStyles,
    css`
      bible-verse-of-the-day-fetch-result {
        margin-top: 2rem;
      }
      .date-picker-container {
        display: flex;
        justify-content: space-between;
        align-items: stretch;
        max-width: 20rem;
        margin: 0 auto 2rem;
      }
      .date-picker-container.has-today-button {
        margin-bottom: 0.75rem;
      }
      .today-button-container {
        text-align: center;
        margin-bottom: 1.5rem;
      }
      .today-button {
        background: none;
        border: 0;
        padding: 0.25rem 0.75rem;
        font-family: var(--font-body);
        font-size: 0.9rem;
        color: var(--color-primary-prussian-blue);
        text-decoration: underline;
        text-underline-offset: 0.2em;
        cursor: pointer;
        border-radius: 0.5rem;
      }
      @media (hover: hover) {
        .today-button:hover {
          color: var(--color-secondary-cerulean);
        }
      }
      .today-button:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-bright-pink-rgb), 0.4);
      }
      button.svg-icon-container {
        --svg-icon-container-focus-box-shadow: 0 0 0 0.2rem
          rgba(var(--color-primary-bright-pink-rgb), 0.45);
        padding: 0.5rem;
        margin: 0 0.5rem;
        border-radius: 999px;
      }
      button.svg-icon-container:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
      button.svg-icon-container svg {
        width: 1.5rem;
        height: 1.5rem;
      }
      @media (hover: hover) {
        button.svg-icon-container:hover:not(:disabled) svg {
          stroke-width: 2;
        }
      }
      button.svg-icon-container:focus-visible svg {
        stroke-width: 2;
      }
      .verse-list-container {
        margin-top: 4rem;
        text-align: center;
        font-size: 0.875rem;
      }
      .verse-list-container button.secondary {
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
      }
    `,
  ];

  @property({ attribute: "bible-id", reflect: true })
  bibleId?: string;

  @property({ type: Object })
  dateForVerseOfTheDay: Date = new Date();

  @state()
  isDialogOpen: boolean = false;

  @state()
  isForwardButtonHighlighted: boolean = false;

  @state()
  loadedVerseReference?: string;

  pageTitle = VerseOfTheDayPage.defaultPageTitle;

  #renderModalDialogContent(selectedYear: string, dateShortFormat: string) {
    if (!this.isDialogOpen) {
      return;
    }
    return html`
      <span slot="heading">${selectedYear} Verse List</span>
      <div slot="body">
        <verse-list-fetch-result
          year=${selectedYear}
          selected-date=${dateShortFormat}
          @change=${this.#handleVerseListChangeEvent}
        ></verse-list-fetch-result>
      </div>
    `;
  }

  get #chevronLeftIcon() {
    // chevron-left from https://heroicons.com/
    return html`
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M15.75 19.5 8.25 12l7.5-7.5"
        />
      </svg>
    `;
  }

  get #chevronRightIcon() {
    // chevron-right from https://heroicons.com/
    return html`
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="m8.25 4.5 7.5 7.5-7.5 7.5"
        />
      </svg>
    `;
  }

  #setDate(nextDate: Date) {
    const currentShortDate = formatDate(
      this.dateForVerseOfTheDay,
      "YYYY-MM-DD",
    );
    const nextShortDate = formatDate(nextDate, "YYYY-MM-DD");
    if (
      nextShortDate === currentShortDate ||
      nextShortDate < MIN_VERSE_DATE ||
      nextShortDate > MAX_VERSE_DATE
    ) {
      return;
    }

    this.dateForVerseOfTheDay = nextDate;
    this.isForwardButtonHighlighted = false;
    this.loadedVerseReference = undefined;
  }

  #handleDateInputChange(event: Event) {
    const value = (event.currentTarget as HTMLInputElement).value;

    if (value) {
      this.#setDate(parseDate(value, "YYYY-MM-DD"));
    }
  }

  #handlePreviousDay() {
    this.#setDate(subtractDays(this.dateForVerseOfTheDay, 1));
  }

  #handleNextDay() {
    this.#setDate(addDays(this.dateForVerseOfTheDay, 1));
  }

  #handleTodayClick() {
    this.#setDate(new Date());
  }

  #handleButtonClickToShowDialog() {
    this.isDialogOpen = true;
  }

  #handleVerseUpdated(event: CustomEventInit<{ bibleVerse: BibleVerse }>) {
    this.isForwardButtonHighlighted = true;
    this.loadedVerseReference = event.detail?.bibleVerse.reference;
  }

  #handleVerseListChangeEvent(event: CustomEventInit<{ date: string }>) {
    const dateAsString = event.detail?.date;

    if (!dateAsString) {
      return;
    }

    this.#setDate(parseDate(dateAsString, "YYYY-MM-DD"));
    this.isDialogOpen = false;
  }

  #handleBackButtonClick() {
    this.navigateToPage({ nextPage: PAGE_NAME.SEARCH_OPTIONS_PAGE });
  }

  #handleForwardButtonClick() {
    this.navigateToPage({
      nextPage: PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
      previousPage: PAGE_NAME.VERSE_OF_THE_DAY_PAGE,
    });
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (
      changedProperties.has("bibleId") &&
      changedProperties.get("bibleId") !== undefined
    ) {
      this.isForwardButtonHighlighted = false;
      this.loadedVerseReference = undefined;
    }

    if (changedProperties.has("loadedVerseReference")) {
      this.pageTitle = this.loadedVerseReference
        ? `${this.loadedVerseReference} - ${VerseOfTheDayPage.defaultPageTitle}`
        : VerseOfTheDayPage.defaultPageTitle;
    }
  }

  render() {
    const selectedYear = this.dateForVerseOfTheDay.getFullYear().toString();
    const dateShortFormat = formatDate(this.dateForVerseOfTheDay, "YYYY-MM-DD");
    const todayShortFormat = formatDate(new Date(), "YYYY-MM-DD");
    const canJumpToToday =
      dateShortFormat !== todayShortFormat &&
      todayShortFormat >= MIN_VERSE_DATE &&
      todayShortFormat <= MAX_VERSE_DATE;
    const isAtMinDate = dateShortFormat <= MIN_VERSE_DATE;
    const isAtMaxDate = dateShortFormat >= MAX_VERSE_DATE;
    const dateLongFormat = formatDate(
      this.dateForVerseOfTheDay,
      "dddd, MMMM D, YYYY",
    );

    return html`
      <verse-text-page-template
        ?highlight-forward-button=${this.isForwardButtonHighlighted}
        ?disable-forward-button=${!this.isForwardButtonHighlighted}
        @page-navigation-back-button-click=${this.#handleBackButtonClick}
        @page-navigation-forward-button-click=${this.#handleForwardButtonClick}
      >
        <span slot="page-heading">Verse of the Day</span>

        <p slot="page-description">
          Practice memorizing the verse of the day for
          <span id="page-heading-date">${dateLongFormat}</span>.
        </p>
        <p slot="page-description">When you have it memorized, go to Step 2.</p>

        <div slot="page-content">
          <div
            class=${
              canJumpToToday
                ? "date-picker-container has-today-button"
                : "date-picker-container"
            }
          >
            <button
              type="button"
              aria-label="show verse for previous day"
              class="svg-icon-container"
              ?disabled=${isAtMinDate}
              @click=${this.#handlePreviousDay}
            >
              ${this.#chevronLeftIcon}
            </button>
            <input
              type="date"
              id="date-picker-for-verse-of-the-day"
              aria-label="Date for Verse of the Day"
              min=${MIN_VERSE_DATE}
              max=${MAX_VERSE_DATE}
              .value=${dateShortFormat}
              @input=${this.#handleDateInputChange}
            />
            <button
              type="button"
              aria-label="show verse for next day"
              class="svg-icon-container"
              ?disabled=${isAtMaxDate}
              @click=${this.#handleNextDay}
            >
              ${this.#chevronRightIcon}
            </button>
          </div>
          ${when(
            canJumpToToday,
            () => html`
              <div class="today-button-container">
                <button
                  type="button"
                  class="today-button"
                  @click=${this.#handleTodayClick}
                >
                  Today
                </button>
              </div>
            `,
          )}
          <bible-translation-drop-down-list></bible-translation-drop-down-list>

          <bible-verse-of-the-day-fetch-result
            date=${dateShortFormat}
            bible-id=${ifDefined(this.bibleId)}
            @update-bible-verse=${this.#handleVerseUpdated}
          >
          </bible-verse-of-the-day-fetch-result>

          <modal-dialog
            ?open=${this.isDialogOpen}
            @close=${() => {
              this.isDialogOpen = false;
            }}
          >
            ${this.#renderModalDialogContent(selectedYear, dateShortFormat)}
          </modal-dialog>

          <div class="verse-list-container">
            <button
              type="button"
              class="secondary"
              @click=${this.#handleButtonClickToShowDialog}
            >
              Verse List for ${selectedYear}
            </button>
          </div>
        </div>

        <span slot="page-navigation-back-button">&lt; Back</span>
        <span slot="page-navigation-forward-button">Step 2 &gt;</span>
      </verse-text-page-template>
    `;
  }
}
