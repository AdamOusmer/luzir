import body from './body.glsl?raw';
import bellVertex from './bell.vert?raw';
import bellFragment from './bell.frag?raw';
import armVertex from './arm.vert?raw';
import armFragment from './arm.frag?raw';
import threadVertex from './thread.vert?raw';
import threadFragment from './thread.frag?raw';
import haloVertex from './halo.vert?raw';
import haloFragment from './halo.frag?raw';
import screenVertex from './screen.vert?raw';
import blurFragment from './blur.frag?raw';
import finishFragment from './finish.frag?raw';
import { measured, program, sheets, target, type Target } from './gl';

export interface Pose {
  time: number; beat: number; charge: number; size: number; veil: number;
  centre: [number, number]; heart: number[]; view: number[]; past: Float32Array; trail: Float32Array;
}

export function createScene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false })!;
  const float = gl.getExtension('EXT_color_buffer_float');
  const format = float ? gl.RGBA16F : gl.RGBA8, glowFormat = float ? gl.R11F_G11F_B10F : gl.RGBA8;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const bell = program(gl, body + bellVertex, 'const float TAU = 6.2831853;\n' + bellFragment);
  const arm = program(gl, body + armVertex, armFragment);
  const thread = program(gl, body + threadVertex, threadFragment);
  const halo = program(gl, body + haloVertex, haloFragment);
  const blur = program(gl, screenVertex, blurFragment), finish = program(gl, screenVertex, finishFragment);

  const [domeCols, domeRows] = coarse ? [128, 56] : [192, 84];
  const [armAcross, armAlong] = coarse ? [6, 90] : [10, 150];
  const threadAlong = coarse ? 56 : 96;
  const bloomLevels = coarse ? 3 : 4;
  const dome = sheets(gl, 1, domeCols, domeRows, 2, (_, u, v) => [u, v]);
  const arms = sheets(gl, 4, armAcross, armAlong, 3, (copy, across, along) => [across * 2 - 1, along, copy]);
  const threads = sheets(gl, 48, 1, threadAlong, 3, (copy, across, along) => [copy, along, across * 2 - 1]);
  const empty = gl.createVertexArray();
  gl.clearColor(0, 0, 0, 0);

  let width = 0, height = 0;
  let scene: Target, blooms: Target[] = [], buffer: WebGLFramebuffer | null = null, store: WebGLRenderbuffer | null = null;

  const box = measured(canvas);
  const shared = { aspect: 0, pixel: 0, front: 0 } as Record<string, number | number[] | Float32Array>;

  function fit(quality: number) {
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt((coarse ? 1_100_000 : 2_400_000) / (box.width * box.height))) * quality;
    const wide = Math.round(box.width * scale), tall = Math.round(box.height * scale);
    if (wide === width && tall === height) return;
    if (buffer) {
      for (const { frame, texture } of [scene, ...blooms]) { gl.deleteFramebuffer(frame); gl.deleteTexture(texture); }
      gl.deleteFramebuffer(buffer);
      gl.deleteRenderbuffer(store);
    }
    width = canvas.width = wide;
    height = canvas.height = tall;
    scene = target(gl, width, height, format);
    blooms = Array.from({ length: bloomLevels }, (_, i) => target(gl, Math.max(2, width >> i + 2), Math.max(2, height >> i + 2), glowFormat));
    const samples = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES)?.[0] ?? 0);
    buffer = gl.createFramebuffer();
    store = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.bindRenderbuffer(gl.RENDERBUFFER, store);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store);
  }

  function screen(to: Target | null, from: WebGLTexture, set: () => void) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    gl.viewport(0, 0, to?.width ?? width, to?.height ?? height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from);
    set();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return (pose: Pose, quality = 1) => {
    fit(quality);
    Object.assign(shared, pose);
    shared.aspect = width / height;
    shared.pixel = 2 / box.height;
    shared.front = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    halo(shared);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    bell(shared);
    dome();
    arm(shared);
    arms();
    thread(shared);
    threads();
    shared.front = 1;
    bell(shared);
    dome();
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.frame);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
    gl.bindVertexArray(empty);
    let from = scene;
    for (const to of blooms) {
      const { width: w, height: h, texture } = from;
      screen(to, texture, () => blur({ image: 0, texel: [1 / w, 1 / h], strength: 1 }));
      from = to;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = blooms.length - 1; i > 0; i--) {
      const { width: w, height: h, texture } = blooms[i];
      screen(blooms[i - 1], texture, () => blur({ image: 0, texel: [1 / w, 1 / h], strength: .85 }));
    }
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, blooms[0].texture);
    screen(null, scene.texture, () => finish({ image: 0, bloom: 1, veil: pose.veil }));
  };
}
