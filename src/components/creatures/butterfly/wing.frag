uniform sampler2D field, markings;
uniform float wingSide;
in vec3 surface;
in vec3 facing;
in vec2 uv;
out vec4 color;

float hash(float x) { return fract(sin(x*127.1)*43758.5453); }
float strand(float x) {
  float cell = floor(x), f = x-cell;
  float value = mix(hash(cell),hash(cell+1.),f*f*(3.-2.*f))-.5;
  return value*(1.-smoothstep(.25,.8,fwidth(x)));
}

void main() {
  float d = texture(field,uv).r;
  float pixel = max(fwidth(d),.0004);
  float inside = smoothstep(-pixel,pixel,d);
  vec3 n = normalize(facing);
  if (n.z < 0.) n = -n;
  vec3 mark = texture(markings,uv).rgb;
  vec2 ray = (uv-vec2(.026,.57))*vec2(1.128,1.08);
  float root = length(ray);
  float window = smoothstep(.028,.056,d);
  float silk = window*(1.-mark.r);

  // Blurred veins shade each cell, so the membrane swells softly between them.
  float shade = (textureLod(markings,uv,3.).r+textureLod(markings,uv,4.).r+textureLod(markings,uv,5.).r)/3.;
  float cell = 1.-smoothstep(.0,.55,shade);
  float deepen = smoothstep(.03,.15,d);

  float key = pow(max(0.,dot(n,normalize(vec3(-.35,.72,.6)))),1.6);
  float graze = pow(1.-n.z,2.);
  float along = dot(n.xy,vec2(-.42,.91))+.30*(root-.5);
  float satin = glow(along-.30,.26);
  float angle = atan(ray.y,ray.x+.02);
  float fiber = strand(angle*95.+root*3.)+.6*strand(angle*210.);
  vec3 body = wingColor(wingSide,.06+.98*root,.55*graze+.16*satin);
  vec3 pearl = mix(wingColor(wingSide,1.,0.),vec3(1.,.98,.97),.6);

  vec3 cloth = body*(.60+.36*cell+.34*key)*mix(1.12,.96,deepen)*(1.+.30*fiber);
  cloth += pearl*(.24*satin*(.45+.55*cell)*(1.+.9*fiber)+.10*(1.-deepen));
  vec3 margin = wingColor(wingSide,.16+.16*root,.6*graze)*(.62+.5*key);
  float clear = mix(.74,.56,smoothstep(.15,.9,root))+.20*graze;
  float alpha = mix(.58,clear,silk);
  vec3 light = mix(margin,cloth,silk)*alpha;

  float bead = mark.g;
  light = mix(light,pearl*.96,bead*.94);
  alpha = mix(alpha,.97,bead*.94);
  float edge = 1.-smoothstep(.0,.004+1.2*pixel,d);
  light += pearl*(.20*edge+.62*mark.b);
  color = vec4(light,min(1.,alpha+.4*mark.b))*inside;
  // The pattern melts into the flat light of the studio mark.
  vec3 plain = mix(wingColor(wingSide,.95,0.),vec3(1.),smoothstep(.45,1.,emblem));
  color = mix(color,vec4(plain,1.),smoothstep(.15,.85,emblem));
}
