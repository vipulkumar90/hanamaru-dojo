// Native-resolution air. Engine bytes loop independently; these trajectories integrate real elapsed time.
// 110 petals + 3 birds OR 10 flies + 20 glints + 1 meteor = at most 141 active records.
export function startParticles() {
  const geometry=window.__scene;
  if(!geometry||document.getElementById('particles'))return;
  const query=new URLSearchParams(location.search),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if(query.get('paused')==='1'||reduce.matches)return;
  const canvas=document.createElement('canvas');canvas.id='particles';canvas.setAttribute('aria-hidden','true');
  document.body.appendChild(canvas);
  const ctx=canvas.getContext('2d',{alpha:true});
  if(!ctx){canvas.remove();return;}
  const raf=window.__sceneRAF||window.requestAnimationFrame.bind(window);
  const cancel=window.__sceneCancelRAF||window.cancelAnimationFrame.bind(window);
  let seed=geometry.seed^0x71b9d3;
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
  const TAU=Math.PI*2,colors=geometry.colors,night=geometry.mood==='night';
  const css=color=>'#'+color.toString(16).padStart(6,'0');
  const pink=colors.petals.map(css),backPink=css(colors.petalBack??colors.petals[0]),birdColor=css(colors.bird),sparkleColor=css(colors.sparkle);
  // 110 preallocated records rotate through a six-second flight and a 10.5-second rest.
  // Evenly staggered phases keep 40 airborne, concentrated below the real lower canopy edge.
  const flight=6,rest=10.5,emitters=geometry.canopy.emit?.length?geometry.canopy.emit:
    [[geometry.W*.24,geometry.H*.42],[geometry.W*.34,geometry.H*.47],[geometry.W*.43,geometry.H*.34]];
  const petalPath=new Path2D();
  petalPath.moveTo(0,.92);petalPath.bezierCurveTo(-.9,.36,-.86,-.62,-.32,-.87);
  petalPath.quadraticCurveTo(-.10,-.99,.02,-.56); // Sakura's split tip, rather than a rice-grain oval.
  petalPath.quadraticCurveTo(.39,-1.03,.67,-.58);petalPath.bezierCurveTo(.96,.05,.54,.65,0,.92);
  const glow=document.createElement('canvas');glow.width=glow.height=48;
  const gc=glow.getContext('2d'),gradient=gc.createRadialGradient(24,24,0,24,24,24);
  gradient.addColorStop(0,'rgba(255,244,174,.9)');gradient.addColorStop(.18,'rgba(242,218,132,.30)');
  gradient.addColorStop(1,'rgba(242,218,132,0)');gc.fillStyle=gradient;gc.fillRect(0,0,48,48);
  const petals=Array.from({length:110},(_,i)=>({band:(i*37)%110<26?0:(i*37)%110<76?1:2,x:0,y:0,vx:0,vy:0,
    age:0,phase:random()*TAU,spin:random()*TAU,flutter:1.4+random()*1.6,
    size:.95+random()*.50,shade:i%3,landable:i%6===0,landed:false,ripple:0,lx:0,ly:0}));
  const flies=Array.from({length:night?10:0},(_,i)=>({x:.1+i*.085,y:.77+i%4*.045,phase:random()*TAU}));
  const glints=Array.from({length:20},()=>({x:random()*2-1,y:.65+random()*.34,phase:random()*TAU}));
  const birds=Array.from({length:night?0:3},(_,i)=>({phase:i*.23,y:.13+i*.027}));
  let width=0,height=0,dpr=1,scale=1,ox=0,oy=0,last=0,time=0,frameId=0;
  let totalMs=0,samples=0,maxMs=0;
  const stats={petals:110,depthBands:[26,50,34],particles:110+flies.length+birds.length+glints.length+(night?1:0),
    frames:0,meanMs:0,maxMs:0,refreshHz:0,landings:0,dpr:1,visiblePetals:0,airborne:0};
  window.__sceneParticles=stats;
  function resize() {
    width=innerWidth;height=innerHeight;dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);stats.dpr=dpr;
  }
  function spawn(p,age=-rest) {
    const g=window.__scene,emitter=emitters[Math.floor(random()*emitters.length)],depth=.78+p.band*.18;
    p.x=emitter[0]+g.H*(random()-.5)*.012;p.y=emitter[1]+g.H*random()*.008;
    p.vx=g.H*depth*.12;p.vy=g.H*depth*.095;
    p.age=age;p.landed=false;p.ripple=0;
    // Start already along the same downwind trajectory; never seed the whole screen.
    if(age>0){p.x+=p.vx*age;p.y+=p.vy*age;}
  }
  for(let i=0;i<petals.length;i++)spawn(petals[i],i*(flight+rest)/petals.length-rest);
  function smoothNoise(x,y,t) {
    // A continuous low-frequency field: adjacent particles share weather; no frame noise or allocation.
    return .58*Math.sin(x*.019+y*.011+t*.47)+.29*Math.sin(x*.009-y*.023+t*.31)+.13*Math.sin(y*.041+t*.83);
  }
  function drawPetal(p,g,dt) {
    const depth=.78+p.band*.18,h=g.H;
    p.age+=dt;
    if(p.age<0)return;
    if(p.age>=flight+rest){spawn(p,p.age-flight-rest);return;}
    if(p.age>flight&&!p.landed)return;
    dt=Math.min(dt,p.age); // A birth partway through this callback gets only its actual elapsed flight.
    if(p.landed){
      p.ripple+=dt;p.x+=h*.013*dt;p.y+=h*.003*dt;
      if(p.ripple>4||!g.river.contains(p.x,p.y))return;
      if(p.ripple<1.25){
        ctx.globalAlpha=(1-p.ripple/1.25)*.33;ctx.strokeStyle=sparkleColor;ctx.lineWidth=h/1080;
        ctx.beginPath();ctx.ellipse(p.lx,p.ly,h*(.0026+p.ripple*.023),h*(.00093+p.ripple*.004),0,0,TAU);ctx.stroke();
      }
    }else{
      const forceTime=time-dt*.5;
      const gust=.72*Math.sin(TAU*forceTime/7)+.28*Math.sin(TAU*forceTime/13);
      const field=smoothNoise(p.x+p.vx*dt*.5,p.y+p.vy*dt*.5,forceTime);
      const targetX=h*depth*(.12+.052*gust+.018*field+.021*Math.sin(forceTime*p.flutter+p.phase));
      const targetY=h*depth*(.095+.018*Math.sin(forceTime*p.flutter+p.phase));
      // Midpoint force plus exact exponential drag keeps 60/144 Hz trajectories aligned.
      const drag=1.6,decay=Math.exp(-drag*dt),response=(1-decay)/drag;
      const priorX=p.x,priorY=p.y;
      p.x+=targetX*dt+(p.vx-targetX)*response;p.y+=targetY*dt+(p.vy-targetY)*response;
      p.vx=targetX+(p.vx-targetX)*decay;p.vy=targetY+(p.vy-targetY)*decay;
      if(p.landable&&p.y>h*.73&&g.river.contains(p.x,p.y)){
        // Locate contact within this step, so refresh rate cannot move the landing/ripple.
        let lo=0,hi=1;
        for(let j=0;j<8;j++){
          const u=(lo+hi)*.5,x=priorX+(p.x-priorX)*u,y=priorY+(p.y-priorY)*u;
          if(y>h*.73&&g.river.contains(x,y))hi=u;else lo=u;
        }
        p.landed=true;p.lx=priorX+(p.x-priorX)*hi;p.ly=priorY+(p.y-priorY)*hi;
        p.ripple=dt*(1-hi);p.x=p.lx+h*.013*p.ripple;p.y=p.ly+h*.003*p.ripple;stats.landings++;
      }
      if(p.x>g.W+h*.02||p.y>h*1.02)return;
    }
    const sx=ox+p.x*scale,sy=oy+p.y*scale;
    const edge=Math.max(0,Math.min(1,sx/(width*.018),(width-sx)/(width*.018),sy/(height*.026),(height-sy)/(height*.026)));
    const alpha=edge*(p.band===0?.55:p.band===1?.82:1)*Math.min(1,p.age/.25)*
      (p.landed?Math.min(1,(4-p.ripple)/.8):Math.min(1,(flight-p.age)/.25));
    if(alpha<=0)return;
    stats.visiblePetals++;if(!p.landed)stats.airborne++;
    const spin=time*p.flutter+p.spin,flutter=Math.sin(spin),size=p.size*h/300*(p.band===0?1.25:p.band===1?1.6:2.1);
    const turn=.55*Math.sin(spin*.43),cs=Math.cos(turn),sn=Math.sin(turn),tumble=Math.cos(spin);
    ctx.globalAlpha=alpha;ctx.fillStyle=tumble<0?backPink:pink[p.shade];
    // Float positions, a 3D edge-on tumble, and an off-axis skew; drawing stays on the native pixel grid.
    ctx.setTransform(dpr*scale*size*cs*tumble,dpr*scale*size*sn*tumble,
      dpr*scale*size*(-sn+.18*flutter),dpr*scale*size*cs,dpr*sx,dpr*sy);
    ctx.fill(petalPath);
    ctx.setTransform(dpr*scale,0,0,dpr*scale,dpr*ox,dpr*oy);
  }
  function tick(now) {
    frameId=0;if(document.hidden||reduce.matches)return;
    const start=performance.now(),dt=last?Math.min(.05,(now-last)/1000):0;last=now;time+=dt;
    const g=window.__scene;
    scale=g.scale();ox=(width-g.W*scale)*.5;oy=(height-g.H*scale)*.5;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(dpr*scale,0,0,dpr*scale,dpr*ox,dpr*oy);
    stats.visiblePetals=stats.airborne=0;
    for(let i=0;i<petals.length;i++)drawPetal(petals[i],g,dt);
    ctx.fillStyle=birdColor;ctx.strokeStyle=birdColor;ctx.lineWidth=g.H/520;ctx.globalAlpha=.72;
    for(let i=0;i<birds.length;i++){
      const b=birds[i],phase=(time/32+b.phase)%1,x=-g.H*.02+(g.W+g.H*.04)*phase;
      const y=g.H*b.y+g.H*.007*Math.sin(time*.7+i),span=g.H*.008,wing=span*.72*Math.sin(time*8.5-i*.5);
      ctx.beginPath();ctx.moveTo(x-span,y+wing);ctx.quadraticCurveTo(x-span*.45,y-g.H*.001,x,y);
      ctx.quadraticCurveTo(x+span*.45,y-g.H*.001,x+span,y+wing);ctx.stroke();
    }
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<flies.length;i++){
      const f=flies[i],phase=f.phase,x=g.W*f.x+g.H*.036*Math.sin(time*.47+phase)+g.H*.009*Math.sin(time*1.1+phase);
      const lift=i<3?((time*.003+i*.009)%.14):0,y=g.H*(f.y-lift)+g.H*.021*Math.sin(time*.63+phase);
      const pulse=(.5+.5*Math.sin(time*1.7+phase))**3,r=g.H*.012;
      ctx.globalAlpha=.14+.65*pulse;ctx.drawImage(glow,x-r,y-r,r*2,r*2);
    }
    ctx.strokeStyle=sparkleColor;ctx.lineWidth=g.H/900;
    for(let i=0;i<glints.length;i++){
      const s=glints[i],y=g.H*s.y,x=g.source.x+s.x*(y-g.river.y0)*.22+g.H*.003*Math.sin(time*.8+s.phase);
      if(!g.river.contains(x,y))continue;
      const pulse=Math.max(0,Math.sin(time*1.5+s.phase))**12;
      ctx.globalAlpha=pulse*.65;const r=g.H*.004;
      ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r*.5);ctx.lineTo(x,y+r*.5);ctx.stroke();
    }
    if(night){
      const age=(time%18)-7.8;
      if(age>0&&age<.85){
        const q=age/.85,x=g.W*(.53+.22*q),y=g.H*(.09+.15*q),fade=Math.sin(q*Math.PI);
        for(let j=0;j<9;j++){
          ctx.globalAlpha=fade*(1-j/9)*.8;ctx.lineWidth=(1-j/12)*g.H*.0028;
          ctx.beginPath();ctx.moveTo(x-g.W*.006*j,y-g.H*.0041*j);
          ctx.lineTo(x-g.W*.006*(j+1),y-g.H*.0041*(j+1));ctx.stroke();
        }
      }
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    const cost=performance.now()-start;totalMs+=cost;samples++;maxMs=Math.max(maxMs,cost);
    stats.frames=samples;stats.meanMs=totalMs/samples;stats.maxMs=maxMs;stats.refreshHz=dt?1/dt:0;
    frameId=raf(tick);
  }
  function visibility() {
    if(frameId)cancel(frameId);frameId=0;last=0;
    if(document.hidden||reduce.matches){ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);}
    else frameId=raf(tick);
  }
  resize();addEventListener('resize',resize);document.addEventListener('visibilitychange',visibility);
  reduce.addEventListener('change',visibility);
  // Reveal owns both fades; the overlay starts only after the engine has rendered.
  canvas.getBoundingClientRect();canvas.style.opacity='1';visibility();
}
