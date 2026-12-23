in vec3 tint;
in float glow;
out vec4 color;

void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  color = vec4(tint * glow * smoothstep(1., .25, d), 0.);
}
