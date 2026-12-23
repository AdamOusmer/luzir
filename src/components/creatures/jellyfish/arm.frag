in vec3 normal, seen;
in vec2 way;
uniform vec3 heart;
uniform float charge;
layout(location = 0) out vec4 color;
void main() {
  float turn = clamp(1. - abs(normalize(normal + vec3(0., 0., 1e-6)).z), 0., 1.);
  float across = smoothstep(-.45, .45, seen.x);
  vec3 hue = mix(vec3(1., .42, .56), vec3(.34, .90, .95), across);
  float fade = smoothstep(0., .10, way.y) * (1. - smoothstep(.45, 1., way.y));
  float lace = pow(abs(way.x), 9.);
  vec3 c = mix(heart, hue, smoothstep(0., .45, way.y)) * (.13 + .55 * turn * turn + .30 * charge * exp(-way.y * 4.));
  c += mix(hue, vec3(1.), .55) * lace * .75;
  color = vec4(c * .9, .22 + .50 * turn + .3 * lace) * fade;
}
