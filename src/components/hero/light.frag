precision highp float;
uniform vec2 size;
uniform float viewportHeight;
uniform float time;
uniform float progress;
uniform float journey;
uniform float dawn;
uniform bool softenIslands;
uniform bool atmosphereOnly;
uniform vec2 stages;
uniform vec3 sky;
uniform vec3 night;
uniform vec3 horizon;
uniform vec3 cool;
uniform vec3 midtone;
uniform vec3 warm;
uniform vec3 glowLeft;
uniform vec3 glowRight;
uniform vec3 highlight;
uniform vec3 backLeft;
uniform vec3 backRight;
uniform vec3 skyLeft;
uniform vec3 skyRight;
uniform vec3 cloudLeft;
uniform vec3 cloudRight;
uniform vec3 mistTint;
uniform vec3 bounceLeft;
uniform vec3 bounceRight;
uniform vec3 glint;
uniform vec3 vaporTint;

float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031, .1030, .0973));
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
             mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
}

// Rotate each octave so the mist has no preferred grid direction.
float mist(vec2 p) {
  float sum = 0., weight = .565;
  for (int i = 0; i < 5; i++) {
    sum += weight * noise(p);
    p = mat2(1.68, 1.25, -1.25, 1.68) * p + 7.1;
    weight *= .44;
  }
  return sum;
}

#include <rim-light>

// During the opening one light runs along the middle fold and exposes
// the landscape in its wake. `dawn` stays at 1 afterwards.
float firstLight() {
  float t = clamp(dawn/.7,0.,1.);
  return mix(-.03,1.12,mix(t,t*t*(3.-2.*t),.8));
}

vec3 comet(float d, float path) {
  float behind = firstLight()-path;
  float head = glow(behind,.024);
  float tail = step(0.,behind)*exp(-behind*7.);
  float body = glow(d,.005)+.34*glow(d,.04)+.2*glow(d,.17)*exp(-abs(behind)*9.);
  vec3 tint = mix(vec3(1.,.72,.78),vec3(.72,.98,1.),smoothstep(.2,.7,path));
  return tint*body*(3.*head+1.2*tail)*(1.-smoothstep(.6,.78,path))*(1.-smoothstep(.5,.8,dawn));
}

vec3 expose(vec3 color, vec2 uv) {
  float reach = firstLight()*1.5-uv.x-.42*abs(uv.y-.36)-.02;
  float lit = max(smoothstep(0.,.62,reach),smoothstep(.62,1.,dawn));
  // A steep curve keeps only the brightest rims before the light arrives.
  float level = max(dot(color,vec3(.3,.5,.2)),.001);
  vec3 ember = color*pow(level,mix(3.4,0.,lit))*mix(.62*smoothstep(0.,.3,dawn),1.,lit);
  return mix(vec3(.05,.02,.037),vec3(0.),lit) + ember*(1.+.4*lit*(1.-dawn));
}

// Follow a parcel back through a gently rotating current. The paired
// derivatives of sin(x)*sin(y) bend the plume without squeezing it.
vec2 current(vec2 q) {
  vec2 s = sin(q), c = cos(q);
  return vec2(s.x*c.y, -c.x*s.y);
}

float smoke(vec2 p, float speed) {
  float t = time*speed;
  vec2 q = p*vec2(3.9,3.5) - vec2(.003,.026)*t;
  vec2 stream = current(q*1.42 + vec2(.047,.031)*t);
  vec2 bend = q - .39*stream;
  vec2 eddy = current(bend.yx*2.36 + vec2(.034,-.029)*t + 2.7);
  vec2 parcel = bend + .17*eddy.yx;
  float density = mist(parcel);
  // Softer vapour trails the denser curls and changes shape more slowly.
  float veil = noise(q*.78 - .21*stream + vec2(.009,.013)*t + 5.);
  return smoothstep(.16,.86,mix(density,veil,.23));
}

