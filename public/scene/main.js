// A valley in two keys. All marks are generated on the 270px grid; no image assets.
// API reference: pixelcore surfaces 1/2/3/6; light 14/19/20/21; motion 3/4; formats 5.
import plan from './plan.json' with { type: 'json' };
import {
  createApp, setFrame, bakeScene, paintSurface, shapeRect, shapePoly, shapeEllipse,
  shapeCurve, shapeFn, shapeHas, shapeProfile, shapeBlob, formFlat, formPlane, formRound, formRelief, formHeight,
  formBevel, formRidged, OCC_CAST, bakeReflection, bakeOcclusion,
  createWind, createLife, createField, createWarp, createPart, createSprite,
  createReflection, makeRng, valueNoise, skyGradient, wave, cycle, hexToLinear, mixHex,
  mergeEnv, withUrlEnv, keyLight, buildPalette, registerPalette, litRamp, paletteBudget,
} from './engine/pixelcore.js';

const Q = new URLSearchParams(globalThis.location?.search ?? '');
const positive = (s, fallback) => Number.isFinite(+s) && +s > 0 ? +s : fallback;
const VW = positive(Q.get('w'), globalThis.innerWidth || 960);
const VH = positive(Q.get('h'), globalThis.innerHeight || 540);
const H = 270, W = Math.max(1, Math.round(H * VW / VH)), T = 12;
const NIGHT = Q.get('mood') === 'night', MOOD = NIGHT ? 'night' : 'dusk';
const SEED = Number(Q.get('seed') ?? 61723) >>> 0;
setFrame(W, H);
const X = f => Math.round(f * W), Y = f => Math.round(f * H);
const I = Math.round, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mod = (v, n) => ((v % n) + n) % n;
const short = Math.min(W, H), unit = clamp(W / 480, .65, 1.12);
const lightVector = NIGHT ? [1, -1] : [1, -.35];
const rng = makeRng(SEED);
const P = NIGHT ? {
  sky: [0x0c1734,0x112241,0x17314e,0x20445e,0x2b586f,0x396c80,0x508795],
  far: [0x28465c,0x355b70,0x4a7083,0x658c98],
  range: [0x203b51,0x2b5065,0x3d6478,0x557e8b],
  hills: [0x192e43,0x254357,0x36596a,0x4a6c78],
  water: [0x1b344c,0x25495c,0x356174,0x4e7e89,0x719b9e],
  bark: [0x152435,0x223347,0x35495a,0x4b606b,0x6a7e84],
  pink: [0x7c3a66,0xbc5f8e,0xe79bbd,0xfbd5e5],
  rock: [0x192b3e,0x2d4557,0x425e6c,0x61818a],
  grass: [0x19313e,0x294a53,0x426971,0x668c88],
  wood: [0x273141,0x4b4c58,0x726369,0x9b8881],
  snow: [0x687d94,0x91a9b6,0xb9c7c9,0xd9ddd1],
  haze: 0x4d7287, cloud:0x435874, disc:0xeee2b7, accent:0xa98289,
} : {
  sky: [0x573855,0x8b405d,0xba4f68,0xe66972,0xfa896f,0xffae78,0xffcf91],
  far: [0x9c6b84,0xbe8496,0xdca6a5,0xeec4b0],
  range: [0x654862,0x8d5b78,0xb87b8d,0xd69d9f],
  hills: [0x34344e,0x51415f,0x79536e,0xa47686],
  water: [0x704a70,0x98617c,0xc7828c,0xe9a099,0xf6be9f],
  bark: [0x192337,0x303044,0x523b50,0x78525a,0xa3776c],
  pink: [0x9d3f66,0xd8628b,0xff9bb7,0xffd0cf],
  rock: [0x2c2d40,0x494052,0x695563,0x937577],
  grass: [0x2c3542,0x485052,0x6b6962,0x99917a],
  wood: [0x4d303c,0x794a4c,0xa76c5d,0xd59473],
  snow: [0x9e7581,0xc09295,0xddb2a9,0xf1ccaf],
  haze:0xe2a5a1, cloud:0xffce9e, disc:0xffdf9b, accent:0xbe766a,
};
// Fine bokashi ramp; ordered seams remain narrow rather than covering the sky in checks.
const SKY = Array.from({length:25},(_,i)=>{
  const p=i/4,k=Math.min(5,Math.floor(p));return mixHex(P.sky[k],P.sky[k+1],p-k);
});
const STAR = [0x7093bc,0xb9d4ed,0xe5eff6];
const MOON_TONES = [0xd0cbb8,0xe0d9c0,P.disc];
const CLOUD_TONES = [mixHex(P.cloud,P.sky[2],NIGHT?.65:.42),P.cloud];

// Fixed camera, real depth planes. Background art/reflections stay in each plane's own px.
const LAYERS = [
  {name:'sky',z:.99,parallax:.16}, {name:'far',z:.92,parallax:.25},
  {name:'range',z:.81,parallax:.5}, {name:'hills',z:.69,parallax:.75},
  {name:'river',z:.56,parallax:1}, {name:'bank',z:.38,parallax:1},
  {name:'tree',z:.26,parallax:1},
];
const Z = Object.fromEntries(LAYERS.map(l => [l.name,l.z]));
const SUN = { x:X(.73), y:Y(.355), r:I(31*unit) };
const MOON = { x:X(.83), y:Y(.145), r:I(23*unit) };
const source = NIGHT ? MOON : SUN, line = Y(.625);
const ENV = withUrlEnv(mergeEnv({
  loop:T, palette:'valley', litClamp:1, emissiveGain:.45,
  sky:{top:hexToLinear(P.sky[0]),bottom:hexToLinear(P.sky[6]),glow:{levels:0}},
  ambient:{near:NIGHT?[.10,.14,.21]:[.19,.13,.20],far:NIGHT?[.16,.23,.31]:[.35,.26,.30],form:.55},
  sun:{softness:.7,shadowStrength:.85,cast:{enabled:true,spread:NIGHT?.2:.16,floor:.28,floorFar:.62}},
  rim:{plane:true,width:2,minThick:5,gain:NIGHT?.25:.7,fg:'all',solid:.15},
  gi:{sky:NIGHT?[.04,.065,.12]:[.10,.065,.085],emissiveGain:.3,intensity:.6},
  fog:{density:.4,near:hexToLinear(P.haze),far:hexToLinear(P.haze),form:.4,hue:.45,
    layers:{bg1:{amount:.15,color:hexToLinear(P.haze)},bg2:{amount:.30,color:hexToLinear(P.haze)},bg3:{amount:.50,color:hexToLinear(P.haze)}}},
  lights:{dither:0,breath:0,wobble:.15,shadowMin:.4,penumbra:.2},
  bloom:{threshold:1.1,knee:.15,intensity:.55,radius:NIGHT?9:6,halo:0,sky:.06,emissive:.4,quant:.025,glow:{gain:0}},
  grade:{dither:0,ditherFar:0,shoulder:.8},
  occlusion:{fill:.5,key:.25},
}, keyLight({azimuth:NIGHT?48:22,elevation:NIGHT?36:16,behind:!NIGHT,
  color:hexToLinear(NIGHT?0xc6dcf0:0xffd6a1),intensity:NIGHT?.68:1.15,
  length:NIGHT?45:100,caster:NIGHT?32:64})));

