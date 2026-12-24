import { scrollTop } from '../../../layouts/page';
import { ramp } from '../../journey';
import { frameBudget } from '../../scene';
import { quality, onQuality } from '../../quality';
import { compiled, rest } from '../../rest';
import { makeWing } from './anatomy.js';
import { createScene, startPrograms } from './scene.js';

const pitch = 1;
const wingspan = .071;

// Where each butterfly drifts on the landing, as fractions of the viewport.
const garden = [
  { wide:[.84,.37], tall:[.17,.37], size:1.2 },
  { wide:[.14,.45], tall:[.2,.76], size:.85 },
  { tall:[.85,.7], size:.62 },
  { wide:[.24,.76], size:.68 },
];

// The leader circles the bloom and stays beside it.
function circle(travel, bloom, compact) {
  const angle = .55 + 2*Math.PI*ramp(travel,.05,.9);
  const reach = bloom.width*(compact ? .36 : .34);
  return {
    x: bloom.left + bloom.width*.5 + reach*Math.cos(angle),
    y: bloom.top + bloom.height*.3 - reach*.3*Math.sin(angle),
    front: Math.sin(angle) >= 0,
  };
}

// The others leave through the nearest side as the page descends.
function scatter(travel, [x,y], height) {
  const leave = ramp(travel,.04,.4);
  return {
    x: innerWidth*(x + leave*(x < .5 ? -.25-x : 1.25-x)),
    y: height*(y - .22*leave),
  };
}

const allowRestore = event => event.preventDefault();

export function openCompanion(canvas) {
  canvas.addEventListener('webglcontextlost',allowRestore);
  return canvas.getContext('webgl2', { alpha:true, antialias:true, depth:false });
}

export async function mountCompanion(canvas, flower) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-aspect-ratio:1/1), (max-width:700px)');
  const note = document.getElementById('note');
  const gl = openCompanion(canvas);
  if (!gl) return;
  let leader, others, attempt = 0;
  let frame = 0, last = 0, pace = 1/60;
  const due = frameBudget(60);
  let noteTop = note.offsetTop;
  let sceneHeight = canvas.parentElement.clientHeight;
  let canvasTop = canvas.offsetTop;
  const travelled = () => Math.min(1,scrollTop()/Math.max(1,noteTop));

  async function populate() {
    const current = ++attempt;
    const outdated = () => current !== attempt || gl.isContextLost();
    leader = undefined;
    const programs = startPrograms(gl);
    for (const forewing of [true, false]) {
      await rest();
      makeWing(forewing);
    }
    await compiled(gl,Object.values(programs).map(({ program }) => program));
    if (outdated()) return;
    const create = createScene(gl,programs);
    const flock = [];
    for (const spot of [{ size:1 },...garden]) {
      await rest();
      if (outdated()) return;
      flock.push({ ...spot, butterfly:create(flock.length ? [1.5,.4,.8] : [.7,.25,.5]) });
    }
    steer(travelled(),flock);
    for (const { butterfly } of flock) {
      await rest();
      if (outdated()) return;
      butterfly.advance(3+2*Math.random());
    }
    [leader,...others] = flock;
  }
  const halfHeight = size => .5*canvas.clientHeight/(sceneHeight*wingspan*size*(compact.matches ? .62 : 1));
  function send({ butterfly, size }, { x, y }) {
    const unit = 2*halfHeight(size)/canvas.clientHeight;
    const across = (x-canvas.clientWidth/2)*unit;
    const up = (canvas.clientHeight/2-(y-canvasTop))*unit;
    // Lies on the plane that faces the tilted camera.
    butterfly.flight.steer(across,up*Math.cos(pitch),-up*Math.sin(pitch));
  }
  function steer(travel, [leader,...others]) {
    const place = circle(travel,flower.getBoundingClientRect(),compact.matches);
    send(leader,place);
    canvas.style.zIndex = place.front ? 1 : -1;
    for (const other of others) {
      const spot = compact.matches ? other.tall : other.wide;
      if (spot) send(other,scatter(travel,spot,sceneHeight));
    }
  }
  function airborne(travel) {
    if (compact.matches && travel > .84) return [];
    const here = others.filter(({ tall, wide, butterfly }) =>
      (compact.matches ? tall : wide) && (travel < .4 || !butterfly.flight.settled()));
    return [...here,leader];
  }
  function paint(now) {
    frame = 0;
    const travel = travelled();
    const flying = airborne(travel);
    if (!flying.length) {
      last = 0;
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    if (due(now,travel,!last)) {
      steer(travel,[leader,...others]);
      // Average uneven frame intervals so the wings do not stutter.
      if (last) pace += (Math.min(.05,(now-last)/1000)-pace)*.2;
      last = now;
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const { butterfly, size } of flying) {
        const half = halfHeight(size);
        butterfly.advance(pace);
        butterfly.draw({
          pitch, halfHeight:half, eyeDistance:5*half,
          halfWidth:half*canvas.width/canvas.height, pixelHeight:canvas.height,
        });
      }
      canvas.classList.add('ready');
    }
    schedule();
  }
  const drawable = () => leader && !reduced.matches && !document.hidden && canvas.width && !gl.isContextLost();
  function schedule() {
    if (!frame && drawable()) frame = requestAnimationFrame(paint);
  }
  function fit() {
    noteTop = note.offsetTop;
    sceneHeight = canvas.parentElement.clientHeight;
    canvasTop = canvas.offsetTop;
    cancelAnimationFrame(frame);
    frame = last = 0;
    const { clientWidth:width, clientHeight:height } = canvas;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio,1.75,Math.sqrt(2_200_000/(width*height)))*quality();
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    gl.viewport(0,0,canvas.width,canvas.height);
    // Resizing clears the canvas, which would flash.
    if (drawable()) paint(performance.now());
  }
  function refresh() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    if (reduced.matches) gl.clear(gl.COLOR_BUFFER_BIT);
    schedule();
  }

  window.addEventListener('scroll', schedule, { passive: true });
  onQuality(fit);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  canvas.addEventListener('webglcontextlost',refresh);
  canvas.addEventListener('webglcontextrestored',() => populate().then(fit));
  try { await populate(); }
  finally { new ResizeObserver(fit).observe(canvas); }
}
