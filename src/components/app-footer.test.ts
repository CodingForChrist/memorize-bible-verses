import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./app-footer";
import type { AppFooter } from "./app-footer";

describe("<app-footer>", () => {
  let element: AppFooter;

  beforeEach(() => {
    element = document.createElement("app-footer") as AppFooter;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("opens and closes the About modal dialog", async () => {
    await element.updateComplete;

    const button = element.shadowRoot!.querySelector(
      'button[aria-label="more information"]',
    ) as HTMLButtonElement;
    const modal = element.shadowRoot!.querySelector("modal-dialog")!;
    const icon = button.querySelector("svg")!;

    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect(modal.hasAttribute("open")).toBe(false);

    button.click();
    await element.updateComplete;
    expect(modal.hasAttribute("open")).toBe(true);

    modal.dispatchEvent(new CustomEvent("close"));
    await element.updateComplete;
    expect(modal.hasAttribute("open")).toBe(false);
  });
});
