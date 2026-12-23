export interface ScrollOptions {
  /** Seconds. Without it, the page keeps closing a share of the remaining distance. */
  duration?: number;
  easing?: (share: number) => number;
  immediate?: boolean;
  onComplete?: () => void;
}

export interface Scroller {
  /** Where the page is heading. */
  readonly targetScroll: number;
  scrollTo(target: HTMLElement | number, options?: ScrollOptions): void;
  destroy(): void;
}

export interface NativeScroller extends Scroller {
  /** Whether a jump is under way. */
  readonly jumping: boolean;
}

export const pull = .068;
const nearPx = .05;
const settle = (share: number) => Math.min(1, 1.001 - 2 ** (-10 * share));

/** Leaves scrolling to the browser and only animates the jumps the page asks for. */
export function nativeScroller(): NativeScroller {
  let frame = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    removeEventListener('touchmove', stop);
    removeEventListener('wheel', stop);
  }

  function scrollTo(target: HTMLElement | number, { duration, easing = settle, immediate, onComplete }: ScrollOptions = {}) {
    stop();
    const wanted = typeof target === 'number' ? target : target.getBoundingClientRect().top + scrollY;
    const to = Math.max(0, Math.min(wanted, document.documentElement.scrollHeight - innerHeight));
    const from = scrollY;
    if (immediate || Math.abs(to - from) < nearPx) {
      window.scrollTo({ top: to, behavior: 'instant' });
      onComplete?.();
      return;
    }
    const began = performance.now();
    let last = began, value = from;
    function step(now: number) {
      const dt = Math.max(0, now - last) / 1000;
      last = Math.max(last, now);
      if (duration) {
        const share = Math.min(1, (last - began) / 1000 / duration);
        value = share === 1 ? to : from + (to - from) * easing(share);
      } else {
        value = to + (value - to) * Math.exp(-pull * 60 * dt);
        if (Math.abs(to - value) < nearPx) value = to;
      }
      window.scrollTo({ top: value, behavior: 'instant' });
      if (value !== to) {
        frame = requestAnimationFrame(step);
        return;
      }
      stop();
      onComplete?.();
    }
    // A finger or a wheel takes over at once.
    addEventListener('touchmove', stop, { passive: true });
    addEventListener('wheel', stop, { passive: true });
    frame = requestAnimationFrame(step);
  }

  return {
    get targetScroll() { return scrollY; },
    get jumping() { return frame !== 0; },
    scrollTo,
    destroy: stop,
  };
}