// The centre turns farther than the outer vapour, folding it back on itself.
vec2 foldMist(vec2 local, float seed, float t, float angle) {
  vec2 centre = vec2(.24*sin(t*.12+seed), .21*cos(t*.16+seed));
  vec2 q = local-centre;
  q += .11*current(q*2.1 + vec2(.08,-.07)*t + seed);
  float spin = (angle+.75*sin(.17*t+seed))*exp(-dot(q,q)*1.65);
  float c = cos(spin), s = sin(spin);
  return mat2(c,s,-s,c)*q + centre;
}

// The island wisps have a soft shadow below each illuminated edge.
float wisps(float base, vec2 local, float seed, float speed) {
  float t = time*speed;
  vec2 flow = foldMist(local,seed,t,1.95) + vec2(seed,.067*t);
  flow.y += .19*noise(flow*2.2);
  vec2 uv = flow*vec2(1.85,3.35);
  float body = noise(uv);
  float shade = noise(uv-vec2(0.,.36));
  float detail = (body-.5)*.24 + (body-shade)*.14;
  float weight = exp(-dot(local,local)*.64);
  return clamp(base + weight*detail,0.,1.);
}

// Screen coordinates run down from the top of the reference composition.
// A quarter ellipse turns the crest into a vertical tangent at the fold.
float arc(float x) {
  return sqrt(max(0., 1.-x*x));
}

// Keep some reflected blue in the shadow. The broad falloff separates
// planes while the narrower band darkens just the overlap.
vec3 shadow(vec3 light, float distanceToEdge, float strength) {
  float shade = .34*glow(distanceToEdge,.115) + .19*glow(distanceToEdge,.029);
  return light * (1. - strength*shade*vec3(1.,.96,.67));
}

// A pocket of vapour sits between two folds. The nearer edge casts
// a soft shadow through it, with reflected light higher up the wall.
vec3 pocket(vec3 scene, vec2 local, float gap, float mist, vec3 tint) {
  float mask = exp(-dot(local,local));
  float density = mask*(.24+.76*mist);
  vec3 air = mix(vec3(.105,.075,.21),tint,smoothstep(.01,.94,mist));
  vec3 layer = mix(scene,air,mask*.12+density*.74);
  return shadow(layer,gap,mask*.82);
}

// Keep the wall silhouette sharp through the mist, with a narrow
// reflected edge on the lit side and a soft shadow in the gap.
vec3 wallLight(vec3 scene, float inset, float belowTurn, vec3 tint) {
  float weight = smoothstep(0.,.055,belowTurn);
  float outside = 1.-smoothstep(-.001,.001,inset);
  float shade = glow(inset,.026)*outside;
  float reflection = glow(inset-.003,.007)*(1.-outside);
  return scene*(1.-.30*weight*shade) + tint*.16*weight*reflection;
}

// Separate the foreground lip from the mist with a short shadow and a
// diffuse reflection on its inner bevel. Distance is positive in the gap.
vec3 joinLight(vec3 scene, float gap, float weight, vec3 reflected) {
  float occlusion = glow(gap-.012,.024)*smoothstep(-.003,.008,gap);
  float bevel = glow(gap+.005,.012);
  return scene*(1.-.27*weight*occlusion) + reflected*(.125*weight*bevel);
}

// Measure the ellipse and its parabolic return as one edge. Each side
// meets at the vertical tangent, so the highlight can round the bend.
vec2 turnRim(vec2 q, vec2 radius, float curvature) {
  vec2 n = q/radius;
  if (q.y < 0.) {
    float d = (length(n)-1.)*mix(radius.y,radius.x,smoothstep(0.,1.,n.x));
    return vec2(d, atan(max(0.,n.x),-n.y)*.63662);
  }
  float slope = 2.*curvature*q.y;
  float d = (q.x-radius.x+curvature*q.y*q.y)*inversesqrt(1.+slope*slope);
  return vec2(d,1.+n.y*.62);
}

