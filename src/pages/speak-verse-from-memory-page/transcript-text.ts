import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ref, createRef, type Ref } from "lit/directives/ref.js";
import { styleMap } from "lit/directives/style-map.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { formControlStyles } from "../../components/shared-styles";
import { CUSTOM_EVENT } from "../../constants";

@customElement("transcript-text")
export class TranscriptText extends LitElement {
  static styles = [
    formControlStyles,
    css`
      :host {
        display: block;
        margin: 2rem 0;
      }
    `,
  ];

  @property({ attribute: "verse-reference", reflect: true })
  verseReference?: string;

  @property({ reflect: true })
  transcript: string = "";

  @property({ type: Boolean, reflect: true })
  disabled: boolean = false;

  @property({
    attribute: "no-speech-recognition-support",
    type: Boolean,
    reflect: true,
  })
  noSpeechRecognitionSupport: boolean = false;

  textareaElementReference: Ref<HTMLTextAreaElement> = createRef();

  @state()
  heightInPixels?: number;

  get #placeholderText() {
    if (this.disabled) {
      return;
    }

    return `${this.noSpeechRecognitionSupport ? "Type" : "Say or type"} ${this.verseReference ?? "the verse"}...`;
  }

  #fieldSizingContentPolyfill() {
    if (
      CSS.supports("field-sizing", "content") ||
      !this.textareaElementReference.value
    ) {
      return;
    }

    const { clientHeight, scrollHeight } = this.textareaElementReference.value;

    if (clientHeight < scrollHeight) {
      this.heightInPixels = scrollHeight;
    }
  }

  #handleInput(event: Event) {
    this.#fieldSizingContentPolyfill();

    if (!(event.target instanceof HTMLTextAreaElement)) {
      return;
    }
    const value = event.target.value;
    const hasTranscript = Boolean(value.trim());
    this.dispatchEvent(
      new CustomEvent<{ hasTranscript: boolean }>("transcript-input", {
        detail: { hasTranscript },
        bubbles: true,
        composed: true,
      }),
    );
  }

  #handleFocusout(event: FocusEvent) {
    if (!(event.target instanceof HTMLTextAreaElement)) {
      return;
    }
    this.transcript = event.target.value;
    this.#sendEventForRecitedBibleVerse(this.transcript);
  }

  #sendEventForRecitedBibleVerse(recitedBibleVerse: string) {
    const eventUpdateRecitedBibleVerse = new CustomEvent<{
      recitedBibleVerse: string;
    }>(CUSTOM_EVENT.UPDATE_RECITED_BIBLE_VERSE, {
      detail: { recitedBibleVerse },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(eventUpdateRecitedBibleVerse);
  }

  flushTranscript() {
    const value = this.textareaElementReference.value?.value;
    if (typeof value !== "string" || value === this.transcript) {
      return;
    }
    this.transcript = value;
    this.#sendEventForRecitedBibleVerse(this.transcript);
  }

  render() {
    this.#fieldSizingContentPolyfill();

    const dynamicStyles = {
      height: this.heightInPixels ? `${this.heightInPixels}px` : undefined,
    };

    return html`
      <textarea
        id="transcript-textarea"
        aria-label=${`Your recited text for ${this.verseReference ?? "the verse"}`}
        ${ref(this.textareaElementReference)}
        placeholder=${ifDefined(this.#placeholderText)}
        .value=${this.transcript}
        @input=${this.#handleInput}
        @focusout=${this.#handleFocusout}
        ?disabled=${this.disabled}
        style=${styleMap(dynamicStyles)}
      ></textarea>
    `;
  }

  firstUpdated() {
    this.#fieldSizingContentPolyfill();
  }
}
