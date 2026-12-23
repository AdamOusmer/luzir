layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 coordinate;
out vec3 surface;
out vec3 facing;
out vec2 uv;
void main() {
  surface = view*position;
  facing = view*normal;
  uv = coordinate;
  gl_Position = project(surface);
}
