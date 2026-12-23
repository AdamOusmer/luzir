in vec3 tint;
in float side, strength;
layout(location = 0) out vec4 color;
void main() {
  float a = exp(-side * side * 3.2) * strength;
  color = vec4(tint * a, a * .95);
}
