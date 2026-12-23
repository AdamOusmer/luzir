in vec4 seed;
uniform float time, aspect, dive, pixel;
uniform vec2 lean, camera;
out vec3 tint;
out float glow;

void main() {
  float depth = .15 + .85 * seed.y * seed.y;
  vec2 far = fract(seed.xw + vec2(-camera.x, camera.y) * .5 * depth + time * vec2(.002, .003) * depth);
  float nearer = fract(seed.z * 7. + dive);
  vec2 spot = (far * 2.1 - 1.05) * vec2(aspect, 1.) * exp2(nearer);
  spot -= lean * .05 * depth;
  tint = mix(vec3(1., .45, .58), vec3(.45, .95, 1.), smoothstep(-.6, .6, spot.x));
  glow = (.3 + .7 * depth) * (.55 + .45 * sin(time * (.5 + seed.z) + seed.x * 80.));
  glow *= smoothstep(0., .15, nearer) * smoothstep(1., .85, nearer);
  gl_Position = vec4(spot.x / aspect, spot.y, 0., 1.);
  gl_PointSize = pixel * (1. + 2.1 * depth);
}
