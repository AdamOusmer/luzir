import { dimStart, frameBudget, surfaceEnd } from '../scene';
import fragment from './light.frag?raw';
import { garnet, type Palette } from './colors';

const vertex = `
  attribute vec2 position;
  void main() { gl_Position = vec4(position, 0., 1.); }
`;

export function illuminate(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
  if (!context) return;
  const gl = context;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Light shader failed');
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const colors = Object.keys(garnet).map(key => ({
    key: key as keyof Palette,
    location: gl.getUniformLocation(program, key),
  }));
  function paint(palette: Palette) {
    for (const { key, location } of colors) gl.uniform3fv(location, palette[key]);
  }
  paint(garnet);
  canvas.parentElement!.classList.add('rendering');

  const dive = canvas.closest<HTMLElement & { progress?: number }>('.dive');
  const atmosphere = canvas.classList.contains('atmosphere');
  gl.uniform1i(gl.getUniformLocation(program, 'atmosphereOnly'), atmosphere ? 1 : 0);
  const studio = dive && !dive.querySelector('.ocean');
  const journey = gl.getUniformLocation(program, 'journey');
  const progress = gl.getUniformLocation(program, 'progress');
  gl.uniform1i(gl.getUniformLocation(program, 'softenIslands'), dive ? 1 : 0);

  gl.uniform2f(gl.getUniformLocation(program, 'stages'), dimStart, surfaceEnd);
  const size = gl.getUniformLocation(program, 'size');
  const time = gl.getUniformLocation(program, 'time');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const onPalette = (event: Event) => {
    paint((event as CustomEvent<Palette>).detail);
    refresh();
  };
  if (import.meta.env.DEV) canvas.addEventListener('palettechange', onPalette);
  let frame = 0;
  let elapsed = 0;
  let last = 0;
  let visible = false;
  let hold = false;
  const due = frameBudget();

  function draw(now: number) {
    const scroll = dive && !motion.matches ? (dive.progress ?? 0) : 0;
    // Leave the mist in place after the last island clears.
    const value = studio ? Math.min(scroll, .54) : scroll;
    if (!visible || document.hidden || !width) return;
    if (value >= surfaceEnd) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    if (due(now, scroll, !last)) {
      gl.uniform1f(journey, studio ? scroll : 0);
      gl.uniform1f(progress, value);
      const dt = last ? Math.max(0, Math.min(now - last, 100)) / 1000 : 0;
      elapsed += dt;
      last = now;
      gl.uniform1f(time, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!motion.matches && !hold && !atmosphere) frame = requestAnimationFrame(draw);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    draw(performance.now());
  }

  const viewportHeight = gl.getUniformLocation(program, 'viewportHeight');
  // The light field is soft. Text and the logo stay at full device resolution.
  // Keep the drawing buffer stable as the mobile browser bars slide in and out.
  const touch = matchMedia('(pointer: coarse)');
  let width = 0, height = 0;
  let resizeTimer = 0;
  function fit() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    const budget = atmosphere ? 320_000 : touch.matches ? 420_000 : 1_100_000;
    const scale = Math.min(devicePixelRatio, Math.sqrt(budget / (w * h)));
    const bufferWidth = Math.round(w * scale);
    const bufferHeight = Math.round(h * scale);
    if (canvas.width !== bufferWidth) canvas.width = bufferWidth;
    if (canvas.height !== bufferHeight) canvas.height = bufferHeight;
    gl.viewport(0, 0, bufferWidth, bufferHeight);
    gl.uniform2f(size, bufferWidth, bufferHeight);
    gl.uniform1f(viewportHeight, h);
    refresh();
  }
  const resize = new ResizeObserver(([entry]) => {
    clearTimeout(resizeTimer);
    if (touch.matches && width && Math.round(entry.contentRect.width) === width) {
      resizeTimer = window.setTimeout(fit, 140);
    } else fit();
  });
  resize.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }, { rootMargin: atmosphere ? '95% 0px' : '0px' });
  visibility.observe(canvas);

  // Leave the last sky frame behind the gallery instead of shading it twice
  // during the footer transition. The gallery remains pinned under the footer.
  const gallery = studio && dive.querySelector('#work');
  const resting = gallery ? new IntersectionObserver(([entry]) => {
    if (hold === entry.isIntersecting) return;
    hold = entry.isIntersecting;
    refresh();
  }, {rootMargin: '0px 0px -40px 0px', threshold: 0}) : null;
  if (gallery) resting?.observe(gallery);
  dive?.addEventListener('resurface', refresh);
  motion.addEventListener('change', refresh);
  if (import.meta.env.DEV) canvas.dispatchEvent(new Event('lightready'));
  document.addEventListener('visibilitychange', refresh);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    if (import.meta.env.DEV) canvas.removeEventListener('palettechange', onPalette);
    clearTimeout(resizeTimer);
    resize.disconnect();
    visibility.disconnect();
    resting?.disconnect();
    motion.removeEventListener('change', refresh);
    document.removeEventListener('visibilitychange', refresh);
    dive?.removeEventListener('resurface', refresh);
    canvas.parentElement!.classList.remove('rendering');
    canvas.style.visibility = 'hidden';
  }, { once: true });
  canvas.addEventListener('webglcontextrestored', () => {
    canvas.style.visibility = '';
    illuminate(canvas);
  }, { once: true });
}
