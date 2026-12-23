import luzir from '../../../design/atelier/luzir.svg?raw';
import studio from '../../../design/atelier/studio.svg?raw';
import { compiled, link, rest } from '../rest';
import { breathe } from '../travel/stage';
import shared from './shared.glsl?raw';
import skyFragment from './sky.frag?raw';
import particleFragment from './particles.frag?raw';
import particleVertex from './particles.vert?raw';

export interface Frame {
  swallow: number;
  charge: number;
  bang: number;
  time: number;
  aspect: number;
  pixel: number;
  pointer: [number, number];
  word: [x: number, y: number, halfWidth: number];
}

const screenVertex = `
out vec2 p;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  p = corner * vec2(aspect, 1.);
  gl_Position = vec4(corner, 0., 1.);
}`;

function startProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${shared}${source}`);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  link(gl, program);
  return program;
}

async function linked(gl: WebGL2RenderingContext, program: WebGLProgram) {
  await compiled(gl, [program]);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!);
  const scalars = (['swallow', 'charge', 'bang', 'time', 'aspect', 'pixel'] as const)
    .map(name => [name, gl.getUniformLocation(program, name)] as const);
  const pointer = gl.getUniformLocation(program, 'pointer');
  const word = gl.getUniformLocation(program, 'word');
  function use(frame: Frame) {
    gl.useProgram(program);
    for (const [name, location] of scalars) gl.uniform1f(location, frame[name]);
    gl.uniform2fv(pointer, frame.pointer);
    gl.uniform3fv(word, frame.word);
  }
  return { program, use };
}

async function decode(source: string) {
  const [, , width, height] = source.match(/viewBox="([^"]+)"/)![1].split(/[\s,]+/).map(Number);
  const image = new Image();
  image.src = 'data:image/svg+xml,' + encodeURIComponent(
    source.replace('<svg', `<svg width="${width * 4}" height="${height * 4}"`));
  await image.decode();
  return image;
}

// Matches the 444 × 160 lockup drawn by StudioTitle.
async function wordmarkPixels() {
  const [name, tagline] = await Promise.all([decode(luzir), decode(studio)]);
  const width = 900, height = 324;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  const taglineHeight = height * .0997;
  pen.drawImage(name, 0, 0, width, height * .675);
  pen.drawImage(tagline, width * .335, (height - taglineHeight) * .9655, width * .33, taglineHeight);
  return { width, height, data: pen.getImageData(0, 0, width, height).data };
}

const attributes = [['target', 2], ['seed', 4], ['kind', 1]] as const;
const floatsPerParticle = 7;
const particlesPerTask = 8_000;
const nextFrame = () => new Promise(requestAnimationFrame);

async function particles(count: number) {
  const { width, height, data } = await wordmarkPixels();
  const inked: number[] = [];
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] < 128) continue;
    // The thin STUDIO strokes need denser particles to stay legible.
    const density = i > width * height * .75 ? 3 : 1;
    for (let n = 0; n < density; n++) inked.push(i);
  }
  const result = new Float32Array(count * floatsPerParticle);
  for (let i = 0; i < count; i++) {
    if (i % particlesPerTask === 0) await rest();
    const cell = inked[Math.floor(Math.random() * inked.length)];
    const x = (cell % width + Math.random()) / width;
    const y = (Math.floor(cell / width) + Math.random()) / height;
    result.set([
      2 * x - 1, (1 - 2 * y) * height / width,
      Math.random(), Math.random(), Math.random(), Math.random(),
      Number(i % 5 < 4),
    ], i * floatsPerParticle);
  }
  return result;
}

export async function supernova(gl: WebGL2RenderingContext) {
  const count = matchMedia('(pointer: coarse)').matches ? 34_000 : 88_000;
  const programs = [
    startProgram(gl, screenVertex, skyFragment),
    startProgram(gl, particleVertex, particleFragment),
  ];
  await breathe();
  const data = await particles(count);
  await breathe();
  const sky = await linked(gl, programs[0]);
  const cloud = await linked(gl, programs[1]);

  await breathe();
  const fullscreen = gl.createVertexArray();
  const cloudLayout = gl.createVertexArray();
  gl.bindVertexArray(cloudLayout);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  let offset = 0;
  for (const [name, size] of attributes) {
    const location = gl.getAttribLocation(cloud.program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, floatsPerParticle * 4, offset * 4);
    offset += size;
  }

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.blendFunc(gl.ONE, gl.ONE);

  /** Loads the picture in strips, one per frame, because phones drop frames when it loads at once. */
  async function load(scene: HTMLCanvasElement, strips: number) {
    const { width, height } = scene;
    const strip = document.createElement('canvas');
    const pen = strip.getContext('2d')!;
    const rows = Math.ceil(height / strips);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (let top = 0; top < height; top += rows) {
      if (top) await nextFrame();
      strip.width = width;
      strip.height = Math.min(rows, height - top);
      pen.drawImage(scene, 0, -top);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, height - top - strip.height, gl.RGBA, gl.UNSIGNED_BYTE, strip);
    }
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function clear() {
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function draw(frame: Frame, density = 1) {
    gl.disable(gl.BLEND);
    gl.bindVertexArray(fullscreen);
    sky.use(frame);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.bindVertexArray(cloudLayout);
    cloud.use(frame);
    gl.drawArrays(gl.POINTS, 0, Math.round(count * density));
  }

  await breathe();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return { load, draw, clear };
}