// Raw material ramps + their actual key, fill and haze mixtures. <=256 enforced before bake.
const materialRamps = ['far','range','hills','water','bark','pink','rock','grass','wood','snow'].map(n => P[n]);
const keyMax = ENV.sun.color.map(c => c * ENV.sun.intensity * 1.6);
const reflectedRamps=[P.sky,P.far,P.range,P.hills].map(r=>r.map(c=>mixHex(P.water[2],c,.66*.72)));
const palSpec = {ramps:[SKY,...materialRamps,
  ...materialRamps.map(r => litRamp(r,keyMax,{fill:ENV.ambient.near,steps:7,from:0,to:1,litClamp:ENV.litClamp})),
  ...['far','range','hills'].map((n,i)=>litRamp(P[n],keyMax,{fill:ENV.ambient.far,steps:6,from:0,to:1,litClamp:1,fog:hexToLinear(P.haze),fogAmount:[.50,.30,.15][i]})),
  ...[P.grass,P.rock,P.water].map(r=>litRamp(r,hexToLinear(0xf2da84).map(c=>c*.8),{fill:ENV.ambient.near,steps:5,from:0,to:1,litClamp:1})),
  ...reflectedRamps,...reflectedRamps.map((r,i)=>litRamp(r,keyMax.map(c=>c*.28),
    {fill:ENV.ambient.far,steps:6,from:0,to:1,litClamp:1,fog:hexToLinear(P.haze),fogAmount:[.5,.5,.3,.15][i]})),
],colors:[P.disc,...CLOUD_TONES,P.accent,0xe8d8a2,0xf2da84,...STAR,...(NIGHT?MOON_TONES:[])]};
const paletteInfo = paletteBudget(palSpec);
if (!paletteInfo.ok) throw new Error(paletteInfo.message);
registerPalette('valley',buildPalette(palSpec));
const mat = (name, extra={}) => ({ramp:P[name],body:name==='pink'?2:1,vary:0,wear:0,occ:0,...extra});
function paint(pb,shape,form,material,z,clip=null) {
  return paintSurface(pb,shape,form,material,{z,clip,ztest:false});
}
function polygon(pb,pts,name,z,form=null,extra={},clip=null) {
  const shape = shapePoly(pts.map(([x,y])=>[I(x),I(y)]));
  paint(pb,shape,form??formRelief({shape,round:4,bulge:.3}),mat(name,extra),z,clip);
  return shape;
}
const pts = a => a.map(([x,y])=>[X(x),Y(y)]);
const riverShape = shapeCurve(pts([[.72,.595],[.80,.62],[.71,.65],[.59,.68],[.66,.715],[.91,.75],[1.04,.79],
  [1.04,1.05],[.20,1.05],[.15,.88],[.37,.80],[.53,.75],[.44,.71],[.48,.675],[.65,.635]]),{tension:.36});
const inRiver = (x,y) => shapeHas(riverShape,I(x),I(y));
const reflectionSlot = () => true;
const masses = {
  far: [[0,.43],[.065,.405],[.14,.375],[.18,.35],[.23,.365],[.28,.41],[.34,.43],
    [.41,.39],[.47,.365],[.54,.325],[.58,.347],[.63,.39],[.69,.42],[.75,.435],
    [.80,.39],[.85,.365],[.89,.34],[.94,.365],[1,.39],[1,.625],[0,.625]],
  range: [[0,.53],[.08,.49],[.145,.475],[.20,.49],[.27,.525],[.34,.55],[.42,.53],
    [.50,.505],[.58,.48],[.65,.447],[.705,.425],[.75,.405],[.77,.405],[.82,.439],
    [.87,.47],[.94,.49],[1,.515],[1,.625],[0,.625]],
  hills: [[0,.61],[.07,.58],[.14,.55],[.20,.56],[.26,.59],[.34,.565],[.41,.575],
    [.48,.61],[.56,.60],[.62,.62],[.70,.61],[.77,.57],[.85,.55],[.94,.535],[1,.55],
    [1,.705],[0,.705]],
};
// Seven primary crowns, with open branch channels between them.
const shelves = [
  [.025,.065,.135,.085],[.235,.045,.145,.075],[.115,.185,.145,.075],
  [.335,.19,.115,.060],[.015,.305,.100,.080],[.205,.325,.115,.060],[.355,.385,.075,.045],
];
const cloudArt = [], mistArt = [], grassArt = [];
let reflectionPixels=0, paintedBlossoms=0;

