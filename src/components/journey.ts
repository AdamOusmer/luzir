// Distances are measured on resize. Scrolling only changes the active parts
// of the composition, so reversing a gesture retraces the same movement.
function ramp(value: number, start = 0, end = 1) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function journey(dive: HTMLElement, work: HTMLElement, footer: HTMLElement) {
  const title = dive.querySelector<HTMLElement>('header .intro')!;
  const actions = dive.querySelector<HTMLElement>('header aside');
  const sky = dive.querySelector<HTMLElement>('.hero-background')!;
  const rows = Array.from(work.querySelectorAll<HTMLElement>('.project'));
  const list = work.querySelector<HTMLElement>('.list')!;
  let height = 0, footerStart = 0;
  let positions: number[] = [];
  let lastHero = -1, lastWork = -1, lastFooter = -1;

  function measure() {
    height = innerHeight;
    footerStart = scrollY + footer.getBoundingClientRect().top - height;
    const top = work.getBoundingClientRect().top;
    positions = rows.map(row => (row.getBoundingClientRect().top - top) / height);
    lastWork = lastFooter = -1;
  }

  function update(scroll: number, descent: number, pastStudio: number, reduced: boolean) {
    if (!height) return;
    const exit = reduced ? 0 : ramp(descent, 0, .42);
    if (exit !== lastHero) {
      lastHero = exit;
      title.style.translate = `0 ${-7 * exit}svh`;
      title.style.scale = String(1 - .065 * exit);
      if (actions) actions.style.translate = `0 ${10 * exit}svh`;
    }

    const travel = reduced ? 1 : Math.min(1, Math.max(0, pastStudio / height));
    if (travel !== lastWork) {
      lastWork = travel;
      const progress = reduced ? 0 : ramp(travel);
      sky.style.setProperty('--drift', String(progress));
      list.style.setProperty('--line', String(ramp(travel, .06, .48)));
      rows.forEach((row, i) => {
        // Begin as each row crosses the bottom of the viewport.
        const start = Math.min(.6, Math.max(0, positions[i] - .08));
        const open = ramp(travel, start, start + .34);
        row.style.setProperty('--open', String(open));
      });
    }

    const landing = reduced ? 1 : ramp(scroll - footerStart, 0, height);
    if (landing !== lastFooter) {
      lastFooter = landing;
      footer.style.setProperty('--landing', String(landing));
      list.style.setProperty('--recede', String(reduced ? 0 : landing));
    }
  }
  return { measure, update };
}
