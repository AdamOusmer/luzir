const { sin, cos, exp, sqrt, abs, min, max, PI } = Math;
const degree=PI/180;

const add = (a,b,k=1) => a.map((x,i) => x+k*b[i]);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit = a => a.map(x => x/sqrt(dot(a,a)));
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const smooth = (a,b,x) => { const t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
const bezier = (a,b,c,d,t) => a.map((_,i) =>
  (1-t)**3*a[i]+3*(1-t)**2*t*b[i]+3*(1-t)*t*t*c[i]+t**3*d[i]);

// Screen axes: x right, y down, z towards the viewer. A flower is modelled
// around the joint where its bloom, which opens along `axis`, meets the stem.
// Azimuth 0 is right, 90 is front, 180 is left.
function frameOf(axis) {
  const front=unit(add([0,1,0],axis,-axis[1])), side=cross(front,axis);
  const around=(radius,azimuth,height) => {
    const c=cos(azimuth), d=sin(azimuth);
    return [
      radius*(c*side[0]+d*front[0])+height*axis[0],
      radius*(c*side[1]+d*front[1])+height*axis[1],
      radius*(c*side[2]+d*front[2])+height*axis[2],
    ];
  };
  return { side, around };
}

// `foot` and `bend` place the stem in the scene, relative to the main joint.
// `supple` scales how far the petals move and `delay` when the light arrives.
function plant({ at=[0,0,0], size=1, axis:direction, bend, foot, ...rest }) {
  const axis=unit(direction), local=p => p.map((x,i) => (x-at[i])/size);
  const { side, around }=frameOf(axis);
  return { at, size, axis, side, around, lead:around(1,degree*rest.spathes[0].tip,0),
    stem:[[0,0,0],axis.map(k => -120*k),local(bend),local(foot)], ...rest };
}

// Three calla spathes, nested from the outside in, making one gesture.
// Angles are measured from the axis: `throat` is how far the tube leans out,
// `bend` how far the lip has turned by `opened`, `curl` how much it rolls over.
export const spathes = [
  { tip:164, length:336, throat:15, bend:64, curl:1, root:7.5, phase:2.6, dyes:['#864f5a','#279c9d'] },
  { tip:170, length:254, throat:9,  bend:48, curl:1, root:6.5, phase:3.4, dyes:['#be465a','#11787b'] },
  { tip:182, length:212, throat:4,  bend:34, curl:1, root:5.5, phase:4.2, dyes:['#f39a92','#68c4c2'] },
];
export const joint=[262,440,0];
export const flower=plant({
  axis:[-.36,-.72,.60], bend:[68,260,-64], foot:[78,437,-18],
  spathes, spadix:138, detail:[224,72], supple:1, delay:0, strength:1,
});
export const heart=flower.axis.map(k => 130*k);

// A half-open flower and a bud stand behind it and grow from the same ground.
export const half=plant({
  at:[142,88,-130], size:.7, axis:[.20,-.76,.62], bend:[128,280,-120], foot:[100,450,-60],
  spathes:[
    { tip:28, length:262, throat:13, bend:46, curl:.8, root:7.5, phase:1.2, dyes:['#a04a5c','#279c9d'] },
    { tip:18, length:196, throat:6,  bend:28, curl:.6, root:6,   phase:2.2, dyes:['#f39a92','#68c4c2'] },
  ],
  spadix:112, detail:[128,48], supple:.7, delay:1.5, strength:.9,
});
export const bud=plant({
  at:[-128,140,-70], size:.74, axis:[-.26,-.93,.26], bend:[-78,300,-80], foot:[30,460,-40],
  spathes:[{ tip:120, length:200, throat:9, bend:-34, curl:0, point:.13, root:7.5, phase:2, dyes:['#d4586c','#279c9d'] }],
  spadix:0, detail:[96,48], supple:.25, delay:2.4, strength:.95,
});
const wrap=1.16*PI, opened=250, stemRows=90;
const pointed = turn => exp(.2-sqrt(.04+(turn/.32)**2));

// Rim: a broad arch that sweeps down to the seam on both sides, with concave
// flanks that draw it out into the tip.
function reach({ length, phase, point=.28 },turn) {
  const sweep=cos(turn*PI/(2*wrap));
  return max(10,length*(.77*sweep**.62+point*pointed(turn))*(1+.03*sin(3*turn+phase)));
}

// Meridian: tube, swelling cup, then a lip that opens in soft waves and rolls
// over, most of all along the front. Integrating the angle keeps it fair.
export function meridian(shape,turn,steps=72) {
  const length=reach(shape,turn), step=length/steps;
  const tip=pointed(turn), side=smooth(2.8,1.2,abs(turn));
  const wave=shape.curl*side*(1-tip)*13*sin(2.6*turn+shape.phase);
  const roll=shape.curl*side*(1-.8*tip)*(32-14*sin(turn)), rolled=80;
  const points=[];
  let radius=shape.root, height=0;
  for (let i=0; i<=steps; i++) {
    const along=i*step;
    points.push({ radius, height, along, rest:length-along });
    const d=along+step/2, swell=d/22;
    const angle=degree*(shape.throat*smooth(0,30,d)+27*swell**2*exp(2-2*swell)
      +(shape.bend+wave)*(max(0,d-70)/(opened-70))**2+roll*max(0,1-(length-d)/rolled)**2);
    radius+=step*sin(angle);
    height+=step*cos(angle);
  }
  return points;
}

export function stemRing(t,{ stem }=flower) {
  const e=1e-3;
  return { centre:bezier(...stem,t), radius:5+2.5*(1-smooth(0,.3,t)),
    tangent:unit(add(bezier(...stem,t+e),bezier(...stem,t-e),-1)) };
}

// Position, normal, surface (along, rest, part) and weave (turn, radius).
export const layout={ position:3, normal:3, surface:3, weave:2 };
export const stride=11;
export const stemPart=3, spadixPart=4;

// Yields between sheets so that a page can draw a frame while the flower grows.
export function* growFlower(plant=flower) {
  const { spathes, spadix, side, around, detail:[columns,rows] }=plant;
  const sheets=[
    ...spathes.map((_,id) => [columns,rows,id]),
    [28,stemRows,stemPart],
    ...(spadix ? [[32,64,spadixPart]] : []),
  ];
  const total=size => sheets.reduce((sum,[columns,rows]) => sum+size(columns,rows),0);
  const count=total((columns,rows) => (columns+1)*(rows+1));
  if (count>65535) throw new RangeError('Flower mesh exceeds 16-bit index capacity');
  const position=new Float64Array(3*count), normal=new Float64Array(3*count);
  const vertices=new Float32Array(stride*count);
  const indices=new Uint16Array(total((columns,rows) => 6*columns*rows));
  const coarse=new Uint16Array(total((columns,rows) => 6*(columns>>1)*(rows>>1)));
  let used=0, fine=0, rough=0;

  function addFace(a,b,c) {
    const x=position[a], y=position[a+1], z=position[a+2];
    const ux=position[b]-x, uy=position[b+1]-y, uz=position[b+2]-z;
    const vx=position[c]-x, vy=position[c+1]-y, vz=position[c+2]-z;
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    normal[a]+=nx; normal[a+1]+=ny; normal[a+2]+=nz;
    normal[b]+=nx; normal[b+1]+=ny; normal[b+2]+=nz;
    normal[c]+=nx; normal[c+1]+=ny; normal[c+2]+=nz;
  }

  function sheet(point) {
    const [columns,rows,part]=sheets.shift(), start=used;
    for (let i=0; i<=columns; i++) {
      const column=point(i/columns);
      for (let j=0; j<=rows; j++) {
        const { at,along,rest,turn=0,radius=1 }=column(j/rows,j);
        const k=start+i*(rows+1)+j, left=k-rows-1;
        const vertex=stride*k, place=3*k;
        position[place]=at[0]; position[place+1]=at[1]; position[place+2]=at[2];
        vertices[vertex]=at[0]; vertices[vertex+1]=at[1]; vertices[vertex+2]=at[2];
        vertices[vertex+6]=along; vertices[vertex+7]=rest; vertices[vertex+8]=part;
        vertices[vertex+9]=turn; vertices[vertex+10]=radius;
        used++;
        if (!i || !j) continue;
        indices[fine++]=left-1; indices[fine++]=k-1; indices[fine++]=k;
        indices[fine++]=left-1; indices[fine++]=k; indices[fine++]=left;
        addFace(3*(left-1),3*(k-1),3*k);
        addFace(3*(left-1),3*k,3*left);
        if (i%2 || j%2) continue;
        const far=k-2*(rows+1);
        coarse[rough++]=far-2; coarse[rough++]=k-2; coarse[rough++]=k;
        coarse[rough++]=far-2; coarse[rough++]=k; coarse[rough++]=far;
      }
    }
  }

  for (const shape of spathes) {
    sheet(u => {
      const turn=wrap*(2*u-1), points=meridian(shape,turn,rows);
      return (_,j) => {
        const { radius,height,along,rest }=points[j];
        // The sheet winds in a slight spiral, so one edge laps over the other.
        const lap=1+.04*(turn/PI)*smooth(0,40,along);
        const swirl=.22*smooth(80,320,along);
        return { at:around(radius*lap,shape.tip*degree+turn+swirl,height), along, turn, radius, rest:min(rest,(wrap-abs(turn))*radius) };
      };
    });
    yield;
  }

  const rings=Array.from({ length:stemRows+1 },(_,j) => {
    const { centre,radius,tangent }=stemRing(j/stemRows,plant);
    const x=unit(add(side,tangent,-dot(side,tangent)));
    return { centre, radius, x, y:cross(tangent,x) };
  });
  sheet(u => (v,j) => {
    const { centre,radius,x,y }=rings[j], a=2*PI*u;
    return { at:centre.map((c,i) => c+radius*(cos(a)*x[i]+sin(a)*y[i])), along:v, rest:0 };
  });

  yield;

  if (spadix) sheet(u => v => {
    const radius=7*(1-.25*v)*smooth(-.04,.14,v)*sqrt(1-smooth(.86,1,v)**2);
    return { at:around(radius,2*PI*u,8+spadix*v), along:v, rest:0 };
  });

  yield;

  for (let i=0; i<count; i++) {
    const x=normal[3*i], y=normal[3*i+1], z=normal[3*i+2], size=Math.hypot(x,y,z)||1;
    vertices[stride*i+3]=x/size; vertices[stride*i+4]=y/size; vertices[stride*i+5]=z/size;
  }
  return { vertices, indices, coarse };
}

export function flowerMesh(plant=flower) {
  const steps=growFlower(plant);
  let step;
  do step=steps.next(); while (!step.done);
  return step.value;
}
