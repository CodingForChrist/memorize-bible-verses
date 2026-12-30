import { afterEach, describe, expect, test, vi } from "vitest";
import {
  getPreferredScrollBehavior,
  scrollElementIntoView,
  scrollFullElementIntoView,
  scrollFullElementIntoViewAfterUpdate,
} from "./scroll";

describe("scroll service", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("returns smooth when reduced motion is not preferred and auto when it is", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(getPreferredScrollBehavior()).toBe("smooth");

    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    expect(getPreferredScrollBehavior()).toBe("auto");
  });

  test("scrolls element with preferred behavior and requested block alignment", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const element = document.createElement("div");
    const scrollSpy = vi.fn();
    element.scrollIntoView = scrollSpy;

    scrollElementIntoView(element);
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });

    scrollElementIntoView(element, "center");
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });
  });

  test("skips scrolling when element is already fully visible, otherwise aligns the cut-off edge", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("innerHeight", 700);
    const element = document.createElement("div");
    const scrollSpy = vi.fn();
    element.scrollIntoView = scrollSpy;

    // Fully visible (top >= 18 and bottom <= 628) -> no scroll
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: 100,
      bottom: 605,
      height: 505,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).not.toHaveBeenCalled();

    // Slightly past 4rem clearance (628) -> scrolls end
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: 300,
      bottom: 635,
      height: 335,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).toHaveBeenLastCalledWith({
      behavior: "smooth",
      block: "end",
    });

    // Cut off at the bottom and fits -> block: "end"
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: 450,
      bottom: 750,
      height: 300,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).toHaveBeenLastCalledWith({
      behavior: "smooth",
      block: "end",
    });

    // Cut off at the top and fits -> block: "start"
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: -50,
      bottom: 250,
      height: 300,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).toHaveBeenLastCalledWith({
      behavior: "smooth",
      block: "start",
    });

    // Taller than available viewport but top is already in upper half -> no scroll
    scrollSpy.mockClear();
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: 50,
      bottom: 700,
      height: 650,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).not.toHaveBeenCalled();

    // Taller than available viewport and top is in lower half -> block: "start"
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: 400,
      bottom: 1050,
      height: 650,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).toHaveBeenLastCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });

  test("respects computed scroll-margin-top and scroll-margin-bottom values", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("innerHeight", 700);
    vi.stubGlobal("getComputedStyle", () => ({
      scrollMarginTop: "24px",
      scrollMarginBottom: "133px", // e.g. 99px + 34px safe-area-inset-bottom
    }));

    const element = document.createElement("div");
    const scrollSpy = vi.fn();
    element.scrollIntoView = scrollSpy;

    // bottom 580 > 700 - 133 (567) -> scrolls end
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: 200,
      bottom: 580,
      height: 380,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "end",
    });

    // top 20 < 24 -> scrolls start
    vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
      top: 20,
      bottom: 400,
      height: 380,
    } as DOMRect);
    scrollFullElementIntoView(element);
    expect(scrollSpy).toHaveBeenLastCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });

  test("scrollFullElementIntoViewAfterUpdate waits for updateComplete and skips disconnected hosts", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("innerHeight", 700);

    const host = document.createElement("div");
    document.body.append(host);

    let resolveUpdate!: () => void;
    const updateComplete = new Promise<void>((resolve) => {
      resolveUpdate = resolve;
    });
    const target = Object.assign(document.createElement("div"), {
      updateComplete,
    });
    const scrollSpy = vi.fn();
    target.scrollIntoView = scrollSpy;
    vi.spyOn(target, "getBoundingClientRect").mockReturnValue({
      top: 500,
      bottom: 750,
      height: 250,
    } as DOMRect);

    const pendingScroll = scrollFullElementIntoViewAfterUpdate(host, target);
    expect(scrollSpy).not.toHaveBeenCalled();

    resolveUpdate();
    await pendingScroll;
    expect(scrollSpy).toHaveBeenCalledTimes(1);

    // Disconnected host should not scroll
    host.remove();
    await scrollFullElementIntoViewAfterUpdate(host, target);
    expect(scrollSpy).toHaveBeenCalledTimes(1);
  });

  test("skips scrolling when visibilityElement fits even if outer element extends past bottom clearance", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("innerHeight", 761);

    const host = document.createElement("div");
    document.body.append(host);

    const actions = document.createElement("div");
    vi.spyOn(actions, "getBoundingClientRect").mockReturnValue({
      top: 630,
      bottom: 688,
      height: 58,
    } as DOMRect);

    const target = Object.assign(document.createElement("div"), {
      scrollVisibilityElement: actions,
    });
    const scrollSpy = vi.fn();
    target.scrollIntoView = scrollSpy;
    vi.spyOn(target, "getBoundingClientRect").mockReturnValue({
      top: 531,
      bottom: 763, // citation extends into sticky nav area (761 - 72 = 689)
      height: 232,
    } as DOMRect);

    await scrollFullElementIntoViewAfterUpdate(host, target);
    expect(scrollSpy).not.toHaveBeenCalled();

    // If actions bottom IS obscured (> 689), scroll fires
    vi.spyOn(actions, "getBoundingClientRect").mockReturnValue({
      top: 650,
      bottom: 705,
      height: 55,
    } as DOMRect);

    await scrollFullElementIntoViewAfterUpdate(host, target);
    expect(scrollSpy).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "end",
    });

    host.remove();
  });
});
