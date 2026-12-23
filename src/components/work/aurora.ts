import source from './aurora.frag?raw';
import { calm, onArrival, whileSeen } from './liveness';
import { look, pointer } from './gaze';
import { quality } from '../quality';
import { compiled, link } from '../rest';

async function painter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  canvas.style.visibility = 'hidden';
  const program = gl.createProgram()!;
  const vertex = 'attribute vec2 position; void main() { gl_Position = vec4(position, 0., 1.); }';
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  link(gl, program);
  await compiled(gl, [program]);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const [size, time, lean, rise] = ['size', 'time', 'lean', 'rise'].map(uniform);
  return (seconds: number, tilt: number, height: number) => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, Math.sqrt(900_000 / (w * h))) * quality();
    const width = Math.round(w * scale), tall = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== tall) {
      canvas.width = width;
      canvas.height = tall;
      gl.viewport(0, 0, width, tall);
    }
    gl.uniform2f(size, width, tall);
    gl.uniform1f(time, seconds);
    gl.uniform1f(lean, tilt);
    gl.uniform1f(rise, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.style.visibility = '';
  };
}

export async function aurora(scene: HTMLElement) {
  const canvas = scene.querySelector('canvas')!;
  let paint: Awaited<ReturnType<typeof painter>> = null;
  const mascots = Array.from(scene.querySelectorAll('svg'), svg => ({
    svg, eyes: svg.querySelector<SVGElement>('.eyes')!, gaze: { x: 0, y: 0 }, near: false,
  }));
  let elapsed = 20, tilt = 0, height = calm.matches ? 1 : .15, arrived = calm.matches;

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    paint = null;
    canvas.hidden = true;
  });
  const painted = await painter(canvas);
  if (!canvas.hidden) paint = painted;

  whileSeen(scene, (_, dt) => {
    elapsed += dt;
    const target = pointer.x < 0 ? 0 : pointer.x / innerWidth * 2 - 1;
    tilt += (target - tilt) * (1 - Math.exp(-dt * 1.6));
    if (arrived) height += (1 - height) * (1 - Math.exp(-dt * 1.5));
    paint?.(elapsed, tilt, height);
    for (const mascot of mascots) {
      const box = mascot.svg.getBoundingClientRect();
      const x = box.left + box.width / 2, y = box.top + box.height / 2;
      look(mascot.eyes, mascot.gaze, x, y, dt, 0, 5);
      const near = Math.hypot(pointer.x - x, pointer.y - y) < box.width * .55;
      if (near && !mascot.near) mascot.svg.classList.add('hop');
      mascot.near = near;
    }
  });
  for (const { svg } of mascots) {
    svg.addEventListener('animationend', event => {
      if (event.animationName.includes('hop')) svg.classList.remove('hop');
    });
  }
  onArrival(scene, () => {
    arrived = true;
    scene.classList.add('arrived');
  });
}
