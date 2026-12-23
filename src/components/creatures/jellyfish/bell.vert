in vec2 grid;
out vec3 normal, seen;
out vec2 way;
void main() {
  float u = grid.x * TAU, v = grid.y * 1.7;
  vec4 now = before(0.);
  vec3 p = leaned(bell(u, v), now);
  float around = max(v, .04);
  vec3 du = leaned(bell(u + .012, around), now) - leaned(bell(u, around), now);
  float step_ = v > .02 ? -.012 : .012;
  vec3 dv = (leaned(bell(u, v + step_), now) - p) * sign(step_);
  normal = facing(du, dv);
  way = vec2(u, v);
  gl_Position = project(p, seen);
}
