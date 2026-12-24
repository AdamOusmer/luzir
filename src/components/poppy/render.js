import { scrollTop } from '../../layouts/page';
import { ramp } from '../journey';
import { frameBudget } from '../scene';
import { quality, onQuality } from '../quality';
import { compiled, link, rest } from '../rest';
import { garnet } from '../hero/colors';
import { withRimLight } from '../hero/rim-light';
import cameraView from './camera.glsl?raw';
import vertex from './flower.vert?raw';
import fragment from './flower.frag?raw';
import { bloomShaders, createBloom } from './bloom.js';
import { createPollen, pollenShaders } from './pollen.js';
import { pulse } from './pulse.js';
import { bud, flower, growFlower, half, heart, joint, layout, spadixPart, stemPart, stride } from './model.js';

// Speed of the petals, their light and the falling grains.
const pace = .55;

function startProgram(gl,[vertex,fragment]) {
  const program = gl.createProgram();
  for (const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  link(gl,program);
  return program;
}

async function compile(gl,sources) {
  const programs = sources.map(source => startProgram(gl,source));
  await compiled(gl,programs);
  for (const program of programs) {
    if (gl.getProgramParameter(program,gl.LINK_STATUS)) continue;
    const logs = gl.getAttachedShaders(program)?.map(shader => gl.getShaderInfoLog(shader)) ?? [];
    throw Error([...logs,gl.getProgramInfoLog(program)].filter(Boolean).join('\n'));
  }
  return programs;
}

// The indices are ordered by part.
function firstIndex(list,vertices,part) {
  let low = 0, high = list.length;
  while (low < high) {
    const middle = (low+high)>>1;
    if (vertices[stride*list[middle]+8] >= part) high = middle; else low = middle+1;
  }
  return low;
}

// Uploads one flower and returns a function that draws it.
function createPlant(gl,program,plant,{ vertices, indices, coarse }) {
  const uniform = name => gl.getUniformLocation(program,name);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  let offset = 0;
  const attributes = Object.entries(layout).map(([name,size]) => {
    const attribute = { location:gl.getAttribLocation(program,name), size, offset };
    offset += 4*size;
    return attribute;
  });
  const colors = plant.spathes.flatMap(({ dyes }) => dyes)
    .flatMap(hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255));
  const dyes = uniform('dyes[0]'), light = uniform('pulse'), presence = uniform('presence');
  const vectors = ['axis','lead','at'].map(name => [uniform(name),plant[name]]);
  const numbers = ['size','supple','strength'].map(name => [uniform(name),plant[name]]);
  const [fine,rough] = [indices,coarse].map(list => {
    const elements = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,list,gl.STATIC_DRAW);
    const bounds = Array.from({ length:spadixPart+2 },(_,id) => firstIndex(list,vertices,id));
    return { elements, part:id => gl.drawElements(gl.TRIANGLES,bounds[id+1]-bounds[id],gl.UNSIGNED_SHORT,2*bounds[id]) };
  });
  const petals = plant.spathes.map((_,id) => id);

  return (seconds,shown,lightOnly) => {
    const { elements, part } = lightOnly ? rough : fine;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
    for (const { location, size, offset } of attributes) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,4*stride,offset);
    }
    for (const [location,value] of vectors) gl.uniform3fv(location,value);
    for (const [location,value] of numbers) gl.uniform1f(location,value);
    const { core, edge } = pulse(seconds-plant.delay);
    gl.uniform3fv(dyes,colors);
    gl.uniform2f(light,core,edge);
    gl.uniform1f(presence,shown);

    // Flowers are drawn from back to front, each with its own depth.
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    part(spadixPart);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    part(stemPart);
    // Nested cups sort themselves: far walls outside in, near walls inside out.
    gl.depthMask(false);
    gl.cullFace(gl.FRONT);
    petals.forEach(part);
    gl.cullFace(gl.BACK);
    petals.toReversed().forEach(part);
  };
}

async function grow(plant) {
  const steps = growFlower(plant);
  for (;;) {
    await rest();
    const { done, value } = steps.next();
    if (done) return value;
  }
}

async function renderer(gl) {
  const [program,blur,glow,grains] = await compile(gl,[
    [cameraView+vertex,withRimLight(fragment)], ...bloomShaders, pollenShaders,
  ]);
  const bloom = createBloom(gl,blur,glow);
  const uniform = name => gl.getUniformLocation(program,name);
  const mesh = await grow(flower);
  const drawFlower = createPlant(gl,program,flower,mesh);
  const pollen = createPollen(gl,grains,mesh.vertices);
  const drawHalf = createPlant(gl,program,half,await grow(half));
  const drawBud = createPlant(gl,program,bud,await grow(bud));
  await rest();
  gl.useProgram(program);
  gl.uniform3fv(uniform('joint'),joint);
  gl.uniform3fv(uniform('rimLeft'),garnet.rimLeft);
  gl.uniform3fv(uniform('rimRight'),garnet.rimRight);
  const time = uniform('time'), glowing = uniform('glowing');
  const orbit = uniform('orbit'), stemEnd = uniform('stemEnd');
  gl.enable(gl.DEPTH_TEST);
  // The projection flips y, which mirrors the mesh winding.
  gl.frontFace(gl.CW);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);

  let lastYaw;
  return (seconds,dt,compact,yaw,pitch,company) => {
    function drawGarden(lightOnly) {
      gl.useProgram(program);
      gl.uniform1f(glowing,lightOnly ? 1 : 0);
      gl.enable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (company && !compact) drawHalf(seconds,company,lightOnly);
      if (company) drawBud(seconds,company,lightOnly);
      drawFlower(seconds,1,lightOnly);
      pollen.draw(gl.drawingBufferHeight*(lightOnly ? .5 : 1));
    }
    pollen.step(dt,seconds,yaw,pitch,pulse(seconds).core);
    gl.useProgram(program);
    gl.uniform1f(time,seconds);
    gl.uniform1f(stemEnd,compact ? .68 : 1.12);
    gl.uniform2f(orbit,yaw,pitch);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    drawGarden(false);
    bloom(() => drawGarden(true),yaw !== lastYaw);
    lastYaw = yaw;
  };
}

