import { compiled, rest } from '../../rest';
import { makeWing } from './anatomy.js';
import { createScene, startPrograms } from './scene.js';
import { createPerformance } from './performance.js';

// Seconds, counted from the moment the wings start to close into the mark.
const markBegins = .22;
const markDone = 1.05;
const markWidth = 1.8;
const eye = 3.4;
const smooth = t => t*t*(3-2*t);

/** Resolves once the butterfly is on screen, with a function that turns it into the studio mark. */
export async function mountArrival(canvas, progress = () => 1) {
  const gl = canvas.getContext('webgl2',{ alpha:true, antialias:true, depth:false });
  if (!gl) throw new Error('WebGL 2 is unavailable');
  const { clientWidth:width, clientHeight:height } = canvas;
  const ratio = Math.min(devicePixelRatio,1.75,Math.sqrt(2_200_000/(width*height)));
  canvas.width = Math.round(width*ratio);
  canvas.height = Math.round(height*ratio);
  gl.viewport(0,0,canvas.width,canvas.height);

  const pose = createPerformance();
  const programs = startPrograms(gl);
  for (const forewing of [true, false]) {
    await rest();
    makeWing(forewing);
  }
  await compiled(gl, Object.values(programs).map(({ program }) => program));
  const create = createScene(gl,programs);
  await rest();
  const butterfly = create(undefined,pose);
  const halfHeight = height/(2*Math.min(height*.27,width*.36));
  let done, last = 0, pace = 1/60, frame = 0;
  butterfly.advance(.5);
  await rest();
  butterfly.prepareEmblem();
  await rest();
  if (!canvas.isConnected) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return;
  }

  return new Promise(shown => {
    function paint(now) {
      if (last) pace += (Math.min(.05,(now-last)/1000)-pace)*.25;
      last = now;
      pose.open(progress());
      butterfly.advance(pace);
      const seconds = pose.settledFor();
      const amount = smooth(Math.min(1,Math.max(0,(seconds-markBegins)/(markDone-markBegins))));
      gl.clear(gl.COLOR_BUFFER_BIT);
      butterfly.draw({
        pitch:0, halfHeight, eyeDistance:eye*halfHeight, halfWidth:halfHeight*width/height, pixelHeight:canvas.height,
        emblem:done && { amount, center:pose.position, size:markWidth },
      });
      shown(becomeMark);
      if (amount === 1) done();
      frame = requestAnimationFrame(paint);
    }
    function becomeMark() {
      pose.settle();
      return new Promise(resolve => { done = resolve; });
    }
    becomeMark.stop = () => {
      cancelAnimationFrame(frame);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    frame = requestAnimationFrame(paint);
  });
}
