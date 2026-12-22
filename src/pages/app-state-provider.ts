import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { choose } from "lit/directives/choose.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { CUSTOM_EVENT, PAGE_NAME, type PageName } from "../constants";
import { setBibleTranslationInLocalStorage } from "../services/local-storage";
import { fetchHealthCheck } from "../services/api";
import { logger } from "../services/logger";

import {
  getStateFromURL,
  setStateInURL,
  deleteUnknownParametersInURL,
} from "../services/router";

import "./instructions-page/instructions-page";
import "./search-options-page/search-options-page";
import "./advanced-search-page/advanced-search-page";
import "./psalm-23-page/psalm-23-page";
import "./verses-for-awana-page/verses-for-awana-page";
import "./verse-of-the-day-page/verse-of-the-day-page";
import "./share-the-gospel-page/share-the-gospel-page";
import "./speak-verse-from-memory-page/speak-verse-from-memory-page";
import "./score-page/score-page";

import type { BibleTranslation } from "../schemas/bible-translation-schema";
import type { BibleVerse } from "../schemas/bible-verse-schema";

type PageNavigation = {
  nextPage: PageName;
  previousPage?: PageName;
};

@customElement("app-state-provider")
export class AppStateProvider extends LitElement {
  static styles = css`
    *,
    ::before,
    ::after {
      box-sizing: border-box;
    }
  `;

  #activeViewTransition?: ViewTransition;

  @state()
  selectedBibleTranslation?: BibleTranslation;

  @state()
  selectedBibleVerse?: BibleVerse;

  @state()
  recitedBibleVerse?: string;

  @state()
  currentPage: PageName = this.#getPageNameFromURLWithFallback();

  // previousPage is used to keep track of the search page used
  // so the back button will return to it
  @state()
  previousPage?: PageName;

  constructor() {
    super();

    history.scrollRestoration = "manual";
    deleteUnknownParametersInURL();

    addEventListener("popstate", () => {
      const nextPage = this.#getPageNameFromURLWithFallback();
      this.#goto({ nextPage });
    });

    this.addEventListener(
      CUSTOM_EVENT.NAVIGATE_TO_PAGE,
      async (event: CustomEventInit<{ pageNavigation: PageNavigation }>) => {
        const pageNavigation = event.detail?.pageNavigation;
        if (!pageNavigation) {
          return;
        }

        await this.#viewTransitionForPageNavigation(pageNavigation);
        logger.info({
          message: `${CUSTOM_EVENT.NAVIGATE_TO_PAGE} event`,
          payload: pageNavigation,
        });
      },
    );

    this.addEventListener(
      CUSTOM_EVENT.UPDATE_BIBLE_TRANSLATION,
      (event: CustomEventInit<{ bibleTranslation: BibleTranslation }>) => {
        const bibleTranslation = event.detail?.bibleTranslation;
        if (!bibleTranslation) {
          return;
        }
        this.selectedBibleTranslation = bibleTranslation;
        const { id, abbreviation } = bibleTranslation;
        setStateInURL({
          pageName: this.currentPage,
          translation: abbreviation,
          verse: this.selectedBibleVerse?.reference ?? getStateFromURL()?.verse,
          shouldUpdateBrowserHistory: false,
        });
        setBibleTranslationInLocalStorage({
          id,
          abbreviation,
        });
        logger.info({
          message: `${CUSTOM_EVENT.UPDATE_BIBLE_TRANSLATION} event`,
          payload: {
            id,
            abbreviation,
          },
        });
      },
    );

    this.addEventListener(
      CUSTOM_EVENT.UPDATE_BIBLE_VERSE,
      (event: CustomEventInit<{ bibleVerse: BibleVerse }>) => {
        const bibleVerse = event.detail?.bibleVerse;
        if (!bibleVerse) {
          return;
        }

        this.selectedBibleVerse = bibleVerse;
        this.recitedBibleVerse = undefined;
        setStateInURL({
          pageName: this.currentPage,
          verse: bibleVerse.reference,
          shouldUpdateBrowserHistory: false,
        });
        logger.info({
          message: `${CUSTOM_EVENT.UPDATE_BIBLE_VERSE} event`,
          payload: {
            verse: bibleVerse.reference,
            bibleId: bibleVerse.bibleId,
          },
        });
      },
    );

    this.addEventListener(
      CUSTOM_EVENT.UPDATE_RECITED_BIBLE_VERSE,
      (event: CustomEventInit<{ recitedBibleVerse: string }>) => {
        const recitedBibleVerse = event.detail?.recitedBibleVerse;
        if (!recitedBibleVerse) {
          return;
        }

        this.recitedBibleVerse = recitedBibleVerse;
        logger.info({
          message: `${CUSTOM_EVENT.UPDATE_RECITED_BIBLE_VERSE} event`,
          payload: {
            recitedBibleVerse,
          },
        });
      },
    );
  }

