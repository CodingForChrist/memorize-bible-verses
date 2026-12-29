import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./video-player";
import type { VideoPlayer } from "./video-player";

describe("<video-player>", () => {
  let element: VideoPlayer;

  beforeEach(() => {
    element = document.createElement("video-player") as VideoPlayer;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("renders nothing when videoId is empty", async () => {
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector("button")).toBeNull();
    expect(element.shadowRoot!.querySelector("iframe")).toBeNull();
  });

  test("shows facade button before click and mounts encoded autoplay iframe on click", async () => {
    element.id = "custom-host-id";
    element.videoId = "abc?rel=0";
    element.videoTitle = "How-to video";
    await element.updateComplete;

    expect(element.shadowRoot!.querySelector("iframe")).toBeNull();
    const playButton = element.shadowRoot!.querySelector(
      "button.play-button",
    ) as HTMLButtonElement;
    const thumbnail = playButton.querySelector("img")!;
    expect(playButton.getAttribute("aria-label")).toBe("Play How-to video");
    expect(thumbnail.getAttribute("src")).toBe(
      "https://i.ytimg.com/vi/abc%3Frel%3D0/maxresdefault.jpg",
    );

    playButton.click();
    await element.updateComplete;

    const iframe = element.shadowRoot!.querySelector("iframe")!;
    expect(element.id).toBe("custom-host-id");
    expect(iframe.getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/abc%3Frel%3D0?autoplay=1",
    );
    expect(iframe.getAttribute("title")).toBe("How-to video");
    expect(iframe.hasAttribute("frameborder")).toBe(false);
  });

  test("resets facade when videoId changes", async () => {
    element.videoId = "first-id";
    await element.updateComplete;

    const playButton = element.shadowRoot!.querySelector(
      "button.play-button",
    ) as HTMLButtonElement;
    playButton.click();
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector("iframe")).not.toBeNull();

    element.videoId = "second-id";
    await element.updateComplete;
    expect(element.shadowRoot!.querySelector("iframe")).toBeNull();
    expect(
      element.shadowRoot!.querySelector("button.play-button"),
    ).not.toBeNull();
  });
});
