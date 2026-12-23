attribute vec3 position;
attribute vec3 grain;
uniform float scale;
varying float energy, warmth, side;

void main() {
  energy = grain.x;
  warmth = grain.y;
  side = position.x/420.;
  gl_Position = project(position);
  gl_PointSize = scale*grain.z/gl_Position.w;
}
