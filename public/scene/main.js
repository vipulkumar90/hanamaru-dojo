// A valley in two keys. Viewport-scaled whole-pixel art; a closed 12 s, 60 Hz motion score; native-vsync air lives in particles.js.
// API reference: pixelcore surfaces 1/2/3/6; light 14/19/20/21; motion 3/4; formats 5.
import plan from './plan.json' with { type: 'json' };
import {
  createApp, setFrame, bakeScene, paintSurface, shapeRect, shapePoly, shapeEllipse,
  shapeCurve, shapeFn, shapeHas, shapeProfile, formFlat, formPlane, formRound, formRelief, formHeight,
  formBevel, formRidged, OCC_CAST, bakeReflection, bakeOcclusion,
  createLife, fieldOf, createWarp, createPart, createSprite, liftArt,
  makeRng, valueNoise, skyGradient, hexToLinear, mixHex,
  mergeEnv, withUrlEnv, keyLight, buildPalette, registerPalette, litRamp, paletteBudget,
} from './engine/pixelcore.js';

const Q = new URLSearchParams(globalThis.location?.search ?? '');
const positive = (s, fallback) => Number.isFinite(+s) && +s > 0 ? +s : fallback;
const VW = positive(Q.get('w'), globalThis.innerWidth || 960);
const VH = positive(Q.get('h'), globalThis.innerHeight || 540);
// w/h retain their viewport-framing semantics, including the CSS-pixel height override.
const H = Math.max(240, Math.min(360, Math.round(VH / 3)));
const W = Math.max(1, Math.round(H * VW / VH)), T = 12;
const NIGHT = Q.get('mood') === 'night', MOOD = NIGHT ? 'night' : 'dusk';
const SEED = Number(Q.get('seed') ?? 61723) >>> 0;
const S = setFrame(W, H);
const X = f => Math.round(f * W), Y = f => Math.round(f * H);
const I = Math.round, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mod = (v, n) => ((v % n) + n) % n;
// The original composition was painted at H=270: preserve it while scaling every prop.
const unit = S.len(4/3), px = n => S.px(n * 4/3);
const lightVector = NIGHT ? [1, -1] : [1, -.35];
const rng = makeRng(SEED);
const P = NIGHT ? {
  sky: [0x0c1734,0x112241,0x17314e,0x20445e,0x2b586f,0x396c80,0x508795],
  far: [0x28465c,0x355b70,0x4a7083,0x658c98],
  range: [0x203b51,0x2b5065,0x3d6478,0x557e8b],
  hills: [0x192e43,0x254357,0x36596a,0x4a6c78],
  water: [0x1b344c,0x25495c,0x356174,0x4e7e89,0x719b9e],
  bark: [0x152435,0x223347,0x35495a,0x4b606b,0x6a7e84],
  pink: [0x653959,0xa36092,0xd392bc,0xf2c3df],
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
  pink: [0xb64c76,0xdd668e,0xffa5bd,0xffdedf],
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
const BLOSSOM_WHITE = NIGHT ? 0xf5e8ff : 0xfff4ef;

// Fixed camera, real depth planes. Background art/reflections stay in each plane's own px.
const LAYERS = [
  {name:'sky',z:.99,parallax:.16}, {name:'far',z:.92,parallax:.25},
  {name:'range',z:.81,parallax:.5}, {name:'hills',z:.69,parallax:.75},
  {name:'river',z:.56,parallax:1}, {name:'bank',z:.38,parallax:1},
  {name:'tree',z:.26,parallax:1},
];
const Z = Object.fromEntries(LAYERS.map(l => [l.name,l.z]));
const SUN = { x:X(.73), y:Y(.355), r:px(31) };
const MOON = { x:X(.83), y:Y(.145), r:px(23) };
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
],colors:[P.disc,...CLOUD_TONES,P.accent,BLOSSOM_WHITE,0xe8d8a2,0xf2da84,...STAR,...(NIGHT?MOON_TONES:[])]};
const paletteInfo = paletteBudget(palSpec);
if (!paletteInfo.ok) throw new Error(paletteInfo.message);
registerPalette('valley',buildPalette(palSpec));
const mat = (name, extra={}) => ({ramp:P[name],body:name==='pink'?2:1,vary:0,wear:0,occ:0,...extra});
function paint(pb,shape,form,material,z,clip=null) {
  return paintSurface(pb,shape,form,material,{z,clip,ztest:false});
}
function polygon(pb,pts,name,z,form=null,extra={},clip=null) {
  const shape = shapePoly(pts.map(([x,y])=>[I(x),I(y)]));
  paint(pb,shape,form??formRelief({shape,round:px(4),bulge:.3}),mat(name,extra),z,clip);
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
// Branch-grown flowering boughs; each continuous mask follows a different fork.
const TREE_BRANCHES = [
  [[.055,.48],[.12,.32],[.22,.245],[.32,.17],[.45,.135]],
  [[.075,.38],[.10,.23],[.16,.14],[.24,.085],[.30,.015]],
  [[.04,.52],[.105,.43],[.19,.385],[.30,.34],[.40,.30]],
  [[.08,.31],[.055,.205],[.035,.15],[-.025,.10]],
  [[.18,.265],[.24,.27],[.30,.23],[.36,.23]],
  [[.13,.19],[.20,.19],[.265,.15],[.335,.13]],
  [[.20,.385],[.22,.44],[.30,.46],[.34,.485]],
];
const shelves = TREE_BRANCHES;
const cloudArt = [], mistArt = [], grassArt = [], bankPetalArt = [], crownArt = [], smokeArt = [];
const canopyEmit=[];
let reflectionPixels=0, paintedBlossoms=0, boatArt;
const storyLights=[];
function fbm(x,y,seed) {
  return (valueNoise(x,y,seed)+.5*valueNoise(x*2.07,y*2.07,seed+1)+
    .25*valueNoise(x*4.13,y*4.13,seed+2)+.125*valueNoise(x*8.31,y*8.31,seed+3))/1.875;
}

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
    const maria=shapeCurve([[source.x-px(12),source.y-px(7)],[source.x-px(5),source.y-px(13)],[source.x+px(8),source.y-px(10)],
      [source.x+px(10),source.y-px(3)],[source.x+px(5),source.y+px(1)],[source.x+px(7),source.y+px(9)],
      [source.x-px(1),source.y+px(12)],[source.x-px(5),source.y+px(6)],[source.x-px(11),source.y+px(3)]],{tension:.4});
    paint(pb,maria,formFlat(),{ramp:[MOON_TONES[1]],body:0,emis:75,light:{unlit:true}},Z.sky,disc);
    paint(pb,shapeCurve([[source.x-px(9),source.y-px(5)],[source.x-px(4),source.y-px(9)],[source.x+px(3),source.y-px(7)],
      [source.x+px(1),source.y-px(1)],[source.x-px(5),source.y+px(2)]],{tension:.4}),formFlat(),
      {ramp:[MOON_TONES[0]],body:0,emis:70,light:{unlit:true}},Z.sky,disc);
  }
  const c=makeRng(SEED+10);
  for(const [fx,fy,len] of [[.60,.11,.19],[.37,.285,.15],[.90,.265,.17],[.13,.105,.12]]) {
    const w=Math.max(px(16),X(len)), h=px(7);
    const art=createSprite(w,h,{z:Z.sky});
    const shape=shapePoly([0,px(4),w*.16,px(3),w*.25,1,w*.46,px(2),w*.59,0,w*.74,px(2),w*.9,px(3),w,px(4),w*.67,px(5),w*.39,px(4),w*.21,px(5)]);
    paint(art,shape,formFlat(),{ramp:[CLOUD_TONES[0]],body:0,light:{unlit:true}},Z.sky);
    const underside=shapeCurve([[1,px(4)],[w*.25,px(4)],[w*.44,px(5)],[w*.66,px(4)],[w-2,px(4)]],{width:1,tension:.3});
    paint(art,underside,formFlat(),{ramp:[CLOUD_TONES[1]],body:0,light:{unlit:true}},Z.sky,shape);
    cloudArt.push({art,x:X(fx)-I(w/2),y:Y(fy),phase:c(),amp:S.len(5+cloudArt.length*1.5)});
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
  const seed=SEED+name.length*15,amp=px(name==='hills'?6:name==='range'?7:9);
  return Y(smooth)+amp*1.5*(fbm(x/(unit*19),name.length,seed)-.5);
}
function mountainPaint(pb,name) {
  const foot=Y(name==='hills'?.705:.625);
  const outline=shapeProfile(foot,0,W,t=>(foot-ridgeAt(name,t*W))*.5,
    {axis:'x',lean:t=>-(foot-ridgeAt(name,t*W))*.5});
  const silhouette=name==='hills'?shapeFn(0,0,W,H,(x,y)=>shapeHas(outline,x,y)&&!inRiver(x,y)):outline;
  const terrain=formHeight(formRelief({shape:silhouette,round:px(18),bulge:.48,grain:[30,12],seed:SEED}),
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
    // Broken pointed treeline: varied heights, gaps, and paired sloping boughs.
    const f=makeRng(SEED+55);
    for(let x=0;x<W;x+=px(f.range(2,5))) {
      const y=I(ridgeAt(name,x))+px(2),h=px(f.range(2,6)),w=px(f.range(1,3));
      if(x>X(.60)&&x<X(.77))continue;
      polygon(pb,[[x-w,y],[x-w*.45,y-h*.55],[x,y-h],[x+w*.35,y-h*.43],[x+w,y]],
        'hills',Z.hills-.01,formPlane({yaw:-20}),{body:f()>.8?0:1});
    }
    settlementPaint(pb);
  }
  if(name==='far')shrinePaint(pb);
  // Narrow angular mist streamers: each is attached to this plane, translated in shared wind.
  const w=X(name==='far'?.56:.44), h=px(8);
  const art=createSprite(w,h,{z:Z[name]-.015});
  const hazeShape=shapeCurve([[0,px(5)],[w*.17,px(3)],[w*.35,1],[w*.6,px(3)],[w,px(5)],[w*.67,px(7)],[w*.29,px(6)]],{tension:.4});
  paint(art,hazeShape,formFlat(),{ramp:[mixHex(P[name][2],P.haze,.40)],body:0,light:{receive:.5}},Z[name]-.015);
  mistArt.push({name,art,x:X(name==='far'?.35:name==='range'?.13:.52),y:Y(name==='far'?.505:name==='range'?.565:.615),amp:S.len(name==='far'?3:name==='range'?5:7)});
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
  paint(pb,shore,formRelief({shape:shore,round:px(9),bulge:.28,grain:[30,8]}),
    mat('hills',{body:1}),Z.bank+.055);
  const left=shapeCurve(pts([[-.03,.62],[.07,.65],[.16,.66],[.24,.69],[.35,.70],[.405,.735],[.33,.76],
    [.26,.79],[.21,.83],[.18,.87],[.24,.925],[.40,1.03],[-.03,1.03]]),{tension:.32});
  paint(pb,left,formRelief({shape:left,round:px(9),bulge:.25,grain:[28,6]}),mat('rock',{body:1}),Z.bank);
  const right=shapeCurve(pts([[1.03,.69],[.94,.70],[.90,.72],[.78,.735],[.70,.75],[.69,.765],[.84,.79],[1.03,.815]]),{tension:.4});
  paint(pb,right,formRelief({shape:right,round:px(7),bulge:.2,grain:[30,5]}),mat('hills',{body:1}),Z.bank+.03);
  const moss=shapeCurve(pts([[0,.635],[.14,.665],[.25,.705],[.38,.73],[.31,.74],[.14,.70],[0,.68]]),{tension:.36});
  paint(pb,moss,formRelief({shape:moss,round:px(4),bulge:.15}),mat('grass',{body:0}),Z.bank-.01);
  // Low meadow shelves follow the bank's slope. Keep the root mat dark; light lives on tips.
  const land=shapeFn(0,line,W,H-line,(x,y)=>!inRiver(x,y)&&(x<X(.53)||shapeHas(right,x,y)));
  for(const outline of [
    [[-.02,.625],[.17,.642],[.34,.663],[.51,.686],[.44,.706],[.28,.692],[.09,.667],[-.02,.652]],
    [[.035,.665],[.18,.685],[.30,.701],[.43,.725],[.37,.749],[.23,.742],[.09,.715]],
    [[-.02,.73],[.10,.735],[.22,.759],[.30,.777],[.22,.798],[.09,.781],[-.02,.80]],
    [[-.02,.805],[.07,.807],[.17,.834],[.20,.861],[.13,.88],[-.02,.855]],
    [[-.02,.903],[.075,.914],[.15,.941],[.25,.992],[.18,1.02],[-.02,.975]],
    [[.79,.744],[.89,.731],[1.02,.719],[1.02,.77],[.91,.765],[.84,.771]],
  ]) {
    const s=shapeCurve(pts(outline),{tension:.3});
    paint(pb,s,formRelief({shape:s,round:px(5),bulge:.22}),mat('grass',{body:1}),Z.bank-.012,land);
  }
  // A feathered key-facing lip sits above a wet, dark contact seam, wholly on land.
  const nearWater=(x,y,r)=>inRiver(x+r,y)||inRiver(x-r,y)||inRiver(x,y-r)||inRiver(x,y+r);
  for(const [reach,body]of [[px(4),1],[px(2),2]]) {
    const lip=shapeFn(0,line,W,H-line,(x,y)=>shapeHas(land,x,y)&&nearWater(x,y,reach));
    paint(pb,lip,formPlane({pitch:52,yaw:-25}),mat('grass',{body}),Z.bank-.016);
  }
  const contact=shapeFn(0,line,W,H-line,(x,y)=>shapeHas(land,x,y)&&nearWater(x,y,1));
  paint(pb,contact,formFlat(),mat('bark',{body:0}),Z.bank-.018);
  // Dedicated seed stream: adding meadow detail cannot perturb the airborne petal score.
  const meadow=makeRng(SEED+405);
  const patches=[
    [.105,.651,.035,.012,7],[.28,.675,.021,.010,3],[.425,.695,.025,.010,5],
    [.105,.696,.025,.010,4],[.245,.716,.031,.013,10],[.375,.731,.018,.009,2],
    [.09,.754,.025,.012,8],[.22,.769,.031,.011,3],[.055,.814,.022,.014,8],
    [.135,.853,.020,.012,2],[.035,.932,.025,.013,5],[.16,.963,.028,.016,8],
    [.845,.750,.018,.008,2],[.965,.747,.020,.010,4],
  ];
  for(const [fx,fy,fw,fh,count]of patches)for(let n=0;n<count;n++) {
    const a=meadow.range(0,Math.PI*2),r=Math.sqrt(meadow()),x=X(fx+Math.cos(a)*fw*r),y=Y(fy+Math.sin(a)*fh*r);
    if(!shapeHas(land,x,y))continue;
    const height=px(meadow.range(2,6)),width=px(meadow.range(3,8)),lean=px(meadow.range(1,3));
    // Three ramp steps, with the lit ends biased toward the right-hand key.
    const blades=shapePoly([x-width/2,y,x-width*.34,y-height*.48,x-width*.32+lean,y-height*.86,
      x-width*.08,y-height*.32,x+lean,y-height,x+width*.20,y-height*.36,
      x+width*.48+lean,y-height*.72,x+width/2,y]);
    for(const [step,lo,hi]of [[0,0,.34],[1,.34,.76],[2,.76,1]]) {
      const band=shapeFn(x-width,y-height,width*2+lean,height+1,
        (bx,by)=>by>=y-height*hi&&by<=y-height*lo&&shapeHas(land,bx,by));
      paint(pb,blades,formPlane({pitch:42,yaw:-25}),mat('grass',{body:step}),Z.bank-.021,band);
    }
    if(n===0&&count>=7) {
      const colors=NIGHT?[P.snow[0],P.wood[3]]:[P.grass[3],P.pink[2]];
      paint(pb,shapeRect(x+lean,y-height-1,n%8===0?S.px(2):1,1),formFlat(),
        {ramp:[colors[n%colors.length]],body:0},Z.bank-.023,land);
    }
  }
  // Worn stepping stones wind out from the exposed roots and narrow toward the water.
  for(const [fx,fy,size]of [[.11,.902,8],[.15,.872,7],[.145,.841,6],[.19,.812,6],[.25,.785,5],[.315,.764,4]]) {
    const x=X(fx),y=Y(fy),w=px(size),h=px(size*.36);
    polygon(pb,[[x-w,y],[x-w*.7,y-h],[x+w*.5,y-h*1.2],[x+w,y],[x+w*.4,y+h],[x-w*.6,y+h]],
      'rock',Z.bank-.024,null,{body:1},land);
    polygon(pb,[[x-w*.7,y-h],[x+w*.5,y-h*1.2],[x+w*.8,y],[x-w*.5,y]],
      'rock',Z.bank-.026,formPlane({pitch:55,yaw:-25}),{body:2},land);
  }
  const rocks=[[.015,.88,.17,.09],[.12,.915,.14,.07],[.24,.975,.16,.085],
    [.36,1.035,.14,.075],[.01,.985,.17,.08],[.115,.795,.07,.038],[.89,.777,.08,.03]];
  for(const [fx,fy,fw,fh]of rocks) {
    const x=X(fx),y=Y(fy),w=X(fw),h=Y(fh),s=shapePoly([x-w*.45,y,x-w*.35,y-h*.7,x+w*.1,y-h,x+w*.48,y-h*.33,x+w*.6,y+h*.3,x-w*.3,y+h*.4]);
    paint(pb,s,formRelief({shape:s,round:px(3),bulge:.35}),mat('rock',{body:1,occ:OCC_CAST}),Z.bank-.025);
    polygon(pb,[[x-w*.35,y-h*.7],[x+w*.1,y-h],[x+w*.48,y-h*.33],[x-w*.05,y-h*.25]],
      'rock',Z.bank-.027,formPlane({pitch:45,yaw:-28}),{body:2,occ:OCC_CAST});
    for(const [dx,dy,rx,ry]of [[-.21,-.63,.14,.09],[.05,-.48,.19,.08],[.29,-.31,.09,.06]]) {
      const cap=shapeEllipse(I(x+w*dx),I(y+h*dy),Math.max(1,I(w*rx)),Math.max(1,I(h*ry)));
      paint(pb,cap,formPlane({pitch:45,yaw:-28}),mat('grass',{body:1}),Z.bank-.029,s);
      paint(pb,shapeRect(I(x+w*dx),I(y+h*dy)-1,Math.max(1,I(w*rx)),1),formFlat(),mat('grass',{body:2}),Z.bank-.03,s);
    }
  }
  const tuft=(x,y,width,height,count,reeds=false)=>{
    const w=px(width)+px(5),h=(reeds?S.px(height):px(height))+px(2),art=createSprite(w,h,{z:Z.bank-.04});
    for(let n=0;n<count;n++) {
      const bx=I(w*.5+meadow.range(-.2,.2)*w),tx=clamp(bx+px(meadow.range(-2,4)),1,w-2);
      const ty=px(meadow.range(1,reeds?4:height*.48));
      const blade=shapeCurve([[bx-1,h-1],[bx,I(h*.57)],[tx,ty],[tx+1,ty+px(2)],[bx+1,h-1]],{tension:.22});
      for(const [body,top,bottom]of [[0,.70,1],[1,.30,.70],[2,0,.30]]) {
        const band=shapeRect(0,I(ty+(h-ty)*top),w,Math.max(1,I((h-ty)*(bottom-top))+1));
        paint(art,blade,formPlane({pitch:45,yaw:-25}),mat('grass',{body}),Z.bank-.04,band);
      }
    }
    grassArt.push({art,x:x-I(w/2),y:y-h+1,phase:meadow.range(.1,1.1)});
  };
  for(const [fx,fy,w,h]of [[.15,.715,19,12],[.04,.788,23,15],
    [.06,.853,19,13],[.21,.968,25,17],[.965,.764,13,9]])
    if(shapeHas(land,X(fx),Y(fy)))tuft(X(fx),Y(fy),w,h,7);
  for(const [fy,side]of [[.775,-1],[.824,-1],[.868,-1],[.754,1]]) {
    const y=Y(fy);let x=side<0?0:W-1;
    while(x>=0&&x<W&&!inRiver(x,y))x-=side;
    x+=side*px(2);
    if(shapeHas(land,x,y))tuft(x,y,10,meadow.range(8,14),meadow.int(3,6),true);
  }
  // Fallen clusters belong to the ground; a few slide one whole pixel in the shared wind.
  const fallen=[[.12,.70,.016,.010,5],[.23,.755,.022,.008,7],[.075,.83,.014,.012,4],[.18,.955,.018,.010,3]];
  for(const [fx,fy,fw,fh,count]of fallen)for(let n=0;n<count;n++) {
    const x=X(fx+meadow.range(-fw,fw)),y=Y(fy+meadow.range(-fh,fh));
    if(!shapeHas(land,x,y)||nearWater(x,y,px(4)))continue;
    const w=S.px(3),art=createSprite(w+1,S.px(2),{z:Z.bank-.05});
    paint(art,shapeRect(0,0,w,1),formFlat(),mat('pink',{body:NIGHT?1:2}),Z.bank-.05);
    paint(art,shapeRect(1,1,Math.max(1,w-1),1),formFlat(),mat('pink',{body:NIGHT?0:1}),Z.bank-.05);
    if(n%4===0)bankPetalArt.push({art,x,y,phase:meadow.range(.1,1.1)});
    else {
      paint(pb,shapeRect(x,y,w,1),formFlat(),mat('pink',{body:NIGHT?1:2}),Z.bank-.05,land);
      paint(pb,shapeRect(x+1,y+1,Math.max(1,w-1),1),formFlat(),mat('pink',{body:NIGHT?0:1}),Z.bank-.05,land);
    }
  }
  bridgePaint(pb);
  mooringPaint(pb);
  bakeOcclusion(pb,{reach:3,gap:4,levels:2,contact:.7,crevice:.5});
}
function bridgePaint(pb) {
  const cx=X(.715),by=Y(.627),bw=clamp(X(.125),px(34),px(58)), bh=px(7);
  // Land the arch in projecting stone shoulders, then put each deck end into its abutment.
  for(const side of[-1,1]) {
    const ex=I(cx+side*bw/2);
    const shore=shapeCurve([[ex-side*px(8),by+1],[ex+side*px(8),by-1],[ex+side*px(18),by+px(3)],
      [ex+side*px(12),by+px(7)],[ex-side*px(8),by+px(7)]],{tension:.25});
    paint(pb,shore,formRelief({shape:shore,round:px(3),bulge:.25}),mat('hills',{body:1}),.51);
    polygon(pb,[[ex-px(4),by],[ex+px(4),by],[ex+px(5),by+px(5)],[ex-px(5),by+px(5)]],'rock',.505,
      formBevel(shore,{width:2,profile:'bevel'}),{body:1,occ:OCC_CAST});
    paint(pb,shapeRect(ex-px(5),by+px(4),px(10),px(2)),formFlat(),mat('rock',{body:0}),.50);
  }
  const top=[];for(let i=0;i<=8;i++){const f=i/8;top.push([cx-bw/2+bw*f,by-I(Math.sin(Math.PI*f)*bh)]);}
  const deck=shapePoly([...top,...top.slice().reverse().map(([x,y])=>[x,y+px(3)])]);
  paint(pb,deck,formPlane({pitch:35}),mat('wood',{body:2}),.49);
  for(let i=0;i<6;i++) {
    const f=i/5,x=I(cx-bw/2+bw*f),y=by-I(Math.sin(Math.PI*f)*bh);
    paint(pb,shapeRect(x-1,y-px(7),px(2),px(9)),formPlane({yaw:-25}),mat('wood',{body:2}),.48);
  }
  const rail=shapeCurve(top.map(([x,y])=>[x,y-px(6)]),{width:px(2)});
  paint(pb,rail,formPlane({pitch:35}),mat('wood',{body:2}),.475);
  const tx=I(cx+bw*.67),ty=by-px(24),tw=clamp(I(bw*.36),px(14),px(21));
  const landing=shapeCurve([[tx-px(14),by-px(3)],[tx+px(14),by-px(4)],[tx+px(22),by+px(2)],[tx-px(10),by+px(3)]],{tension:.3});
  paint(pb,landing,formRelief({shape:landing,round:px(3),bulge:.15}),mat('hills',{body:1}),.51);
  for(const dx of[-I(tw*.29),I(tw*.29)]) {
    paint(pb,shapeRect(tx+dx-1,by-px(5),px(5),px(2)),formFlat(),mat('rock',{body:0}),.49);
    paint(pb,shapeRect(tx+dx,ty+px(3),px(2),px(17)),formPlane({yaw:-25}),mat('wood',{body:2}),.47);
  }
  polygon(pb,[[tx-tw/2-px(2),ty],[tx-tw*.25,ty+1],[tx+tw*.25,ty+1],[tx+tw/2+px(2),ty],
    [tx+tw/2+1,ty+px(3)],[tx-tw/2-1,ty+px(3)]],'wood',.465,formPlane({pitch:35}),{body:3});
  paint(pb,shapeRect(tx-I(tw/2),ty+px(6),tw,px(2)),formPlane({pitch:30}),mat('wood',{body:2}),.46);
}

