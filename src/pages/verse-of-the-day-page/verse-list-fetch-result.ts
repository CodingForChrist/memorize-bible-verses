import { LitElement, css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { classMap } from "lit/directives/class-map.js";
import { when } from "lit/directives/when.js";
import { Task, TaskStatus } from "@lit/task";

import { fetchVerseOfTheDayVerseListWithCache } from "../../services/api";
import { parseDate, getMonthName } from "./date-time-utility";
import {
  buttonStyles,
  breakpointsREM,
  formControlStyles,
} from "../../components/shared-styles";

import "../../components/alert-message";
import "../../components/loading-spinner";

type VerseOfTheDayVerse = {
  date: string;
  formattedDate: string;
  verse: string;
};

@customElement("verse-list-fetch-result")
export class VerseListFetchResult extends LitElement {
  static styles = [
    formControlStyles,
    buttonStyles,
    css`
      :host {
        display: block;
      }
      .filter-container {
        position: sticky;
        top: -1rem;
        z-index: 1;
        margin: -1rem 0 0.5rem;
        padding: 1rem 0 0.75rem;
        background-color: var(--color-primary-mint-cream);
      }
      .filter-summary {
        margin: 0.5rem 0 0;
        font-size: 0.875rem;
        color: var(--color-gray);
        text-align: center;
      }
      .empty-state {
        margin: 2rem 0;
        text-align: center;
        color: var(--color-gray);
      }
      h2 {
        padding: 2rem 0;
        margin: 2rem 0;
        font-size: 2rem;
        font-weight: 400;
        border-top: 1px solid var(--color-light-gray);
        border-bottom: 1px solid var(--color-light-gray);
        text-align: center;
      }
      h2:first-of-type {
        margin-top: 0.5rem;
      }
      .grid-container {
        display: grid;
        grid-template-columns: 1fr 2fr;
        gap: 1rem 0.5rem;
        align-items: center;

        @media (min-width: ${breakpointsREM.large}rem) {
          grid-template-columns: 1fr 3fr;
        }
      }
      button.secondary {
        --secondary-box-shadow-color-rgb: var(--color-primary-bright-pink-rgb);
        scroll-margin-top: 5rem;
      }
      button.secondary.active {
        --secondary-color: var(--color-primary-mint-cream);
        --secondary-background-color: var(--color-primary-bright-pink);
        --secondary-border-color: var(--color-primary-bright-pink);
        --secondary-color-hover: var(--color-primary-mint-cream);
        --secondary-background-color-hover: var(
          --color-primary-bright-pink-darker-one
        );
        --secondary-border-color-hover: var(
          --color-primary-bright-pink-darker-one
        );
      }
      .retry-button {
        display: block;
        margin-top: 0.75rem;
      }
    `,
  ];

  #hasScrolledToSelected = false;

  #verseListTask = new Task(this, {
    task: async ([year], { signal }) => {
      const verseListData = await fetchVerseOfTheDayVerseListWithCache({
        year,
      });
      if (signal.aborted || !this.isConnected) {
        return;
      }
      return verseListData;
    },
    args: () => [this.year],
  });

  @property({ reflect: true })
  year: string = new Date().getFullYear().toString();

  @property({ attribute: "selected-date", reflect: true })
  selectedDate?: string;

  @state()
  filterQuery = "";

  #abbreviatedDate(dateAsString: string) {
    const date = parseDate(dateAsString, "YYYY-MM-DD");
    const options: Intl.DateTimeFormatOptions = {
      month: "short",
      day: "2-digit",
      weekday: "short",
    };

    return date.toLocaleDateString("en-US", options);
  }

  #filterVerses(verseList: VerseOfTheDayVerse[], normalizedQuery: string) {
    if (!normalizedQuery) {
      return verseList;
    }

    return verseList.filter((entry) => {
      return (
        entry.verse.toLowerCase().includes(normalizedQuery) ||
        entry.formattedDate.toLowerCase().includes(normalizedQuery) ||
        entry.date.includes(normalizedQuery)
      );
    });
  }

  #groupByMonth(verseList: VerseOfTheDayVerse[]) {
    const monthMap: Record<string, VerseOfTheDayVerse[]> = {};

    for (const verseOfTheDayEntry of verseList) {
      const date = parseDate(verseOfTheDayEntry.date, "YYYY-MM-DD");
      const monthName = getMonthName(date);
      if (Array.isArray(monthMap[monthName])) {
        monthMap[monthName].push(verseOfTheDayEntry);
      } else {
        monthMap[monthName] = [verseOfTheDayEntry];
      }
    }
    return Object.entries(monthMap);
  }

  #handleFilterInput(event: Event) {
    if (!(event.currentTarget instanceof HTMLInputElement)) {
      return;
    }
    this.filterQuery = event.currentTarget.value;
  }

  #handleClick(event: Event) {
    if (!(event.currentTarget instanceof HTMLButtonElement)) {
      return;
    }
    const date = event.currentTarget.dataset.date;
    if (!date) {
      throw new Error("verse of the day button missing date");
    }
    const changeEvent = new CustomEvent<{
      date: string;
    }>("change", {
      detail: { date },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(changeEvent);
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (changedProperties.has("year")) {
      this.filterQuery = "";
    }
  }

  render() {
    return this.#verseListTask.render({
      pending: () =>
        html`<loading-spinner label="Loading verse list…"></loading-spinner>`,
      complete: (verseListData) => {
        if (!verseListData) {
          return;
        }
        const trimmedQuery = this.filterQuery.trim();
        const normalizedQuery = trimmedQuery.toLowerCase();
        const filteredVerses = this.#filterVerses(
          verseListData,
          normalizedQuery,
        );

        return html`
          <div class="filter-container">
            <input
              type="search"
              id="verse-list-filter"
              placeholder="Filter by verse or date…"
              aria-label="Filter verse list"
              .value=${this.filterQuery}
              @input=${this.#handleFilterInput}
            />
            ${when(
              normalizedQuery,
              () => html`
                <p class="filter-summary" role="status" aria-live="polite">
                  ${filteredVerses.length}
                  ${filteredVerses.length === 1 ? "verse" : "verses"} found
                </p>
              `,
            )}
          </div>
          ${when(
            filteredVerses.length > 0,
            () =>
              this.#groupByMonth(filteredVerses).map(
                ([monthName, verseSet]) => html`
                  <h2>${monthName}</h2>
                  <div class="grid-container">
                    ${verseSet.map(({ verse, date }) => {
                      const isSelected = date === this.selectedDate;
                      return html`
                        <span>${this.#abbreviatedDate(date)}</span>
                        <button
                          type="button"
                          class=${classMap({
                            secondary: true,
                            active: isSelected,
                          })}
                          aria-current=${ifDefined(
                            isSelected ? "date" : undefined,
                          )}
                          @click=${this.#handleClick}
                          data-date=${date}
                        >
                          ${verse}
                        </button>
                      `;
                    })}
                  </div>
                `,
              ),
            () => html`
              <p class="empty-state">No verses match "${trimmedQuery}".</p>
            `,
          )}
        `;
      },
      error: (error) => {
        const errorMessage =
          error instanceof Error ? error.message : "Internal Server Error";
        return html`
          <alert-message type="danger">
            <p><strong>Failed to load verse list</strong></p>
            <p>${errorMessage}</p>
            <button
              type="button"
              class="secondary retry-button"
              @click=${() => this.#verseListTask.run()}
            >
              Try again
            </button>
          </alert-message>
        `;
      },
    });
  }

  updated() {
    if (this.#verseListTask.status === TaskStatus.PENDING) {
      this.setAttribute("aria-busy", "true");
      this.#hasScrolledToSelected = false;
      return;
    }
    this.removeAttribute("aria-busy");

    if (
      this.#verseListTask.status !== TaskStatus.COMPLETE ||
      this.#hasScrolledToSelected ||
      !this.selectedDate
    ) {
      return;
    }

    const selectedButton = this.shadowRoot?.querySelector<HTMLButtonElement>(
      'button[aria-current="date"]',
    );
    if (!selectedButton) {
      return;
    }

    this.#hasScrolledToSelected = true;
    selectedButton.scrollIntoView({ block: "center" });
  }
}
