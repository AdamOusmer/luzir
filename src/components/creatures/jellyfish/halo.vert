out vec2 p;
void main() {
  p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec3 seen;
  vec4 at = project(leaned(vec3(0., .12, 0.), before(0.)), seen);
  gl_Position = vec4(at.xy + p * size * 2.3 / vec2(aspect, 1.), 0., 1.);
}
