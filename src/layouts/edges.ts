import { hiddenAbove, scrollEnd, scrollTop } from './page';

const calmMs = 120;

/** Safari on iPhones shows nothing behind the clock or its bar beyond the ends of the document, so the document is a
    little longer than the page. This brings the page back when it is left in one of those margins. */
export function setupEdges() {
  if (!('full' in document.documentElement.dataset)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let end = scrollEnd(), held = false, returning = false;
  let calm: ReturnType<typeof setTimeout> | undefined;

  const excess = () => {
    const top = scrollTop(), over = top - Math.max(0, Math.min(top, end));
    return Math.abs(over) > 1 ? over : 0;
  };
  function rest(behavior: ScrollBehavior = reduced.matches ? 'instant' : 'smooth') {
    const over = excess();
    returning = false;
    if (!over || held || !hiddenAbove() || document.activeElement?.matches('input, textarea')) return;
    returning = true;
    window.scrollTo({ top: scrollY - over, behavior });
  }
  function settle() {
    clearTimeout(calm);
    if (!excess()) returning = false;
    else if (!returning) rest();
    calm = setTimeout(rest, calmMs);
  }

  addEventListener('touchstart', () => {
    held = true;
    returning = false;
  }, { passive: true });
  for (const type of ['touchend', 'touchcancel'] as const) addEventListener(type, event => {
    held = event.touches.length > 0;
    settle();
  }, { passive: true });
  for (const type of ['scroll', 'resize', 'focusout']) addEventListener(type, settle, { passive: true });
  for (const type of ['load', 'pageshow']) addEventListener(type, () => rest('instant'));
  new ResizeObserver(() => { end = scrollEnd(); }).observe(document.body);
  rest('instant');
}
