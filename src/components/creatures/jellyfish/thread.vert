in vec3 grid;
uniform float pixel;
out vec3 tint;
out float side, strength;

vec3 thread(float index, float s) {
  float n = index / 48.;
  float u = n * TAU + .13 * sin(index * 7.);
  float length_ = 2.6 + 1.5 * fract(sin(index * 12.9898) * 43758.5);
  vec4 then = before(s * 1.05);
  vec3 root = bell(u, .97 + .03 * sin(index * 3.));
  float loosen = 1. - exp(-s * 3.);
  vec2 flat_ = root.xz * mix(1., .72 + .16 * sin(index * 5.), loosen);
  // Each squeeze throws a wave down the thread.
  float c = squeeze(1.1 + s * 5.);
  flat_ *= 1. + .16 * (c - .4) * loosen * (1. - s);
  flat_ += vec2(sin(time * .47 - s * 5.2 + index), cos(time * .39 - s * 4.7 + index * 1.7)) * (.05 + .20 * s) * loosen;
  flat_ += vec2(sin(s * 19. - time * 1.3 + index * 2.), cos(s * 17. - time * 1.1 + index)) * .018 * loosen;
  float y = root.y - s * length_ * (1. + .05 * c) + then.z * pow(s, 1.35) * length_ * .85;
  flat_ *= 1. + abs(then.z) * s * 1.1;
  return leaned(vec3(flat_.x, y, flat_.y), then) + behind(s * 1.05);
}
void main() {
  float s = grid.y;
  vec3 seen, next;
  vec4 here = project(thread(grid.x, s), seen);
  vec4 ahead = project(thread(grid.x, s + .006), next);
  vec2 run = (ahead.xy - here.xy) * vec2(aspect, 1.);
  vec2 normal = normalize(vec2(-run.y, run.x) + 1e-6);
  float depth = smoothstep(-size, size, seen.z);
  float wide = pixel * (mix(1.1, 2.1, depth) * (1. - .55 * s));
  here.xy += normal * grid.z * wide / vec2(aspect, 1.);
  gl_Position = here;
  side = grid.z;
  float spark = fract(s * 1.1 - time * .11 + fract(grid.x * .381966));
  float across = smoothstep(-.7, .7, seen.x);
  tint = mix(vec3(1., .40, .55), vec3(.32, .92, .97), across) * vec3(.95) + .08;
  tint += vec3(1.) * exp(-pow((spark - .5) * 26., 2.)) * 1.5;
  strength = smoothstep(.5, 2.6, lens - seen.z) * mix(.24, .85, depth) * smoothstep(0., .02, s) * pow(1. - s, 1.25);
}
