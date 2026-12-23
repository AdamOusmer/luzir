import jellyFragment from './jelly.frag?raw';
import { ramp } from '../../journey';
import type { GL } from '../../creatures/jellyfish/gl';
import { compiled, link } from '../../rest';

const vertex = `
attribute vec2 corner;
uniform vec2 size, centre, pose;
varying vec2 local;
void main() {
  local = corner * vec2(1.95, 3.1) + vec2(0., 1.3);
  float c = cos(pose.y), s = sin(pose.y);
  vec2 pos = centre + mat2(c, s, -s, c) * local * pose.x / size;
  gl_Position = vec4((pos - .5) * vec2(2., -2.), 0., 1.);
}`;

// `x` runs from the left edge at -1 to the right at 1, and `clear` is the gap kept in the middle.
export interface Swimmer { x: number; y: number; radius: number; depth: number; seed: number; tilt: number; warmth: number; clear: number; soft?: number }

// A receding crowd. The nearer ones keep to the sides and leave the middle to the large one.
export const crowd: Swimmer[] = Array.from({ length: 28 }, (_, i) => {
  const at = (salt: number) => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };
  const depth = .10 + .74 * (i / 27) ** 1.5;
  const side = i % 2 ? 1 : -1;
  return {
    x: side * at(1) * .96, y: (i * .381966 + .56) % 1, depth,
    radius: .013 + .165 * depth ** 1.5, seed: at(2) * 24, tilt: side * -.12 + .4 * (at(3) - .5), warmth: at(4), clear: .10 + .24 * depth,
  };
});
// Out of focus, right against the lens.
export const passers: Swimmer[] = [
  { x: -.36, y: .62, radius: .34, depth: 1.5, seed: 4.2, tilt: .34, warmth: .92, clear: .3, soft: 1.5 },
  { x: .34, y: .10, radius: .42, depth: 1.75, seed: 9.1, tilt: -.38, warmth: .06, clear: .3, soft: 2 },
];

export async function school(gl: GL, swimmers: Swimmer[], strength: number) {
  const handle = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, jellyFragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(handle, 0, 'corner');
  link(gl, handle);
  await compiled(gl, [handle]);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle)!);
  const at = Object.fromEntries(['size', 'centre', 'pose', 'time', 'pulse', 'colour'].map(name => [name, gl.getUniformLocation(handle, name)]));
  const corners = gl.createVertexArray();
  gl.bindVertexArray(corners);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  return (width: number, height: number, time: number, camera: [number, number], lean: [number, number], presence: number) => {
    gl.useProgram(handle);
    gl.uniform2f(at.size, width, height);
    gl.uniform1f(at.time, time);
    gl.bindVertexArray(corners);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const span = Math.min(width * 1.1, height);
    swimmers.forEach(({ x, y, radius, depth, seed, tilt, warmth, clear, soft = 1 }, index) => {
      const reveal = ramp(presence * swimmers.length - index * .8, 0, 5);
      if (!reveal) return;
      const r = radius * span / height, above = 4.8 * r, room = 1 + above + 2 * r;
      const rise = y - time * .006 * (.4 + depth) - camera[1] * .62 * depth;
      const place = ((rise % 1) + 1) % 1 * room - above + r;
      // Crossing the middle takes a moment, so a passing jellyfish never rests behind the large one.
      const sweep = x + time * .004 * depth * Math.sign(tilt) - camera[0] * .8 * depth;
      const across = (((sweep + 1) % 2) + 2) % 2 - 1, edge = .56 + 2.4 * radius * span / width;
      const column = .5 + clear * Math.tanh(across * 7) + (edge - clear) * across;
      const phase = time * (.72 + .12 * Math.cos(seed)) + seed;
      const stroke = .5 + .5 * Math.cos(phase - .2 * Math.sin(phase));
      const power = .19 + .58 * (.5 + .5 * Math.cos(phase + .32)) ** 2;
      const tint = warmth * warmth * (3 - 2 * warmth);
      gl.uniform2f(at.pose, radius * span, tilt + .08 * Math.sin(time * .16 + seed));
      gl.uniform4f(at.pulse, .78 * soft / (radius * span), seed, stroke, power);
      gl.uniform4f(at.colour, .11 + .89 * tint, .86 - .57 * tint, .86 - .49 * tint,
        reveal * strength * Math.min(1, .10 + 1.1 * depth ** 1.2));
      gl.uniform2f(at.centre, column - lean[0] * .022 * depth + .012 * Math.sin(time * .13 + seed), place + lean[1] * .02 * depth);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    gl.disable(gl.BLEND);
  };
}
