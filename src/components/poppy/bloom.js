const vertex = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = .5+.5*corner;
  gl_Position = vec4(corner,0.,1.);
}`;
const blurFragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D image;
uniform vec2 stride;
void main() {
  vec4 sum = .1964*texture2D(image,uv);
  sum += .2969*(texture2D(image,uv+1.4118*stride)+texture2D(image,uv-1.4118*stride));
  sum += .0945*(texture2D(image,uv+3.2941*stride)+texture2D(image,uv-3.2941*stride));
  sum += .0104*(texture2D(image,uv+5.1765*stride)+texture2D(image,uv-5.1765*stride));
  gl_FragColor = sum;
}`;
const glowFragment = `
precision highp float;
varying vec2 uv;
uniform sampler2D tight, soft, wide;
void main() {
  vec3 light = .34*texture2D(tight,uv).rgb+.42*texture2D(soft,uv).rgb+.62*texture2D(wide,uv).rgb;
  float grain = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  gl_FragColor = vec4(max(vec3(0.),1.-exp(-2.1*light)+grain/255.),0.);
}`;

export const bloomShaders = [[vertex,blurFragment],[vertex,glowFragment]];

function createTarget(gl,depth) {
  const texture = gl.createTexture(), framebuffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  for (const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
  for (const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  const renderbuffer = depth && gl.createRenderbuffer();
  if (depth) {
    gl.bindRenderbuffer(gl.RENDERBUFFER,renderbuffer);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,renderbuffer);
  }
  const target = { texture, framebuffer, width:0, height:0 };
  target.resize = (width,height) => {
    if (target.width === width && target.height === height) return;
    Object.assign(target,{ width, height });
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    if (!depth) return;
    gl.bindRenderbuffer(gl.RENDERBUFFER,renderbuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
  };
  return target;
}

// Spreads the light of a scene into the air around it at three distances.
export function createBloom(gl,blur,glow) {
  const image = gl.getUniformLocation(blur,'image'), stride = gl.getUniformLocation(blur,'stride');
  gl.useProgram(glow);
  ['tight','soft','wide'].forEach((name,i) => gl.uniform1i(gl.getUniformLocation(glow,name),i));
  gl.useProgram(blur);
  gl.uniform1i(image,0);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const source = createTarget(gl,true);
  const levels = [2,5,14].map(scale => ({ scale, across:createTarget(gl), down:createTarget(gl) }));
  let fresh = false;

  function fill(program,target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,target?.framebuffer ?? null);
    gl.viewport(0,0,target?.width ?? gl.drawingBufferWidth,target?.height ?? gl.drawingBufferHeight);
    const corner = gl.getAttribLocation(program,'corner');
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }

  function spread(drawLight,width,height) {
    source.resize(Math.ceil(width/2),Math.ceil(height/2));
    gl.bindFramebuffer(gl.FRAMEBUFFER,source.framebuffer);
    gl.viewport(0,0,source.width,source.height);
    drawLight();

    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(blur);
    let previous = source;
    for (const { scale, across, down } of levels) {
      for (const target of [across,down]) target.resize(Math.ceil(width/scale/2),Math.ceil(height/scale/2));
      gl.bindTexture(gl.TEXTURE_2D,previous.texture);
      gl.uniform2f(stride,1.2/across.width,0);
      fill(blur,across);
      gl.bindTexture(gl.TEXTURE_2D,across.texture);
      gl.uniform2f(stride,0,1.2/across.height);
      fill(blur,down);
      previous = down;
    }
  }

  return (drawLight,moving) => {
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    // A resting halo changes too slowly to need every frame.
    fresh = moving || !fresh || source.width !== Math.ceil(width/2) || source.height !== Math.ceil(height/2);
    if (fresh) spread(drawLight,width,height);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    levels.forEach(({ down },i) => {
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,down.texture);
    });
    gl.useProgram(glow);
    // Screen blending lights the air without washing out the petals.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE);
    fill(glow);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
  };
}
