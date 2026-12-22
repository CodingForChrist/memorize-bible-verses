import { afterEach, beforeEach, describe, expect, test } from "vitest";
import "./alert-message";
import type { AlertMessage } from "./alert-message";

describe("<alert-message>", () => {
  let element: AlertMessage;

  beforeEach(() => {
    element = document.createElement("alert-message") as AlertMessage;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
  });

  test.each([
    { type: "success", expectedRole: "status" },
    { type: "info", expectedRole: "status" },
    { type: "warning", expectedRole: "status" },
    { type: "danger", expectedRole: "alert" },
  ] as const)(
    "uses role=$expectedRole for type=$type with a decorative icon",
    async ({ type, expectedRole }) => {
      element.type = type;
      await element.updateComplete;

      const container = element.shadowRoot!.querySelector(".alert-container")!;
      const icon = container.querySelector("svg")!;

      expect(container.getAttribute("role")).toBe(expectedRole);
      expect(container.classList.contains(`alert-${type}`)).toBe(true);
      expect(icon.getAttribute("aria-hidden")).toBe("true");
    },
  );
});
