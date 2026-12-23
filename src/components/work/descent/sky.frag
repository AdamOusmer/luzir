uniform float time, aspect;
uniform vec2 camera;
in vec2 p;
out vec4 color;

float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
float value(vec2 v) {
  vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 v) {
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * value(v); v = mat2(1.6, 1.2, -1.2, 1.6) * v; a *= .5; }
  return s;
}

// The nebula the footer leaves behind, so the page begins where the site ends.
void main() {
  vec2 q = p - vec2(0., .15);
  float d = length(q);
  vec2 flow = q * 1.25 + vec2(time * .018 + camera.x * .7, -time * .011 - camera.y * .7);
  float gas = fbm(flow + 1.7 * fbm(flow * 1.3 + 4.));
  float side = smoothstep(-.75, .75, q.x / max(aspect, .7));
  vec3 tint = mix(vec3(.95, .16, .31), vec3(.05, .74, .74), side);
  vec3 c = vec3(.058, .022, .042);
  c += tint * pow(gas, 2.1) * 1.5 * smoothstep(.15, 1.1, d) * exp(-d * .38);
  c *= 1. - .55 * smoothstep(-.35, -.95, p.y);
  c = 1. - exp(-c * 1.35);
  color = vec4(c, 1.);
}
