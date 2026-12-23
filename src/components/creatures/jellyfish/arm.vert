in vec3 grid;
out vec3 normal, seen;
out vec2 way;
vec3 arm(float index, float a, float s) {
  float angle = index / 4. * TAU + .4;
  vec4 then = before(s * .8);
  float c = squeeze(1.3 + s * 2.4);
  vec2 out_ = vec2(cos(angle), sin(angle)), side = vec2(-out_.y, out_.x);
  float length_ = 2.15 + .35 * sin(index * 5.);
  float y = .34 - s * length_ * (1. + .06 * c);
  float wide = .27 * smoothstep(0., .10, s) * pow(max(1. - s, 0.), .55) + .012;
  float ruffle = sin(s * 34. + index * 3. - time * 1.1) * .6 + sin(s * 57. - time * .8 + index) * .4;
  float edge = a * a;
  vec2 flat_ = out_ * (.13 + .10 * s + .05 * sin(time * .5 + s * 4. + index * 2.));
  flat_ += side * a * wide * (1. + .25 * ruffle * edge) + out_ * ruffle * edge * wide * .75;
  flat_ += vec2(sin(time * .52 - s * 4.6 + index), cos(time * .44 - s * 4.1 + index * 2.)) * .13 * s;
  y += sin(s * 41. + a * 3. - time) * edge * .035;
  y += then.z * pow(s, 1.4) * 1.5;
  flat_ *= 1. + abs(then.z) * s * .9;
  return leaned(vec3(flat_.x, y, flat_.y), then) + behind(s * .8);
}
void main() {
  vec3 p = arm(grid.z, grid.x, grid.y);
  vec3 da = arm(grid.z, grid.x + .02, grid.y) - p;
  vec3 ds = arm(grid.z, grid.x, grid.y + .004) - p;
  normal = facing(da, ds);
  way = grid.xy;
  gl_Position = project(p, seen);
}
