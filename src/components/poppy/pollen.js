import { garnet } from '../hero/colors';
import camera from './camera.glsl?raw';
import vertex from './pollen.vert?raw';
import fragment from './pollen.frag?raw';
import { joint, stride as meshStride } from './model.js';

export const pollenShaders = [camera+vertex,fragment];

const capacity = 80, stride = 6;
const between = (low,high) => low+(high-low)*Math.random();

function turned([x,y,z],yaw,pitch) {
  const across = x*Math.cos(yaw)-z*Math.sin(yaw), depth = x*Math.sin(yaw)+z*Math.cos(yaw);
  return [across,y*Math.cos(pitch)-depth*Math.sin(pitch),y*Math.sin(pitch)+depth*Math.cos(pitch)];
}

// A few grains of light that come loose from the petal lips.
export function createPollen(gl,program,vertices) {
  const uniform = name => gl.getUniformLocation(program,name);
  gl.useProgram(program);
  gl.uniform3fv(uniform('joint'),joint);
  gl.uniform3fv(uniform('rimLeft'),garnet.rimLeft);
  gl.uniform3fv(uniform('rimRight'),garnet.rimRight);
  const scale = uniform('scale');
  const attributes = ['position','grain'].map(name => gl.getAttribLocation(program,name));
  const buffer = gl.createBuffer();
  const data = new Float32Array(capacity*stride);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);

  const lips = [];
  for (let i=0; i<vertices.length; i+=meshStride) {
    if (vertices[i+8] < 3 && vertices[i+7] < 1 && vertices[i+6] > 120) {
      lips.push([...vertices.subarray(i,i+3)]);
    }
  }

  let grains = [], owed = 0;

  function release(yaw,pitch) {
    return {
      at:turned(lips[Math.floor(Math.random()*lips.length)],yaw,pitch),
      speed:[between(-3,3),between(-3,1),between(-3,3)],
      age:0, life:between(10,15), fall:between(20,36), seed:between(0,2*Math.PI),
      size:between(6,14), warm:between(0,.6),
    };
  }

  function step(dt,seconds,yaw,pitch,swell) {
    owed += dt*(1.6+1.6*swell);
    for (; owed >= 1; owed--) if (grains.length < capacity) grains.push(release(yaw,pitch));
    const wind = 5*Math.sin(.8*seconds)+3*Math.sin(1.37*seconds+.7);
    const drag = 1-Math.exp(-1.1*dt);
    let write = 0;
    for (let read = 0; read < grains.length; read++) {
      const grain = grains[read];
      if ((grain.age += dt) < grain.life) grains[write++] = grain;
    }
    grains.length = write;
    grains.forEach((grain,i) => {
      const { at, speed, age, life, fall, seed, size, warm } = grain;
      const air0 = wind+11*Math.sin(.8*age+seed);
      const air1 = fall*Math.min(1,age/3)+4*Math.sin(1.1*age+2*seed);
      const air2 = 9*Math.cos(.7*age+seed);
      speed[0] += (air0-speed[0])*drag; at[0] += speed[0]*dt;
      speed[1] += (air1-speed[1])*drag; at[1] += speed[1]*dt;
      speed[2] += (air2-speed[2])*drag; at[2] += speed[2]*dt;
      const twinkle = .72+.28*Math.sin(1.4*age+5*seed);
      const energy = Math.min(1,age/1.2)*Math.min(1,(life-age)/3.5)*twinkle;
      const base = i*stride;
      data[base] = at[0]; data[base+1] = at[1]; data[base+2] = at[2];
      data[base+3] = energy; data[base+4] = warm*Math.exp(-.25*age); data[base+5] = size;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,grains.length*stride));
  }

  function draw(height) {
    gl.useProgram(program);
    gl.uniform1f(scale,height/948);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    attributes.forEach((attribute,i) => {
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute,3,gl.FLOAT,false,4*stride,12*i);
    });
    gl.drawArrays(gl.POINTS,0,grains.length);
  }

  return { step, draw };
}