function settlementPaint(pb) {
  // The old ridge shrine overlooks three charcoal-burners' houses on the eastern slope.
  const window=(x,y,z,dim=false)=>{
    paint(pb,shapeRect(x,y,px(2),px(2)),formFlat(),
      {ramp:[dim?P.wood[3]:0xe8d8a2],body:0,emis:dim?65:105},z);
    storyLights.push({x,y,radius:px(dim?8:13),color:hexToLinear(0xf2da84),
      intensity:dim?.12:.28,soft:true,kind:'point',gi:0});
  };
  for(const [fx,dy,size]of [[.855,10,1],[.914,15,.82],[.966,10,.68]]) {
    const houseScale=size*Math.min(1,Math.max(.45,W/(H*1.4)));
    const x=X(fx),y=I(ridgeAt('hills',x))+px(dy),w=px(12*houseScale),h=px(7*houseScale);
    polygon(pb,[[x-w/2,y],[x-w/2,y-h],[x+w/2,y-h],[x+w/2,y]],'wood',Z.hills-.022,
      formPlane({yaw:22}),{body:0});
    polygon(pb,[[x-w*.68,y-h],[x-w*.13,y-h-px(4*houseScale)],[x+w*.64,y-h+1],
      [x+w*.43,y-h+px(2)],[x-w*.55,y-h+px(2)]],'bark',Z.hills-.026,formPlane({pitch:32}),{body:1});
    window(x,y-px(4*houseScale),Z.hills-.028,NIGHT);
    paint(pb,shapeRect(x-px(4*houseScale),y-px(3*houseScale),px(2*houseScale),px(3*houseScale)),formFlat(),mat('bark',{body:0}),Z.hills-.029);
    if(size>.8){
      const sw=px(12),sh=px(17),art=createSprite(sw,sh,{z:Z.hills-.03});
      const wisp=shapeCurve([[sw*.25,sh-1],[sw*.2,sh*.74],[sw*.52,sh*.52],[sw*.40,sh*.3],[sw*.75,0]],
        {closed:false,width:t=>Math.max(1,px(2)*(1-t)),tension:.35});
      paint(art,wisp,formFlat(),{ramp:[mixHex(P.hills[2],P.haze,.38)],body:0,light:{receive:.4}},Z.hills-.03);
      smokeArt.push({art,x:x-px(4),y:y-h-sh+1,phase:size});
    }
  }
}
function shrinePaint(pb) {
  const x=X(.565),y=I(ridgeAt('far',x))+px(2),z=Z.far-.012;
  paint(pb,shapeRect(x-px(4),y-px(9),px(8),px(10)),formPlane({yaw:20}),mat('far',{body:0}),z);
  for(const [height,width]of [[10,9],[16,7]]) {
    polygon(pb,[[x-px(width),y-px(height)+px(2)],[x-px(width*.7),y-px(height)],
      [x,y-px(height+3)],[x+px(width*.7),y-px(height)],[x+px(width),y-px(height)+1],
      [x+px(width*.55),y-px(height)+px(3)],[x-px(width*.6),y-px(height)+px(3)]],
      'far',z-.003,formPlane({pitch:32}),{body:0});
  }
  paint(pb,shapeRect(x,y-px(20),1,px(4)),formFlat(),mat('far',{body:0}),z-.004);
  const ly=y-px(5);
  paint(pb,shapeRect(x,ly,px(NIGHT?1:2),px(2)),formFlat(),
    {ramp:[NIGHT?P.wood[3]:0xe8d8a2],body:0,emis:NIGHT?55:100},z-.005);
  storyLights.push({x,y:ly,radius:px(10),color:hexToLinear(0xf2da84),
    intensity:NIGHT?.09:.22,soft:true,kind:'point',gi:0});
}
function mooringPaint(pb) {
  const boatScale=clamp(W/(H*1.2),.5,1),bp=n=>px(n*boatScale);
  const waterY=Y(.75);let bankX=W-1;
  while(bankX>0&&!inRiver(bankX,waterY))bankX--;
  const w=bp(33),h=bp(24),x=bankX-w-bp(3),y=waterY-bp(16),z=Z.bank-.06;
  const art=createSprite(w,h,{z}),lx=I(w*.68),ly=bp(6);
  polygon(art,[[1,bp(15)],[bp(6),bp(20)],[w-bp(7),bp(21)],[w-1,bp(14)],
    [w-bp(8),bp(16)],[bp(8),bp(17)]],'wood',z,formPlane({pitch:48,yaw:-15}),{body:1,occ:OCC_CAST});
  paint(art,shapeCurve([[bp(5),bp(15)],[I(w*.5),bp(18)],[w-bp(5),bp(15)]],{closed:false,width:1}),
    formFlat(),mat('wood',{body:3}),z-.002);
  for(const dx of [.28,.43,.57])paint(art,shapeCurve([[I(w*dx),bp(16)],[I(w*dx)+bp(4),bp(17)]],{closed:false,width:1}),
    formFlat(),mat('bark',{body:0}),z-.003);
  const support=shapeCurve([[lx+bp(5),bp(16)],[lx+bp(5),bp(2)],[lx,bp(2)],[lx,ly-bp(2)]],{closed:false,width:1,tension:.1});
  paint(art,support,formFlat(),mat('bark',{body:1}),z-.004);
  const lantern=shapePoly([[lx-bp(2),ly-bp(2)],[lx+bp(2),ly-bp(2)],[lx+bp(3),ly],
    [lx+bp(2),ly+bp(4)],[lx-bp(2),ly+bp(4)],[lx-bp(3),ly]]);
  paint(art,lantern,formRelief({shape:lantern,round:bp(2),bulge:.3}),
    {ramp:[P.wood[2],P.wood[3],0xe8d8a2],body:2,emis:110},z-.005);
  for(const dy of [-2,4])paint(art,shapeRect(lx-bp(2),ly+bp(dy),bp(4),1),formFlat(),mat('bark',{body:1}),z-.006);
  const postX=bankX+bp(2);
  paint(pb,shapeRect(postX,waterY-bp(7),bp(2),bp(8)),formPlane({yaw:20}),mat('wood',{body:1}),z-.008);
  const rope=shapeCurve([[postX,waterY-bp(5)],[bankX-bp(4),waterY-bp(2)],[x+w-bp(3),waterY-bp(1)]],
    {closed:false,width:1,tension:.3});
  paint(pb,rope,formFlat(),mat('wood',{body:2}),z-.009);
  boatArt={art,x,y,lx,ly,waterY,light:{x:x+lx,y:y+ly,radius:bp(31),
    color:hexToLinear(0xf2da84),intensity:NIGHT?.40:.30,soft:true,kind:'point',gi:0}};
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
    F.u=x-bend+px(3)*valueNoise(y*.018,2,SEED);F.v=y;
    F.nx=clamp((x-bend)/Math.max(px(8),X(.045)),-.7,.7);F.ny=-.12;
    return true;
  }};
  const trunkForm=formRidged(barkFrame,{along:'u',period:px(8),depth:.65,tilt:.24,jitter:.5,seed:SEED,profile:'round'});
  paint(pb,trunk,trunkForm,bark,Z.tree);
  // Buttress roots grip separate rock planes instead of ending as a cut-off post.
  for(const path of[[[.05,.80],[.075,.87],[.145,.93],[.20,.945]],
    [[.035,.80],[.025,.88],[-.02,.93]],[[.065,.82],[.09,.88],[.105,.91],[.155,.915]]]) {
    const root=shapeCurve(pts(path),{width:t=>Math.max(1,(10*(1-t)+1)*unit),tension:.4});
    paint(pb,root,formRelief({shape:root,round:px(4),bulge:.55}),bark,Z.tree-.003);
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
  for(let n=0;n<TREE_BRANCHES.length;n++) {
    const branch=shapeCurve(pts(TREE_BRANCHES[n]),{width:t=>(n<3?12:5)*unit*(1-t)**1.4+1,tension:.4});
    paint(pb,branch,formRelief({shape:branch,round:px(3),bulge:.4,grain:[.1,12]}),bark,Z.tree-.008);
  }
  const flowers=makeRng(SEED+77),flat=formFlat(),canopyLower=new Int16Array(W);
  for(let shelf=0;shelf<TREE_BRANCHES.length;shelf++) {
    const path=pts(TREE_BRANCHES[shelf]).slice(shelf<3?2:1),seed=SEED+700+shelf*31;
    // Sample the SAME curved branch centreline, then grow upward and outward from it.
    const curve=shapeCurve(path,{closed:false,width:1,tension:.4});
    const rx=Math.max(px(7),Math.min(px(shelf<3?33:25),X(shelf<3?.078:.064))),ry=px(shelf<3?24:18);
    const x=Math.max(0,curve.x-rx-px(8)),y=Math.max(0,curve.y-ry-px(14));
    const w=Math.min(W-x,curve.w+rx*2+px(16)),h=Math.min(H-y,curve.h+ry*2+px(22));
    const axes=[];
    for(let by=curve.y;by<curve.y+curve.h;by++)for(let bx=curve.x;bx<curve.x+curve.w;bx++)
      if(shapeHas(curve,bx,by))axes.push([bx,by-px(8)]);
    const densities=new Float32Array(w*h),relief=new Float32Array(w*h);
    for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++) {
      const bx=x+xx,by=y+yy,wx=bx+px(12)*(fbm(bx/px(29),by/px(25),seed)-.5);
      const wy=by+px(11)*(fbm(bx/px(23),by/px(28),seed+8)-.5);
      let radial=-100;
      const pendant=.9*Math.max(0,(fbm(wx/px(7),2,seed+58)-.5)*2);
      for(const a of axes){
        const lowerRadius=ry*(1+(wy>a[1]?pendant:0));
        radial=Math.max(radial,1-((wx-a[0])/rx)**2-((wy-a[1])/lowerRadius)**2);
      }
      const lump=fbm(wx/px(14),wy/px(11),seed+16),fine=fbm(bx/px(3),by/px(3),seed+24);
      const i=yy*w+xx;
      // A hanging edge is narrower and more torn than the sun-facing crown.
      densities[i]=radial+.95*(lump-.5)+.18*(fine-.5);
      relief[i]=lump;
    }
    const foliage=shapeFn(x,y,w,h,(bx,by)=>{
      const i=(by-y)*w+bx-x,d=densities[i];
      // Branch windows are coherent holes; teeth at the edge are part of the mask, never stamped ovals.
      return d>.17 && !(d<.76&&relief[i]<.30) &&
        !(fbm(bx/px(5),by/px(6),seed+38)>.71&&d<.6);
    });
    for(let xx=0;xx<w;xx++)for(let yy=h-1;yy>=0;yy--)if(shapeHas(foliage,x+xx,y+yy)) {
      canopyLower[x+xx]=Math.max(canopyLower[x+xx],y+yy);break;
    }
    // Keep the branch-grown silhouette, but do not differentiate its multi-octave noise.
    // Fine derivatives + quantized depth terraces produced the oblique shimmer/banding.
    const clumpRng=makeRng(seed+93),big=[],medium=[];
    for(let k=0;k<path.length-1;k++) {
      const a=path[k],b=path[k+1],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/px(30)));
      for(let j=0;j<steps;j++) {
        const t=(j+.25)/steps;
        big.push({x:a[0]+(b[0]-a[0])*t+clumpRng.range(-px(7),px(7)),
          y:a[1]+(b[1]-a[1])*t-px(8)+clumpRng.range(-px(7),px(7)),
          rx:rx*clumpRng.range(.85,1.15),ry:ry*clumpRng.range(.85,1.15)});
      }
    }
    // Leaf puffs: overlapping domes on a jittered grid; the highest dome owns a pixel, so clumps overlap like a
    // cauliflower with their own lit crescent, not Voronoi facets. Edges are warped so no puff reads as a circle.
    const cellX=px(11),cellY=px(9),cols=Math.ceil((w+cellX*2)/cellX),rows=Math.ceil((h+cellY*2)/cellY);
    for(let gy=0;gy<rows;gy++)for(let gx=0;gx<cols;gx++)
      medium.push({x:x-cellX+(gx+clumpRng.range(.1,.9))*cellX,y:y-cellY+(gy+clumpRng.range(.1,.9))*cellY,
        rx:cellX*clumpRng.range(.85,1.3),ry:cellY*clumpRng.range(.85,1.4),bias:clumpRng.range(-.15,.15)});
    const normalX=new Float32Array(w*h),normalY=new Float32Array(w*h),facing=new Float32Array(w*h),subY=new Float32Array(w*h);
    const tones=new Uint8Array(w*h),owner=new Uint16Array(w*h);
    for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++) {
      const bx=x+xx,by=y+yy,i=yy*w+xx;
      if(!shapeHas(foliage,bx,by))continue;
      let score=Infinity,dx=0,dy=0,weight=0;
      for(const c of big) {
        const u=(bx-c.x)/c.rx,v=(by-c.y)/c.ry,q=u*u+v*v;
        const influence=Math.exp(-q*1.5);
        dx+=u*influence;dy+=v*influence;weight+=influence;
      }
      dx/=weight||1;dy/=weight||1;
      const majorFacing=dx*.22-dy*.85+.30*(valueNoise(bx/px(25),by/px(21),seed+112)-.5);
      score=Infinity;let mx=0,my=0,top=-1;
      const wbx=bx+px(2.6)*(valueNoise(bx/px(5),by/px(5),seed+301)-.5)*2,wby=by+px(2.6)*(valueNoise(bx/px(5)+9,by/px(5),seed+302)-.5)*2;
      const gx0=Math.floor((wbx-(x-cellX))/cellX),gy0=Math.floor((wby-(y-cellY))/cellY);
      for(let gy=Math.max(0,gy0-2);gy<=Math.min(rows-1,gy0+2);gy++)for(let gx=Math.max(0,gx0-2);gx<=Math.min(cols-1,gx0+2);gx++) {
        const k=gy*cols+gx,c=medium[k],u=(wbx-c.x)/c.rx,v=(wby-c.y)/c.ry,q=u*u+v*v;
        const hgt=q<1?Math.sqrt(1-q)+c.bias:-1;
        if(hgt>top){top=hgt;owner[i]=k+1;mx=u;my=v;score=q;}
      }
      if(top<0){owner[i]=0;mx=0;my=-.2;}
      const nx=dx*.28+mx*.16,ny=dy*.38+my*.18,inv=1/Math.sqrt(1+nx*nx+ny*ny);
      normalX[i]=nx*inv;normalY[i]=ny*inv;facing[i]=majorFacing;subY[i]=my;
      // Three large, calm value groups; the sub-clump's upper lip softens the terminator.
      const light=majorFacing*.7+.55*(mx*.55-my*.85)+(top>0?.25*(top-.55):0);
      tones[i]=light<-.22?0:light<.2?1:2;
    }
    const leafForm={kind:'foliage-clumps',at(bx,by,F){
      flat.at(bx,by,F);const i=(by-y)*w+bx-x;
      F.nx=normalX[i];F.ny=normalY[i];F.dz=0;return true;
    }};
    const crownPB=createSprite(W,H,{z:Z.tree-.024});
    const clumpTone=F=>tones[(F.y-y)*w+F.x-x]-2;
    paint(crownPB,foliage,leafForm,mat('pink',{body:2,pattern:clumpTone,occ:OCC_CAST,
      light:{transl:NIGHT?.18:.30}}),Z.tree-.024-shelf*.0003);
    // One pixel, on the lower side of selected sub-clump boundaries; no peppered cavities.
    const crevices=shapeFn(x,y,w,h,(bx,by)=>{
      const i=(by-y)*w+bx-x;
      return owner[i]&&subY[i]>.12&&facing[i]>-.2&&facing[i]<.9&&owner[i]%3!==0&&
        ((bx<x+w-1&&owner[i+1]&&owner[i]!==owner[i+1])||
         (by<y+h-1&&owner[i+w]&&owner[i]!==owner[i+w]));
    });
    const creviceTone=F=>Math.max(0,tones[(F.y-y)*w+F.x-x]-1);
    paint(crownPB,crevices,leafForm,mat('pink',{body:0,pattern:creviceTone}),Z.tree-.025,foliage);
    const rims=shapeFn(x,y,w,h,(bx,by)=>{
      const i=(by-y)*w+bx-x;
      return facing[i]>.1&&shapeHas(foliage,bx,by)&&
        (!shapeHas(foliage,bx+1,by)||!shapeHas(foliage,bx,by-1)||
         (by>y&&subY[i]<-.20&&owner[i]%3===0&&owner[i-w]&&owner[i]!==owner[i-w]));
    });
    paint(crownPB,rims,leafForm,mat('pink',{body:3,light:{transl:.4}}),Z.tree-.025,foliage);
    // Fine shoots follow the bough's tangent, poking through its broken edge and open windows.
    for(let k=0;k<path.length;k++) {
      const a=path[k],b=path[Math.min(k+1,path.length-1)],direction=k===path.length-1?path[k-1]:b;
      const sign=k===path.length-1?-1:1,dx=(direction[0]-a[0])*sign,dy=(direction[1]-a[1])*sign;
      for(let j=0;j<3;j++) {
        const tx=a[0]+dx*flowers.range(.05,.42)+px(flowers.range(-8,8));
        const ty=a[1]+dy*flowers.range(.05,.42)-px(flowers.range(9,23));
        const twig=shapeCurve([[a[0],a[1]],[I((a[0]+tx)/2),I((a[1]+ty)/2)+px(2)],[I(tx),I(ty)]],{closed:false,width:1,tension:.3});
        // Only the branch's exposed continuation is visible, never dark marks on closed foliage.
        const openings=shapeFn(twig.x,twig.y,twig.w,twig.h,(bx,by)=>!shapeHas(foliage,bx,by));
        paint(crownPB,twig,formPlane({yaw:-25}),mat('bark',{body:2}),Z.tree-.025,openings);
      }
    }
    // Separated 3-6 blossom sprays follow the clump surface and branch tangent.
    const count=I(w*h/(px(10)*px(10))),sprays=[];
    for(let j=0;j<count;j++) {
      const cx=flowers.int(x,x+w-1),cy=flowers.int(y,y+h-1);
      if(!shapeHas(foliage,cx,cy))continue;
      const f=facing[(cy-y)*w+cx-x],lit=f>-.05;
      if(flowers()>(lit?.97:.12)||sprays.some(p=>(p[0]-cx)**2+(p[1]-cy)**2<px(7.5)**2))continue;
      sprays.push([cx,cy]);
      let tx=1,ty=-.4,nearest=Infinity;
      for(let k=0;k<path.length-1;k++){
        const a=path[k],b=path[k+1],dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
        const along=clamp(((cx-a[0])*dx+(cy+px(8)-a[1])*dy)/(length*length),0,1);
        const distance=(cx-a[0]-along*dx)**2+(cy+px(8)-a[1]-along*dy)**2;
        if(distance<nearest){nearest=distance;tx=dx/length;ty=dy/length;}
      }
      const n=flowers.int(3,6);
      for(let k=0;k<n;k++) {
        const along=(k-(n-1)*.5)*px(3),across=flowers.range(-px(3),px(3));
        const bx=cx+I(along*tx-across*ty),by=cy+I(along*ty+across*tx),size=flowers.int(2,3);
        const flower=shapeRect(bx,by,size,size===3?2:size);
        paint(crownPB,flower,leafForm,{ramp:[lit?(NIGHT?0xf2b4d0:0xffbfd0):(NIGHT?0xb0638f:0xe2819f)],body:0,emis:NIGHT?36:30,light:{transl:.25}},Z.tree-.026,foliage);
        if(lit)paint(crownPB,shapeRect(bx+size-1,by,1,1),leafForm,
          {ramp:[BLOSSOM_WHITE],body:0,emis:NIGHT?24:0,light:{transl:.25}},Z.tree-.027,foliage);
      }
      paintedBlossoms++;
    }
    // Painted underside/crevice groups already supply occlusion. Per-flower AO speckles the crown.
    crownArt.push({art:liftArt(crownPB,x,y,w,h),x,y,shelf,cy:y+h/2});
  }
  for(let bx=X(.12);bx<Math.min(W,X(.49));bx+=px(5))
    if(canopyLower[bx]>Y(.20)&&canopyLower[bx]<Y(.58))canopyEmit.push([bx,canopyLower[bx]+1]);
  bakeOcclusion(pb,{reach:2,gap:6,levels:2,contact:.25,crevice:.2});
}

