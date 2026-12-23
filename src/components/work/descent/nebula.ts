import skyFragment from './sky.frag?raw';
import veilFragment from './veil.frag?raw';
import starVertex from './star.vert?raw';
import starFragment from './star.frag?raw';
import screenVertex from '../../creatures/jellyfish/screen.vert?raw';
import { measured, mesh, program, ready, target, type Target } from '../../creatures/jellyfish/gl';
import { crowd, passers, school } from './school';

const skyVertex = `
uniform float aspect;
out vec2 p;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  p = corner * vec2(aspect, 1.);
  gl_Position = vec4(corner, 0., 1.);
}`;

export async function nebula(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })!;
  canvas.style.visibility = 'hidden';
  const sky = program(gl, skyVertex, skyFragment), star = program(gl, starVertex, starFragment);
  const stars = mesh(gl, Float32Array.from({ length: 1300 * 4 }, Math.random), 4), empty = gl.createVertexArray();
  const veil = program(gl, screenVertex, veilFragment);
  const [swim, pass] = await Promise.all([school(gl, crowd, .92), school(gl, passers, .4), ready(gl)]);

  // The nebula and the passers are all blur, so they are painted small and stretched.
  const coarseness = 4;
  let gas: Target | undefined;
  const box = measured(canvas);
  const shared = { aspect: 0, pixel: 0 } as Record<string, number | number[]>;

  return (values: { time: number; camera: [number, number]; dive: number; lean: [number, number]; crowd: number; near: number }, quality: number) => {
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(1_200_000 / (box.width * box.height))) * quality;
    const width = Math.round(box.width * scale), height = Math.round(box.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      if (gas) { gl.deleteFramebuffer(gas.frame); gl.deleteTexture(gas.texture); }
      gas = target(gl, Math.ceil(width / coarseness), Math.ceil(height / coarseness), gl.RGB10_A2);
    }
    if (!gas) return;
    Object.assign(shared, values);
    shared.aspect = width / height;
    shared.pixel = height / box.height;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gas.frame);
    gl.viewport(0, 0, gas.width, gas.height);
    sky(shared);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    pass(gas.width, gas.height, values.time, values.camera, values.lean, values.near * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.bindTexture(gl.TEXTURE_2D, gas.texture);
    gl.bindVertexArray(empty);
    veil({ image: 0, time: values.time });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    star(shared);
    stars();
    swim(width, height, values.time, values.camera, values.lean, values.crowd);
    canvas.style.visibility = '';
  };
}
