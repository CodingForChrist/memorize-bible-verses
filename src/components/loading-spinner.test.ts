import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./loading-spinner";
import type { LoadingSpinner } from "./loading-spinner";

describe("<loading-spinner>", () => {
  let element: LoadingSpinner;

  beforeEach(() => {
    element = document.createElement("loading-spinner") as LoadingSpinner;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("renders a status spinner with visually hidden loading text by default", async () => {
    await element.updateComplete;

    const container = element.shadowRoot!.querySelector(
      ".loading-spinner-container",
    )!;
    const spinner = element.shadowRoot!.querySelector(".loading-spinner")!;
    const hiddenText = container.querySelector(".sr-only")!;

    expect(container.getAttribute("role")).toBe("status");
    expect(spinner.getAttribute("aria-hidden")).toBe("true");
    expect(hiddenText.textContent).toBe("Loading…");
    expect(container.querySelector(".loading-label")).toBeNull();
  });

  test("renders visible label text when label is provided", async () => {
    element.label = "Loading John 3:16…";
    await element.updateComplete;

    const container = element.shadowRoot!.querySelector(
      ".loading-spinner-container",
    )!;
    const label = container.querySelector(".loading-label")!;

    expect(container.getAttribute("role")).toBe("status");
    expect(label.textContent).toBe("Loading John 3:16…");
    expect(container.querySelector(".sr-only")).toBeNull();
  });

  test("omits status role and text when decorative is true", async () => {
    element.decorative = true;
    element.label = "Ignored label";
    await element.updateComplete;

    const container = element.shadowRoot!.querySelector(
      ".loading-spinner-container",
    )!;

    expect(element.hasAttribute("decorative")).toBe(true);
    expect(container.hasAttribute("role")).toBe(false);
    expect(container.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".sr-only")).toBeNull();
    expect(container.querySelector(".loading-label")).toBeNull();
  });
});
