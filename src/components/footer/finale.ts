import { scroller } from '../../layouts/scroll';
import { breathe } from '../travel/stage';
import { decodeArtwork, snapshot } from './snapshot';
import { supernova, type Frame } from './supernova';

const settledSeconds = 9;
const captureAttempts = 5;
const swallowed = .62;
const slowFrameMs = 24;
const qualitySteps = [
  { resolution: 1, density: 1 },
  { resolution: .78, density: .8 },
  { resolution: .58, density: .62 },
];
const clamp = (value: number, limit = 1) => Math.min(limit, Math.max(0, value));

function fit(canvas: HTMLCanvasElement, width: number, height: number, resolution: number) {
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2_600_000 / (width * height))) * resolution;
  const bufferWidth = Math.round(width * scale), bufferHeight = Math.round(height * scale);
  if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
  if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
}

export async function mountFinale(footer: HTMLElement) {
  const canvas = footer.querySelector('canvas')!;
  const title = footer.querySelector<HTMLElement>('.wordmark')!;
  const main = document.querySelector('main')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  // Resizing after the context exists waits for everything the graphics chip still has to draw.
  fit(canvas, canvas.clientWidth, canvas.clientHeight, qualitySteps[0].resolution);
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, depth: false });
  if (!gl) throw new Error('WebGL 2 is unavailable');
  await breathe();
  let [scene, artwork] = await Promise.all([supernova(gl), decodeArtwork(main)]);

  let aim: Frame['pointer'] | undefined;
  let pointer: Frame['pointer'] | undefined;
  let word: Frame['word'] = [0, .2, .8];
  let bang = 0, time = 0, last = 0, frame = 0;
  let width = 0, height = 0;
  let lossTimer = 0;
  let shown = 0, density = 1;
  let quality = 0, adapting = touch.matches, slowBefore = Infinity;
  let intervals: number[] = [];
  let detonated = false, visible = false, captured = false, capturing = false;

  function allocate() {
    fit(canvas, width, height, qualitySteps[quality].resolution);
    gl!.viewport(0, 0, canvas.width, canvas.height);
  }

  // Low power mode caps the frame rate itself, so stop once a step brings no gain.
  function adapt(interval: number) {
    intervals.push(interval);
    if (intervals.length < 20) return;
    const typical = intervals.sort((a, b) => a - b)[10];
    intervals = [];
    if (typical < slowFrameMs) return;
    if (typical > slowBefore * .88 || quality === qualitySteps.length - 1) {
      adapting = false;
      return;
    }
    slowBefore = typical;
    quality++;
    allocate();
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h || (w === width && h === height)) return;
    if (w !== width) captured = false;
    width = w;
    height = h;
    allocate();
    let x = title.offsetWidth / 2, y = title.offsetHeight / 2;
    for (let node: HTMLElement | null = title; node && node !== canvas.parentElement; node = node.offsetParent as HTMLElement | null) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    word = [(2 * x - w) / h, 1 - 2 * y / h, title.offsetWidth / h];
    cancelAnimationFrame(frame);
    last = 0;
    tick(performance.now());
  }

  // Lenis eases wheel scrolling. Touch scrolling needs its own easing here.
  // Holding still until the scene is copied hides the cost of copying it.
  function ease(target: number, dt: number) {
    if (!touch.matches || Math.abs(target - shown) < .0004) return target;
    if (!captured) return target && target < swallowed ? shown : target;
    const settling = target ? .085 : .035;
    return shown + (target - shown) * (1 - Math.exp(-dt / settling));
  }

  // Requesting the frame from a task puts it after the scene's own callbacks,
  // while the WebGL canvases it drew can still be read.
  function capture(attempt = 1) {
    capturing = true;
    setTimeout(() => requestAnimationFrame(async () => {
      const past = Math.max(0, -footer.getBoundingClientRect().top - height);
      const drawnWidth = width, loading = scene;
      const { picture, complete } = snapshot(canvas, main, past, artwork);
      // On phones, reading the copy before the graphics chip finishes it holds up the scroll.
      if (touch.matches) await breathe();
      if (attempt < captureAttempts && !complete()) return capture(attempt + 1);
      await loading.load(picture, touch.matches ? 4 : 1);
      if (width !== drawnWidth || scene !== loading) return capture(attempt);
      capturing = false;
      captured = true;
    }));
  }

  function setDetonated(value: boolean) {
    detonated = value;
    footer.classList.toggle('detonated', value);
  }

  function frameAt(swallow: number, charge: number): Frame {
    return {
      swallow, charge, bang, time, word,
      pointer: pointer ?? [-9, -9],
      aspect: canvas.width / canvas.height,
      pixel: canvas.height / height,
    };
  }

  function tick(now: number) {
    frame = 0;
    if (!visible || !width || gl!.isContextLost()) return;
    const interval = last ? now - last : 0;
    const { top, height: length } = footer.getBoundingClientRect();
    const target = reduced.matches ? 1 : clamp(-top / Math.max(1, length - height));
    const previous = shown;
    const dt = Math.min(.1, interval / 1000);
    shown = ease(target, dt);
    // Settled particles only shimmer, so spare the battery between frames.
    if (touch.matches && shown === previous && bang > 6 && interval && interval < 30) {
      wake();
      return;
    }
    last = now;
    time += dt;
    const charge = Math.max(0, (shown - .26) / .74);
    const swallow = clamp(shown / swallowed);
    if (!shown && !target) captured = false;
    else if (target && target < swallowed && !captured && !capturing) capture();

    if (reduced.matches) {
      setDetonated(true);
      bang = settledSeconds;
    } else {
      if (!detonated && charge > .965) setDetonated(true);
      else if (detonated && charge < .72) setDetonated(false);
      bang = detonated ? Math.min(60, bang + dt) : Math.max(0, Math.min(bang, 2.6) - dt * 3.4);
    }
    footer.classList.toggle('pulling', swallow > .08);

    if (aim) {
      pointer ??= aim;
      pointer = [pointer[0] + (aim[0] - pointer[0]) * .11, pointer[1] + (aim[1] - pointer[1]) * .11];
    }
    if (adapting && swallow && interval && bang < 6) adapt(interval);
    density += (qualitySteps[quality].density - density) * Math.min(1, dt * 2);
    if (swallow && (captured || swallow === 1)) scene.draw(frameAt(swallow, charge), density);
    else scene.clear();
    if (!reduced.matches) wake();
  }
  function wake() {
    if (visible) frame ||= requestAnimationFrame(tick);
  }

  function jump(top: number) {
    if (scroller) scroller.scrollTo(top, { immediate: true });
    else scrollTo({ top, behavior: 'instant' });
  }

  await breathe();
  // One pixel is enough to prepare the shaders.
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, 1, 1);
  scene.draw(frameAt(.5, 0));
  gl.disable(gl.SCISSOR_TEST);
  scene.clear();
  await breathe();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    wake();
  }).observe(footer);

  footer.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduced.matches) return;
    const box = canvas.getBoundingClientRect();
    aim = [
      (2 * (event.clientX - box.left) - box.width) / box.height,
      1 - 2 * (event.clientY - box.top) / box.height,
    ];
  }, { passive: true });
  footer.addEventListener('focusin', () => {
    if (!detonated) jump(document.documentElement.scrollHeight - innerHeight);
  });
  // The pinned scene counts as on screen, so the browser will not reveal it.
  for (const type of ['focusin', 'input']) main.addEventListener(type, () => {
    const { top } = footer.getBoundingClientRect();
    if (!reduced.matches && top < 0) jump(scrollY + top);
  });
  function waitForContext() {
    clearTimeout(lossTimer);
    if (!document.hidden) lossTimer = window.setTimeout(() => footer.classList.add('plain'), 1500);
  }
  // Phones drop the context while the browser is in the background.
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    waitForContext();
  });
  document.addEventListener('visibilitychange', () => {
    if (gl.isContextLost()) waitForContext();
  });
  canvas.addEventListener('webglcontextrestored', async () => {
    clearTimeout(lossTimer);
    try {
      scene = await supernova(gl);
      captured = false;
      allocate();
      footer.classList.remove('plain');
      wake();
    } catch {
      footer.classList.add('plain');
    }
  });
  reduced.addEventListener('change', wake);
  footer.classList.add('ready');
}