const STAGES=[
  {name:'01-sky-bokashi-stardust',paint:c=>skyPaint(c.layers.sky)},
  {name:'02-three-ranges',paint:c=>{for(const n of['far','range','hills'])mountainPaint(c.layers[n],n);}},
  {name:'03-per-plane-reflections',paint:c=>{for(const n of['sky','far','range','hills'])reflectPlane(c.layers[n],n);waterPaint(c.layers.river);}},
  {name:'04-banks-bridge-contact',paint:c=>bankPaint(c.layers.bank)},
  {name:'05-sakura-forms',paint:c=>treePaint(c.layers.tree)},
];

// Engine motion is a closed score: 720 ticks, evaluated from time, never integrated.
const TAU=Math.PI*2;
function clock(t) {return mod(I(t*60),720)/60;}
function heldTime(t) {return clock(t);}
function breeze(t,lag=0) {
  return .72*Math.sin(TAU*(t-lag)/6)+.28*Math.sin(TAU*(t-lag)/12);
}
function crownShift(shelf,y,t) {
  return Math.min(1,S.len(1))*breeze(t,.55+shelf*.09)*(1-.10*shelf/7);
}
function crownLift(shelf,t) {return Math.min(1,S.len(.6))*breeze(t,.9+shelf*.09);}
function canopyPush(y,t) {
  const height=clamp(1-y/Y(.94),0,1);
  return Math.min(1,S.len(1))*height*(.86*breeze(t,height*.8)+.14*breeze(t,height*.8+.55));
}
const starRng=rng.fork(100), stars=Array.from({length:NIGHT?clamp(I(W*.60),90,380):0},(_,i)=>({
  x:starRng.int(2,Math.max(2,W-3)),y:starRng.int(3,Y(.38)),bright:i%29===0,
  phase:starRng.int(0,359),hold:2+i%3,
}));
const dustRng=rng.fork(101),dustGlints=Array.from({length:NIGHT?52:0},(_,i)=>{
  const x=dustRng.int(1,W-2),y=clamp(Y(-.075+.43*x/W)+px(dustRng.range(-5,5)),1,Y(.37));
  return{x,y,phase:dustRng.int(0,359),color:SKY[clamp(I(y/Y(.65)*24)+3+i%2,0,24)]};
});
const rippleRng=rng.fork(110),pathStrokes=Array.from({length:96},(_,i)=>{
  const y=clamp(line+px(2)+I(i*(H-line-px(5))/96),line+1,H-2);
  let x;do{x=rippleRng.int(1,W-2);}while(!inRiver(x,y));
  return {x,y,len:clamp(S.px(rippleRng.range(4,14)),3,14),
    dx:rippleRng.range(-1,1),width:rippleRng.range(.25,.8),phase:rippleRng(),period:i%3===0?6:12};
});
const celestialLight={x:source.x,y:source.y,radius:source.r*1.6,
  color:hexToLinear(P.disc),intensity:0,soft:true,kind:'point',gi:0};