// Keeps the halo behind the bloom as the flower turns.
function followBloom(canvas,yaw,pitch) {
  const [x,y,z] = heart;
  const across = x*Math.cos(yaw)-z*Math.sin(yaw), depth = x*Math.sin(yaw)+z*Math.cos(yaw);
  const down = y*Math.cos(pitch)-depth*Math.sin(pitch);
  const { style } = canvas.parentElement;
  style.setProperty('--bloom-x',`${(joint[0]+across+20)/4.6}%`);
  style.setProperty('--bloom-y',`${(joint[1]+down-60)/7.9}%`);
}

function fit(canvas,share = quality()) {
  const ratio = Math.min(devicePixelRatio,1.5,1440/Math.max(1,canvas.clientWidth))*share;
  const width = Math.round(canvas.clientWidth*ratio);
  const height = Math.round(canvas.clientHeight*ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

export async function mountFlower(canvas, camera = { yaw:0, pitch:0 }) {
  // Resizing after the context exists waits for everything the graphics chip still has to draw.
  fit(canvas,1);
  const gl = canvas.getContext('webgl',{ antialias:true, alpha:true, depth:true });
  if (!gl) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-aspect-ratio:1/1), (max-width:700px)');
  const note = document.getElementById('note');
  let lastYaw;
  let draw, builds = 0;
  let frame, last = 0, seconds = 0, visible = true;
  let hiddenByForm = false, lastDrawn = false;
  let noteTop = Math.max(1,note.offsetTop);
  const due = frameBudget(60);
  const active = () => !reduced.matches && document.hasFocus();
  function paint(now) {
    const travel = reduced.matches ? 0 : Math.max(0,Math.min(1,scrollTop()/noteTop));
    if (!due(now,travel,!last)) {
      if (active()) frame = requestAnimationFrame(paint);
      return;
    }
    const dt = last ? pace*Math.min(.1,(now-last)/1000) : 0;
    seconds += dt;
    last = now;
    const orbit = ramp(travel,0,compact.matches ? .74 : .94);
    const yaw = camera.yaw + 2*Math.PI*orbit;
    const pitch = camera.pitch - .46*Math.sin(Math.PI*orbit);
    if (yaw !== lastYaw) {
      followBloom(canvas,yaw,pitch);
      lastYaw = yaw;
    }
    // The small flowers appear after the main one and leave before the form.
    const company = reduced.matches ? 1 : ramp(seconds,.15,1.4)*(1-ramp(travel,.04,.26));
    const clock = reduced.matches ? 0 : seconds;
    canvas.parentElement.style.setProperty('--pulse',pulse(clock).edge.toFixed(4));
    draw(clock,reduced.matches ? 0 : dt,compact.matches,yaw,pitch,company);
    if (!lastDrawn) {
      canvas.classList.add('ready');
      lastDrawn = true;
    }
    if (active()) frame = requestAnimationFrame(paint);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!draw || !visible || hiddenByForm || document.hidden || gl.isContextLost()) return;
    fit(canvas);
    frame = requestAnimationFrame(paint);
  }
  // A lost context makes any renderer that is still being built useless.
  async function build() {
    const turn = ++builds;
    try {
      const built = await renderer(gl);
      if (turn === builds) draw = built;
    } catch (reason) {
      if (turn === builds && !gl.isContextLost()) throw reason;
    }
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    builds++;
    draw = undefined;
    lastDrawn = false;
    canvas.classList.remove('ready');
    cancelAnimationFrame(frame);
  });
  canvas.addEventListener('webglcontextrestored', async () => {
    await build();
    sync();
  });
  reduced.addEventListener('change',() => {
    checkForm();
    sync();
  });
  function checkForm() {
    const hidden = (compact.matches || reduced.matches) && scrollTop() >= noteTop*(reduced.matches ? .56 : .83);
    if (hidden === hiddenByForm) return;
    hiddenByForm = hidden;
    sync();
  }
  window.addEventListener('scroll', checkForm, { passive: true });
  new ResizeObserver(() => {
    noteTop = Math.max(1,note.offsetTop);
    checkForm();
  }).observe(note.parentElement);
  checkForm();
  compact.addEventListener('change',sync);
  onQuality(sync);
  window.addEventListener('blur',() => cancelAnimationFrame(frame));
  window.addEventListener('focus',sync);
  document.addEventListener('visibilitychange',sync);
  new ResizeObserver(sync).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  await build();
  sync();
}