// Turn the existing haze in two slow eddies. Measure distance in screen
// heights so the curls stay round on both portrait and landscape screens.
vec2 hazeCurl(vec2 p, float extent) {
  vec2 scale = vec2(size.x/size.y, -extent);
  float side = step(.5, p.x);
  float phase = time*mix(.17,.21,side) + side*2.4;
  vec2 centre = vec2(mix(.16,.84,side), mix(.14,-.06,side));
  vec2 q = (p-centre)*scale;
  float radius = min(.15, .26*scale.x);
  float wave = sin(phase);
  q -= .17*radius*vec2(cos(phase), wave);
  float weight = 1. - smoothstep(0., radius*radius, dot(q,q));
  float angle = .30*wave*weight;
  // Small-angle rotation, including the inward correction to avoid stretching.
  return angle*(vec2(-q.y,q.x) - .5*angle*q)/scale;
}

vec3 landscape(vec2 p, float extent) {
  float aa = 1.55/size.y;
  float x = p.x, y = p.y;
  vec3 peach = highlight;
  vec3 pink = warm;
  vec3 blue = cool;
  vec3 rose = glowLeft;
  vec3 cyan = glowRight;
  // Move each layer in its own coordinates so highlights, mist and
  // contact shadows travel with the surface that casts them.
  float backDrop = 1.24*smoothstep(.055,.52,progress);
  float middleDrop = 1.02*smoothstep(.02,.425,progress);
  float frontDrop = .92*smoothstep(0.,.34,progress);
  float skyY = mix(.55*y,y,smoothstep(-.35,0.,y));
  vec2 air = vec2(x*1.32,-skyY);
  float pixelY = y;
  // One screen-space current crosses the exposed sky and the rose bank.
  // As the rear island drops it uncovers the same rolling layer.
  vec2 drift = vec2(0.);
  float bankWeight = 0.;
  float roll = 0.;
  if (x < .36 && y > -.12) {
    vec2 local = vec2((x-.158)/.145, ((1.-y)*extent-.225)/.205);
    bankWeight = (1.-smoothstep(.22,.36,x))*smoothstep(-.12,.22,y);
    vec2 flow = foldMist(local,3.7,time*1.3,2.45);
    drift = (flow-local)*vec2(.067,.13)*bankWeight;
    roll = (noise(flow*vec2(1.1,1.5)-vec2(0.,.11*time))-.5)
      * exp(-.52*dot(local,local))*bankWeight;
  }
  float haze = smoke(air + hazeCurl(p,extent)*vec2(1.32,-1.) + drift,.63);
  vec3 color = mix(sky,horizon,smoothstep(-.38,.52,skyY));
  color += (haze-.38)*mix(.045,.21,smoothstep(-.39,.24,skyY));
  color += vec3(.13,.096,.1)*roll;
  color += mix(skyLeft,skyRight,x)*glow(skyY+.06,.34);

  // Coloured light diffuses through the sky and picks up the mist.
  vec3 skylight = rose*glow(x-.22,.23) + cyan*glow(x-.84,.22);
  color += skylight*glow(skyY-.12,.28)*(.24+.14*haze);

  // The sky stays fixed while the folds and their local mist recede.
  if (atmosphereOnly || y < backDrop-.22) return color;

  // Far fold. The returning wall is visible only at the left turn.
  y = pixelY-backDrop;
  air.y = -y;
  float back = x < .43 ? .238-.175*arc((x-.235)/.195-1.)
                       : .063+.23*smoothstep(.43,1.16,x);
  float reverse = .238+.59*sqrt(max(0.,x-.235));
  vec3 farFace = mix(backLeft,backRight,smoothstep(.42,1.1,x));
  farFace += glint*glow(x-.235,.145);
  farFace += vec3(.09,.11,.21)*glow(x-.86,.26)*glow(y-.25,.17);
  farFace += cyan*.42*glow(x-.825,.19)*glow(y-back,.155);
  farFace += rose*.28*glow(x-.33,.14)*glow(y-back,.185);
  vec3 returnWall = mix(peach,night,smoothstep(.235,.404,x));
  vec3 farFold = mix(farFace,returnWall,smoothstep(-aa,aa,y-reverse));
  float farMask = smoothstep(-aa,aa,min(x-.235,y-back));
  color = mix(color,farFold,farMask);

  // A bank of light behind the central curve.
  vec2 plumeAir = vec2(air.x, mix(air.y,.55-pixelY,bankWeight)) + drift;
  float plume = smoke(plumeAir*vec2(1.,1.55)+vec2(2.4,.35),.83);
  float bankY = y + .19*roll;
  float bank = bankY-.32+.11*glow(x-.45,.2)-.105*(.5-plume);
  vec3 cloud = mix(cloudLeft,cloudRight,smoothstep(.53,1.,x));
  color = mix(color,cloud,smoothstep(-.035,.17,bank)*(.67+.33*plume));
  color += vec3(.24,.16,.12)*glow(x-.63,.25)*glow(y-.46,.23);
  color += skylight*plume*.37*glow(bankY-.35,.21);
  color = mix(color,night,smoothstep(.57,1.14,y));

  vec2 farRim = turnRim(vec2(.43-x,y-.238),vec2(.195,.175),1./(.59*.59));
  float farDistance = x > .43 ? back-y : farRim.x;
  float farPath = x > .43 ? 1.-x : .57+.28*farRim.y;
  vec2 upperGap = (vec2(x,y)-vec2(.283,.34))/vec2(.137,.122);
  float upperMask = exp(-dot(upperGap,upperGap));
  color += rimLight(farDistance,farPath,farPhase,x)*.72*(1.-.92*upperMask);

  // The broad left sweep wraps around one continuous, softly lit edge.
  y = pixelY-middleDrop;
  air.y = -y;
  const float tip = .735;
  const float shoulder = .535;
  const float turnY = .49;
  float crest = x < shoulder ? .285+.415*(1.-smoothstep(-.16,shoulder,x))
                             : turnY-.205*arc((x-shoulder)/(tip-shoulder));
  // Tuck the return behind the foreground before it reaches the frame.
  float lip = turnY+(1.-turnY)*sqrt(max(0.,(tip-x)/(tip-.59)));
  float u = x/tip;
  vec3 face = mix(blue,midtone,smoothstep(-.13,.50,u));
  face = mix(face,pink,smoothstep(.43,.87,u));
  face = mix(face,peach,smoothstep(.78,1.06,u));
  face += vec3(.11,.09,.14)*glow(y-crest,.22);
  face += rose*.36*glow(x-.54,.175)*glow(y-crest,.26);
  face += cyan*.28*glow(x-.115,.19)*glow(y-crest,.2);
  face = mix(face,night,smoothstep(.57,1.15,y));
  vec3 side = night + vec3(.24,.21,.36)*glow(y-lip,.068);
  side = mix(side,peach,glow(x-tip,.086)*(.97-.59*smoothstep(.52,.96,y)));
  vec3 middle = mix(face,side,smoothstep(-aa,aa,y-lip));
  // Follow the elliptical turn down the wall without a seam at the tip.
  vec2 corner = max(vec2(x-shoulder,turnY-y),0.);
  float separation = x < shoulder ? crest-y
    : .20*(length(corner/vec2(tip-shoulder,.205))-1.);
  // Outside a fold the pocket contributes less than one display level.
  // Skip its noise octaves entirely, including where the next face covers it.
  float middleMask = smoothstep(-aa,aa,min(tip-x,y-crest));
  if (upperMask > .001 && middleMask < 1.) {
    vec2 upperAir = vec2(air.x,backDrop-pixelY);
    float upperMist = smoke(upperAir*vec2(1.48,2.16)+vec2(.87,2.81),.78);
    upperMist = wisps(upperMist,upperGap,2.7,.74);
    vec3 upperFog = pocket(color,upperGap,separation,upperMist,vec3(1.,.76,.72));
    color = mix(upperFog,color,.62*glow(x-.235,.048));
  }
  color = wallLight(color,x-.235,pixelY-backDrop-.238,peach);
  // Let a thin veil spill across the wall below its bright lip.
  float spill = smoothstep(.238,.38,pixelY-backDrop)*glow(x-.235,.071);
  color = mix(color,cloud,spill*bankWeight*(.22+.22*roll));
  color = shadow(color,separation,smoothstep(.18,.42,x)*.72);
  color = mix(color,middle,middleMask);
  color = joinLight(color,separation,upperMask,vec3(1.,.79,.84));
  vec2 bend = turnRim(vec2(x-shoulder,y-turnY),vec2(tip-shoulder,.205),
                      (tip-.59)/((1.-turnY)*(1.-turnY)));
  float midDistance = x < shoulder ? crest-y : bend.x;
  float midPath = x < shoulder ? x : shoulder+.266*bend.y;

  if (y > .455) {
    float mistFront = smoke(air*vec2(1.1,1.7)+vec2(5.,.3),1.);
    mistFront = wisps(mistFront,(vec2(x,y)-vec2(.35,.785))/vec2(.225,.19),4.1,.93);
    float rise = y+.19*mistFront-.73-.12*glow(x,.24);
    float cover = smoothstep(-.085,.17,rise)*glow(x-.34,.28);
    color = mix(color,mistTint,cover*(.45+.5*mistFront)*glow(y-.72,.23));
  }

  vec2 lowerGap = (vec2(x,y)-vec2(.707,.625))/vec2(.126,.164);
  float lowerMask = exp(-dot(lowerGap,lowerGap));
  color += rimLight(midDistance,midPath,midPhase,x)*(1.-.86*lowerMask);
  if (dawn < 1.) color += comet(midDistance,midPath);

  // One continuous sweep, nearly level at the bottom and rounding off
  // towards the right. Its upper shoulder picks up the light across the gap.
  y = pixelY-frontDrop;
  float t = clamp((x-.34)/.72,0.,1.);
  float edge = 1.025-.64*t*t*(3.-2.*t);
  float slope = (.64/.72)*6.*t*(1.-t);
  float d = (y-edge)*inversesqrt(1.+slope*slope);
  float overlap = glow(x-.67,.21);
  if (lowerMask > .001 && d < aa) {
    float lowerMist = smoke(air*vec2(1.72,2.12)+vec2(2.17,.63),.95);
    lowerMist = wisps(lowerMist,lowerGap*vec2(-1.,1.),6.4,.86);
    vec3 lowerFog = pocket(color,lowerGap,d,lowerMist,vec3(.82,.78,1.));
    color = mix(lowerFog,color,.62*glow(x-tip,.048));
  }
  color = wallLight(color,tip-x,pixelY-middleDrop-turnY,peach);
  color = shadow(color,d,smoothstep(.34,.58,x)*(.36+.36*overlap));
  vec3 bounce = mix(bounceLeft,bounceRight,smoothstep(.56,.92,x));
  vec3 nearFace = night + bounce*glow(d,.136)*(.44+.41*overlap);
  nearFace += vec3(.29,.27,.48)*glow(d,.035)*.32;
  nearFace += cyan*.35*glow(x-.865,.155)*glow(d,.145);
  nearFace += rose*.23*glow(x-.55,.145)*glow(d,.10);

  float frontMask = smoothstep(-aa,aa,d);
  color = mix(color,nearFace,frontMask);
  air.y = -y;
  color = joinLight(color,-d,lowerMask,vec3(.70,.82,1.));
  if (y > .68) {
    float vapor = smoke(air+vec2(1.7,4.6),1.12);
    color += vaporTint*vapor*smoothstep(.68,1.,y);
  }
  float nearPath = (x-.425)/.575;
  color += rimLight(-d,nearPath,nearPhase,x)*smoothstep(.34,.425,x)*.78;
  return color;
}

