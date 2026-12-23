import { frameBudget } from '../../scene';
import { createScene } from './scene.js';

const restingPitch = 1;

export function mountButterfly(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: false });
  if (!gl) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const follow = canvas.dataset.follow !== undefined;
  const lifetime = new AbortController();
  const listen = { signal: lifetime.signal };
  const range = [1.5, 0.45, 0.8];
  const create = () => createScene(gl)(range);
  let butterfly = create();
  let frame = 0, last = 0, visible = true, paused = false, warmed = false;
  let halfWidth = 2, halfHeight = 2;
  let yaw = 0, pitch = restingPitch, targetYaw = 0, targetPitch = restingPitch;
  let pace = 1 / 60;
  const due = frameBudget(60);
  let pointer = null, lastX = 0, lastY = 0;

  const moving = () => !paused && !reduced.matches;
  const turning = () => Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > 0.0005;

  function paint(now) {
    frame = 0;
    if (!due(now, 0, !last)) {
      schedule();
      return;
    }
    // Average uneven frame intervals so the wings do not stutter.
    if (last) pace += (Math.min(0.05, (now - last) / 1000) - pace) * 0.2;
    const dt = last ? pace : 0;
    last = now;
    if (dt && moving()) butterfly.advance(dt);
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt * 10);
    yaw += (targetYaw - yaw) * ease;
    pitch += (targetPitch - pitch) * ease;
    gl.clear(gl.COLOR_BUFFER_BIT);
    butterfly.draw({
      yaw, pitch, halfWidth, halfHeight, eyeDistance: 10, pixelHeight: canvas.height,
      focus: follow ? butterfly.flight.drift : undefined,
    });
    canvas.classList.add('ready');
    if (moving() || turning()) schedule();
  }
  function schedule() {
    if (!frame && visible && !document.hidden && canvas.width && !gl.isContextLost()) frame = requestAnimationFrame(paint);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    schedule();
  }
  function fit() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio, 1.75, Math.sqrt(2_200_000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const closeness = follow ? 1.45 : 2.2;
    halfHeight = Math.max(closeness, (1.6 * height) / width);
    halfWidth = (halfHeight * width) / height;
    range[0] = follow ? 1.8 : Math.max(0.35, Math.min(1.8, halfWidth - 1.7));
    range[1] = 0.22;
    range[2] = Math.min(0.7, halfHeight * 0.2);
    if (!warmed) {
      butterfly.advance(4);
      warmed = true;
    }
    refresh();
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (pointer !== null || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
  }, listen);
  function turn(x, y) {
    targetYaw += x;
    targetPitch = Math.max(0.1, Math.min(1.45, targetPitch + y));
    schedule();
  }
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer) return;
    turn((event.clientX - lastX) * 0.006, (event.clientY - lastY) * 0.006);
    lastX = event.clientX;
    lastY = event.clientY;
  }, listen);
  canvas.addEventListener('lostpointercapture', () => { pointer = null; }, listen);
  canvas.addEventListener('keydown', (event) => {
    const turns = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] };
    if (event.key === ' ') {
      if (!event.repeat) paused = !paused;
      refresh();
    } else if (turns[event.key]) turn(...turns[event.key]);
    else return;
    event.preventDefault();
  }, listen);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.classList.remove('ready');
  }, listen);
  canvas.addEventListener('webglcontextrestored', () => {
    butterfly = create();
    warmed = false;
    fit();
  }, listen);
  reduced.addEventListener('change', refresh, listen);
  document.addEventListener('visibilitychange', refresh, listen);
  const resize = new ResizeObserver(fit);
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
