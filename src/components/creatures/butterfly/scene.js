import { link } from '../../rest';
import { garnet } from '../../hero/colors';
import { createFlight } from './flight.js';
import { bendCore, bendWing, fieldSize, makeCore, makeWing } from './anatomy.js';
import { makeEmblem, settle } from './emblem.js';
import { createMotes, createTrail, moteCount, wakeColumns, wakeRows, wakeStride } from './wake.js';
import lightSource from './light.glsl?raw';
import spaceSource from './space.glsl?raw';
import wingVertex from './wing.vert?raw';
import wingFragment from './wing.frag?raw';
import coreVertex from './core.vert?raw';
import coreFragment from './core.frag?raw';
import wakeVertex from './wake.vert?raw';
import wakeFragment from './wake.frag?raw';
import moteVertex from './mote.vert?raw';
import moteFragment from './mote.frag?raw';

const flightStep = 1 / 120;
const wakeStep = 1 / 50;

function start(gl, vertex, fragment) {
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, '#version 300 es\n' + spaceSource + vertex],
    [gl.FRAGMENT_SHADER, '#version 300 es\n' + lightSource + fragment],
  ];
  const shaders = sources.map(([kind, source]) => {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  link(gl, program);
  const uniforms = new Map();
  const uniform = (name) => {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
    return uniforms.get(name);
  };
  return { program, shaders, uniform };
}

function finish(gl, { program, shaders, uniform }) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw Error(shaders.map((shader) => gl.getShaderInfoLog(shader)).find(Boolean) || gl.getProgramInfoLog(program));
  }
  for (const shader of shaders) gl.deleteShader(shader);
  gl.useProgram(program);
  gl.uniform3fv(uniform('rimLeft'), garnet.rimLeft);
  gl.uniform3fv(uniform('rimRight'), garnet.rimRight);
}

/** Starts every shader at once, so the driver can compile them side by side. */
export function startPrograms(gl) {
  return {
    wing: start(gl, wingVertex, wingFragment),
    core: start(gl, coreVertex, coreFragment),
    wake: start(gl, wakeVertex, wakeFragment),
    mote: start(gl, moteVertex, moteFragment),
  };
}

function ribbonIndices() {
  const indices = [];
  for (let row = 0; row < wakeRows - 1; row++) {
    for (let column = 0; column < wakeColumns - 1; column++) {
      const a = row * wakeColumns + column, c = a + wakeColumns;
      indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  return indices;
}

function createMesh(gl, stride, attributes, length, indices, fixed) {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, length * 4, gl.DYNAMIC_DRAW);
  let offset = 0;
  attributes.forEach((size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    offset += size;
  });
  if (fixed) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, fixed, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(attributes.length);
    gl.vertexAttribPointer(attributes.length, 2, gl.FLOAT, false, 0, 0);
  }
  if (indices) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  }
  return {
    upload(data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    },
    draw(data) {
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (data) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      if (indices) gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      else gl.drawArrays(gl.POINTS, 0, length / stride);
    },
  };
}

function wingTextures(gl, wing) {
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  const field = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, field);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, ...fieldSize, 0, gl.RED, gl.FLOAT, wing.field);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const markings = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, markings);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wing.markings);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return { field, markings };
}

function shapeWing(vertices, shape, side, state, position, frame) {
  const { rest, columns, rows, forewing } = shape;
  const width = columns + 1;
  for (let i = 0; i < rest.length / 2; i++) {
    bendWing(vertices, i * 6, rest[i * 2], rest[i * 2 + 1], side, state, forewing, position, frame);
  }
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const at = (row * width + column) * 6;
      const left = (row * width + Math.max(0, column - 1)) * 6;
      const right = (row * width + Math.min(columns, column + 1)) * 6;
      const above = (Math.max(0, row - 1) * width + column) * 6;
      const below = (Math.min(rows, row + 1) * width + column) * 6;
      const ax = vertices[right] - vertices[left], ay = vertices[right + 1] - vertices[left + 1], az = vertices[right + 2] - vertices[left + 2];
      const bx = vertices[above] - vertices[below], by = vertices[above + 1] - vertices[below + 1], bz = vertices[above + 2] - vertices[below + 2];
      const nx = side * (ay * bz - az * by), ny = side * (az * bx - ax * bz), nz = side * (ax * by - ay * bx);
      const size = Math.hypot(nx, ny, nz) || 1;
      vertices[at + 3] = nx / size;
      vertices[at + 4] = ny / size;
      vertices[at + 5] = nz / size;
    }
  }
}

// Butterflies share their programs, wing textures and scratch buffers.
export function createScene(gl, programs = startPrograms(gl)) {
  const shapes = [makeWing(true), makeWing(false)];
  for (const program of Object.values(programs)) finish(gl, program);
  const textures = shapes.map((shape) => wingTextures(gl, shape));
  const core = makeCore();
  const coreVertices = new Float32Array(core.length * 5);
  const wakeVertices = new Float32Array(wakeRows * wakeColumns * wakeStride);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return (range, flight = createFlight(range)) => createButterfly(gl, { programs, shapes, textures, core, coreVertices, wakeVertices }, flight);
}

