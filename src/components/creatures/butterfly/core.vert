layout(location=0) in vec3 position;
layout(location=1) in vec2 traits;
uniform float pixels;
out vec3 surface;
out float power;
void main() {
  surface = view*position;
  power = traits.x;
  gl_Position = project(surface);
  gl_PointSize = max(1.5,pixels*traits.y);
}
