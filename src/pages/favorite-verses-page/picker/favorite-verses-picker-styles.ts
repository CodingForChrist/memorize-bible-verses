import { css } from "lit";

export const favoriteVersesPickerStyles = css`
  :host {
    display: block;
  }
  .header-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }
  .title-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .picker-heading {
    margin: 0;
    font-size: 1rem;
    font-weight: 700;
    color: var(--color-primary-prussian-blue);
  }
  .count-pill {
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 1.2;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.14);
    background-color: var(--color-primary-sunglow);
    color: var(--color-primary-prussian-blue);
    white-space: nowrap;
  }
  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .action-pill {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    min-height: 2.2rem;
    padding: 0.35rem 0.85rem;
    border-radius: 999px;
    border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.22);
    background-color: var(--color-primary-mint-cream);
    color: var(--color-primary-prussian-blue);
    font: inherit;
    font-size: 0.8125rem;
    font-weight: 700;
    line-height: 1.3;
    cursor: pointer;
    white-space: nowrap;
  }
  .action-pill:focus-visible {
    outline: 0;
    box-shadow: 0 0 0 0.2rem var(--color-focus-ring);
  }
  @media (hover: hover) {
    .action-pill:hover {
      background-color: var(--color-primary-mint-cream-darker-one);
    }
  }
  .selected-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.65rem 0.85rem;
    border-radius: 0.9rem;
    border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.2);
    background-color: var(--color-primary-mint-cream);
  }
  .selected-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem 0.5rem;
    min-width: 0;
  }
  .selected-reference {
    font-weight: 700;
    color: var(--color-primary-prussian-blue);
  }
  .picker-panel {
    border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.16);
    border-radius: 1rem;
    background-color: rgba(var(--color-primary-mint-cream-rgb), 0.92);
    overflow: hidden;
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.65rem;
    border-bottom: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.12);
    background-color: var(--color-primary-mint-cream);
  }
  .search-wrapper {
    position: relative;
  }
  .search-icon {
    position: absolute;
    left: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    width: 1rem;
    height: 1rem;
    color: var(--color-gray);
    pointer-events: none;
    display: flex;
  }
  .search-icon svg {
    width: 100%;
    height: 100%;
  }
  input#favorite-search {
    padding: 0.4rem 2.4rem 0.4rem 2.2rem;
    font-size: 0.9375rem;
  }
  input#favorite-search::-webkit-search-cancel-button,
  input#favorite-search::-webkit-search-decoration {
    -webkit-appearance: none;
    appearance: none;
  }
  .clear-search {
    position: absolute;
    right: 0.25rem;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--color-gray);
    cursor: pointer;
  }
  .clear-search svg {
    width: 1rem;
    height: 1rem;
  }
  .clear-search:focus-visible {
    outline: 0;
    box-shadow: 0 0 0 0.2rem var(--color-focus-ring);
  }
  @media (hover: hover) {
    .clear-search:hover {
      background-color: var(--color-primary-mint-cream-darker-one);
      color: var(--color-primary-prussian-blue);
    }
  }
  .filter-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .filter-row select {
    flex: 1 1 8.5rem;
    padding: 0.32rem 2rem 0.32rem 0.75rem;
    font-size: 0.875rem;
  }
  .verse-list-scroll {
    max-height: 13.5rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  ul.verse-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li.verse-row {
    display: flex;
    align-items: stretch;
    border-bottom: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.08);
    border-left: 3px solid transparent;
  }
  li.verse-row:last-child {
    border-bottom: 0;
  }
  li.verse-row.selected {
    border-left-color: var(--color-primary-prussian-blue);
    background-color: rgba(var(--color-primary-sky-blue-rgb), 0.25);
  }
  button.verse-select-button {
    flex: 1 1 auto;
    min-width: 0;
    appearance: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.65rem 0.85rem;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  button.verse-select-button:focus-visible {
    outline: 0;
    box-shadow: inset 0 0 0 2px var(--color-focus-border);
  }
  @media (hover: hover) {
    li.verse-row:not(.selected) button.verse-select-button:hover {
      background-color: var(--color-primary-mint-cream-darker-one);
    }
  }
  .verse-main {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.35rem 0.5rem;
    min-width: 0;
  }
  .verse-ref {
    font-size: 0.96875rem;
    line-height: 1.3;
    color: var(--color-primary-prussian-blue);
  }
  li.verse-row.selected .verse-ref {
    font-weight: 700;
  }
  .translation-badge {
    font-size: 0.72rem;
    font-weight: 700;
    line-height: 1.2;
    padding: 0.1rem 0.42rem;
    border-radius: 0.35rem;
    border: 1px solid rgba(var(--color-primary-prussian-blue-rgb), 0.18);
    background-color: rgba(var(--color-primary-sky-blue-rgb), 0.22);
    color: var(--color-primary-prussian-blue);
    white-space: nowrap;
  }
  .memorized-badge {
    display: inline-flex;
    align-items: center;
    color: var(--color-secondary-jade);
    flex-shrink: 0;
  }
  .memorized-badge svg {
    width: 1.05rem;
    height: 1.05rem;
  }
  .saved-date {
    font-size: 0.75rem;
    color: var(--color-gray);
    white-space: nowrap;
    flex-shrink: 0;
  }
  .empty-filter-state {
    padding: 1.25rem 1rem;
    text-align: center;
    color: var(--color-gray);
  }
  .empty-filter-state p {
    margin: 0 0 0.65rem;
    font-size: 0.9375rem;
  }
  @media (prefers-reduced-motion: reduce) {
    button {
      transition: none;
    }
  }
`;
