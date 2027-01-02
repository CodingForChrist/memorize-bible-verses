import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./perfect-score-info-button";
import type { PerfectScoreInfoButton } from "./perfect-score-info-button";

describe("<perfect-score-info-button>", () => {
  let element: PerfectScoreInfoButton;

  beforeEach(() => {
    element = document.createElement(
      "perfect-score-info-button",
    ) as PerfectScoreInfoButton;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("opens and closes the scoring tips dialog with John 15:12 example", async () => {
    await element.updateComplete;

    const infoButton = element.shadowRoot!.querySelector<HTMLButtonElement>(
      ".scoring-info-button",
    )!;
    const dialog = element.shadowRoot!.querySelector("modal-dialog")!;

    expect(infoButton.getAttribute("aria-haspopup")).toBe("dialog");
    expect(dialog.hasAttribute("open")).toBe(false);

    infoButton.click();
    await element.updateComplete;

    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.textContent).toContain("How to get a perfect score");
    expect(dialog.textContent).toContain("John 15:12");

    dialog.dispatchEvent(new CustomEvent("close"));
    await element.updateComplete;
    expect(dialog.hasAttribute("open")).toBe(false);
  });
});
