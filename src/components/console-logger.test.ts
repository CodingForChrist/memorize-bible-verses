import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import "./console-logger";
import type { ConsoleLogger } from "./console-logger";
import { logger, type LogEntry } from "../services/logger";
import { CUSTOM_EVENT } from "../constants";

describe("<console-logger>", () => {
  let element: ConsoleLogger;

  beforeEach(() => {
    logger.logEntries.clear();
  });

  afterEach(() => {
    element?.remove();
    logger.logEntries.clear();
  });

  test("initializes without throwing when existing payloads contain non-cloneable values", async () => {
    logger.logEntries.set("entry-1", {
      level: "info",
      time: Date.now(),
      message: "Non-cloneable payload",
      payload: { callback: () => "ok", element: document.createElement("div") },
    });

    element = document.createElement("console-logger") as ConsoleLogger;
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot!.textContent).toContain("Non-cloneable payload");
  });

  test("renders new log entries and handles Error and circular payloads safely", async () => {
    element = document.createElement("console-logger") as ConsoleLogger;
    document.body.append(element);
    await element.updateComplete;

    const circular: Record<string, unknown> = { label: "root" };
    circular.self = circular;

    const logEntry: LogEntry = {
      level: "error",
      time: Date.now(),
      message: "Boom",
      payload: {
        error: new Error("Something failed"),
        circular,
      },
    };

    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOG_ENTRY, {
        detail: { uuid: "entry-2", logEntry },
      }),
    );
    await element.updateComplete;

    const entry = element.shadowRoot!.querySelector(".log-entry")!;
    expect(entry.querySelector(".pill-error")?.textContent).toBe("error");
    expect(entry.textContent).toContain("Boom");
    expect(entry.querySelector("pre")?.textContent).toContain(
      '"message": "Something failed"',
    );
    expect(entry.querySelector("pre")?.textContent).toContain('"[Circular]"');
  });

  test("stops listening to log-entry events after disconnect", async () => {
    element = document.createElement("console-logger") as ConsoleLogger;
    document.body.append(element);
    await element.updateComplete;

    element.remove();

    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOG_ENTRY, {
        detail: {
          uuid: "entry-3",
          logEntry: {
            level: "info",
            time: Date.now(),
            message: "After disconnect",
          },
        },
      }),
    );

    expect(element.logEntries.has("entry-3")).toBe(false);
  });

  test("omits pre element when payload is undefined and re-syncs entries on reconnect", async () => {
    element = document.createElement("console-logger") as ConsoleLogger;
    document.body.append(element);
    await element.updateComplete;

    element.remove();

    logger.logEntries.set("entry-4", {
      level: "info",
      time: Date.now(),
      message: "Logged while disconnected",
    });

    document.body.append(element);
    await element.updateComplete;

    const entry = element.shadowRoot!.querySelector(".log-entry")!;
    expect(entry.textContent).toContain("Logged while disconnected");
    expect(entry.querySelector("pre")).toBeNull();
  });

  test("caches stringified payloads across updates", async () => {
    const stringifySpy = vi.spyOn(JSON, "stringify");
    element = document.createElement("console-logger") as ConsoleLogger;
    document.body.append(element);
    await element.updateComplete;

    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOG_ENTRY, {
        detail: {
          uuid: "entry-cache-1",
          logEntry: {
            level: "debug",
            time: Date.now(),
            message: "First",
            payload: { count: 1 },
          },
        },
      }),
    );
    await element.updateComplete;
    expect(stringifySpy).toHaveBeenCalledTimes(1);

    dispatchEvent(
      new CustomEvent(CUSTOM_EVENT.LOG_ENTRY, {
        detail: {
          uuid: "entry-cache-2",
          logEntry: {
            level: "debug",
            time: Date.now(),
            message: "Second",
            payload: { count: 2 },
          },
        },
      }),
    );
    await element.updateComplete;
    expect(stringifySpy).toHaveBeenCalledTimes(2);
    stringifySpy.mockRestore();
  });

  test("caps logger.logEntries at 500 entries", () => {
    const debugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
    for (let index = 0; index < 510; index += 1) {
      logger.debug({ message: `entry-${index}` });
    }
    expect(logger.logEntries.size).toBe(500);
    const messages = Array.from(
      logger.logEntries.values(),
      (entry) => entry.message,
    );
    expect(messages[0]).toBe("entry-10");
    expect(messages.at(-1)).toBe("entry-509");
    debugSpy.mockRestore();
  });
});
