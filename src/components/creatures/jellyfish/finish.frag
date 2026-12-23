in vec2 uv;
uniform sampler2D image, bloom;
uniform float veil;
layout(location = 0) out vec4 color;
void main() {
  vec4 body = texture(image, uv);
  vec3 c = body.rgb + texture(bloom, uv).rgb * .15;
  c = min(c, .7) + .3 * (1. - exp(-max(c - .7, 0.) * 2.4));
  color = vec4(c, max(body.a, max(c.r, max(c.g, c.b)) * .85)) * veil;
}
