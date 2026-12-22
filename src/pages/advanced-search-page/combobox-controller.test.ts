import { describe, expect, test, vi } from "vitest";
import type { LitElement } from "lit";
import { ComboboxController } from "./combobox-controller";

function createHarness(options?: { suggestions?: string[]; value?: string }) {
  let suggestions = options?.suggestions ?? ["John 3:16", "John 3:17"];
  let value = options?.value ?? "John 3:1";
  const onSelect = vi.fn();
  const onSubmit = vi.fn();
  const requestUpdate = vi.fn();
  const scrollIntoView = vi.fn();

  const host = {
    addController: vi.fn(),
    requestUpdate,
    renderRoot: {
      querySelector: vi.fn(() => ({ scrollIntoView })),
    },
  } as unknown as LitElement;

  const controller = new ComboboxController(host, {
    getSuggestions: () => suggestions,
    getValue: () => value,
    onSelect,
    onSubmit,
  });

  return {
    controller,
    onSelect,
    onSubmit,
    requestUpdate,
    scrollIntoView,
    setSuggestions: (next: string[]) => {
      suggestions = next;
    },
    setValue: (next: string) => {
      value = next;
    },
  };
}

function createKeyEvent(
  key: string,
  extra?: Partial<KeyboardEventInit>,
): KeyboardEvent {
  return new KeyboardEvent("keydown", {
    key,
    cancelable: true,
    ...extra,
  });
}

describe("ComboboxController", () => {
  test("hides visibleSuggestions when there is a single exact match", () => {
    const { controller } = createHarness({
      suggestions: ["John 3:16"],
      value: "  john 3:16 ",
    });

    controller.open();

    expect(controller.visibleSuggestions).toEqual([]);
    expect(controller.activeOptionId).toBe("");
  });

  test("does not set activeIndex on ArrowDown when the only suggestion is hidden as an exact match", () => {
    const { controller, onSubmit } = createHarness({
      suggestions: ["John 3:16"],
      value: "John 3:16",
    });

    controller.handleKeyDown(createKeyEvent("ArrowDown"));
    expect(controller.isOpen).toBe(true);
    expect(controller.activeIndex).toBe(-1);

    controller.handleKeyDown(createKeyEvent("ArrowDown"));
    expect(controller.activeIndex).toBe(-1);

    controller.handleKeyDown(createKeyEvent("Enter"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("wraps ArrowDown and ArrowUp navigation across visible suggestions", () => {
    const { controller } = createHarness({
      suggestions: ["John 3:16", "John 3:17", "John 3:18"],
      value: "John 3:1",
    });

    controller.handleKeyDown(createKeyEvent("ArrowDown"));
    expect(controller.activeIndex).toBe(0);
    expect(controller.activeOptionId).toBe("verse-option-0");

    controller.handleKeyDown(createKeyEvent("ArrowDown"));
    expect(controller.activeIndex).toBe(1);

    controller.handleKeyDown(createKeyEvent("ArrowDown"));
    expect(controller.activeIndex).toBe(2);

    controller.handleKeyDown(createKeyEvent("ArrowDown"));
    expect(controller.activeIndex).toBe(0);

    controller.handleKeyDown(createKeyEvent("ArrowUp"));
    expect(controller.activeIndex).toBe(2);
  });

  test("selects the active suggestion on Enter and submits when none is active", () => {
    const { controller, onSelect, onSubmit } = createHarness();

    controller.open();
    controller.handleKeyDown(createKeyEvent("Enter"));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();

    controller.handleKeyDown(createKeyEvent("ArrowDown"));
    controller.handleKeyDown(createKeyEvent("Enter"));
    expect(onSelect).toHaveBeenCalledWith("John 3:16");
  });

  test("closes on Escape and Tab, and ignores keydown during IME composition", () => {
    const { controller } = createHarness();

    controller.open();
    controller.handleKeyDown(
      createKeyEvent("ArrowDown", { isComposing: true }),
    );
    expect(controller.activeIndex).toBe(-1);

    const escapeEvent = createKeyEvent("Escape");
    controller.handleKeyDown(escapeEvent);
    expect(escapeEvent.defaultPrevented).toBe(true);
    expect(controller.isOpen).toBe(false);

    controller.open();
    controller.handleKeyDown(createKeyEvent("Tab"));
    expect(controller.isOpen).toBe(false);
  });
});
