in vec2 uv;
uniform sampler2D image;
uniform vec2 texel;
uniform float strength;
layout(location = 0) out vec4 color;
void main() {
  // Four taps between texels let the texture filter average sixteen of them.
  vec3 sum = texture(image, uv + texel).rgb + texture(image, uv - texel).rgb
    + texture(image, uv + vec2(texel.x, -texel.y)).rgb + texture(image, uv + vec2(-texel.x, texel.y)).rgb;
  // One broken pixel would spread through every level of the blur.
  if (!(sum.r + sum.g + sum.b >= 0.)) sum = vec3(0.);
  color = vec4(min(sum / 4., vec3(4.)) * strength, 1.);
}
