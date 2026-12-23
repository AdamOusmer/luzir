in vec3 surface;
in float power;
out vec4 color;
void main() {
  vec2 q = 2.*gl_PointCoord-1.;
  float coverage = max(0.,1.-dot(q,q));
  coverage *= 1.-smoothstep(.1,.6,emblem);
  if (power < 0.) {
    float solid = -power*coverage;
    color = vec4(vec3(.27,.055,.115)*solid,solid);
    return;
  }
  vec3 light = mix(vec3(.95,.56,.64),vec3(1.,.93,.94),clamp(power*2.2,0.,1.));
  color = vec4(light*power*coverage,0.);
}
