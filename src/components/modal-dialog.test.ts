import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./modal-dialog";
import type { ModalDialog } from "./modal-dialog";

describe("<modal-dialog>", () => {
  let element: ModalDialog;
  let showModalSpy: ReturnType<typeof vi.spyOn>;
  let closeSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    document.body.classList.remove("no-scroll");

    showModalSpy = vi
      .spyOn(HTMLDialogElement.prototype, "showModal")
      .mockImplementation(function (this: HTMLDialogElement) {
        this.setAttribute("open", "");
      });
    closeSpy = vi
      .spyOn(HTMLDialogElement.prototype, "close")
      .mockImplementation(function (this: HTMLDialogElement) {
        this.removeAttribute("open");
      });

    element = document.createElement("modal-dialog") as ModalDialog;
    document.body.append(element);
  });

  afterEach(() => {
    element.remove();
    document.body.classList.remove("no-scroll");
    vi.restoreAllMocks();
  });

  test("renders accessible heading association and decorative close icon", async () => {
    await element.updateComplete;

    const dialog = element.shadowRoot!.querySelector("dialog")!;
    const heading = element.shadowRoot!.querySelector("#modal-dialog-heading")!;
    const icon = element.shadowRoot!.querySelector("svg")!;

    expect(dialog.getAttribute("aria-labelledby")).toBe("modal-dialog-heading");
    expect(heading.tagName).toBe("H2");
    expect(heading.getAttribute("tabindex")).toBe("-1");
    expect(icon.getAttribute("aria-hidden")).toBe("true");
  });

  test("opens and closes without redundant showModal or close calls", async () => {
    await element.updateComplete;
    expect(showModalSpy).not.toHaveBeenCalled();
    expect(closeSpy).not.toHaveBeenCalled();
    expect(document.body.classList.contains("no-scroll")).toBe(false);

    const heading = element.shadowRoot!.querySelector<HTMLHeadingElement>(
      "#modal-dialog-heading",
    )!;
    const headingFocusSpy = vi.spyOn(heading, "focus");

    element.open = true;
    await element.updateComplete;
    expect(showModalSpy).toHaveBeenCalledTimes(1);
    expect(headingFocusSpy).toHaveBeenCalledTimes(1);
    expect(headingFocusSpy).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.body.classList.contains("no-scroll")).toBe(true);

    // Re-updating while already open should not call showModal() or refocus again
    element.requestUpdate();
    await element.updateComplete;
    expect(showModalSpy).toHaveBeenCalledTimes(1);
    expect(headingFocusSpy).toHaveBeenCalledTimes(1);

    element.open = false;
    await element.updateComplete;
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains("no-scroll")).toBe(false);
  });

  test("closes and dispatches close event on close button, backdrop click, and cancel", async () => {
    const closeListener = vi.fn();
    element.addEventListener("close", closeListener);

    element.open = true;
    await element.updateComplete;

    const closeButton =
      element.shadowRoot!.querySelector<HTMLButtonElement>("button")!;
    closeButton.click();
    await element.updateComplete;
    expect(element.open).toBe(false);
    expect(closeListener).toHaveBeenCalledTimes(1);

    element.open = true;
    await element.updateComplete;

    const dialog = element.shadowRoot!.querySelector("dialog")!;
    dialog.dispatchEvent(new MouseEvent("click"));
    await element.updateComplete;
    expect(element.open).toBe(false);
    expect(closeListener).toHaveBeenCalledTimes(2);

    element.open = true;
    await element.updateComplete;

    const cancelEvent = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(cancelEvent);
    await element.updateComplete;
    expect(cancelEvent.defaultPrevented).toBe(true);
    expect(element.open).toBe(false);
    expect(closeListener).toHaveBeenCalledTimes(3);
  });

  test("removes body no-scroll class when disconnected while open", async () => {
    element.open = true;
    await element.updateComplete;
    expect(document.body.classList.contains("no-scroll")).toBe(true);

    element.remove();
    expect(document.body.classList.contains("no-scroll")).toBe(false);
  });
});
