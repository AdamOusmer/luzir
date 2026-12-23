export const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Layers covered by another scene stay in the document, so visibility on screen
// is not enough: the scene also marks which layers are showing.
export function whileSeen(element: Element, frame: (now: number, dt: number) => void) {
  const layer = element.closest<HTMLElement>('[data-layer]');
  let seen = false, id = 0, last = 0;
  const live = () => seen && !document.hidden && layer?.dataset.live !== 'false';
  function tick(now: number) {
    id = 0;
    if (!live()) return;
    frame(now, last ? Math.min(.05, (now - last) / 1000) : 0);
    last = now;
    if (!calm.matches) id = requestAnimationFrame(tick);
  }
  function wake() {
    if (id || !live()) return;
    last = 0;
    id = requestAnimationFrame(tick);
  }
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; wake(); }).observe(element);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', wake);
  layer?.addEventListener('live', wake);
  return wake;
}

export function setLive(layer: HTMLElement, live: boolean) {
  if (layer.dataset.live === String(live)) return;
  layer.dataset.live = String(live);
  layer.dispatchEvent(new Event('live'));
}

export function onArrival(element: Element, arrive: () => void) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    arrive();
  }, { threshold: .3 });
  observer.observe(element);
}
