import { paint } from './paint';

// Distances are measured on resize. Scrolling only changes the active parts
// of the composition, so reversing a gesture retraces the same movement.
export function ramp(value: number, start = 0, end = 1) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function journey(dive: HTMLElement, work: HTMLElement) {
  const title = dive.querySelector<HTMLElement>('header .intro')!;
  const actions = dive.querySelector<HTMLElement>('header aside');
  const sky = dive.querySelector<HTMLElement>('.hero-background')!;
  const screen = dive.querySelector<HTMLElement>('#studio')!;
  const lines = Array.from(work.querySelectorAll<HTMLElement>('.pearl-wave'));
  let height = 0;
  let positions: number[] = [];
  let lastHero = -1, lastPast = -1;

  function measure() {
    height = screen.offsetHeight;
    const top = work.getBoundingClientRect().top;
    positions = lines.map(line => {
      const box = line.getBoundingClientRect();
      return (box.top + box.height / 2 - top) / height;
    });
    lastPast = -1;
  }

  function update(descent: number, pastStudio: number, reduced: boolean) {
    if (!height) return;
    const exit = reduced ? 0 : ramp(descent, 0, .42);
    if (exit !== lastHero) {
      lastHero = exit;
      title.style.translate = `0 ${-7 * exit}svh`;
      title.style.scale = String(1 - .065 * exit);
      if (actions) actions.style.translate = `0 ${10 * exit}svh`;
    }

    const past = reduced ? Infinity : pastStudio / height;
    if (past === lastPast) return;
    lastPast = past;
    paint(sky, '--drift', String(reduced ? 0 : ramp(past)));
    // Each line fills with light as it rises to the middle of the screen.
    lines.forEach((line, i) => {
      paint(line, '--progress', String(ramp(past - positions[i], .04, .5)));
    });
  }
  return { measure, update };
}
