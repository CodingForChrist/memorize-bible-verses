import { LitElement, css, html } from "lit";
import { customElement, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";

import { logger, type LogEntry } from "../services/logger";
import { CUSTOM_EVENT } from "../constants";

@customElement("console-logger")
export class ConsoleLogger extends LitElement {
  static styles = css`
    :host {
      --debug-color: var(--color-lighter-gray);
      --debug-background-color: var(--color-gray);
      --debug-border-color: var(--color-light-gray);

      display: block;
      font-size: 0.875rem;
    }
    .log-entry {
      margin: 0.5rem 0;
      text-align: left;
    }
    .log-entry pre {
      margin: 0;
      font-size: 0.6rem;
      white-space: pre-wrap;
    }
    .pill {
      font-size: 0.6rem;
      padding: 0.25rem;
      border: 1px solid transparent;
      border-radius: 0.5rem;
    }
    .pill-debug {
      color: var(--debug-color);
      background-color: var(--debug-background-color);
      border-color: var(--debug-border-color);
    }
    .pill-info {
      color: var(--status-info-color);
      background-color: var(--status-info-background-color);
      border-color: var(--status-info-border-color);
    }
    .pill-warn {
      color: var(--status-warning-color);
      background-color: var(--status-warning-background-color);
      border-color: var(--status-warning-border-color);
    }
    .pill-error {
      color: var(--status-danger-color);
      background-color: var(--status-danger-background-color);
      border-color: var(--status-danger-border-color);
    }
  `;

  #handleLogEntryEvent = (
    event: CustomEventInit<{ uuid: string; logEntry: LogEntry }>,
  ) => {
    if (event.detail === undefined) {
      return;
    }
    const { uuid, logEntry } = event.detail;
    this.logEntries.set(uuid, logEntry);
    this.requestUpdate();
  };

  #payloadCache = new WeakMap<LogEntry, string>();

  @state()
  logEntries = new Map<string, LogEntry>(logger.logEntries);

  #stringifyPayload(logEntry: LogEntry) {
    const { payload } = logEntry;
    if (!payload) {
      return "";
    }

    const cached = this.#payloadCache.get(logEntry);
    if (cached !== undefined) {
      return cached;
    }

    const seen = new WeakSet<object>();
    let formatted: string;

    try {
      formatted = JSON.stringify(
        payload,
        (_key: string, value: unknown) => {
          if (value instanceof Error) {
            return { message: value.message };
          }
          if (typeof value === "object" && value !== null) {
            if (seen.has(value)) {
              return "[Circular]";
            }
            seen.add(value);
          }
          return value;
        },
        2,
      );
    } catch {
      formatted = "[Unserializable payload]";
    }

    this.#payloadCache.set(logEntry, formatted);
    return formatted;
  }

  #renderLogEntry(logEntry: LogEntry) {
    const { level, time, message, payload } = logEntry;
    return html`
      <div class="log-entry">
        <span>${this.#formatTime(time)}</span>
        <span class="pill pill-${level}">${level}</span>
        <span>${message}</span>
        ${payload ? html`<pre>${this.#stringifyPayload(logEntry)}</pre>` : ""}
      </div>
    `;
  }

  #formatTime(time: number) {
    const dateObject = new Date(time);

    return dateObject.toLocaleString("en-US", {
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      hour12: false,
    });
  }

  render() {
    return html`
      <div>
        ${repeat(
          this.logEntries.entries(),
          ([uuid]) => uuid,
          ([, logEntry]) => this.#renderLogEntry(logEntry),
        )}
      </div>
    `;
  }

  connectedCallback() {
    super.connectedCallback();
    this.logEntries = new Map(logger.logEntries);
    addEventListener(CUSTOM_EVENT.LOG_ENTRY, this.#handleLogEntryEvent);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    removeEventListener(CUSTOM_EVENT.LOG_ENTRY, this.#handleLogEntryEvent);
  }
}
