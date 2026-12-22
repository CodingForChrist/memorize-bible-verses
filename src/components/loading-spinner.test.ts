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

  test("renders a status spinner with visually hidden loading text", async () => {
    await element.updateComplete;

    const spinner = element.shadowRoot!.querySelector(".loading-spinner")!;
    const hiddenText = spinner.querySelector(".sr-only")!;

    expect(spinner.getAttribute("role")).toBe("status");
    expect(hiddenText.textContent).toBe("Loading...");
  });
});
