layout(location=0) in vec3 position;
layout(location=1) in vec2 flow;
out vec3 surface;
out vec2 sheet;
void main() {
  surface = view*position;
  sheet = flow;
  gl_Position = project(surface);
}
