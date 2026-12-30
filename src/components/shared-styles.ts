import { css } from "lit";

// js is used for breakpoints because
// css variables do not work with media queries
export const breakpointsREM = {
  extraSmall: 24, // 384 pixels
  small: 28, // 448 pixels
  medium: 32, // 512 pixels
  large: 40, // 640 pixels
  extraLarge: 48, // 768 pixels
};

export const formControlStyles = css`
  select {
    display: block;
    width: 100%;
    font: inherit;
    color: inherit;
    line-height: 1.5;
    box-sizing: border-box;
    margin: 0;
    padding: 0.445rem 2.25rem 0.445rem 1rem;
    background-color: var(--color-primary-mint-cream);
    border: 1px solid var(--color-light-gray);
    border-radius: 1.5rem;
    appearance: none;
    background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='oklch(55.1%25 0.027 264.364)' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e");
    background-position: right 0.5rem center;
    background-repeat: no-repeat;
    background-size: 1.5em 1.5em;
  }
  select:focus {
    outline: 0;
    border-color: var(--color-focus-border);
    box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
  }
  input {
    display: block;
    width: 100%;
    font: inherit;
    color: inherit;
    line-height: 1.5;
    box-sizing: border-box;
    padding: 0.445rem 1rem;
    background-color: var(--color-primary-mint-cream);
    border: 1px solid var(--color-light-gray);
    border-radius: 1.5rem;
  }
  input:focus {
    outline: 0;
    border-color: var(--color-focus-border);
    box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
  }
  input:-webkit-autofill,
  input:-webkit-autofill:focus {
    box-shadow: inset 0 0 0 2rem var(--color-primary-mint-cream);
    -webkit-text-fill-color: var(--color-gray);
  }
  input[type="date"] {
    padding-top: 0.375rem;
    padding-bottom: 0.375rem;
    text-align: center;
    /* center text input in safari */
    justify-content: center;
    -webkit-appearance: none;
  }
  input[type="date"]::-webkit-datetime-edit {
    display: block;
    padding: 0;
  }
  textarea {
    display: block;
    width: 100%;
    font: inherit;
    color: inherit;
    line-height: 1.5;
    box-sizing: border-box;
    min-block-size: 10rem;
    padding: 0.75rem 1rem;
    background-color: var(--color-primary-mint-cream);
    border: 1px solid var(--color-light-gray);
    border-radius: 1.5rem;
    field-sizing: content;
    overflow: hidden;
    resize: none;
  }
  textarea:focus {
    outline: 0;
    border-color: var(--color-focus-border);
    box-shadow: 0 0 0 0.25rem var(--color-focus-ring);
  }
  textarea:disabled,
  textarea[readonly] {
    background-color: var(--color-lighter-gray);
    border-color: var(--color-light-gray);
    cursor: not-allowed;
    color: var(--color-gray);
    opacity: 1;
    -webkit-text-fill-color: var(--color-gray);
  }
`;

export const buttonStyles = css`
  button {
    --base-padding: 0.25rem 1rem;

    --primary-color: var(--color-primary-mint-cream);
    --primary-background-color: var(--color-primary-bright-pink);
    --primary-border-color: var(--color-primary-bright-pink);
    --primary-box-shadow-color-rgb: var(--color-primary-mint-cream-rgb);

    --primary-color-hover: var(--color-primary-mint-cream);
    --primary-background-color-hover: var(
      --color-primary-bright-pink-darker-one
    );
    --primary-border-color-hover: var(--color-primary-bright-pink-darker-two);

    --secondary-color: var(--color-primary-bright-pink);
    --secondary-background-color: var(--color-primary-mint-cream);
    --secondary-border-color: var(--color-primary-bright-pink);
    --secondary-box-shadow-color-rgb: var(--color-primary-mint-cream-rgb);

    --secondary-color-hover: var(--color-primary-bright-pink-darker-two);
    --secondary-background-color-hover: var(
      --color-primary-mint-cream-darker-one
    );
    --secondary-border-color-hover: var(--color-primary-bright-pink-darker-two);

    --svg-icon-container-focus-box-shadow: 0 0 0 0.2rem var(--color-focus-ring);

    display: inline-block;
    font: inherit;
    line-height: 1.5;
    padding: var(--base-padding);
    cursor: pointer;
    border-radius: 1.5rem;
  }
  button.primary {
    background-color: var(--primary-background-color);
    border: 1px solid var(--primary-background-color);
    color: var(--primary-color);
  }
  button.primary:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  button.primary:hover:not(:disabled),
  button.primary:active:not(:disabled) {
    color: var(--primary-color-hover);
    background-color: var(--primary-background-color-hover);
    border-color: var(--primary-border-color-hover);
  }
  button.primary:focus-visible {
    outline: 0;
    box-shadow: 0 0 0 0.25rem rgba(var(--primary-box-shadow-color-rgb), 0.5);
  }
  button.secondary {
    background-color: var(--secondary-background-color);
    border: 2px solid var(--secondary-border-color);
    color: var(--secondary-color);
  }
  button.secondary:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  button.secondary:active:not(:disabled) {
    color: var(--secondary-color-hover);
    background-color: var(--secondary-background-color-hover);
    border-color: var(--secondary-border-color-hover);
  }
  @media (hover: hover) {
    button.secondary:hover:not(:disabled) {
      color: var(--secondary-color-hover);
      background-color: var(--secondary-background-color-hover);
      border-color: var(--secondary-border-color-hover);
    }
  }
  button.secondary:focus-visible {
    outline: 0;
    box-shadow: 0 0 0 0.25rem rgba(var(--secondary-box-shadow-color-rgb), 0.5);
  }
  button.primary:active:not(:disabled),
  button.secondary:active:not(:disabled) {
    scale: 95% 95%;
    transition-property: scale;
    transition-timing-function: ease-out;
    transition-duration: 0.3s;
  }
  button.svg-icon-container {
    all: initial;
    font: inherit;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  button.svg-icon-container:focus-visible {
    outline: none;
    box-shadow: var(--svg-icon-container-focus-box-shadow);
  }
  button.svg-icon-container svg {
    width: 2rem;
    height: 2rem;
  }
`;

export const hyperlinkStyles = css`
  a {
    color: var(--color-primary-bright-pink);
  }
  a:focus-visible {
    outline: none;
    border-radius: 0.25rem;
    box-shadow: 0 0 0 0.2rem rgba(var(--color-primary-bright-pink-rgb), 0.4);
  }
  a:active {
    color: var(--color-primary-bright-pink-darker-one);
  }
  a:visited {
    color: var(--color-primary-bright-pink-darker-two);
  }
  a:hover {
    background-color: var(--color-primary-bright-pink);
    color: var(--color-primary-mint-cream);
  }
`;

export const visuallyHiddenStyles = css`
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border-width: 0;
  }
`;
