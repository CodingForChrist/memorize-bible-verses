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
    expect(element.shadowRoot!.querySelector("iframe")).toBeNull();
  });

  test("encodes videoId in embed src and applies videoTitle without shadowing native attrs", async () => {
    element.id = "custom-host-id";
    element.videoId = "abc?rel=0";
    element.videoTitle = "How-to video";
    await element.updateComplete;

    const iframe = element.shadowRoot!.querySelector("iframe")!;
    expect(element.id).toBe("custom-host-id");
    expect(iframe.getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/abc%3Frel%3D0",
    );
    expect(iframe.getAttribute("title")).toBe("How-to video");
    expect(iframe.hasAttribute("frameborder")).toBe(false);
  });
});