function skyPaint(pb) {
  pb.brush({z:Z.sky,occ:0,emis:0,mat:{unlit:true}});
  skyGradient(pb,0,0,W,Y(.65),SKY,{seam:2,warp:7,curve:1.04,kind:'bayer4',seed:SEED,
    glow:NIGHT?undefined:{x:SUN.x,y:SUN.y,r:W*.49,ry:H*.45,steps:6,toward:'end'}});
  // The lower sky is also the reflecting source behind the mountain layers.
  paint(pb,shapeRect(0,Y(.65),W,H-Y(.65)),formFlat(),{ramp:[SKY.at(-1)],body:0,light:{unlit:true}},Z.sky);
  if(NIGHT) {
    // A continuous diagonal, dusty band: coherent large fields, then dense small star clusters.
    // It is sky albedo, so the dust never turns into a row of glowing circular emitters.
    const dust=makeRng(SEED+91), bands=[[],[],[]];
    for(let y=0;y<Y(.37);y++)for(let x=0;x<W;x++) {
      const f=x/W,axis=Y(-.075+.43*f)+I(3*Math.sin(f*11));
      const d=Math.abs(y-axis)/(7+8*f),field=valueNoise(x*.034,y*.055,SEED+90);
      const density=Math.max(0,1-d)*(.35+field*.65);
      if(d>1.3||dust()>density*.66)continue;
      const k=density>.62?2:density>.32?1:0;
      bands[k].push([x,y]);
    }
    for(let k=0;k<3;k++)for(const[x,y]of bands[k]) {
      // Quantize back to the dedicated sky ramp's nearest value for a quiet, blue dust field.
      const skyIndex=clamp(I(y/Y(.65)*24)+2+k,0,24);
      paint(pb,shapeRect(x,y,k===2?2:1,1),formFlat(),{ramp:[SKY[skyIndex]],body:0,light:{unlit:true}},Z.sky);
    }
    for(let i=0;i<I(W*.75);i++) {
      const x=dust.int(1,W-2),f=x/W,y=I(Y(-.075+.43*f)+dust.range(-8,8));
      if(y<1||y>Y(.37))continue;
      paint(pb,shapeRect(x,y,i%7===0?2:1,1),formFlat(),{ramp:[STAR[i%3===0?1:0]],body:0,light:{unlit:true}},Z.sky);
    }
  }
  const disc=shapeEllipse(source.x,source.y,source.r,source.r);
  paint(pb,disc,formRound({of:'sphere',box:[disc.x,disc.y,disc.w,disc.h],bands:3,light:lightVector}),
    {ramp:[P.disc],body:0,emis:110,light:{unlit:true}},Z.sky);
  if(NIGHT) {
    // Two connected, low-contrast seas; no high-contrast circular crater stamps.
    const maria=shapeCurve([[source.x-12,source.y-7],[source.x-5,source.y-13],[source.x+8,source.y-10],
      [source.x+10,source.y-3],[source.x+5,source.y+1],[source.x+7,source.y+9],
      [source.x-1,source.y+12],[source.x-5,source.y+6],[source.x-11,source.y+3]],{tension:.4});
    paint(pb,maria,formFlat(),{ramp:[MOON_TONES[1]],body:0,emis:75,light:{unlit:true}},Z.sky,disc);
    paint(pb,shapeCurve([[source.x-9,source.y-5],[source.x-4,source.y-9],[source.x+3,source.y-7],
      [source.x+1,source.y-1],[source.x-5,source.y+2]],{tension:.4}),formFlat(),
      {ramp:[MOON_TONES[0]],body:0,emis:70,light:{unlit:true}},Z.sky,disc);
  }
  const c=makeRng(SEED+10);
  for(const [fx,fy,len] of [[.60,.11,.19],[.37,.285,.15],[.90,.265,.17]]) {
    const w=Math.max(16,X(len)), h=7;
    const art=createSprite(w,h,{z:Z.sky});
    const shape=shapePoly([0,4,w*.16,3,w*.25,1,w*.46,2,w*.59,0,w*.74,2,w*.9,3,w,4,w*.67,5,w*.39,4,w*.21,5]);
    paint(art,shape,formFlat(),{ramp:[CLOUD_TONES[0]],body:0,light:{unlit:true}},Z.sky);
    const underside=shapeCurve([[1,4],[w*.25,4],[w*.44,5],[w*.66,4],[w-2,4]],{width:1,tension:.3});
    paint(art,underside,formFlat(),{ramp:[CLOUD_TONES[1]],body:0,light:{unlit:true}},Z.sky,shape);
    cloudArt.push({art,x:X(fx)-I(w/2),y:Y(fy),phase:c(),amp:NIGHT?3:8});
  }
}

// Smooth the established peaks, then perturb at three scales: no ruled triangular ridges.
function ridgeAt(name,x) {
  const anchors=masses[name].slice(0,-2),f=clamp(x/W,0,1);
  let i=0;while(i<anchors.length-2&&f>anchors[i+1][0])i++;
  const a=anchors[i],b=anchors[i+1],t=clamp((f-a[0])/(b[0]-a[0]),0,1);
  const p=anchors[Math.max(0,i-1)],q=anchors[Math.min(anchors.length-1,i+2)];
  const m0=(b[1]-p[1])/(b[0]-p[0])*(b[0]-a[0]);
  const m1=(q[1]-a[1])/(q[0]-a[0])*(b[0]-a[0]);
  const smooth=(2*t**3-3*t*t+1)*a[1]+(t**3-2*t*t+t)*m0+(-2*t**3+3*t*t)*b[1]+(t**3-t*t)*m1;
  const seed=SEED+name.length*15,amp=name==='hills'?6:name==='range'?7:9;
  return Y(smooth)+amp*((valueNoise(x*.035,1,seed)-.5)+.52*(valueNoise(x*.10,3,seed+1)-.5)+.22*(valueNoise(x*.25,5,seed+2)-.5));
}
function mountainPaint(pb,name) {
  const foot=Y(name==='hills'?.705:.625);
  const outline=shapeProfile(foot,0,W,t=>(foot-ridgeAt(name,t*W))*.5,
    {axis:'x',lean:t=>-(foot-ridgeAt(name,t*W))*.5});
  const silhouette=name==='hills'?shapeFn(0,0,W,H,(x,y)=>shapeHas(outline,x,y)&&!inRiver(x,y)):outline;
  const terrain=formHeight(formRelief({shape:silhouette,round:18,bulge:.48,grain:[30,12],seed:SEED}),
    {height:(u,v)=>{
      const descent=v-ridgeAt(name,clamp(u,0,W)),bend=u+descent*.36;
      return 4*valueNoise(bend*.025,descent*.012,SEED+32)+
        1.4*valueNoise(bend*.072,descent*.017,SEED+33)+
        .28*Math.floor(valueNoise(bend*.043,descent*.04,SEED+34)*4);
    },gain:1.4,tilt:.7});
  paint(pb,silhouette,terrain,mat(name,{body:name==='far'?2:1}),Z[name]);
  if(name==='range'&&NIGHT) {
    const snow=shapeFn(X(.64),Y(.39),X(.25),Y(.12),(x,y)=>{
      const f=x/W,lower=Y(.446+Math.abs(f-.76)*.29)+
        3*Math.sin(x*.38)+1.8*Math.sin(x*.85);
      return shapeHas(silhouette,x,y)&&y<lower;
    });
    paint(pb,snow,terrain,mat('snow',{body:3}),Z.range-.008);
  }
  if(name==='hills') {
    // Overlapping crowns rooted in the hillside, with an irregular scalloped skyline.
    const f=makeRng(SEED+55);
    for(let i=0;i<Math.max(34,I(W/5));i++) {
      const x=I(i*W/Math.max(34,I(W/5))+f.int(-3,3)), y=I(ridgeAt(name,x))+f.int(2,5);
      if(x>X(.60)&&x<X(.77))continue;
      const h=f.int(3,7),w=f.int(4,10),crown=shapeBlob(x,y,w,h,{amp:.25,lobes:f.int(4,7),seed:SEED+i});
      paint(pb,crown,formRound({of:'dome',box:[crown.x,crown.y,crown.w,crown.h],bands:3,light:lightVector}),
        mat('hills',{body:i%5===0?0:1}),Z.hills-.01);
    }
  }
  // Narrow angular mist streamers: each is attached to this plane, translated in shared wind.
  const w=X(name==='far'?.56:.44), h=8;
  const art=createSprite(w,h,{z:Z[name]-.015});
  const hazeShape=shapeCurve([[0,5],[w*.17,3],[w*.35,1],[w*.6,3],[w,5],[w*.67,7],[w*.29,6]],{tension:.4});
  paint(art,hazeShape,formFlat(),{ramp:[mixHex(P[name][2],P.haze,.40)],body:0,light:{receive:.5}},Z[name]-.015);
  mistArt.push({name,art,x:X(name==='far'?.35:name==='range'?.13:.52),y:Y(name==='far'?.505:name==='range'?.565:.615),amp:name==='far'?2:4});
}

