precision highp float;
varying vec3 facing, part, place;
varying vec2 thread;
uniform vec3 dyes[6];
// The bloom pass draws only the light that leaves the flower.
uniform float time, stemEnd, glowing, strength, presence;
uniform vec2 pulse;

const vec3 night = vec3(.227,.094,.141);
const vec3 deepTeal = vec3(.0,.25,.26);
const vec3 lamp = vec3(1.,.74,.58);
// Angle covered by a petal sheet: twice `wrap` in model.js.
const float sheet = 7.2885;

#include <rim-light>

float grain(vec2 p) {
  return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5;
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*f*(f*(f*6.-15.)+10.);
  vec2 e = vec2(0.,1.);
  return mix(mix(grain(i),grain(i+e.yx),f.x),mix(grain(i+e.xy),grain(i+e.yy),f.x),f.y);
}

// Distance to the nearest vein. A few veins leave the throat, each forks twice
// on the way, and all of them bend towards the long tip.
float veinDistance(float along) {
  float reach = along/300.;
  float turn = thread.x*(1.+.5*reach*reach);
  float x = abs(fract(1.1*turn)-.5);
  x = abs(x-.25*smoothstep(35.,170.,along));
  x = abs(x-.125*smoothstep(125.,270.,along));
  return x/1.1*thread.y;
}

// Lit like the folds of the scene: a night-dark body, rose light from the
// left, teal from the right, and a glow that gathers towards the free edge.
// The core is a lamp: it warms the throat and shines through the cup.
vec4 shade() {
  vec3 n = normalize(facing);
  n *= sign(n.z+1e-5);
  float side = .5+.42*n.x+place.x/420.;
  float above = .5-.5*n.y;
  float fleck = .022*grain(gl_FragCoord.xy);

  if (part.z > 3.5) {
    vec3 wax = mix(vec3(.86,.46,.38),vec3(1.,.90,.78),smoothstep(0.,.8,part.x)*(.6+.4*above));
    wax = min(wax*(1.+.10*pulse.x)+fleck,1.);
    return vec4(mix(wax,lamp*(.10+.12*pulse.x),glowing),1.);
  }

  bool petal = part.z < 2.5;
  float cool = smoothstep(.12,.88,side+(part.z < .5 ? .16 : -.10));
  vec3 rim = mix(rimLeft,rimRight,cool);
  vec3 body = mix(night,deepTeal,.75*cool);

  if (!petal) {
    vec3 color = body*(.85+.6*above)+rim*(.62*pow(1.-n.z,2.)+.10*above);
    float fade = 1.-smoothstep(stemEnd-.45,stemEnd,part.x);
    return vec4((color+fleck)*(1.-glowing),1.)*fade;
  }

  float open = smoothstep(20.,190.,part.x);
  float edge = part.y;
  // A bright head with a long tail circles each lip, one petal after another.
  float behind = fract(time/8.5+.3*part.z-thread.x/sheet);
  float runner = exp(-5.5*behind)+smoothstep(.9,1.,behind);
  vec3 white = vec3(1.,.97,.92);
  // Every lip keeps a bright line between passes.
  float line = glow(edge,1.9+4.*runner), fringe = glow(edge,7.+13.*runner);
  float alpha = mix(.93,.74,open*(1.-.5*glow(edge,60.)));
  if (gl_FrontFacing) alpha *= .84;
  vec3 leaving = open*(mix(rim,white,.25)*line+rim*fringe*.8)*(.38+1.5*runner)*(1.+.35*pulse.y);
  // The bloom pass only keeps the light that leaves the flower: skip the body shading.
  if (glowing > .5) return vec4(min(leaving,1.),1.)*alpha;

  vec3 warmDye = part.z < .5 ? dyes[0] : part.z < 1.5 ? dyes[2] : dyes[4];
  vec3 coolDye = part.z < .5 ? dyes[1] : part.z < 1.5 ? dyes[3] : dyes[5];
  vec3 dye = mix(warmDye,coolDye,cool);

  vec3 color = body*(.55+.35*above);
  color += dye*open*(.36+.32*above+.34*glow(edge,95.));
  color += rim*.13*pow(1.-n.z,2.);
  color += mix(dye,rim,.4)*open*pulse.y*(.05+.24*glow(edge,60.));
  float lit = glow(part.x-85.,75.+22.*pulse.x)*.88;
  color += lit*(gl_FrontFacing ? mix(lamp,rim,.55)*.26 : lamp*.42);
  color += dye*lit*.30*pulse.x;
  // Petals keep their dye below the pearl light, which alone may reach white.
  color *= .80/max(.80,max(color.r,max(color.g,color.b)));

  // The petal swells like satin between fine veins of light, and the vapour
  // of the scene drifts inside it.
  float apart = veinDistance(part.x);
  float shown = smoothstep(16.,80.,part.x)*smoothstep(2.,45.,edge);
  float vein = glow(apart,1.3)*shown;
  float hollow = glow(apart,8.)*shown;
  vec2 drift = vec2(thread.x*1.3+3.*part.z,part.x/95.-.10*time);
  float vapour = noise(drift+.6*noise(1.7*drift+.05*time))+.35*noise(2.3*drift+4.);
  color *= 1.-.17*hollow+.30*vapour*open;
  color += mix(dye,rim,.6)*vein*.20;
  // Waves of light climb from the core through the veins.
  float wave = glow(fract(part.x/430.-time/7.5+.17*part.z)-.5,.13);
  color += mix(rim,lamp,.4)*open*wave*(.10+.50*vein+.08*hollow);

  // The light that runs along the hero folds passes over one lip after another.
  float path = .5+place.x/210.+place.y/330.;
  float phase = farPhase-.18*part.z;
  vec3 pearl = rimLight(edge/900.,path,phase,.39+.34*cool);
  pearl += white*line*(.75+.6*runner)+rim*fringe*(.38+.4*runner);
  pearl *= open*(1.+.3*pulse.y);
  color += (1.-exp(-1.8*pearl))*(1.02-.8*color);

  return vec4(min(color+fleck,1.),1.)*alpha;
}

void main() {
  vec4 color = shade();
  gl_FragColor = vec4(color.rgb*strength,color.a)*presence;
}
