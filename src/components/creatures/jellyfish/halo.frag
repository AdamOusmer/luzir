in vec2 p;
uniform vec3 heart;
uniform float charge;
layout(location = 0) out vec4 color;
void main() {
  float d = length(p), edge = smoothstep(1., .5, d);
  vec3 hue = mix(vec3(1., .22, .40), vec3(.08, .72, .78), smoothstep(-.5, .5, p.x));
  color = vec4((hue * .17 + heart * .16 * exp(-d * d * 9.)) * exp(-d * d * 4.5) * edge * (.55 + .75 * charge), 0.);
}