function waterPaint(pb) {
  // Quiet open reflections between a few deliberately placed, broken current ridges.
  // Full-width alternating rows read as a ruled grid, so each ridge has its own extent.
  for(const [x,y,w]of[[.64,.66,.07],[.52,.70,.06],[.61,.73,.10],[.80,.79,.08],
    [.43,.83,.13],[.69,.86,.11],[.87,.90,.08],[.36,.94,.12],[.60,.975,.15]]) {
    paint(pb,shapeRect(X(x),Y(y),Math.max(5,X(w)),2),formPlane({pitch:72,horizon:Y(.59),origin:[X(.7),H]}),
      mat('water',{body:2,light:{receive:.28,gloss:.72,reflect:.66}}),Z.river,riverShape);
  }
}
function reflectPlane(pb,name) {
  const z=name==='sky'?.955:Z[name]-.005;
  const water=shapeFn(0,line,W,H-line,(x,y)=>inRiver(x,y)&&reflectionSlot(y));
  // Paint the receiving surface first; tint preserves its material and its own plane's depth.
  // Source must be captured before receiving pixels are written into this same layer.
  const sourceArt=createSprite(W,H,{z});
  sourceArt.albedo.set(pb.albedo); sourceArt.aux.set(pb.aux);
  // The celestial emitter's image is its rough live light column, not a second disc on the water.
  if(name==='sky')for(let y=0;y<line;y++)for(let x=0;x<W;x++) {
    const i=(y*W+x)*4;if(!sourceArt.aux[i+1])continue;
    const c=SKY[clamp(I(y/Y(.65)*24),0,24)];
    sourceArt.albedo[i]=(c>>16)&255;sourceArt.albedo[i+1]=(c>>8)&255;sourceArt.albedo[i+2]=c&255;sourceArt.aux[i+1]=0;
  }
  paint(pb,water,formPlane({pitch:72,horizon:line,origin:[X(.7),H]}),
    mat('water',{body:2,light:{receive:.28,gloss:.72,reflect:.66}}),z);
  reflectionPixels+=bakeReflection(pb,sourceArt,{line,x:0,y:line,w:W,h:H-line,stretch:1.6,
    row:2,gap:.42,jitter:2,fade:0,seed:SEED,onMat:true,keep:(x,y)=>inRiver(x,y)&&reflectionSlot(y),
    tone:(color,under,share)=>mixHex(under,color,share*.72),emis:.12});
  // Empty source pixels would leave a receiving band hiding deeper reflections: remove those pixels.
  // Keep only rows that actually reflected source occupancy; sky is opaque and supplies the calm base.
  if(name!=='sky') {
    for(let y=line;y<H;y++)for(let x=0;x<W;x++) {
      if(!inRiver(x,y)||!reflectionSlot(y))continue;
      const sy=I(line-(y-line)*1.6-1),i=(y*W+x)*4;
      if(sy<0||!sourceArt.aux[(sy*W+x)*4]) {
        pb.albedo.fill(0,i,i+4);pb.aux.fill(0,i,i+4);pb.mat.fill(0,(y*W+x)*2,(y*W+x)*2+2);
      }
    }
  }
}