  #getPageNameFromURLWithFallback() {
    const pageNameFromURL = getStateFromURL()?.pageName;
    if (pageNameFromURL) {
      return pageNameFromURL;
    }

    const fallbackPageName = PAGE_NAME.INSTRUCTIONS_PAGE;
    setStateInURL({
      pageName: fallbackPageName,
      shouldUpdateBrowserHistory: false,
    });

    return fallbackPageName;
  }

  async #viewTransitionForPageNavigation(pageNavigation: PageNavigation) {
    setStateInURL({
      pageName: pageNavigation.nextPage,
      shouldUpdateBrowserHistory: true,
    });

    // fallback for browsers that don't support the View Transition API
    if (!document.startViewTransition) {
      this.#goto(pageNavigation);
      window.scrollTo(0, 0);
      return;
    }

    // View Transition API
    const transition = document.startViewTransition(() => {
      this.#goto(pageNavigation);
    });
    this.#activeViewTransition = transition;
    document.documentElement.dataset.viewTransition = "";

    try {
      await transition.ready;
      // scroll to the top of the page
      window.scrollTo({ top: 0, behavior: "instant" });
      await transition.finished;
    } catch (error) {
      logger.error({
        message: `Transition API promise rejected`,
        payload: {
          errorMessage: error,
        },
      });
    } finally {
      if (this.#activeViewTransition === transition) {
        this.#activeViewTransition = undefined;
        delete document.documentElement.dataset.viewTransition;
      }
    }
  }

  #goto({ nextPage, previousPage }: PageNavigation) {
    this.currentPage = nextPage;
    if (previousPage) this.previousPage = previousPage;
  }

  render() {
    return choose(
      this.currentPage,
      [
        [
          PAGE_NAME.INSTRUCTIONS_PAGE,
          () => html`<instructions-page></instructions-page>`,
        ],
        [
          PAGE_NAME.SEARCH_OPTIONS_PAGE,
          () => html`<search-options-page></search-options-page>`,
        ],
        [
          PAGE_NAME.VERSE_OF_THE_DAY_PAGE,
          () => html`
            <verse-of-the-day-page
              bible-id=${ifDefined(this.selectedBibleTranslation?.id)}
            ></verse-of-the-day-page>
          `,
        ],
        [
          PAGE_NAME.SHARE_THE_GOSPEL_PAGE,
          () => html`
            <share-the-gospel-page
              bible-id=${ifDefined(this.selectedBibleTranslation?.id)}
            ></share-the-gospel-page>
          `,
        ],
        [
          PAGE_NAME.PSALM_23_PAGE,
          () => html`
            <psalm-23-page
              bible-id=${ifDefined(this.selectedBibleTranslation?.id)}
            ></psalm-23-page>
          `,
        ],
        [
          PAGE_NAME.VERSES_FOR_AWANA_PAGE,
          () => html`
            <verses-for-awana-page
              bible-id=${ifDefined(this.selectedBibleTranslation?.id)}
            ></verses-for-awana-page>
          `,
        ],
        [
          PAGE_NAME.ADVANCED_SEARCH_PAGE,
          () => html`
            <advanced-search-page
              bible-id=${ifDefined(this.selectedBibleTranslation?.id)}
            ></advanced-search-page>
          `,
        ],
        [
          PAGE_NAME.SPEAK_VERSE_FROM_MEMORY_PAGE,
          () => html`
            <speak-verse-from-memory-page
              verse-reference=${ifDefined(this.selectedBibleVerse?.reference)}
              verse-text-content=${ifDefined(
                this.selectedBibleVerse?.textContent,
              )}
              recited-bible-verse=${ifDefined(this.recitedBibleVerse)}
              previous-page=${ifDefined(this.previousPage)}
            ></speak-verse-from-memory-page>
          `,
        ],
        [
          PAGE_NAME.SCORE_PAGE,
          () => html`
            <score-page
              bible-abbreviation=${ifDefined(
                this.selectedBibleTranslation?.abbreviation,
              )}
              verse-reference=${ifDefined(this.selectedBibleVerse?.reference)}
              verse-text-content=${ifDefined(
                this.selectedBibleVerse?.textContent,
              )}
              recited-bible-verse=${ifDefined(this.recitedBibleVerse)}
            ></score-page>
          `,
        ],
      ],
      () => html`<instructions-page></instructions-page>`,
    );
  }

  async firstUpdated() {
    logger.info({
      message: "app-state-provider firstUpdated",
      payload: {
        version: import.meta.env.PACKAGE_VERSION,
        currentPage: this.currentPage,
      },
    });
    try {
      // verify the api server is up and running
      const { status, version } = await fetchHealthCheck();
      logger.info({
        message: "health check succeeded",
        payload: { status, serverVersion: version },
      });
    } catch (error) {
      logger.warn({
        message: "health check failed",
        payload: { errorMessage: error },
      });
    }
  }
}
