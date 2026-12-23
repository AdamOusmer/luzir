import { compiled, link } from '../../rest';

export type GL = WebGL2RenderingContext;
type Value = number | number[] | Float32Array;

type Started = { handle: WebGLProgram; finish: () => void };
const started = new WeakMap<GL, Started[]>();

/** Compiles in the background. The first use waits for the result, unless `ready` already has. */
export function program(gl: GL, vertex: string, fragment: string) {
  const handle = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
    return shader;
  });
  gl.bindAttribLocation(handle, 0, 'grid');
  gl.bindAttribLocation(handle, 0, 'seed');
  link(gl, handle);
  const slots = new Map<string, { at: WebGLUniformLocation; type: number }>();
  let finished = false;
  function finish() {
    if (finished) return;
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      throw new Error(shaders.map(shader => gl.getShaderInfoLog(shader)).join('\n') || gl.getProgramInfoLog(handle)!);
    }
    finished = true;
    shaders.forEach(shader => gl.deleteShader(shader));
    for (let i = 0; i < gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(handle, i)!;
      slots.set(name.replace('[0]', ''), { at: gl.getUniformLocation(handle, name)!, type });
    }
  }
  started.set(gl, [...started.get(gl) ?? [], { handle, finish }]);
  return (values: Record<string, Value>) => {
    finish();
    gl.useProgram(handle);
    for (const name in values) {
      const slot = slots.get(name), value = values[name];
      if (!slot) continue;
      if (slot.type === gl.SAMPLER_2D) gl.uniform1i(slot.at, value as number);
      else if (slot.type === gl.FLOAT) gl.uniform1f(slot.at, value as number);
      else if (slot.type === gl.FLOAT_VEC2) gl.uniform2fv(slot.at, value as number[]);
      else if (slot.type === gl.FLOAT_VEC3) gl.uniform3fv(slot.at, value as number[]);
      else if (slot.type === gl.FLOAT_VEC4) gl.uniform4fv(slot.at, value as number[]);
      else gl.uniformMatrix3fv(slot.at, false, value as number[]);
    }
  };
}

/** Resolves once every program started on this context can draw. Rejects if one of them is broken. */
export async function ready(gl: GL) {
  const programs = started.get(gl) ?? [];
  started.delete(gl);
  await compiled(gl, programs.map(({ handle }) => handle));
  if (!gl.isContextLost()) for (const { finish } of programs) finish();
}

export function mesh(gl: GL, points: number[] | Float32Array, size: number, indices?: number[]) {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
  if (indices) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return () => {
    gl.bindVertexArray(vao);
    if (indices) gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(gl.POINTS, 0, points.length / size);
  };
}

// Several copies of one sheet. `point` maps a cell of a copy to its vertex.
export function sheets(gl: GL, copies: number, columns: number, rows: number, size: number,
  point: (copy: number, column: number, row: number) => number[]) {
  const points: number[] = [], indices: number[] = [];
  for (let copy = 0; copy < copies; copy++) {
    const start = points.length / size;
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
      points.push(...point(copy, column / columns, row / rows));
    }
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const a = start + row * (columns + 1) + column, b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return mesh(gl, points, size, indices);
}

export interface Target { frame: WebGLFramebuffer; texture: WebGLTexture; width: number; height: number }
export function target(gl: GL, width: number, height: number, format: number): Target {
  const texture = gl.createTexture()!, frame = gl.createFramebuffer()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { frame, texture, width, height };
}

export function measured(canvas: HTMLCanvasElement) {
  const box = { width: canvas.clientWidth, height: canvas.clientHeight };
  new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width && contentRect.height) [box.width, box.height] = [contentRect.width, contentRect.height];
  }).observe(canvas);
  return box;
}
