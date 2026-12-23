uniform vec3 rimLeft;
uniform vec3 rimRight;

float glow(float d, float radius) {
  return exp(-d*d/(radius*radius));
}

const float farPhase = -.06;
const float midPhase = -.38;
const float nearPhase = -.705;

// The soft reflection spreads further into the air than onto the surface.
// Offset the brightest part of each pass so only one fold leads at a time.
vec3 rimLight(float d, float path, float phase, float x) {
  float offset = fract(.69*path - time/19. + phase + .5) - .5;
  float beam = glow(offset,.103);
  float energy = .28+.72*glow(fract(phase-time/19.+.86)-.5,.21);
  vec3 tint = mix(rimLeft,rimRight,smoothstep(.39,.73,x));
  float spread = mix(.036,.084,smoothstep(-.009,.014,d));
  float reflection = glow(d,.0026)*(.115+.19*beam);
  float core = glow(d-.004,.017)*beam*energy;
  float halo = glow(d,spread)*(.046+.61*beam*energy);
  return vec3(1.,.97,.92)*(reflection+core) + tint*halo;
}
