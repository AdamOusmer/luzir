/* In Safari on iPhones the document begins behind the clock and ends behind Safari's bar (see edges.ts).
   Scroll positions here start where the page rests at its top, on every device. */
let width = NaN, above = 0, height = 0;
function measure() {
  if (width === innerWidth) return;
  width = innerWidth;
  const style = getComputedStyle(document.documentElement);
  above = parseFloat(style.getPropertyValue('--above')) || 0;
  height = parseFloat(style.getPropertyValue('--screen')) || 0;
}

/** How much of the page lies above the window at rest, behind the clock. */
export function hiddenAbove() {
  measure();
  return above;
}

export const scrollTop = () => scrollY - hiddenAbove();

/** Distance from the top of the screen, including the part behind the clock. */
export const topOf = (element: Element) => element.getBoundingClientRect().top + hiddenAbove();

/** The furthest the page should scroll. */
export const scrollEnd = () => document.documentElement.scrollHeight - (hiddenAbove() ? height : innerHeight);

export const jumpTo = (top: number) => window.scrollTo({ top: top + hiddenAbove(), behavior: 'instant' });
