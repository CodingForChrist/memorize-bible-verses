import { LitElement, html, css, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";

@customElement("video-player")
export class VideoPlayer extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
    }
    .video-container {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      background-color: var(--color-primary-prussian-blue);
      border-radius: inherit;
    }
    .play-button {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      padding: 0;
      border: 0;
      border-radius: inherit;
      background: transparent;
      cursor: pointer;
    }
    .play-button:focus-visible {
      outline: none;
    }
    .play-button:focus-visible::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
      border-radius: inherit;
      box-shadow: inset 0 0 0 4px var(--color-primary-bright-pink);
    }
    .play-button:focus-visible .play-icon {
      transform: scale(1.06);
      filter: drop-shadow(
        0 0 0.35rem rgba(var(--color-primary-bright-pink-rgb), 0.6)
      );
    }
    .thumbnail {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .play-icon {
      position: relative;
      width: 4.25rem;
      height: 3rem;
      transition: transform 0.15s ease;
    }
    .play-icon-bg {
      fill: var(--color-primary-bright-pink);
      transition: fill 0.15s ease;
    }
    @media (hover: hover) {
      .play-button:hover .play-icon {
        transform: scale(1.06);
      }
      .play-button:hover .play-icon-bg {
        fill: var(--color-primary-bright-pink-darker-one);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .play-icon,
      .play-icon-bg {
        transition: none;
      }
    }
    iframe {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      border: 0;
    }
  `;

  @property({ attribute: "video-id", type: String, reflect: true })
  videoId = "";

  @property({ attribute: "video-title", type: String, reflect: true })
  videoTitle = "YouTube video player";

  @state()
  isLoaded = false;

  @state()
  useFallbackThumbnail = false;

  async #handlePlayClick() {
    this.isLoaded = true;
    await this.updateComplete;
    this.shadowRoot?.querySelector("iframe")?.focus();
  }

  #handleThumbnailLoad(event: Event) {
    if (!(event.currentTarget instanceof HTMLImageElement)) {
      return;
    }
    const image = event.currentTarget;
    if (image.naturalWidth > 0 && image.naturalWidth <= 120) {
      this.useFallbackThumbnail = true;
    }
  }

  #handleThumbnailError() {
    this.useFallbackThumbnail = true;
  }

  willUpdate(changedProperties: PropertyValues<this>) {
    if (!changedProperties.has("videoId")) {
      return;
    }
    this.isLoaded = false;
    this.useFallbackThumbnail = false;
  }

  render() {
    if (!this.videoId) {
      return html``;
    }

    const encodedVideoId = encodeURIComponent(this.videoId);

    const thumbnailFile = this.useFallbackThumbnail
      ? "hqdefault.jpg"
      : "maxresdefault.jpg";

    if (!this.isLoaded) {
      return html`
        <div class="video-container">
          <button
            type="button"
            class="play-button"
            aria-label="Play ${this.videoTitle}"
            @click=${this.#handlePlayClick}
          >
            <img
              class="thumbnail"
              src="https://i.ytimg.com/vi/${encodedVideoId}/${thumbnailFile}"
              alt=""
              loading="lazy"
              decoding="async"
              @load=${this.#handleThumbnailLoad}
              @error=${this.#handleThumbnailError}
            />
            <svg
              class="play-icon"
              viewBox="0 0 68 48"
              aria-hidden="true"
              focusable="false"
            >
              <path
                class="play-icon-bg"
                d="M66.52 7.74c-.78-2.93-2.49-5.41-5.42-6.19C55.79.13 34 0 34 0S12.21.13 6.9 1.55c-2.93.78-4.63 3.26-5.42 6.19C.06 13.05 0 24 0 24s.06 10.95 1.48 16.26c.78 2.93 2.49 5.41 5.42 6.19C12.21 47.87 34 48 34 48s21.79-.13 27.1-1.55c2.93-.78 4.64-3.26 5.42-6.19C67.94 34.95 68 24 68 24s-.06-10.95-1.48-16.26z"
              ></path>
              <path d="M45 24 27 14v20z" fill="#f7fbf5"></path>
            </svg>
          </button>
        </div>
      `;
    }

    return html`
      <div class="video-container">
        <iframe
          src="https://www.youtube-nocookie.com/embed/${encodedVideoId}?autoplay=1"
          title=${this.videoTitle}
          width="560"
          height="315"
          referrerpolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>
    `;
  }
}