function createButterfly(gl, { programs, shapes, textures, core, coreVertices, wakeVertices }, flight) {
  const wings = [-1, 1].flatMap((side) => [1, 0].map((lobe) => {
    const shape = shapes[lobe];
    const length = (shape.rest.length / 2) * 6;
    return {
      side, lobe, shape,
      state: flight.wings[(side > 0 ? 2 : 0) + lobe],
      vertices: new Float32Array(length),
      mesh: createMesh(gl, 6, [3, 3], length, shape.indices, shape.coordinates),
      margin: new Float32Array(6),
      source: new Float32Array(3),
      trail: createTrail(lobe ? 0.24 : 0.15, side * 1.7 + lobe * 2.3),
    };
  }));
  const margins = wings.map(({ margin }) => margin);
  const coreMesh = createMesh(gl, 5, [3, 2], coreVertices.length);
  const wakeMesh = createMesh(gl, wakeStride, [3, 2], wakeVertices.length, ribbonIndices());
  const motes = createMotes();
  const moteMesh = createMesh(gl, 5, [3, 2], moteCount * 5);
  let clock = 0;
  let pieces;
  function emblemPieces() {
    return pieces ??= wings.map(({ lobe }) => makeEmblem().filter(piece => +piece.forewing === 1 - lobe).map(piece => {
      const length = (piece.rest.length / 2) * 6;
      return { piece, vertices: new Float32Array(length), mesh: createMesh(gl, 6, [3, 3], length, piece.indices, piece.coordinates) };
    }));
  }

  function step(dt) {
    clock += dt;
    const substeps = Math.ceil(dt / flightStep);
    for (let i = 0; i < substeps; i++) flight.step(dt / substeps);
    // A posed butterfly leaves no trail.
    if (flight.still) return;
    const frame = flight.frame();
    const level = flight.frame(true);
    for (const { shape, side, state, margin, source, trail } of wings) {
      shape.wake.forEach(([span, chord], i) =>
        bendWing(margin, i * 3, span, chord, side, state, shape.forewing, flight.position, frame));
      const [span, chord] = [0, 1].map((axis) => (shape.wake[0][axis] + shape.wake[1][axis]) / 2);
      bendWing(source, 0, span * 0.62, chord * 0.8, side, flight.calm, shape.forewing, flight.drift, level);
      // A little of the wingbeat rolls down the ribbon.
      for (let axis = 0; axis < 3; axis++) {
        source[axis] += 0.14 * ((margin[axis] + margin[axis + 3]) / 2 - source[axis]);
      }
      trail.step(source, dt, clock);
    }
    motes.step(margins, dt, clock);
  }

  function advance(seconds) {
    const steps = Math.ceil(seconds / wakeStep);
    for (let i = 0; i < steps; i++) step(seconds / steps);
  }

  /** `emblem` closes the wings into the studio mark, facing a camera with no pitch: { amount, center, size }. */
  function draw({ yaw = 0, pitch, focus = [0, 0, 0], halfWidth, halfHeight, eyeDistance, pixelHeight, emblem }) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const view = [cy, sy * sp, -sy * cp, 0, cp, sp, sy, -cy * sp, cy * cp];
    const reach = Math.max(1, halfWidth);
    function use({ program, uniform }) {
      gl.useProgram(program);
      gl.uniformMatrix3fv(uniform('view'), false, view);
      gl.uniform3f(uniform('lens'), eyeDistance / halfWidth, eyeDistance / halfHeight, eyeDistance);
      gl.uniform3fv(uniform('focus'), focus);
      gl.uniform1f(uniform('clock'), clock);
      gl.uniform1f(uniform('reach'), reach);
      gl.uniform1f(uniform('emblem'), emblem?.amount ?? 0);
      return uniform;
    }
    const towardEye = (vector) => vector[0] * view[2] + vector[1] * view[5] + vector[2] * view[8];

    const pixels = pixelHeight / (2 * halfHeight);
    const wakeUniform = use(programs.wake);
    if (!flight.still) for (const { side, lobe, trail, margin } of wings) {
      gl.uniform1f(wakeUniform('wingSide'), side);
      gl.uniform1f(wakeUniform('strength'), lobe ? 0.8 : 1);
      trail.write(wakeVertices, view, margin);
      wakeMesh.draw(wakeVertices);
    }

    const frame = flight.frame();
    const dorsal = towardEye(frame.up) > 0;
    const nearSide = towardEye(frame.right) * Math.sin(flight.wings[0].root.value) * (dorsal ? -1 : 1);
    const layer = ({ side, lobe }) => side * Math.sign(nearSide || 1) * 2 + (lobe === 0) * (dorsal ? 1 : -1);
    const ordered = wings.slice().sort((a, b) => layer(a) - layer(b));
    function drawCore() {
      bendCore(coreVertices, core, flight.abdomen.value, flight.position, frame);
      gl.uniform1f(use(programs.core)('pixels'), pixels);
      coreMesh.draw(coreVertices);
    }
    if (!dorsal) drawCore();
    for (const wing of ordered) {
      const uniform = use(programs.wing);
      gl.uniform1i(uniform('field'), 0);
      gl.uniform1i(uniform('markings'), 1);
      gl.uniform1f(uniform('wingSide'), wing.side);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[wing.lobe].field);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures[wing.lobe].markings);
      if (emblem) {
        for (const { piece, vertices, mesh } of emblemPieces()[wings.indexOf(wing)]) {
          shapeWing(vertices, piece, wing.side, wing.state, flight.position, frame);
          settle(vertices, piece, wing.side, emblem);
          mesh.draw(vertices);
        }
        continue;
      }
      shapeWing(wing.vertices, wing.shape, wing.side, wing.state, flight.position, frame);
      wing.mesh.draw(wing.vertices);
    }
    if (dorsal) drawCore();

    if (flight.still) return;
    const moteUniform = use(programs.mote);
    gl.uniform1f(moteUniform('pointScale'), pixelHeight);
    moteMesh.draw(motes.write());
  }
  return { advance, draw, flight, prepareEmblem: emblemPieces };
}
