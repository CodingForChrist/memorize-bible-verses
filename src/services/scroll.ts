const DEFAULT_TOP_MARGIN_PX = 18; // 1rem at 1.125rem root font-size
const DEFAULT_BOTTOM_CLEARANCE_PX = 72; // 4rem at 1.125rem root font-size

function getScrollMarginPx(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback;
  }
  const trimmed = value.trim();
  const numericValue = trimmed.endsWith("px") ? trimmed.slice(0, -2) : trimmed;
  const parsed = Number(numericValue);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getPreferredScrollBehavior(): ScrollBehavior {
  const prefersReducedMotion =
    globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
    false;
  return prefersReducedMotion ? "auto" : "smooth";
}

export function scrollElementIntoView(
  element: Element,
  block: ScrollLogicalPosition = "start",
) {
  element.scrollIntoView?.({
    behavior: getPreferredScrollBehavior(),
    block,
  });
}

export function scrollFullElementIntoView(
  element: Element,
  visibilityElement?: Element,
) {
  const { top, bottom, height } = element.getBoundingClientRect();
  const visibilityBottom = visibilityElement
    ? visibilityElement.getBoundingClientRect().bottom
    : bottom;
  const computedStyle = globalThis.getComputedStyle?.(element);
  const topMargin = getScrollMarginPx(
    computedStyle?.scrollMarginTop,
    DEFAULT_TOP_MARGIN_PX,
  );
  const bottomClearance = getScrollMarginPx(
    computedStyle?.scrollMarginBottom,
    DEFAULT_BOTTOM_CLEARANCE_PX,
  );
  const availableBottom = innerHeight - bottomClearance;

  if (top >= topMargin && visibilityBottom <= availableBottom) {
    return;
  }

  const doesFitInViewport = height + topMargin <= availableBottom;
  if (!doesFitInViewport) {
    // Avoid scrolling when the top of a tall verse is already comfortably in view
    if (top >= topMargin && top < innerHeight * 0.5) {
      return;
    }
    scrollElementIntoView(element, "start");
    return;
  }

  scrollElementIntoView(element, bottom > availableBottom ? "end" : "start");
}

export async function scrollFullElementIntoViewAfterUpdate(
  host: Element,
  targetElement: Element | undefined,
) {
  if (!targetElement || !host.isConnected) {
    return;
  }

  if (
    "updateComplete" in targetElement &&
    targetElement.updateComplete instanceof Promise
  ) {
    await targetElement.updateComplete;
  }

  if (!host.isConnected) {
    return;
  }

  const visibilityElement =
    "scrollVisibilityElement" in targetElement &&
    targetElement.scrollVisibilityElement instanceof Element
      ? targetElement.scrollVisibilityElement
      : undefined;

  scrollFullElementIntoView(targetElement, visibilityElement);
}
