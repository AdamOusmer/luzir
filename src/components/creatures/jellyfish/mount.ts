import { ramp } from '../../journey';
import { frameBudget } from '../../scene';
import { createScene } from './scene';
import { createSwimmer, glows, type Glow } from './swim';

export function mountJellyfish(canvas: HTMLCanvasElement) {
  if (!canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false })) return;
  const heart = glows[canvas.dataset.glow as Glow] ?? glows.rose;
  const scale = Number(canvas.dataset.size) || 1;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lifetime = new AbortController(), listen = { signal: lifetime.signal };
  const swimmer = createSwimmer();
  let draw = createScene(canvas);
  let frame = 0, before = 0, veil = 0, visible = false, lost = false;
  // Paces to an even 60fps (every other vsync on a 120Hz screen) instead of running free.
  const due = frameBudget(60);

  function paint(now: number) {
    frame = 0;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!visible || lost || document.hidden || !width || !height) return;
    const still = reduced.matches;
    if (!still && !due(now, 0, !before)) { wake(); return; }
    const dt = still ? 0 : Math.min(.05, Math.max(.001, before ? (now - before) / 1000 : .016));
    before = now;
    veil = still ? 1 : Math.min(1, veil + dt / 1.6);
    if (!still) swimmer.advance(dt);
    const fit = Math.min(1, width / height * 1.3);
    draw(swimmer.pose({
      size: .46 * scale * fit, centre: [0, .42 * fit], turn: .35, tilt: .14, heart, veil: ramp(veil), drift: fit,
    }, dt));
    canvas.classList.add('ready');
    if (!still) wake();
  }
  function wake() { frame ||= requestAnimationFrame(paint); }
  function refresh() {
    before = 0;
    wake();
  }

  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    swimmer.look(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
  }, { passive: true, ...listen });
  document.addEventListener('visibilitychange', refresh, listen);
  reduced.addEventListener('change', refresh, listen);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    canvas.classList.remove('ready');
  }, listen);
  canvas.addEventListener('webglcontextrestored', () => {
    draw = createScene(canvas);
    lost = false;
    refresh();
  }, listen);
  const resize = new ResizeObserver(refresh);
  resize.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  visibility.observe(canvas);
  return () => {
    lifetime.abort();
    resize.disconnect();
    visibility.disconnect();
    cancelAnimationFrame(frame);
  };
}
