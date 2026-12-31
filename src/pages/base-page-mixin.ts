import { type LitElement } from "lit";
import { property } from "lit/decorators.js";

import { CUSTOM_EVENT, type PageName } from "../constants";

type PageNavigation = {
  nextPage: PageName;
  previousPage?: PageName;
  verse?: string;
  translation?: string;
};

// eslint-disable-next-line tseslint/no-explicit-any
type Constructor<T> = new (...arguments_: any[]) => T;

export declare class BasePageInterface {
  pageTitle: string;
  previousPage?: PageName;
  navigateToPage(pageNavigation: PageNavigation): void;
}

export const BasePage = <T extends Constructor<LitElement>>(superClass: T) => {
  class BasePageElement extends superClass {
    #pageTitle: string = "";

    @property({ attribute: "previous-page", reflect: true })
    previousPage?: PageName;

    set pageTitle(value: string) {
      this.#pageTitle = `${value} - Memorize Bible Verses`;
      document.title = this.#pageTitle;
    }

    get pageTitle() {
      return this.#pageTitle;
    }

    navigateToPage(pageNavigation: PageNavigation) {
      const eventNavigateToSearchPage = new CustomEvent<{
        pageNavigation: PageNavigation;
      }>(CUSTOM_EVENT.NAVIGATE_TO_PAGE, {
        detail: { pageNavigation },
        bubbles: true,
        composed: true,
      });
      this.dispatchEvent(eventNavigateToSearchPage);
    }
  }
  // Standard TypeScript mixin pattern requires narrowing the anonymous subclass constructor
  // eslint-disable-next-line tseslint/consistent-type-assertions
  return BasePageElement as Constructor<BasePageInterface> & T;
};
