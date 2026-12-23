import Lenis from 'lenis';

export let lenis: Lenis | undefined;

export function setupScrolling() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function sync() {
    lenis?.destroy();
    lenis = reduced.matches ? undefined : new Lenis({
      autoRaf: true,
      lerp: .068,
      prevent: node => node instanceof HTMLDialogElement,
      allowNestedScroll: true,
    });
  }

  // Page-specific handlers (e.g. the sticky dive) get first choice of destination.
  function follow(event: MouseEvent) {
    if (!lenis || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || link.target || link.hasAttribute('download')) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    lenis.scrollTo(target, {
      onComplete: () => target.focus({ preventScroll: true }),
    });
  }

  sync();
  reduced.addEventListener('change', sync);
  window.addEventListener('click', follow);
  document.addEventListener('astro:before-swap', () => {
    window.removeEventListener('click', follow);
    reduced.removeEventListener('change', sync);
    lenis?.destroy();
    lenis = undefined;
  }, { once: true });
}
