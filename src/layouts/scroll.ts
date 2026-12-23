import { nativeScroller, pull, type NativeScroller, type Scroller } from './native-scroll';

/** Undefined when the visitor prefers reduced motion. */
export let scroller: Scroller | undefined;

export function setupScrolling() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Phones and tablets already scroll smoothly, so they never download Lenis.
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');

  async function smoothWheel(native: NativeScroller) {
    const { default: Lenis } = await import('lenis');
    while (native.jumping) await new Promise(requestAnimationFrame);
    if (scroller !== native) return;
    scroller = new Lenis({
      autoRaf: true,
      lerp: pull,
      prevent: node => node instanceof HTMLDialogElement,
      allowNestedScroll: true,
    });
  }

  function sync() {
    scroller?.destroy();
    scroller = undefined;
    if (reduced.matches) return;
    const native = scroller = nativeScroller();
    // Without the download the page keeps scrolling natively.
    if (mouse.matches) smoothWheel(native).catch(() => {});
  }

  // Page-specific handlers (e.g. the sticky dive) get first choice of destination.
  function follow(event: MouseEvent) {
    if (!scroller || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || link.target || link.hasAttribute('download')) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    scroller.scrollTo(target, {
      onComplete: () => target.focus({ preventScroll: true }),
    });
  }

  sync();
  reduced.addEventListener('change', sync);
  window.addEventListener('click', follow);
  document.addEventListener('astro:before-swap', () => {
    window.removeEventListener('click', follow);
    reduced.removeEventListener('change', sync);
    scroller?.destroy();
    scroller = undefined;
  }, { once: true });
}
