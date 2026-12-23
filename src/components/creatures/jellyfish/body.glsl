uniform float time, aspect, beat, size;
uniform mat3 view;
uniform vec2 centre;
// Where the bell was, newest first: sideways offset, lean, fall speed, unused.
// Everything hanging from it replays this path, later the further down it is.
uniform vec4 past[24];
// Where the whole animal was at the same moments, as seen from the bell.
uniform vec3 trail[24];
const float TAU = 6.2831853;
const float lens = 4.4;

vec4 before(float late) {
  float at = clamp(late, 0., 1.) * 22.;
  int i = int(at);
  return mix(past[i], past[i + 1], fract(at));
}
vec3 behind(float late) {
  float at = clamp(late, 0., 1.) * 22.;
  int i = int(at);
  return mix(trail[i], trail[i + 1], fract(at));
}
// A quick squeeze and a slow opening that travels from the crown to the margin.
float squeeze(float late) {
  float phase = beat - late;
  float wave = .5 + .5 * cos(phase - .55 * sin(phase));
  return wave * wave;
}
vec3 bell(float u, float v) {
  float outer = min(v, 1.);
  float c = squeeze(outer * 1.1);
  float bend = outer * 1.66;
  float wide = sin(bend) * (1. + .05 * outer - .30 * c * outer * outer);
  float tall = cos(bend) * (.80 + .17 * c) - .10 * c * outer;
  float skirt = smoothstep(.80, 1., outer);
  float lappet = pow(abs(cos(u * 8.)), .7);
  tall -= skirt * (.035 + .085 * lappet);
  wide += skirt * .03 * lappet * (1. - 1.6 * c);
  wide *= 1. + .012 * sin(u * 3. + time * .4) * outer;
  if (v > 1.) {
    float w = (v - 1.) / .7;
    wide *= cos(w * 1.42);
    tall += .66 * sin(w * 1.5);
  }
  return vec3(cos(u) * wide, tall, sin(u) * wide);
}
vec3 leaned(vec3 p, vec4 then) {
  float c = cos(then.y), s = sin(then.y);
  p.xy = mat2(c, s, -s, c) * p.xy;
  p.x += then.x;
  return p;
}
vec4 project(vec3 p, out vec3 seen) {
  seen = view * p * size;
  float near = lens / max(lens - seen.z, .35);
  vec2 spot = centre + seen.xy * near;
  return vec4(spot.x / aspect, spot.y, 0., 1.);
}
vec3 facing(vec3 a, vec3 b) {
  vec3 n = view * cross(a, b);
  float l = length(n);
  return l > 1e-9 ? n / l : vec3(0., 1., 0.);
}
