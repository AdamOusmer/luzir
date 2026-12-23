import { firstLightAt, firstLightReaches } from './first-light';

const rest = { x: 220, y: 82 };
const traceMs = 460;
const floodMs = 620;
const flareMs = 1300;
const studioMs = 900;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeOut = (value: number) => 1 - (1 - value) ** 3;

export function lightTitle(title: HTMLElement) {
  const root = document.documentElement;
  const art = title.querySelector('svg:not(.bloom)')!;
  const lamps = title.querySelectorAll('.lamp');
  const blooms = title.querySelectorAll<SVGGElement>('.glow');
  const letters = Array.from(title.querySelectorAll<SVGGElement>('.letter'), (group, i) => ({
    group,
    face: group.querySelector<SVGGElement>('.face')!,
    trace: group.querySelector<SVGPathElement>('.trace')!,
    flood: title.querySelector(`#title-flood-${i} .flood`)!,
    bloom: blooms[i],
    at: 0,
  }));
  const studio = title.querySelector<SVGGElement>('.studio')!;
  const strokes = Array.from(studio.querySelectorAll('path'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lamp = { ...rest };
  const target = { ...rest };
  let frame = 0;
  let playing = false;

  function placeLamp() {
    for (const light of lamps) {
      light.setAttribute('cx', lamp.x.toFixed(1));
      light.setAttribute('cy', lamp.y.toFixed(1));
    }
  }

  function toArtwork(clientX: number, clientY: number) {
    const box = art.getBoundingClientRect();
    const scale = 444 / box.width;
    return { x: (clientX - box.left) * scale - 2, y: (clientY - box.top) * scale - 3 };
  }

  function open() {
    playing = true;
    for (const [i, letter] of letters.entries()) {
      const box = letter.group.getBoundingClientRect();
      letter.at = firstLightReaches((box.left + box.width * .35) / innerWidth);
      letter.face.setAttribute('mask', `url(#title-flood-${i})`);
    }
    const studioAt = letters.at(-1)!.at + 160;
    const end = studioAt + Math.max(studioMs, flareMs);
    const area = studio.getBBox();
    const middle = area.x + area.width / 2;
    const offsets = strokes.map(stroke => {
      const box = stroke.getBBox();
      return middle - box.x - box.width / 2;
    });
    const began = performance.now();

    function tick(now: number) {
      const ms = now - began;
      for (const { group, face, trace, flood, bloom, at } of letters) {
        const drawn = clamp((ms - at + 170) / traceMs);
        const filled = easeOut(clamp((ms - at) / floodMs));
        const flare = clamp((ms - at) / flareMs);
        trace.style.strokeDashoffset = String(1 - drawn);
        trace.style.opacity = String(drawn && 1 - clamp((ms - at - 260) / 420));
        // The light comes from the folds below, so each letter fills upward.
        flood.setAttribute('y', String(-40 - 210 * filled));
        face.style.opacity = filled ? '1' : '0';
        bloom.style.opacity = String(filled);
        bloom.style.strokeWidth = String(9 * filled * (1 - flare) ** 2);
        group.setAttribute('transform', `translate(0 ${(7 * (1 - filled)).toFixed(2)})`);
      }
      const spread = clamp((ms - studioAt) / studioMs);
      strokes.forEach((stroke, i) => {
        stroke.style.opacity = String(clamp(spread * 1.8));
        stroke.setAttribute('transform', `translate(${(offsets[i] * .32 * (1 - easeOut(spread))).toFixed(3)} 0)`);
      });
      const away = clamp((ms - letters.at(-1)!.at - 200) / 900);
      const settle = away * away * (3 - 2 * away);
      const spark = toArtwork(firstLightAt(ms) * innerWidth, 0).x;
      lamp.x = Math.min(500, spark) * (1 - settle) + rest.x * settle;
      lamp.y = 120 * (1 - settle) + rest.y * settle;
      placeLamp();
      if (ms < end) frame = requestAnimationFrame(tick);
      else finish();
    }
    tick(began);
  }

  function finish() {
    playing = false;
    frame = 0;
    for (const { group, face, trace, bloom } of letters) {
      group.removeAttribute('transform');
      face.removeAttribute('mask');
      for (const part of [face, trace, bloom]) part.removeAttribute('style');
    }
    for (const stroke of strokes) {
      stroke.removeAttribute('style');
      stroke.removeAttribute('transform');
    }
    follow();
  }

  function follow() {
    if (playing) return;
    lamp.x += (target.x - lamp.x) * .09;
    lamp.y += (target.y - lamp.y) * .09;
    placeLamp();
    const settled = Math.abs(target.x - lamp.x) + Math.abs(target.y - lamp.y) < .3;
    frame = settled ? 0 : requestAnimationFrame(follow);
  }
  function aim(x: number, y: number) {
    target.x = x;
    target.y = y;
    if (!playing) frame ||= requestAnimationFrame(follow);
  }

  if (root.dataset.opening === 'dark') {
    const start = new MutationObserver(() => {
      start.disconnect();
      if (root.dataset.opening === 'lit') open();
    });
    start.observe(root, { attributeFilter: ['data-opening'] });
  }
  const header = title.closest('header')!;
  header.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduced.matches) return;
    const { x, y } = toArtwork(event.clientX, event.clientY);
    aim(Math.min(480, Math.max(-40, x)), Math.min(170, Math.max(-60, y)));
  }, { passive: true });
  header.addEventListener('pointerleave', () => aim(rest.x, rest.y));
}
