precision highp float;
varying vec2 local;
uniform float time;
uniform vec4 pulse;
uniform vec4 colour;
#define pixel pulse.x
#define seed pulse.y
#define stroke pulse.z
#define power pulse.w
#define tint colour.rgb
#define opacity colour.a

float glow(float d,float width) {
  float v = d/width;
  return exp(-v*v);
}

const vec3 pearl = vec3(1.,.94,.82);
const vec3 deep = vec3(.018,.025,.06);

// Premultiplied colour preserves transparency when tentacles overlap.
void over(inout vec4 layer, vec3 rgb, float alpha) {
  layer = mix(layer, vec4(rgb,1.),clamp(alpha,0.,1.));
}

void trailingArms(inout vec4 layer, vec2 p, float width, float tilt) {
  float y = max(p.y,0.);
  float wave = time*.62 - 2.25*y + seed;
  float sway = y*(.065*sin(time*.24+seed-y)+.046*sin(wave));
  float aa = max(pixel,.002);
  float light = (.32+.68*power)*exp(-.55*y);

  // Fine peripheral filaments lag behind the bell's contraction.
  float span = mix(width,.76,1.-exp(-y*2.));
  for (int i=0;i<13;i++) {
    if (pixel > .013 && i >= 5) break;
    float n = float(i);
    float a = n*2.4+seed;
    float u = sin(a);
    float start = tilt*width*cos(a);
    float lengthY = 2.3+1.75*cos(n*17.+seed);
    float fade = smoothstep(start-.04,start+.03,p.y)*(1.-smoothstep(.35*lengthY,lengthY,y));
    float x = u*(.91*span+.043*y)+sway+.027*sin(wave+n*21.)*y;
    float hair = glow(p.x-x,aa*.83+.002)*min(1.,.005/aa);
    layer.rgb += (tint+.27)*hair*fade*(.19+light*.72);
  }

  if (y > 2.4 || abs(p.x-sway) > .68) return;
  // Broader folded oral arms, lit on the ridges and translucent between.
  for (int i=0;i<4;i++) {
    float n = float(i);
    float phase = wave+n*1.73;
    float end = 1.75+.64*sin(n*7.+seed);
    float fade = smoothstep(-.15,.03,p.y)*(1.-smoothstep(end*.53,end,y));
    float fold = sin(phase*1.85+.73*sin(y*12.+n));
    float x = (n-1.5)*(.13+.045*y)+sway+.061*sin(phase*1.4)+.026*fold;
    float r = (.072+.047*fold+.014*sin(31.*y+phase))*(1.-.39*min(y,2.));
    float d = abs(p.x-x)-r;
    float fill = 1.-smoothstep(-aa,aa,d);
    vec3 lit = tint*(.25+light*.83)+pearl*.18*light;
    over(layer,lit,fade*fill*(.35+.13*fold));
    layer.rgb += lit*fade*glow(d,.009+aa)*.44;
  }
}

// Emissive highlights can be brighter than the translucent shell.
// Keep premultiplied channels valid over the transparent sky.
vec4 composite(vec4 light) {
  light.a = max(light.a, max(light.r,max(light.g,light.b)));
  return light*opacity;
}

void main() {
  vec2 p = local;
  // Only the trailing filaments reach this far below the bell.
  if (p.y > 2.45) {
    vec4 tail = vec4(0.);
    if (p.y < 4.06 && abs(p.x) < .85+.18*p.y)
      trailingArms(tail,p,.79+.23*stroke,.23+.075*sin(seed+time*.21));
    gl_FragColor = composite(tail);
    return;
  }
  float width = .79+.23*stroke;
  float height = .94-.38*stroke;
  float tilt = .23+.075*sin(seed+time*.21);
  float lift = sqrt(1.-tilt*tilt);
  float aa = max(pixel,.002);
  vec4 layer = vec4(0.);

  // Orthographic intersection with a tilted half ellipsoid. The opening
  // expands as the dome flattens, exposing the luminous underside.
  float b = tilt*width;
  float h = height*lift;
  float H = length(vec2(b,h));
  float x = p.x/width;
  float Y = p.y/H;
  float z = sqrt(max(0.,1.-x*x-Y*Y));
  float forward = (b*Y+h*z)/H;
  float crown = clamp((b*z-h*Y)/H,0.,1.);
  float angle = atan(forward+.0001,x);
  float rib = .5+.5*cos(14.*angle+.24*sin(3.*angle+seed)+seed);
  float margin = sqrt(max(0.,1.-x*x))*b;
  float edge = p.y-margin+.067*pow(rib,3.);
  float dome = (length(vec2(x,Y))-1.)*H;
  float shell = max(dome,edge);
  float opening = length(vec2(x,p.y/b));
  vec3 inner = mix(tint,pearl,.36+.49*power);

  if (opening < 1.1) {
    over(layer,tint*.72+inner*(.27+.6*power),.69*(1.-smoothstep(.92,1.04,opening)));
    layer.rgb += inner*glow(opening-1.,.043)*.44;
  }
  if (p.y > -.29 && p.y < 4.06 && abs(p.x) < 1.04+.18*max(p.y,0.)) trailingArms(layer,p,width,tilt);

  if (shell < .055) {
    float fresnel = pow(1.-z,2.);
    float ridge = pow(rib,9.)*smoothstep(.08,.6,1.-crown);
    float transmission = glow(crown-.18,.38);
    vec3 glass = mix(deep,tint,.22+.39*transmission+.17*fresnel);
    glass += vec3(.035,.104,.136)*(.38+.62*crown);
    glass += tint*power*(.13+.46*transmission);
    glass += pearl*(.12*fresnel+.12*ridge*transmission);
    over(layer,glass,(1.-smoothstep(-aa,aa,shell))*.86);
    float lobes = pow(.5+.5*cos(8.*angle+seed),.75);
    float core = glow(crown-.23,.24+.09*lobes)*(.68+.32*lobes);
    layer.rgb += inner*(.28+power)*core*(1.-smoothstep(-.03,.02,shell));
    layer.rgb += (pearl*.58+tint*.59)*glow(shell,.006+aa)*(.4+.55*power);
    layer.rgb += inner*ridge*glow(crown-.32,.27)*.30*(1.-smoothstep(-.02,.01,shell));
  }
  float halo = length(vec2(p.x*.83,p.y+.11));
  layer.rgb += tint*(.115+.42*power)*glow(halo,.87);
  layer.rgb += inner*power*.31*glow(halo,.49);
  layer.rgb = min(layer.rgb,.84)+.16*(1.-exp(-max(layer.rgb-.84,0.)*6.25));
  gl_FragColor = composite(layer);
}
