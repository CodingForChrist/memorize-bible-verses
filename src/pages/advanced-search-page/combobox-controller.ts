import type { LitElement, ReactiveController } from "lit";

export type ComboboxControllerOptions = {
  getSuggestions: () => string[];
  getValue: () => string;
  onSelect: (suggestion: string) => void;
  onSubmit: () => void;
};

export class ComboboxController implements ReactiveController {
  #host: LitElement;
  #options: ComboboxControllerOptions;

  isOpen = false;
  activeIndex = -1;

  constructor(host: LitElement, options: ComboboxControllerOptions) {
    this.#host = host;
    this.#options = options;
    host.addController(this);
  }

  get visibleSuggestions(): string[] {
    const suggestions = this.#options.getSuggestions();
    if (!this.isOpen || suggestions.length === 0) {
      return [];
    }

    // Hide when there is only one exact match already in the input
    if (
      suggestions.length === 1 &&
      suggestions[0].toLowerCase() ===
        this.#options.getValue().trim().toLowerCase()
    ) {
      return [];
    }

    return suggestions;
  }

  get activeOptionId(): string {
    return this.visibleSuggestions.length > 0 && this.activeIndex >= 0
      ? `verse-option-${this.activeIndex}`
      : "";
  }

  open() {
    this.isOpen = true;
    this.#host.requestUpdate();
  }

  close() {
    this.isOpen = false;
    this.activeIndex = -1;
    this.#host.requestUpdate();
  }

  resetIndex() {
    this.activeIndex = -1;
    this.#host.requestUpdate();
  }

  handleKeyDown(event: KeyboardEvent) {
    if (event.isComposing) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (this.isOpen) {
        const visible = this.visibleSuggestions;
        this.activeIndex =
          visible.length > 0 ? (this.activeIndex + 1) % visible.length : -1;
      } else {
        this.isOpen = true;
        this.activeIndex = this.visibleSuggestions.length > 0 ? 0 : -1;
      }
      this.#host.requestUpdate();
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      const visible = this.visibleSuggestions;
      if (this.isOpen && visible.length > 0) {
        this.activeIndex =
          (this.activeIndex <= 0 ? visible.length : this.activeIndex) - 1;
        this.#host.requestUpdate();
      }
      return;
    }

    if (event.key === "Escape") {
      if (this.isOpen) {
        event.preventDefault();
        this.close();
      }
      return;
    }

    if (event.key === "Tab") {
      this.close();
      return;
    }

    if (event.key !== "Enter") {
      return;
    }

    const visible = this.visibleSuggestions;
    if (
      visible.length > 0 &&
      this.activeIndex >= 0 &&
      this.activeIndex < visible.length
    ) {
      event.preventDefault();
      this.#options.onSelect(visible[this.activeIndex]);
      return;
    }

    event.preventDefault();
    this.close();
    this.#options.onSubmit();
  }

  hostUpdated() {
    if (this.visibleSuggestions.length === 0 || this.activeIndex < 0) {
      return;
    }

    const activeOption = this.#host.renderRoot.querySelector<HTMLElement>(
      `#verse-option-${this.activeIndex}`,
    );
    activeOption?.scrollIntoView({ block: "nearest" });
  }
}