function bankPaint(pb) {
  // Tessellate the shore against the SAME water mask. Uncovered gaps used to expose amber sky
  // between the separately drawn bank polygons, producing the glaring orange wedges in Round 1.
  const shore=shapeFn(0,line,W,H-line,(x,y)=>!inRiver(x,y));
  paint(pb,shore,formRelief({shape:shore,round:9,bulge:.28,grain:[30,8]}),
    mat('hills',{body:1}),Z.bank+.055);
  const left=shapeCurve(pts([[-.03,.62],[.07,.65],[.16,.66],[.24,.69],[.35,.70],[.405,.735],[.33,.76],
    [.26,.79],[.21,.83],[.18,.87],[.24,.925],[.40,1.03],[-.03,1.03]]),{tension:.32});
  paint(pb,left,formRelief({shape:left,round:9,bulge:.25,grain:[28,6]}),mat('rock',{body:1}),Z.bank);
  const right=shapeCurve(pts([[1.03,.69],[.94,.70],[.90,.72],[.78,.735],[.70,.75],[.69,.765],[.84,.79],[1.03,.815]]),{tension:.4});
  paint(pb,right,formRelief({shape:right,round:7,bulge:.2,grain:[30,5]}),mat('hills',{body:1}),Z.bank+.03);
  const moss=shapeCurve(pts([[0,.635],[.14,.665],[.25,.705],[.38,.73],[.31,.74],[.14,.70],[0,.68]]),{tension:.36});
  paint(pb,moss,formRelief({shape:moss,round:4,bulge:.15}),mat('grass',{body:0}),Z.bank-.01);
  const rocks=[[.015,.88,.17,.09],[.12,.915,.14,.07],[.24,.975,.16,.085],
    [.36,1.035,.14,.075],[.01,.985,.17,.08],[.115,.795,.07,.038],[.89,.777,.08,.03]];
  for(const [fx,fy,fw,fh]of rocks) {
    const x=X(fx),y=Y(fy),w=X(fw),h=Y(fh),s=shapePoly([x-w*.45,y,x-w*.35,y-h*.7,x+w*.1,y-h,x+w*.48,y-h*.33,x+w*.6,y+h*.3,x-w*.3,y+h*.4]);
    paint(pb,s,formRelief({shape:s,round:3,bulge:.35}),mat('rock',{body:1,occ:OCC_CAST}),Z.bank-.025);
    polygon(pb,[[x-w*.35,y-h*.7],[x+w*.1,y-h],[x+w*.48,y-h*.33],[x-w*.05,y-h*.25]],
      'rock',Z.bank-.027,formPlane({pitch:45,yaw:-28}),{body:2,occ:OCC_CAST});
  }
  for(const [fx,fy]of[[.035,.85],[.13,.89],[.205,.955],[.305,1.005],[.085,.775],[.94,.77]]) {
    const w=I((fx<.32?39:25)*unit),h=fx<.32?27:17,art=createSprite(w,h,{z:Z.bank-.04});
    for(let n=0;n<7;n++) {
      const bx=I(w*.5),tx=I(w*(.03+n*.155)),ty=I(2+Math.abs(n-3)*2.5+(n%2)*2);
      const s=shapeCurve([[bx-2,h],[bx+(tx-bx)*.5,I(h*.44)],[tx,ty],[tx+2,ty+4],[bx+2,h]],{tension:.3});
      paint(art,s,formBevel(s,{width:1.5,profile:'ridge'}),mat('grass',{body:2}),Z.bank-.04);
    }
    grassArt.push({art,x:X(fx)-I(w/2),y:Y(fy)-h});
  }
  // A few fallen petals stay in calm little 2-4px groups on the bank.
  for(const [fx,fy]of[[.07,.91],[.145,.86],[.19,.935],[.03,.765],[.27,.985]])
    paint(pb,shapeEllipse(X(fx),Y(fy),2,1),formFlat(),mat('pink',{body:2}),Z.bank-.05);
  bridgePaint(pb);
  bakeOcclusion(pb,{reach:3,gap:4,levels:2,contact:.7,crevice:.5});
}
function bridgePaint(pb) {
  const cx=X(.715),by=Y(.627),bw=clamp(X(.125),34,58), bh=7;
  // Land the arch in projecting stone shoulders, then put each deck end into its abutment.
  for(const side of[-1,1]) {
    const ex=I(cx+side*bw/2);
    const shore=shapeCurve([[ex-side*8,by+1],[ex+side*8,by-1],[ex+side*18,by+3],
      [ex+side*12,by+7],[ex-side*8,by+7]],{tension:.25});
    paint(pb,shore,formRelief({shape:shore,round:3,bulge:.25}),mat('hills',{body:1}),.51);
    polygon(pb,[[ex-4,by],[ex+4,by],[ex+5,by+5],[ex-5,by+5]],'rock',.505,
      formBevel(shore,{width:2,profile:'bevel'}),{body:1,occ:OCC_CAST});
    paint(pb,shapeRect(ex-5,by+4,10,2),formFlat(),mat('rock',{body:0}),.50);
  }
  const top=[];for(let i=0;i<=8;i++){const f=i/8;top.push([cx-bw/2+bw*f,by-I(Math.sin(Math.PI*f)*bh)]);}
  const deck=shapePoly([...top,...top.slice().reverse().map(([x,y])=>[x,y+3])]);
  paint(pb,deck,formPlane({pitch:35}),mat('wood',{body:2}),.49);
  for(let i=0;i<6;i++) {
    const f=i/5,x=I(cx-bw/2+bw*f),y=by-I(Math.sin(Math.PI*f)*bh);
    paint(pb,shapeRect(x-1,y-7,2,9),formPlane({yaw:-25}),mat('wood',{body:2}),.48);
  }
  const rail=shapeCurve(top.map(([x,y])=>[x,y-6]),{width:2});
  paint(pb,rail,formPlane({pitch:35}),mat('wood',{body:2}),.475);
  const tx=I(cx+bw*.67),ty=by-24,tw=clamp(I(bw*.36),14,21);
  const landing=shapeCurve([[tx-14,by-3],[tx+14,by-4],[tx+22,by+2],[tx-10,by+3]],{tension:.3});
  paint(pb,landing,formRelief({shape:landing,round:3,bulge:.15}),mat('hills',{body:1}),.51);
  for(const dx of[-I(tw*.29),I(tw*.29)]) {
    paint(pb,shapeRect(tx+dx-1,by-5,5,2),formFlat(),mat('rock',{body:0}),.49);
    paint(pb,shapeRect(tx+dx,ty+3,2,17),formPlane({yaw:-25}),mat('wood',{body:2}),.47);
  }
  polygon(pb,[[tx-tw/2-2,ty],[tx-tw*.25,ty+1],[tx+tw*.25,ty+1],[tx+tw/2+2,ty],
    [tx+tw/2+1,ty+3],[tx-tw/2-1,ty+3]],'wood',.465,formPlane({pitch:35}),{body:3});
  paint(pb,shapeRect(tx-I(tw/2),ty+6,tw,2),formPlane({pitch:30}),mat('wood',{body:2}),.46);
}