// Dust follows the current in the mist. Sample one spark per
// cell with room for its halo, so no particle buffers or per-frame JS are needed.
float motes(vec2 uv, float spacing, float rise, float seed) {
  vec2 field = uv * vec2(size.x / size.y, 1.);
  field.x += .027*sin(uv.y*5. + time*.14 + seed + 3.);
  field.y -= rise;
  vec2 grid = field * spacing + seed;
  vec2 cell = floor(grid);
  float a = hash(cell);
  float b = hash(cell + 21.);
  vec2 delta = fract(grid) - (.18 + .64*vec2(a,b));
  float pulse = .5 + .5*sin(time*(.48 + b) + a*47.);
  float radius = (size.y / spacing) / (max(1.,size.y/900.) * (.46 + .96*b*b));
  float d2 = dot(delta,delta)*radius*radius;
  return (.18 + .82*pulse*pulse)*(.32 + .68*a)*
         (1.8*exp(-d2) + .23*exp(-.045*d2) + .046*exp(-.008*d2));
}

vec3 studioLight(vec2 uv, vec3 skyColor) {
  // Scrolling reveals the atmosphere. Only the clock moves it.
  float mistOpacity = smoothstep(0.,.65,journey);
  float emerge = smoothstep(.22,.65,journey);
  float x = uv.x-.5;
  float edge = smoothstep(.08,.53,abs(x));
  vec3 col = skyColor * (1. - emerge*(.32-.22*edge));
  if (edge == 0.) return col;
  float t = time*.075;

  // Keep the light in the haze beside the type. The centre stays calm.
  float bend = .12*sin(x*6. + .3*sin(t)) + x*.21;
  float d = uv.y - .52 - bend;
  vec3 tint = mix(vec3(1.,.31,.42),vec3(.12,.92,1.),smoothstep(-.24,.24,x));
  float veil = glow(d,.22) * (.65 + .35*noise(uv*6. + t));
  // Two broad, translucent layers share the curl but drift at different rates.
  vec2 local = vec2((abs(x)-.34)*size.x/size.y, d)/vec2(.28,.21);
  float seed = x < 0. ? 2.4 : 6.1;
  vec2 flow = foldMist(local,seed,time*.72,3.65);
  float nearMist = noise(flow*vec2(.86,1.52) + vec2(seed,-.078*time));
  float farMist = noise(mix(local,flow,.48)*1.12 + vec2(-seed,-.046*time));
  float folds = (mix(nearMist,farMist,.4)-.5)*exp(-dot(local,local)*.64);
  float dust = emerge > 0. ? motes(uv, 10., time*.006 + .18, 13.) : 0.;
  col += mistOpacity*edge*(mix(tint,vec3(1.),.55)*folds*.125 + tint*.15*veil);
  return col + emerge*tint*edge*.28*dust;
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float extent = mix(.45,.52,smoothstep(.50,1.55,size.x/size.y));
  extent = min(extent, .41 + .11*smoothstep(390.,690.,viewportHeight));
  float y = 1.-uv.y/extent;
  vec3 color = landscape(vec2(uv.x,y),extent);
  if (journey > 0.) color = studioLight(uv, color);
  if (dawn < 1.) color = expose(color,uv);
  float dim = smoothstep(stages.x,stages.y,progress);
  color *= mix(vec3(1.),vec3(.28,.39,.46),dim);
  float opacity = 1.-smoothstep(.85,1.,dim);
  color *= 1. - .37*dot(uv-.5,uv-.5);
  color = min(color, .8) + .22*(1.-exp(-max(color-.8,0.)*4.8));
  if (!atmosphereOnly) color += (hash(gl_FragCoord.xy)-.5)*.026;
  // Match the lighting study while the title is visible. Release the
  // shading as the islands drop so the open sky keeps its original light.
  if (softenIslands && progress < .33) {
    bool portrait = size.x <= size.y;
    vec2 centre = vec2(.5, extent*.94);
    vec2 radius = portrait ? vec2(.55,.14) : vec2(.40,.16);
    float shade = max(0.,1.-length((uv-centre)/radius)) * (portrait ? .30 : .40);
    color = mix(color,vec3(20.,14.,33.)/255.,shade*(1.-smoothstep(.09,.33,progress)));
  }
  gl_FragColor = vec4(color*opacity,opacity);
}
