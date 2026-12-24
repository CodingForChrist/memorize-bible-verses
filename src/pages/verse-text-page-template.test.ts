import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./verse-text-page-template";
import type { VerseTextPageTemplate } from "./verse-text-page-template";

describe("<verse-text-page-template>", () => {
  let element: VerseTextPageTemplate;
  let observerCallback: IntersectionObserverCallback | undefined;
  let observeSpy: ReturnType<typeof vi.fn>;
  let disconnectSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    observerCallback = undefined;
    observeSpy = vi.fn();
    disconnectSpy = vi.fn();

    class MockIntersectionObserver {
      observe = observeSpy;
      disconnect = disconnectSpy;

      constructor(callback: IntersectionObserverCallback) {
        observerCallback = callback;
      }
    }

    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    element = document.createElement(
      "verse-text-page-template",
    ) as VerseTextPageTemplate;
  });

  afterEach(() => {
    element.remove();
    vi.unstubAllGlobals();
  });

  test("renders semantic header, main, and nav landmarks", async () => {
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot!.querySelector("header h1")).toBeTruthy();
    expect(element.shadowRoot!.querySelector("main")).toBeTruthy();
    expect(
      element.shadowRoot!.querySelector('nav[aria-label="Step navigation"]'),
    ).toBeTruthy();
  });

  test("dispatches back and forward navigation events on button clicks", async () => {
    const backListener = vi.fn();
    const forwardListener = vi.fn();
    element.addEventListener("page-navigation-back-button-click", backListener);
    element.addEventListener(
      "page-navigation-forward-button-click",
      forwardListener,
    );

    document.body.append(element);
    await element.updateComplete;

    element
      .shadowRoot!.querySelector<HTMLButtonElement>("#button-back")!
      .click();
    element
      .shadowRoot!.querySelector<HTMLButtonElement>("#button-forward")!
      .click();

    expect(backListener).toHaveBeenCalledTimes(1);
    expect(forwardListener).toHaveBeenCalledTimes(1);
  });

  test("applies highlight only when enabled and hides nav when shouldHidePageNavigation is set", async () => {
    element.highlightForwardButton = true;
    element.disableForwardButton = true;
    element.shouldHidePageNavigation = true;
    document.body.append(element);
    await element.updateComplete;

    const forwardButton =
      element.shadowRoot!.querySelector<HTMLButtonElement>("#button-forward")!;
    const nav = element.shadowRoot!.querySelector("nav")!;

    expect(forwardButton.disabled).toBe(true);
    expect(forwardButton.classList.contains("highlight")).toBe(false);
    expect(nav.classList.contains("hide")).toBe(true);

    element.disableForwardButton = false;
    element.shouldHidePageNavigation = false;
    await element.updateComplete;

    expect(forwardButton.disabled).toBe(false);
    expect(forwardButton.classList.contains("highlight")).toBe(true);
    expect(nav.classList.contains("hide")).toBe(false);
  });

  test("toggles sticky state from latest IntersectionObserver entry and reconnects observer", async () => {
    document.body.append(element);
    await element.updateComplete;

    expect(observeSpy).toHaveBeenCalledTimes(1);

    observerCallback?.(
      [
        { isIntersecting: true } as IntersectionObserverEntry,
        { isIntersecting: false } as IntersectionObserverEntry,
      ],
      {} as IntersectionObserver,
    );
    await element.updateComplete;

    expect(element.isPageNavigationSticky).toBe(true);
    expect(
      element.shadowRoot!.querySelector("nav")!.classList.contains("sticky"),
    ).toBe(true);

    element.remove();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);

    document.body.append(element);
    await element.updateComplete;
    expect(observeSpy).toHaveBeenCalledTimes(2);
  });

  test("restarts the forward button animation when highlightForwardButtonTrigger increments", async () => {
    element.highlightForwardButton = true;
    element.disableForwardButton = false;
    document.body.append(element);
    await element.updateComplete;

    const forwardButton =
      element.shadowRoot!.querySelector<HTMLButtonElement>("#button-forward")!;
    const reflowSpy = vi.spyOn(forwardButton, "getBoundingClientRect");

    element.highlightForwardButtonTrigger = 1;
    await element.updateComplete;
    expect(reflowSpy).toHaveBeenCalledTimes(1);
    expect(forwardButton.style.animation).toBe("");

    element.highlightForwardButtonTrigger = 2;
    await element.updateComplete;
    expect(reflowSpy).toHaveBeenCalledTimes(2);

    element.disableForwardButton = true;
    element.highlightForwardButtonTrigger = 3;
    await element.updateComplete;
    expect(reflowSpy).toHaveBeenCalledTimes(2);
  });
});
