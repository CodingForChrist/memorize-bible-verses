import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./collapsible-content";
import type { CollapsibleContent } from "./collapsible-content";

describe("<collapsible-content>", () => {
  let element: CollapsibleContent;

  beforeEach(() => {
    element = document.createElement(
      "collapsible-content",
    ) as CollapsibleContent;
    element.heading = "Section";
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test("toggles aria-expanded and native hidden attribute with decorative chevron icon", async () => {
    await element.updateComplete;

    const button = element.shadowRoot!.querySelector("button")!;
    const content = element.shadowRoot!.querySelector(".content")!;
    const collapsedIcon = button.querySelector("svg")!;

    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(content.hasAttribute("hidden")).toBe(true);
    expect(content.hasAttribute("aria-hidden")).toBe(false);
    expect(collapsedIcon.getAttribute("aria-hidden")).toBe("true");

    button.click();
    await element.updateComplete;

    const expandedIcon = button.querySelector("svg")!;
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(content.hasAttribute("hidden")).toBe(false);
    expect(expandedIcon.getAttribute("aria-hidden")).toBe("true");
  });
});