function treePaint(pb) {
  // The trunk bends twice and forks across open sky. Uneven limb tapers are intentional.
  const trunk=shapeCurve(pts([[-.035,.91],[.03,.91],[.08,.925],[.13,.91],[.16,.925],
    [.125,.875],[.085,.80],[.062,.71],[.064,.655],[.086,.585],[.066,.505],
    [.09,.40],[.13,.32],[.15,.27],[.146,.235],[.112,.25],[.077,.31],
    [.051,.39],[.026,.45],[.035,.54],[.021,.62],[.025,.74],[-.005,.80]]),{tension:.36});
  const bark=mat('bark',{body:2,occ:OCC_CAST});
  // Use linear, bending surface coordinates: the old cylinder's wrapped u made horizontal stairs.
  const trunkBase=formFlat();
  const barkFrame={kind:'bent-bark',at(x,y,F){
    trunkBase.at(x,y,F);
    const bend=X(.047)+Math.sin(y*.052)*X(.014)+Math.max(0,Y(.44)-y)*.45;
    F.u=x-bend+3*valueNoise(y*.018,2,SEED);F.v=y;
    F.nx=clamp((x-bend)/Math.max(8,X(.045)),-.7,.7);F.ny=-.12;
    return true;
  }};
  const trunkForm=formRidged(barkFrame,{along:'u',period:8,depth:.65,tilt:.24,jitter:.5,seed:SEED,profile:'round'});
  paint(pb,trunk,trunkForm,bark,Z.tree);
  // Buttress roots grip separate rock planes instead of ending as a cut-off post.
  for(const path of[[[.05,.80],[.075,.87],[.145,.93],[.20,.945]],
    [[.035,.80],[.025,.88],[-.02,.93]],[[.065,.82],[.09,.88],[.105,.91],[.155,.915]]]) {
    const root=shapeCurve(pts(path),{width:t=>Math.max(1,(10*(1-t)+1)*unit),tension:.4});
    paint(pb,root,formRelief({shape:root,round:4,bulge:.55}),bark,Z.tree-.003);
  }
  // Long, interrupted fissures follow the living bend; no transverse stripe texture.
  for(let n=0;n<5;n++) {
    const path=[];for(let j=0;j<8;j++) {
      const y=Y(.43+j*.059),x=X(.026+n*.013)+Math.sin(y*.052)*X(.014)+Math.max(0,Y(.44)-y)*.45;
      path.push([x+Math.sin(j*1.3+n)*2,y]);
    }
    const fissure=shapeCurve(path,{width:n%2?1:2,tension:.4});
    paint(pb,fissure,formBevel(fissure,{width:1,profile:'groove'}),mat('bark',{body:0}),Z.tree-.002,trunk);
  }
  const branches=[
    [[.055,.48],[.12,.32],[.22,.245],[.32,.17],[.45,.135]],
    [[.075,.38],[.10,.23],[.16,.14],[.24,.085],[.30,.015]],
    [[.04,.52],[.105,.43],[.19,.385],[.30,.34],[.40,.30]],
    [[.08,.31],[.055,.205],[.035,.15],[-.025,.10]],
    [[.18,.265],[.24,.27],[.30,.23],[.36,.23]],
    [[.13,.19],[.20,.19],[.265,.15],[.335,.13]],
    [[.20,.385],[.22,.44],[.30,.46],[.34,.485]],
  ];
  for(let n=0;n<branches.length;n++) {
    const s=shapeCurve(pts(branches[n]),{width:t=>(n<3?14:7)*unit*(1-t)**1.2+1,tension:.4});
    paint(pb,s,formRelief({shape:s,round:4,bulge:.4,grain:[.1,12]}),bark,Z.tree-.008);
  }
  const bloomRng=makeRng(SEED+77);
  for(let shelf=0;shelf<shelves.length;shelf++) {
    const [fx,fy,fw,fh]=shelves[shelf], count=clamp(I(fw*W/3),7,24);
    const bx=X(fx),by=Y(fy),brx=Math.max(7,X(fw)),bry=Math.max(6,Y(fh));
    const base=shapeBlob(bx,by,Math.round(brx*.8),Math.round(bry*.8),{amp:.2,lobes:5+shelf%3,seed:SEED+shelf*13});
    const crownForm=formRound({of:'dome',box:[base.x,base.y,base.w,base.h],bands:4,
      cut:[.15,.45,.78],tilt:[.8,.35,-.15,-.55],light:lightVector});
    const flowerMaterial=mat('pink',{body:1,occ:OCC_CAST,light:{transl:NIGHT?.15:.35}});
    paint(pb,base,crownForm,flowerMaterial,Z.tree-.024-shelf*.0003);
    // Round 3: many small domed blossom clusters; each is lit as its own dome and takes its ramp step from where it
    // sits against the key (lit crowns pale, underside deep), so texture follows the canopy's form.
    const total=count*3;
    for(let j=0;j<total;j++) {
      const angle=j*2.399+shelf*.4,rad=j%4===0?bloomRng.range(.9,1.08):Math.sqrt((j+.5)/total)*.95;
      const dx=Math.cos(angle)*rad,dy=Math.sin(angle)*rad;
      const cx=bx+I(dx*brx),cy=by+I(dy*bry);
      const rx=Math.max(2,I(bloomRng.range(2,4.4)*unit)),ry=bloomRng.int(2,3);
      const s=shapeBlob(cx,cy,rx,ry,{amp:.3,lobes:5,seed:SEED+shelf*100+j});
      const lit=dx*lightVector[0]+dy*lightVector[1]+bloomRng.range(-.22,.22);
      const body=lit>.42?3:lit<-.3?0:lit<.05?1:2;
      const local=formRound({of:'dome',box:[s.x,s.y,s.w,s.h],bands:3,light:lightVector});
      paint(pb,s,local,mat('pink',{body,occ:body===0?OCC_CAST:0,light:{transl:NIGHT?.15:.35}}),Z.tree-.025-shelf*.0003);
      paintedBlossoms++;
      if(lit>.1&&j%3===0)paint(pb,shapeEllipse(cx+1,cy-1,1,1),formFlat(),mat('pink',{body:3,light:{transl:.3}}),Z.tree-.0255-shelf*.0003);
    }
    // Small hanging sprays and a few single five-petal silhouettes at the open margins.
    for(let j=0;j<5;j++) {
      const angle=bloomRng.range(.15,2.9),cx=bx+I(Math.cos(angle)*brx*1.02),cy=by+I(Math.sin(angle)*bry)+bloomRng.int(2,5);
      const blossom=shapePoly([cx-2,cy,cx-1,cy-2,cx+1,cy-1,cx+2,cy,cx+1,cy+2,cx-1,cy+1]);
      paint(pb,blossom,formRound({of:'dome',box:[cx-2,cy-2,5,5],bands:3,light:lightVector}),
        mat('pink',{body:j===0?3:2,light:{transl:.25}}),Z.tree-.027-shelf*.0003);
    }
  }
  for(const[fx,fy]of[[.31,.24],[.41,.29],[.275,.46],[.165,.43],[.43,.16]]) {
    const twig=shapeCurve(pts([[fx-.025,fy+.025],[fx,fy],[fx+.018,fy-.015]]),{width:t=>2-t,tension:.35});
    paint(pb,twig,formRelief({shape:twig,round:2,bulge:.3}),bark,Z.tree-.03);
    for(const[dx,dy]of[[0,0],[3,-2],[-2,2]])paint(pb,shapeEllipse(X(fx)+dx,Y(fy)+dy,2,1),
      formFlat(),mat('pink',{body:3,light:{transl:.25}}),Z.tree-.032);
  }
  bakeOcclusion(pb,{reach:2,gap:6,levels:2,contact:.25,crevice:.2});
}