const duskWaterLight={x:SUN.x,y:line+px(8),radius:W*.8,
  color:celestialLight.color,intensity:.06,soft:true,kind:'point',gi:0};
const FX_SKY={blend:'alpha',lit:false,z:.965,on:null};
const FX_SOURCE={blend:'add',lit:false,z:.965,on:null};
const FX_WATER={blend:'alpha',lit:false,z:.54,on:[.53,.96]};
let active, app;
function makeMovers(baked,events) {
  const life=createLife({events,view:[W,H],seed:SEED,loop:T,layers:LAYERS});
  const air=life.add(fieldOf((x,y,t,out)=>{
    out[0]=S.len(2)*breeze(heldTime(t),y/H*.6);out[1]=0;
  },{hz:60}));
  const treeAir=life.add(fieldOf((x,y,t,out)=>{
    out[0]=canopyPush(y,heldTime(t));out[1]=0;
  },{hz:60}));
  const cloudParts=cloudArt.map(c=>({...c,part:life.add(createPart({layer:baked.buffers.sky,name:'sky',art:c.art,x:c.x,y:c.y,pivot:[0,0],angles:0}))}));
  const mistParts=mistArt.map(m=>({...m,part:life.add(createPart({layer:baked.buffers[m.name],name:m.name,art:m.art,x:m.x,y:m.y,pivot:[0,0],angles:0}))}));
  const warps=[];
  for(const name of['sky','far','range','hills'])warps.push(life.add(createWarp({layer:baked.buffers[name],name,
    x:0,y:line+2,w:W,h:H-line-2,field:air,pin:'none',amp:S.px(2),hz:60,heal:false})));
  // A single continuous bend keeps branch joints attached; height supplies the lag of each crown.
  warps.push(life.add(createWarp({layer:baked.buffers.tree,name:'tree',x:0,y:0,w:Math.max(1,X(.53)),h:Y(.96),
    field:treeAir,pin:'none',amp:2,hz:60,heal:false})));
  const crownParts=crownArt.map(c=>({...c,part:life.add(createPart({layer:baked.buffers.tree,name:'tree',art:c.art,x:c.x,y:c.y,pivot:[0,0],angles:0}))}));
  const bankPetalParts=bankPetalArt.map(p=>({...p,part:life.add(createPart({layer:baked.buffers.bank,name:'bank',art:p.art,x:p.x,y:p.y,pivot:[0,0],angles:0}))}));
  for(const g of grassArt) {
    const grassAir=life.add(fieldOf((x,y,t,out)=>{out[0]=breeze(heldTime(t),g.phase);out[1]=0;},{hz:60}));
    warps.push(life.add(createWarp({layer:baked.buffers.bank,name:'bank',art:g.art,x:g.x,y:g.y,
      field:grassAir,pin:'bottom',amp:1,hz:60,heal:false})));
  }
  const smokeParts=smokeArt.map(s=>({...s,part:life.add(createPart({layer:baked.buffers.hills,name:'hills',art:s.art,x:s.x,y:s.y,pivot:[0,0],angles:0}))}));
  const boatPart=boatArt?life.add(createPart({layer:baked.buffers.bank,name:'bank',art:boatArt.art,x:boatArt.x,y:boatArt.y,pivot:[0,0],angles:0})):null;
  return{life,air,treeAir,cloudParts,mistParts,crownParts,bankPetalParts,smokeParts,boatPart,warps};
}
function pose(t) {
  const held=heldTime(t);
  for(const c of active.cloudParts)c.part.moveTo(c.x+c.amp*Math.sin(TAU*(held/12+c.phase)),c.y);
  for(let i=0;i<active.mistParts.length;i++){
    const m=active.mistParts[i];m.part.moveTo(m.x+m.amp*Math.sin(TAU*(held/12+i/3)),m.y);
  }
  for(const c of active.crownParts)c.part.moveTo(c.x+crownShift(c.shelf,c.cy,held),c.y+crownLift(c.shelf,held));
  for(const p of active.bankPetalParts)p.part.moveTo(p.x+I(breeze(held,p.phase)),p.y);
  if(active.boatPart)active.boatPart.moveTo(boatArt.x,boatArt.y+I(Math.sin(TAU*held/6)));
  for(const s of active.smokeParts)s.part.moveTo(s.x+I(S.len(2)*breeze(held,s.phase)),s.y);
  return held;
}
function wetStroke(fx,x,y,w,color,alpha) {
  x=I(x);y=I(y);w=I(w);
  let start=-1;
  for(let q=x;q<=x+w;q++) {
    const wet=q<x+w&&q>=0&&q<W&&inRiver(q,y);
    if(wet&&start<0)start=q;
    if(!wet&&start>=0){fx.rect(start,y,q-start,1,color,alpha);start=-1;}
  }
}
function drawAtmosphere(r,t,application) {
  if(!application.fx)return;
  const fx=r.fx,frame=I(t*30);
  fx.style(FX_SKY);
  for(const s of stars) {
    if(Math.hypot(s.x-MOON.x,s.y-MOON.y)<MOON.r+px(4))continue;
    const f=Math.floor(mod(frame+s.phase,360)/s.hold)*s.hold;
    const k=clamp(I(1+.8*Math.sin(TAU*f/180)),0,2),color=STAR[k];
    if(s.bright){fx.rect(s.x-1,s.y,3,1,color,.86);fx.rect(s.x,s.y-1,1,3,color,.86);}
    else fx.pixel(s.x,s.y,color,.85);
  }
  for(const d of dustGlints)if(mod(frame+d.phase,90)<9)fx.pixel(d.x,d.y,d.color,.6);
  celestialLight.intensity=(NIGHT?.025:.035)*(1+.12*Math.sin(TAU*t/6));
  r.addLight(celestialLight);
  // Only the disc emits: the renderer supplies the breathing bloom around its edge.
  fx.style(FX_SOURCE);
  fx.circle(source.x,source.y,source.r,P.disc,.045+.02*Math.sin(TAU*t/6));
  fx.style(FX_WATER);
  for(const s of pathStrokes){
    const dx=S.len(2)*Math.sin(TAU*(t/s.period+s.phase))+.6*S.len(1)*breeze(t,s.y/H);
    wetStroke(fx,s.x+dx,s.y,s.len,P.water[3],.40);
    const spread=S.len(5)+(s.y-line)*.23;
    const x=source.x+s.dx*spread+dx,w=clamp(I(spread*s.width),3,S.px(14));
    wetStroke(fx,x-I(w/2),s.y,w,P.water[4],.34);
  }
  for(const l of storyLights)r.addLight(l);
  if(boatArt){
    const bob=I(Math.sin(TAU*t/6)),lx=boatArt.x+boatArt.lx,ly=boatArt.y+boatArt.ly+bob;
    boatArt.light.y=ly;r.addLight(boatArt.light);
    for(let j=0;j<6;j++)wetStroke(fx,lx-px(2)+I(S.len(2)*Math.sin(TAU*t/6+j)),
      boatArt.waterY+bob+px(3+j*2),px(4+j*.8),j%2?P.wood[3]:0xe8d8a2,.40-j*.05);
  }
  if(!NIGHT)r.addLight(duskWaterLight);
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
    held=pose(tick/60);active.life.update(dt,camera);
  }
  const scene={camera,
    enter(){
      if(active){for(const k of [...active.warps,...active.cloudParts.map(c=>c.part),...active.mistParts.map(m=>m.part),...active.crownParts.map(c=>c.part),...active.bankPetalParts.map(p=>p.part),...active.smokeParts.map(p=>p.part),active.boatPart].filter(Boolean).reverse())k.remove();}
      cloudArt.length=mistArt.length=grassArt.length=bankPetalArt.length=crownArt.length=smokeArt.length=storyLights.length=canopyEmit.length=0;boatArt=null;reflectionPixels=paintedBlossoms=0;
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
    boxes:()=>[{name:'torii',x:I(X(.715)+clamp(X(.125),px(34),px(58))*.67)-px(10),y:Y(.627)-px(24),w:px(21),h:px(21)}],
    inspect:()=>({mood:MOOD,size:[W,H],seed:SEED,loop:T,tick,held,palette:paletteInfo.count,
      planes:LAYERS.length,blossomClusters:paintedBlossoms,reflectionPixels,petals:0,overlayPetals:110,
      fireflies:0,stars:stars.length,skySteps:SKY.length,canopyMasses:shelves.length,
      motionHz:60,shimmerRows:pathStrokes.length,clouds:cloudArt.length,mistBands:mistArt.length,
      petalsByDepth:[0,0,0],overlay:true,
      lightBudget:storyLights.length+1+(NIGHT?1:2),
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
globalThis.__scene={W,H,mood:MOOD,seed:SEED,
  scale:()=>Math.ceil(Math.max((globalThis.innerWidth||VW)*(globalThis.devicePixelRatio||1)/W,
    (globalThis.innerHeight||VH)*(globalThis.devicePixelRatio||1)/H))/(globalThis.devicePixelRatio||1),
  canopy:{x0:0,y0:0,x1:X(.51),y1:Y(.57),emit:canopyEmit},
  river:{x0:X(.15),y0:line,x1:W,y1:H,
    contains:(x,y)=>inRiver(x,y)&&!active.baked.buffers.bank.aux[(I(y)*W+I(x))*4]},source,
  colors:{petals:[P.pink[3],BLOSSOM_WHITE,P.pink[3]],petalBack:P.pink[1],sparkle:P.disc,bird:P.hills[0],firefly:0xf2da84},
};
fitCanvas();
app=await createApp({canvas,width:W,height:H,seed:SEED,scenes:{main:sceneFactory},initial:'main'});
// On aspect changes rebuild at the newly required width, preserving mood/seed; explicit w,h lock test framing.
globalThis.addEventListener('resize',()=>{
  const h=clamp(I(globalThis.innerHeight/3),240,360),w=I(h*globalThis.innerWidth/globalThis.innerHeight);
  if(!Q.has('w')&&!Q.has('h')&&(h!==H||w!==W))globalThis.location.reload();else fitCanvas();
});
if(globalThis.__px){
  globalThis.__px.lab={mood:MOOD,regions:plan.regions,decisions:'DECISIONS.md',palette:paletteInfo.count,
    geometry:masses,riverShape,source,bufferHash,
    trajectories:t=>({petals:[],flies:[],engineTime:heldTime(t)}),
    buffers:()=>active.baked.buffers,
  };
  globalThis.__px.life=()=>active.life.stats;
}
app.start();
