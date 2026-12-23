import { ready } from '../../creatures/jellyfish/gl';
import { createScene } from '../../creatures/jellyfish/scene';
import { createSwimmer } from '../../creatures/jellyfish/swim';
import { lenis } from '../../../layouts/scroll';
import { ramp } from '../../journey';
import { rest } from '../../rest';
import { frameBudget } from '../../scene';
import { createGlide, createStops, leanAt, stepScreens, stopAt } from '../timing';
import { nebula } from './nebula';
import { between, shots } from './shots';

const settleAfterMs = 160;
const settleSeconds = .8;

export async function descend(stage: HTMLElement) {
  const root = document.documentElement;
  if (root.dataset.descent !== 'on') return;
  const [sky, front] = stage.querySelectorAll('canvas');
  const panels = Array.from(stage.querySelectorAll<HTMLElement>('.view'), view => ({
    view,
    words: view.querySelector<HTMLElement>('.words')!,
    preview: view.querySelector<HTMLElement>('.preview'),
    cluster: view.querySelector<HTMLElement>('.cluster'),
  }));
  const stops = Array.from(document.querySelectorAll<HTMLElement>('.stop'));
  const entries = Array.from(stage.querySelectorAll<HTMLElement>('.index a'));
  const footer = document.querySelector('footer');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const last = panels.length - 1;
  const giveUp = (reason?: unknown) => {
    delete root.dataset.descent;
    for (const { words, preview, cluster } of panels) [words, preview, cluster].forEach(part => part?.removeAttribute('style'));
    if (reason instanceof Error) console.error(reason);
  };

  // The titles are pinned, so their addresses move to the place where each one rests.
  stops.forEach((stop, index) => {
    const { view } = panels[index + 1];
    stop.id = view.id;
    view.removeAttribute('id');
    if (location.hash === `#${stop.id}`) stop.scrollIntoView();
  });

  let gesture = false, lastGesture = 0;
  const setup = new AbortController();
  const early = { passive: true, signal: setup.signal };
  const noticed = () => { gesture = true; lastGesture = performance.now(); };
  addEventListener('wheel', event => { if (!event.ctrlKey && event.deltaY) noticed(); }, early);
  addEventListener('touchend', noticed, early);
  addEventListener('click', () => { gesture = false; }, early);

  let drawSky: Awaited<ReturnType<typeof nebula>>, drawJelly: ReturnType<typeof createScene>;
  try {
    const night = nebula(sky);
    await rest();
    drawJelly = createScene(front);
    [drawSky] = await Promise.all([night, ready(front.getContext('webgl2')!)]);
    if ([sky, front].some(canvas => canvas.getContext('webgl2')!.isContextLost())) throw new Error('Graphics context lost');
  } catch (reason) {
    stops.forEach((stop, index) => {
      panels[index + 1].view.id = stop.id;
      stop.removeAttribute('id');
    });
    return giveUp(reason);
  } finally { setup.abort(); }

  let width = 1, height = 1, origin = 0, showing = false;
  function measure() {
    width = stage.clientWidth || innerWidth || 1;
    height = stage.offsetHeight || innerHeight || 1;
    origin = stage.parentElement!.getBoundingClientRect().top + scrollY;
  }
  measure();
  const position = () => ((lenis?.targetScroll ?? scrollY) - origin) / height / stepScreens;
  const route = createStops(position(), last);
  let current = route.current;
  const glide = createGlide(current);
  let touching = false, settledBy = 0;

  function settle(now: number) {
    if (!gesture || touching || now - lastGesture < settleAfterMs) return;
    gesture = false;
    const from = position();
    if (!lenis || from > last || from < 0 || Math.abs(from - current) < .01) return;
    settledBy = now + settleSeconds * 1000 + 50;
    lenis.scrollTo(origin + stopAt(current) * height, { duration: settleSeconds });
  }

  const swimmer = createSwimmer();
  let frame = 0, before = 0, veil = 0, journey = current;
  let backdrop = 1, detail = 1, late = 0;
  const pace: number[] = [];
  let refresh = 1000 / 60;
  const paceDue = frameBudget(60), skyDue = frameBudget(30), idleDue = frameBudget(30);
  let lastActive = performance.now();
  let undrawn = 0;

  const painted = new WeakMap<HTMLElement, Record<string, string>>();
  function paint(el: HTMLElement, prop: string, value: string) {
    let cache = painted.get(el);
    if (!cache) painted.set(el, cache = {});
    if (cache[prop] === value) return;
    cache[prop] = value;
    el.style.setProperty(prop, value);
  }

  function place() {
    const [x, y] = swimmer.gaze;
    panels.forEach(({ view, words, preview, cluster }, index) => {
      const away = index - journey, far = Math.abs(away), seen = far < .5;
      const slide = (part: HTMLElement, distance: number) => {
        paint(part, 'transform', `translate3d(${(away * width * distance).toFixed(1)}px, 0, 0)`);
        paint(part, 'opacity', (1 - ramp(far, .06, .5)).toFixed(3));
        paint(part, 'will-change', 'transform, opacity');
      };
      slide(words, .1);
      if (preview) slide(preview, .2);
      if (cluster && seen) {
        paint(cluster, '--look-x', Math.min(1, Math.max(-1, x * 1.4 - .4)).toFixed(2));
        paint(cluster, '--look-y', Math.min(1, Math.max(-1, -y * 1.4)).toFixed(2));
      }
      view.classList.toggle('here', Math.abs(away) < .24);
    });
    entries.forEach((entry, index) => {
      paint(entry, '--lit', Math.max(0, 1 - Math.abs(index + 1 - journey)).toFixed(3));
      if (index + 1 === current) entry.setAttribute('aria-current', 'true');
      else entry.removeAttribute('aria-current');
    });
  }

  function render(now: number) {
    frame = 0;
    // The footer swallows this scene, then covers it completely.
    const ending = footer?.getBoundingClientRect().top ?? 0;
    const covered = !reduced.matches && ending < -1.8 * height;
    if (!showing || covered || document.hidden) { before = 0; return; }
    // The footer copies both canvases as it arrives, and one not drawn in that very frame reads as blank.
    const arriving = ending < 0;
    if (!reduced.matches && !paceDue(now, 0, !before || arriving)) { wake(); return; }
    const interval = before ? now - before : 16, dt = Math.min(.05, Math.max(.001, interval / 1000));
    before = now;
    if (now > settledBy) current = route.follow(position());
    const target = leanAt(position(), current, last);
    if (reduced.matches) {
      glide.jump(current);
      journey = current;
      veil = 1;
    } else {
      if (pace.length < 40 && pace.push(interval) === 40) refresh = Math.max(1000 / 60, pace.sort((a, b) => a - b)[4]);
      late = interval > refresh * 1.45 && interval < 200 ? late + 1 : Math.max(0, late - .5);
      if (late > 24) {
        late = 0;
        if (backdrop > .5) backdrop *= .82;
        else if (detail > .6) detail *= .88;
      }
      veil = Math.min(1, veil + dt / 1.6);
      settle(now);
      glide.advance(target, dt);
      journey = Math.min(last, Math.max(0, glide.value));
      swimmer.advance(dt, glide.speed);
    }

    const aspect = width / height;
    const from = Math.min(last - 1, Math.floor(journey)), part = ramp(journey - from);
    const shot = between(shots[from], shots[from + 1], part);
    const fit = Math.min(1, aspect * 1.08);
    const upright = aspect <= 1;
    const idle = !reduced.matches && !arriving && now - lastActive > 1200 && Math.abs(target - journey) < .002;
    if (!idle || skyDue(now, 0, false)) {
      drawSky({ time: swimmer.time, camera: shot.camera, dive: shot.dive, lean: swimmer.gaze, crowd: shot.crowd, near: shot.near }, backdrop);
    }
    undrawn += dt;
    if (!idle || idleDue(now, 0, false)) {
      drawJelly(swimmer.pose({
        size: shot.size * fit,
        centre: [upright ? 0 : shot.centre[0] * aspect, shot.centre[1] + (upright ? .12 : 0)],
        turn: shot.turn, tilt: shot.tilt, heart: shot.heart, veil: ramp(veil), drift: fit,
      }, reduced.matches ? 0 : undrawn), detail);
      undrawn = 0;
      paint(front, 'opacity', shot.light.toFixed(3));
      place();
    }
    if (!reduced.matches) wake();
  }
  function wake() { frame ||= requestAnimationFrame(render); }

  new IntersectionObserver(([entry]) => {
    showing = entry.isIntersecting;
    wake();
  }).observe(sky);
  addEventListener('resize', () => { measure(); wake(); });
  let touched = false;
  function moved() { lastActive = lastGesture = performance.now(); }
  addEventListener('scroll', () => {
    lastActive = performance.now();
    if (touched) lastGesture = lastActive;
    wake();
  }, { passive: true });
  addEventListener('wheel', event => {
    if (event.ctrlKey || !event.deltaY) return;
    gesture = true;
    touched = false;
    settledBy = 0;
    moved();
  }, { passive: true });
  addEventListener('touchstart', () => { gesture = touching = touched = true; settledBy = 0; }, { passive: true });
  addEventListener('click', () => { gesture = false; settledBy = 0; }, true);
  for (const type of ['touchend', 'touchcancel']) addEventListener(type, () => { touching = false; moved(); }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', wake);
  for (const canvas of [sky, front]) canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    frame = -1;
    giveUp();
  });
  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    lastActive = performance.now();
    swimmer.look(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
  }, { passive: true });

  panels.forEach(({ view }, index) => view.addEventListener('focusin', event => {
    if (root.dataset.descent !== 'on' || !(event.target as Element).matches(':focus-visible')) return;
    const top = index ? stops[index - 1].getBoundingClientRect().top + scrollY : origin;
    if (Math.abs(scrollY - top) < height * stepScreens * .3) return;
    if (lenis) lenis.scrollTo(top, { duration: 1.4 });
    else scrollTo(0, top);
  }));
}
