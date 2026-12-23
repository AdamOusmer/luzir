layout(location=0) in vec3 position;
layout(location=1) in vec2 life;
uniform float pointScale;
out vec3 surface;
out vec2 state;
void main() {
  surface = view*position;
  state = life;
  gl_Position = project(surface);
  gl_PointSize = pointScale*(.028+.036*life.y*life.y)*lens.y/gl_Position.w;
}
