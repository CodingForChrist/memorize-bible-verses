import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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

  test("toggles aria-expanded, expanded class, and inert attribute with decorative chevron icon", async () => {
    await element.updateComplete;

    const button = element.shadowRoot!.querySelector("button")!;
    const wrapper = element.shadowRoot!.querySelector(".content-wrapper")!;
    const icon = button.querySelector("svg")!;

    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(wrapper.classList.contains("expanded")).toBe(false);
    expect(wrapper.hasAttribute("inert")).toBe(true);
    expect(icon.getAttribute("aria-hidden")).toBe("true");

    button.click();
    await element.updateComplete;

    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(wrapper.classList.contains("expanded")).toBe(true);
    expect(wrapper.hasAttribute("inert")).toBe(false);
    expect(button.querySelector("svg")).toBe(icon);
  });

  test("dispatches expanded-change with the updated expanded state", async () => {
    await element.updateComplete;

    const handler = vi.fn();
    element.addEventListener("expanded-change", handler);

    const button = element.shadowRoot!.querySelector("button")!;
    button.click();
    await element.updateComplete;

    expect(handler).toHaveBeenCalledTimes(1);
    expect(
      (handler.mock.calls[0][0] as CustomEvent<{ expanded: boolean }>).detail,
    ).toEqual({ expanded: true });

    button.click();
    await element.updateComplete;

    expect(handler).toHaveBeenCalledTimes(2);
    expect(
      (handler.mock.calls[1][0] as CustomEvent<{ expanded: boolean }>).detail,
    ).toEqual({ expanded: false });
  });
});
