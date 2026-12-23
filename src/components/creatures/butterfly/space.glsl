precision highp float;
uniform mat3 view;
uniform vec3 lens, focus;

vec4 project(vec3 p) {
  p -= view*focus;
  return vec4(p.xy*lens.xy, 0., lens.z-p.z);
}
