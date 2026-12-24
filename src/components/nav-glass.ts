import { buildDisplacementMap, isChromium } from '@liquidglassjs/core';
import { scrollEnd, scrollTop } from '../layouts/page';

const clamp = (v: number) => Math.max(0, Math.min(1, v));
function smooth(v: number) {
  const t = clamp(v);
  return t*t*(3-2*t);
}

export function setupNav(nav: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  const bridge = nav.querySelector<SVGPathElement>('.join path')!;
  const home = nav.querySelector<HTMLAnchorElement>('.home')!;
  const reveal = nav.querySelector<HTMLButtonElement>('.reveal')!;
  const links = nav.querySelectorAll<HTMLElement>('a, button[aria-haspopup]');
  const labels = Array.from(links).slice(1).map(element => ({ element, travel: 0 }));
  let width = 0, height = 0, lift = 0, logoTravel = 0;
  // Without a frame to melt into, the folded menu stays a bubble.
  let framed = !touch.matches;
  let expanded = false;
  let anchor = Math.max(0, scrollTop());
  let docked = anchor >= 28 && !reduced.matches;
  let position = Number(docked);
  let target = position;
  let frame = 0;
  let previous = 0;
  let direct = false;
  let duration = 0;
  const images = nav.querySelectorAll('feImage');
  let pillMap = '', bubbleMap = '', activeMap = '';

  function render(t: number) {
    // Scroll holds the bubble briefly. Direct interaction overlaps the
    // release and expansion so the links come back in one movement.
    const fold = direct ? smooth((t-.15)/.65) : smooth((t-.065)/.385);
    const rise = !framed ? 0 : direct ? smooth((t-.25)/.75) : smooth((t-.54)/.42);
    const join = !framed ? 0 : direct ? smooth((t-.69)/.31) : smooth((t-.77)/.23);
    const merge = !framed ? 0 : direct ? smooth((t-.69)/.31) : smooth((t-.80)/.17);
    const centre = width/2;
    const r = height/2;
    const half = centre - (centre-r)*fold + (30-r)*join;
    const gap = lift*(1-rise);
    nav.style.setProperty('--inset', (centre-half)+'px');
    nav.style.setProperty('--shift', logoTravel*fold+'px');
    // Each label follows its own point on the lens. The outer labels
    // dissolve first, and the same path runs backwards on interruption.
    labels.forEach(({ element, travel }, index) => {
      const fade = smooth((fold - (labels.length-1-index)*.045) / .50);
      element.style.setProperty('--travel', fold ? `translateX(${travel * fold}px)` : 'none');
      element.style.setProperty('--visibility', String(1-fade));
    });
    nav.style.setProperty('--gap', gap+'px');
    nav.style.setProperty('--radius', r*(1-join)+'px');
    nav.style.setProperty('--white', String(merge));
    nav.style.setProperty('--merge', smooth(merge/.8)*100+'%');

    const map = half < height ? bubbleMap : pillMap;
    if (map !== activeMap) {
      for (const image of images) image.setAttribute('href', map);
      activeMap = map;
    }

    // Stretch a narrow neck from the frame, then spread it around the
    // bubble. The outer shoulders meet the white border tangentially.
    if (!join) {
      bridge.removeAttribute('d');
      return;
    }
    const neck = half * join;
    const left = centre-neck, right = centre+neck;
    const y = -gap-1;
    const bottom = y + (gap+1+r*join)*smooth(join*3);
    const span = Math.min(24, width*.057);
    const bend = span*(1-join);
    const control = bottom - (bottom-y)*join*.65;
    bridge.setAttribute('d',
      `M${left-span} ${y}
       C${left-bend*.45} ${y} ${left-bend*.55} ${control} ${left} ${bottom}
       H${right} C${right+bend*.55} ${control} ${right+bend*.45} ${y} ${right+span} ${y} Z`);
  }

  // Reversals start at the current shape. No timers or idle animation loop.
  function tick(now: number) {
    const dt = Math.max(0, Math.min(now-previous, 50));
    previous = now;
    position = clamp(position + (target ? 1 : -1)*dt/duration);
    render(position);
    frame = position === target ? 0 : requestAnimationFrame(tick);
    if (!frame) sealGlass();
  }

  function sealGlass() {
    nav.classList.toggle('sealed', framed && !frame && docked && !expanded && position === 1);
  }

  function resize() {
    width = nav.offsetWidth;
    height = nav.offsetHeight;
    logoTravel = width/2 - home.offsetLeft - home.offsetWidth/2;
    for (const item of labels) {
      item.travel = width/2 - item.element.offsetLeft - item.element.offsetWidth/2;
    }
    lift = Math.max(10, Math.min(21, innerHeight*.0175+1));
    const optics = {
      height, radius: height/2, depth: 8, dome: 4,
      profile: 'circle', edge: .8, glow: .22,
    } as const;
    pillMap = buildDisplacementMap({ ...optics, width });
    bubbleMap = buildDisplacementMap({ ...optics, width: height });
    if (isChromium()) nav.style.setProperty('--optics', 'url(#nav-lens) blur(3px)');
    render(position);
  }

  function update(action: 'scroll' | 'interact' | 'snap') {
    const compact = docked && !expanded;
    nav.classList.toggle('compact', compact);
    nav.classList.toggle('expanded', expanded);
    for (const link of links) link.inert = compact;
    target = Number(compact);
    // Keep the current curve on mid-flight reversals to avoid a jump.
    if (!frame) direct = action === 'interact';
    duration = action === 'interact' ? (compact ? 460 : 360) : (compact ? 940 : 740);
    if (action === 'snap') {
      cancelAnimationFrame(frame);
      frame = 0;
      position = target;
      render(position);
      sealGlass();
    } else if (!frame && position !== target) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
      sealGlass();
    }
  }

  function setDirection(down: boolean) {
    if (reduced.matches || down === docked) return;
    docked = down;
    expanded = false;
    update('scroll');
  }

  function open() {
    if (!docked || expanded) return;
    expanded = true;
    update('interact');
  }
  function close() {
    if (!expanded) return;
    expanded = false;
    update('interact');
  }

  const events = new AbortController();
  const options = { signal: events.signal };
  reveal.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') open();
  }, options);
  reveal.addEventListener('click', event => {
    open();
    if (event.detail === 0) home.focus({ preventScroll: true });
  }, options);
  nav.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !nav.matches(':focus-within')) close();
  }, options);
  nav.addEventListener('focusout', event => {
    // Opening replaces the focused button with the home link.
    if (event.target !== reveal && !nav.contains(event.relatedTarget as Node | null)) close();
  }, options);
  nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded) {
      close();
      reveal.focus({ preventScroll: true });
    }
  }, options);
  document.addEventListener('pointerdown', event => {
    if (!nav.contains(event.target as Node)) close();
  }, options);
  // Track distance from the last turning point so tiny trackpad
  // corrections do not repeatedly open and close the navigation.
  // Avoid forcing layout after the scene has written its scroll transforms.
  let end = scrollEnd();
  const bounds = new ResizeObserver(() => { end = scrollEnd(); });
  bounds.observe(document.querySelector('main')!);
  function scroll() {
    const y = Math.max(0, Math.min(scrollTop(), end));
    if (docked) {
      anchor = Math.max(anchor, y);
      if (y > 0 && anchor-y < 8) return;
    } else {
      anchor = Math.min(anchor, y);
      if (y-anchor < 28) return;
    }
    anchor = y;
    setDirection(!docked);
  }
  function motion() {
    anchor = Math.max(0, scrollTop());
    docked = !reduced.matches && anchor >= 28;
    expanded = false;
    update('snap');
  }
  touch.addEventListener('change', () => {
    framed = !touch.matches;
    update('snap');
  }, options);
  const size = new ResizeObserver(resize);
  size.observe(nav);
  update('snap');
  window.addEventListener('scroll', scroll, { passive: true });
  reduced.addEventListener('change', motion);
  document.addEventListener('astro:before-swap', () => {
    events.abort();
    cancelAnimationFrame(frame);
    size.disconnect();
    bounds.disconnect();
    window.removeEventListener('scroll', scroll);
    reduced.removeEventListener('change', motion);
  }, { once: true });
}
