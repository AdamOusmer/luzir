uniform float reach;
in vec3 surface;
in vec2 state;
out vec4 color;
void main() {
  vec2 q = 2.*gl_PointCoord-1.;
  float d = dot(q,q);
  if (d > 1.) discard;
  float pulse = .45+.55*sin(clock*(1.5+2.*state.y)+state.y*47.);
  float energy = smoothstep(0.,.08,state.x)*pow(1.-state.x,1.4)*(.35+.65*pulse*pulse);
  vec3 tint = sceneTint(surface.x/reach);
  vec3 light = vec3(1.,.97,.93)*exp(-d*26.) + tint*.3*exp(-d*4.)*(1.-d);
  color = vec4(light*energy,0.);
}
