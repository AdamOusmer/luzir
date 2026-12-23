import { preload } from './preload';
import { staged } from './stage';
import { land } from './landing';

const coverMs = 780;
const landMs = 980;
const openMs = 1380;
const lightMs = 480;
const longestDownloadMs = 4000;
const longestStartMs = 6000;
const pause = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

export function setupTravel(veil: HTMLElement) {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { saveData } = (navigator as { connection?: { saveData?: boolean } }).connection ?? {};
  const words: Record<string, string> = JSON.parse(veil.dataset.words!);
  const order = Object.keys(words);
  const page = (path: string) => path.replace(/\.html$|\/+$/, '') || '/';
  const place = (path: string) => order.indexOf(page(path));
  let destination = '';
  let clearLanding = () => {};

  function announce(path: string) {
    const letters = [...(words[page(path)] ?? words['/']).replace(/\s/g, '\u00a0')];
    veil.querySelectorAll<HTMLElement>('.word').forEach(word => {
      word.style.setProperty('--count', String(letters.length));
      word.replaceChildren(...letters.map((letter, i) => {
        const span = document.createElement('span');
        span.style.setProperty('--i', String(i));
        span.textContent = letter;
        return span;
      }));
    });
  }

  async function arrive() {
    root.dataset.loading = 'on';
    const glow = (share: number) => veil.style.setProperty('--share', String(.5 + share / 2));
    await Promise.race([Promise.all([staged(glow), document.fonts.ready]), pause(longestStartMs)]);
    veil.style.setProperty('--share', '1');
    await pause(lightMs);
    root.dataset.travel = 'opening';
    delete root.dataset.loading;
    dispatchEvent(new Event('loader:leave'));
    const title = document.querySelector<HTMLElement>('main h1');
    clearLanding = land(veil.querySelector<HTMLElement>('.lit')!, title, landMs);
    await pause(openMs);
    if (destination) return;
    delete root.dataset.travel;
    clearLanding();
  }

  async function leave(href: string) {
    const first = !destination;
    destination = href;
    if (first) {
      // A project page would otherwise morph its poster on top of the veil.
      addEventListener('pageswap', ({ viewTransition }) => {
        viewTransition?.ready.catch(() => {});
        viewTransition?.skipTransition();
      }, { once: true });
      const way = place(new URL(href).pathname) < place(veil.dataset.here!) ? -1 : 1;
      veil.style.setProperty('--way', String(way));
      veil.style.setProperty('--share', '0');
      clearLanding();
      announce(new URL(href).pathname);
      root.dataset.travel = 'closing';
      veil.getBoundingClientRect();
      veil.style.setProperty('--share', '.5');
      void pause(coverMs).then(() => {
        // Hidden canvases stop drawing, which leaves the device free to load.
        if (destination) root.dataset.travel = 'covered';
      });
    } else announce(new URL(href).pathname);
    await Promise.all([pause(coverMs), Promise.race([preload(href), pause(longestDownloadMs)])]);
    if (destination !== href) return;
    try { sessionStorage.setItem('travel', `${Date.now()} ${veil.style.getPropertyValue('--way')}`); } catch {}
    location.assign(href);
  }

  function target(event: Event) {
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return;
    if (link.pathname === location.pathname && link.search === location.search) return;
    return link;
  }
  // A settled project poster opens onto the same poster, so it needs no cover.
  const settledPoster = (link: HTMLElement) =>
    link.matches('.next .poster a') && link.closest('.poster')!.getBoundingClientRect().top < innerHeight * .15;

  window.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = target(event);
    if (!link || reduced.matches || settledPoster(link)) return;
    event.preventDefault();
    if (destination !== link.href) void leave(link.href);
  });
  for (const type of ['pointerover', 'touchstart', 'focusin']) {
    document.addEventListener(type, event => {
      const link = !saveData && target(event);
      if (link) void preload(link.href);
    }, { passive: true });
  }
  // The back button can restore this page exactly as it was left, still covered.
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    destination = '';
    delete root.dataset.travel;
    announce(veil.dataset.here!);
  });

  if (root.dataset.travel === 'arriving') void arrive();
  else if (root.dataset.loading && !reduced.matches) {
    // Painting the veil once behind the loader makes its first appearance smooth.
    veil.classList.add('warming');
    addEventListener('loader:leave', () => veil.classList.remove('warming'), { once: true });
  }
}