const STAGES=[
  {name:'01-sky-bokashi-stardust',paint:c=>skyPaint(c.layers.sky)},
  {name:'02-three-ranges',paint:c=>{for(const n of['far','range','hills'])mountainPaint(c.layers[n],n);}},
  {name:'03-per-plane-reflections',paint:c=>{for(const n of['sky','far','range','hills'])reflectPlane(c.layers[n],n);waterPaint(c.layers.river);}},
  {name:'04-banks-bridge-contact',paint:c=>bankPaint(c.layers.bank)},
  {name:'05-sakura-forms',paint:c=>treePaint(c.layers.tree)},
];

// All motion data is baked once. Random calls never occur in update/render.
const starRng=rng.fork(100), stars=Array.from({length:NIGHT?clamp(I(W*.60),90,380):0},(_,i)=>({
  x:starRng.int(2,Math.max(2,W-3)),y:starRng.int(3,Y(.38)),bright:i%29===0,phase:starRng(),n:i%2?2:4,
}));
const rippleRng=rng.fork(110),pathStrokes=Array.from({length:76},(_,i)=>({
  y:line+2+I(i*(H-line-5)/76)+rippleRng.int(-1,1),
  dx:rippleRng.range(-1,1),width:rippleRng.range(.20,.72),phase:rippleRng(),
}));
const petalRng=rng.fork(200),petals=Array.from({length:18},(_,i)=>({
  x:X(petalRng.range(.07,.32)),y:Y(petalRng.range(.10,.35)),phase:i/18,
  travelX:petalRng.int(12,Math.max(14,I(W*.17))),travelY:petalRng.int(45,85),
}));
const flies=Array.from({length:NIGHT?6:0},(_,i)=>({
  x:X([.10,.18,.28,.37,.73,.91][i]),y:Y([.82,.91,.86,.94,.79,.82][i]),phase:i/6,n:i%2?1:2,
}));
let active, app;
function makeMovers(baked,events) {
  const wind=createWind({x:9,gust:12,seed:SEED,loop:T});
  const life=createLife({wind,events,view:[W,H],seed:SEED,loop:T,layers:LAYERS});
  const air=life.add(createField('wind',{amp:2,hz:5}));
  const cloudParts=cloudArt.map(c=>({...c,part:life.add(createPart({layer:baked.buffers.sky,name:'sky',art:c.art,x:c.x,y:c.y,pivot:[0,0],angles:0}))}));
  const mistParts=mistArt.map(m=>({...m,part:life.add(createPart({layer:baked.buffers[m.name],name:m.name,art:m.art,x:m.x,y:m.y,pivot:[0,0],angles:0}))}));
  const warps=[];
  for(const name of['sky','far','range','hills'])warps.push(life.add(createWarp({layer:baked.buffers[name],name,
    x:0,y:line+2,w:W,h:H-line-2,field:air,pin:'none',amp:1,hz:5,heal:false})));
  warps.push(life.add(createWarp({layer:baked.buffers.tree,name:'tree',x:0,y:0,w:Math.max(1,X(.51)),h:Y(.55),
    field:air,pin:'bottom',amp:2,hz:5,heal:false})));
  for(const g of grassArt)warps.push(life.add(createWarp({layer:baked.buffers.bank,name:'bank',art:g.art,x:g.x,y:g.y,
    field:air,pin:'bottom',amp:2,hz:5,heal:false})));
  const mirror=life.add(createReflection({line,x:0,y:line,w:W,h:H-line,on:[.53,.96],src:[.23,.52],
    onMat:true,field:air,hz:5,lift:0,gap:.6,row:2,jitter:2,stretch:2,alpha:.12,streaks:true,
    streak:{gain:.12,len:H-line,alpha:.16},seed:SEED}));
  return{life,wind,air,cloudParts,mistParts,warps,mirror};
}
function clock(t) {return mod(I(t*60),720)/60;}
function pose(t) {
  const held=Math.floor(clock(t)*5+1e-6)/5;
  active.wind.time=held;
  // Every displacement giving to the air reads this same scene wind.
  for(const c of active.cloudParts)c.part.moveTo(c.x+I(c.amp*active.wind.at(c.x,c.y)),c.y);
  for(const m of active.mistParts)m.part.moveTo(m.x+I(m.amp*active.wind.at(m.x,m.y)),m.y);
  return held;
}
function petalAt(p,t) {
  const age=cycle(t,T,2,p.phase),wind=active.wind.at(p.x,p.y);
  return{x:p.x+I(age*p.travelX+wind*3),y:p.y+I(age*p.travelY),age,
    width:Math.abs(wave(t,T,4,p.phase))>.4?3:1};
}
function flyAt(f,t) {
  const a=cycle(t,T,f.n,f.phase),moving=a<2/3,q=Math.min(1,a*1.5),ease=(1-Math.cos(q*Math.PI*2))/2;
  return{x:f.x+I(moving?ease*12+active.wind.at(f.x,f.y)*2:0),y:f.y-I(moving?Math.sin(q*Math.PI)*7:0),
    level:I(2+wave(t,T,2,f.phase))};
}
function drawAtmosphere(r,t,application) {
  if(!application.fx)return;
  const fx=r.fx;
  fx.style({blend:'alpha',lit:false,z:.965,on:null});
  for(const s of stars) {
    if(Math.hypot(s.x-MOON.x,s.y-MOON.y)<MOON.r+4)continue;
    const k=clamp(I(1+wave(t,T,s.n,s.phase)*.6),0,2),color=STAR[k];
    if(s.bright){fx.rect(s.x-1,s.y,3,1,color,1);fx.rect(s.x,s.y-1,1,3,color,1);}
    else if(s.phase>.62)fx.rect(s.x,s.y,2,1,color,.85);else fx.pixel(s.x,s.y,color,.72);
  }
  // Celestial path lands only on the exposed reflective material; no painted halo.
  active.mirror.light(source.x,source.y,P.disc,source.r*.55);
  for(const f of flies){const p=flyAt(f,t);active.mirror.light(p.x,line-2,0xf2da84,3);}
  active.life.drawFx(fx);
  fx.style({blend:'alpha',lit:false,z:.54,on:[.53,.96]});
  for(let i=0;i<pathStrokes.length;i++) {
    const s=pathStrokes[i],y=s.y,spread=(4+(y-line)*.22)*unit;
    const dx=I(s.dx*spread+active.wind.at(source.x,y)*2+wave(t,T,2,s.phase)*2);
    const w=Math.max(2,I(spread*s.width)),x=source.x+dx-I(w/2);
    // Clip every pixel run, including a long stroke's ends, to the actual curved river mask.
    let start=null;
    for(let q=x;q<=x+w;q++) {
      const wet=q<x+w&&q>=0&&q<W&&inRiver(q,y);
      if(wet&&start===null)start=q;
      if(!wet&&start!==null){fx.rect(start,y,q-start,1,P.disc,NIGHT?.23:.32);start=null;}
    }
  }
  fx.style({blend:'alpha',lit:false,z:.245,on:null});
  for(const p of petals){const a=petalAt(p,t);if(a.age<.08||a.age>.94)continue;
    fx.rect(a.x,a.y,a.width,2,P.pink[NIGHT?2:3],1);
    if(a.width>1)fx.rect(a.x+1,a.y-1,2,1,P.pink[2],1);
  }
  for(const f of flies){const p=flyAt(f,t);
    fx.rect(p.x,p.y,2,2,p.level===3?0xf2da84:0xe8d8a2,1);
    r.addLight({x:p.x,y:p.y,radius:9+p.level,color:hexToLinear(0xf2da84),intensity:.22+.025*p.level,soft:true,kind:'point'});
  }
  if(!NIGHT)r.addLight({x:SUN.x,y:line+8,radius:W*.8,color:hexToLinear(P.disc),
    intensity:.06*(1+.03*wave(t,T)),soft:true,kind:'point'});
  fx.resetStyle();
}
const hashBytes = (hash,a) => {for(let i=0;i<a.length;i++)hash=Math.imul(hash^a[i],16777619)>>>0;return hash;};
function bufferHash() {
  let hash=2166136261;
  for(const b of Object.values(active.baked.buffers)){hash=hashBytes(hash,b.albedo);hash=hashBytes(hash,b.aux);if(b.mat)hash=hashBytes(hash,b.mat);}
  return hash.toString(16).padStart(8,'0');
}
function sceneFactory(application) {
  let tick=0,held=0;
  const camera={x:0,y:0};
  function step(dt) {
    if(dt>0)tick=mod(tick+1,720);
    active.life.update(dt,camera);held=pose(tick/60);
  }
  const scene={camera,
    enter(){
      if(active){for(const k of [...active.warps,...active.cloudParts.map(c=>c.part),...active.mistParts.map(m=>m.part)].reverse())k.remove();}
      cloudArt.length=mistArt.length=grassArt.length=0;reflectionPixels=paintedBlossoms=0;
      const baked=bakeScene({layers:LAYERS,stages:STAGES,view:[W,H],size:[W,H],seed:SEED});
      application.renderer.setEnvironment(ENV);application.renderer.preloadPalette('valley');application.setLayers(baked);
      active={...makeMovers(baked,application.events),baked};step(0);
    },
    update(){step(1/60);},
    time(t){active.life.reset();tick=0;const n=I(clock(t)*60);for(let i=0;i<n;i++)step(1/60);step(0);},
    render(r){
      active.life.draw(r.batch,0,r.camera);active.life.draw(r.batch,1);active.life.lights(r);
      drawAtmosphere(r,held,application);
    },
    boxes:()=>[{name:'torii',x:I(X(.715)+clamp(X(.125),34,58)*.67)-10,y:Y(.627)-24,w:21,h:21}],
    inspect:()=>({mood:MOOD,size:[W,H],seed:SEED,loop:T,tick,held,palette:paletteInfo.count,
      planes:LAYERS.length,blossomClusters:paintedBlossoms,reflectionPixels,petals:petals.length,
      fireflies:flies.length,stars:stars.length,skySteps:SKY.length,canopyMasses:shelves.length,
      bufferHash:bufferHash(),warnings:active.life.warnings,todo:[]}),
  };
  return scene;
}
const canvas=document.getElementById('view');
function fitCanvas() {
  const vw=globalThis.innerWidth||VW,vh=globalThis.innerHeight||VH;
  const dpr=globalThis.devicePixelRatio||1;
  const scale=Math.ceil(Math.max(vw*dpr/W,vh*dpr/H));
  Object.assign(canvas.style,{position:'fixed',left:'50%',top:'50%',width:`${W*scale/dpr}px`,height:`${H*scale/dpr}px`,transform:'translate(-50%,-50%)'});
}
fitCanvas();
app=await createApp({canvas,width:W,height:H,seed:SEED,scenes:{main:sceneFactory},initial:'main'});
// On aspect changes rebuild at the newly required width, preserving mood/seed; explicit w,h lock test framing.
globalThis.addEventListener('resize',()=>{
  if(!Q.has('w')&&!Q.has('h')&&I(H*globalThis.innerWidth/globalThis.innerHeight)!==W)globalThis.location.reload();else fitCanvas();
});
if(globalThis.__px){
  globalThis.__px.lab={mood:MOOD,regions:plan.regions,decisions:'DECISIONS.md',palette:paletteInfo.count,
    geometry:masses,riverShape,source,bufferHash,
    trajectories:t=>({petals:petals.map(p=>petalAt(p,Math.floor(clock(t)*5)/5)),flies:flies.map(f=>flyAt(f,Math.floor(clock(t)*5)/5))}),
    buffers:()=>active.baked.buffers,
  };
  globalThis.__px.life=()=>active.life.stats;
}
app.start();
