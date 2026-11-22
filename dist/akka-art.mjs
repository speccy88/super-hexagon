import { drawAcidBackdrop } from './acid.mjs';

const TAU=Math.PI*2, sixth=TAU/6;
const point=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];

function polygon(g,vertices,fill,stroke,width=.004){
  g.beginPath();g.moveTo(...vertices[0]);
  for(let i=1;i<vertices.length;i++)g.lineTo(...vertices[i]);
  g.closePath();
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke();}
}
function path(g,vertices,color,width){
  g.beginPath();g.moveTo(...vertices[0]);for(let i=1;i<vertices.length;i++)g.lineTo(...vertices[i]);
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function circle(g,x,y,r,fill,stroke,width=.003){
  g.beginPath();g.arc(x,y,Math.max(0,r),0,TAU);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke();}
}
function regular(g,sides,r,a,fill,stroke,width){
  polygon(g,Array.from({length:sides},(_,i)=>point(r,a+i*TAU/sides)),fill,stroke,width);
}
const petal=[[.165,-.039],[.25,-.104],[.32,-.115],[.445,-.218],[.685,-.264],[.865,-.193],[.993,-.074],[1.018,-.028],[1.018,.028],[.993,.074],[.865,.193],[.685,.264],[.445,.218],[.32,.115],[.25,.104],[.165,.039]];
const acidInks=['#37dbbe','#b38af6','#ff8ca7','#ffba67','#7af2db','#94a2ff'];
function deckPanel(g,index,lower,acid,menu){
  const rail=acid?acidInks[index]:lower?'#c57b76':index%2?'#479eaf':'#55b4a9';
  const ink=acid?'#292044':lower?'#30203c':'#102d3b';
  const face=acid?'rgba(32,23,59,.75)':lower?'#1d152d':index%2?'#102333':'#102a32';
  g.save();g.rotate(index*sixth-Math.PI/2);
  if(lower){
    // Paired trapezoidal vault doors frame each route from the rim to the pods.
    polygon(g,[[.18,-.072],[.71,-.32],[.96,-.19],[1.02,-.09],[1.02,.09],[.96,.19],[.71,.32],[.18,.072]],face,rail,.005);
    for(const side of [-1,1]){
      g.save();g.scale(1,side);
      polygon(g,[[.24,.028],[.48,.058],[.87,.094],[.86,.155],[.70,.245],[.44,.137]],ink,'#754658',.004);
      path(g,[[.31,.039],[.61,.102],[.71,.16],[.85,.13]],rail,.004);
      for(let k=0;k<5;k++){const x=.52+k*.058;path(g,[[x,.052],[x+.014,.088]],'#ad7376',.006);}
      g.restore();
    }
    path(g,[[.25,0],[.98,0]],'#8e596627',.007);
  }else{
    polygon(g,petal,face,rail,menu?.008:.005);
    g.save();g.translate(.08,0);g.scale(.90,.86);polygon(g,petal,null,ink,.019);g.restore();
    for(const side of [-1,1]){
      g.save();g.scale(1,side);
      polygon(g,[[.42,.145],[.51,.18],[.67,.211],[.765,.178],[.63,.164],[.55,.11]],ink,null);
      path(g,[[.24,.03],[.35,.03],[.47,.134],[.63,.134],[.70,.17],[.8,.14]],rail,.0045);
      path(g,[[.35,.006],[.47,.045],[.59,.045],[.65,.094],[.80,.095]],rail+'80',.003);
      circle(g,.80,.14,.012,face,rail,.004);circle(g,.8,.095,.007,rail);
      g.restore();
    }
    polygon(g,[[.85,-.045],[.913,-.073],[.966,0],[.913,.073],[.85,.045],[.873,0]],ink,rail,.005);
    path(g,[[.89,-.025],[.924,0],[.89,.025]],rail,.008);
    g.fillStyle=rail+'73';
    for(let k=0;k<5;k++)g.fillRect(.51+k*.036,-.012,.016,.024);
  }
  g.restore();
}
function drawBoard(g,{w,h,cx,cy,scale,menu,acid,lower}){
  if(!acid){
    const base=g.createRadialGradient(cx,cy,0,cx,cy,Math.hypot(w,h)*.72);
    base.addColorStop(0,lower?'#241331':'#102a38');base.addColorStop(.49,'#0a1121');base.addColorStop(1,'#050812');
    g.fillStyle=base;g.fillRect(0,0,w,h);
  }
  // One fixed, sparse star field avoids moving points competing with the drones.
  for(let i=1;i<=104;i++){
    const x=((i*1321)%1009)/1009*w,y=((i*779)%1021)/1021*h,size=i%11===0?2:1;
    g.fillStyle=i%4===0?'#9ad6e390':'#8897c360';g.fillRect(x,y,size,size);
    if(i%19===0){g.fillStyle='#8baed850';g.fillRect(x-2,y,5,1);g.fillRect(x,y-2,1,5);}
  }
  g.save();g.translate(cx,cy);g.scale(scale,scale);g.lineJoin='round';
  const marking=lower?'#933f63':'#2d6878';
  for(const r of [.36,.57,.83,1.045,1.075])circle(g,0,0,r,null,marking+'88',.003);
  for(let i=0;i<72;i++){
    const a=i*TAU/72-Math.PI/2;
    path(g,[point(1.075,a),point(i%6===0?1.108:1.085,a)],marking,i%6===0?.007:.003);
  }
  for(let i=0;i<6;i++)deckPanel(g,i,lower,acid,menu);
  // Six socket brackets lock the flower panels into the turret bearing.
  regular(g,6,.224,Math.PI/6,lower?'#211529':'#0e2030',marking,.009);
  circle(g,0,0,.194,'#080f1c',marking,.006);
  g.restore();
}

let cache,cacheKey;
function getBoard(setup){
  const {w,h,cx,cy,scale,menu,acid,lower}=setup;
  const key=[w,h,cx,cy,scale,menu,acid,lower].join('/');
  if(cache&&key===cacheKey)return cache;
  const density=Math.min(1.5,1600/Math.max(w,h));
  const sw=Math.max(1,Math.round(w*density)),sh=Math.max(1,Math.round(h*density));
  cache ||= typeof OffscreenCanvas==='function'?new OffscreenCanvas(sw,sh):document.createElement('canvas');
  cache.width=sw;cache.height=sh;
  const g=cache.getContext('2d');
  if(!g)return null;
  g.setTransform(sw/w,0,0,sh/h,0,0);drawBoard(g,setup);cacheKey=key;return cache;
}
function turret(g,r,aim,lower){
  g.save();g.scale(r,r);
  g.save();g.rotate(Math.atan2(aim.y,aim.x));
  // The barrel projects beyond both horns so its direction stays visible.
  polygon(g,[[.1,-.19],[.91,-.19],[1.05,-.115],[1.56,-.115],[1.65,0],[1.56,.115],[1.05,.115],[.91,.19],[.1,.19]],'#2c4652','#b0ffe8',.045);
  g.fillStyle='#eafbcb';g.fillRect(1.36,-.083,.17,.166);g.restore();
  regular(g,12,.87,Math.PI/12,'#18212f','#49888e',.047);
  for(const mir of [-1,1]){
    g.save();g.scale(mir,1);
    // Angular, curled horns cut a dark recess around an amber winding.
    polygon(g,[[.11,-.30],[.26,-.72],[.57,-.98],[.91,-.97],[1.08,-.79],[1.11,-.51],[.98,-.29],[.75,-.23],[.61,-.31],[.57,-.49],[.69,-.61],[.81,-.59],[.82,-.47],[.73,-.43],[.83,-.39],[.95,-.51],[.92,-.69],[.80,-.77],[.61,-.73],[.47,-.53],[.43,-.21]],'#fea752','#ffe6a1',.052);
    path(g,[[.49,-.61],[.64,-.85],[.84,-.85],[.98,-.73]],'#cf7742',.07);
    path(g,[[.32,-.51],[.47,-.40]],'#995440',.06);
    polygon(g,[[.06,-.38],[.47,-.37],[.59,-.18],[.43,.39],[.19,.54],[.07,.34]],'#38636a','#91ddc9',.036);
    polygon(g,[[.13,-.035],[.41,-.15],[.34,.065],[.17,.10]],'#aaffed',null);
    g.restore();
  }
  polygon(g,[[-.28,-.45],[0,-.70],[.28,-.45],[.19,.04],[.12,.65],[0,.84],[-.12,.65],[-.19,.04]],lower?'#cc5875':'#428d9b','#ade5d8',.052);
  polygon(g,[[-.14,-.37],[0,-.55],[.14,-.37],[0,-.15]],'#ff8ab5',null);
  path(g,[[-.09,.48],[0,.58],[.09,.48]],'#fff0ca',.065);
  g.restore();
}
function podRing(g,count,total,menu){
  const ring=menu?.30:.177;
  for(let i=0;i<total;i++){
    const a=i*TAU/total-Math.PI/2;
    g.save();g.translate(...point(ring,a));g.rotate(a);
    polygon(g,[[-.016,0],[0,-.012],[.018,0],[0,.012]],i<count?'#ffdc80':'#231d32',i<count?'#a96745':'#614056',.003);
    g.restore();
  }
}
function enemy(g,e,size){
  const angle=Math.atan2(-e.y,-e.x)+(e.carrying?Math.PI:0);
  g.save();g.translate(e.x,e.y);g.rotate(angle);g.scale(size,size);g.lineJoin='round';
  if(e.kind==='armor'){
    polygon(g,[[1,0],[.48,-.62],[-.26,-.88],[-.86,-.58],[-.73,0],[-.86,.58],[-.26,.88],[.48,.62]],'#301a43','#ffc878',.13);
    polygon(g,[[.67,0],[.07,-.49],[-.36,-.34],[-.45,0],[-.36,.34],[.07,.49]],'#915775','#ffe2a0',.08);
    path(g,[[-.53,-.53],[-.13,-.60],[.28,-.44]],'#ffd894',.1);
    path(g,[[-.53,.53],[-.13,.60],[.28,.44]],'#ffd894',.1);
  }else{
    polygon(g,[[1,0],[.42,-.32],[.18,-.67],[-.72,-.86],[-.27,-.29],[-.70,-.14],[-.49,0],[-.70,.14],[-.27,.29],[-.72,.86],[.18,.67],[.42,.32]],'#6c265e','#ff9bcc',.12);
    polygon(g,[[.58,0],[-.07,-.18],[-.31,0],[-.07,.18]],'#ffe3ec',null);
  }
  if(e.carrying){
    circle(g,-1.11,0,.40,'#ffe68d','#fffaca',.095);
    path(g,[[-.69,-.26],[-.97,-.26]],'#ffe88e',.11);
  }
  g.restore();
}
function reticle(g,aim,scale,shot){
  const r=Math.max(.043,6/scale);
  g.save();g.translate(aim.x,aim.y);g.strokeStyle=shot?'#ffe399':'#c8fff3';g.lineWidth=Math.max(.006,1.2/scale);
  for(let i=0;i<4;i++){
    g.beginPath();g.arc(0,0,r,.21,Math.PI/2-.21);g.stroke();
    path(g,[[r*.83,0],[r*1.36,0]],g.strokeStyle,g.lineWidth);g.rotate(Math.PI/2);
  }
  circle(g,0,0,Math.max(.003,.7/scale),'#fff');g.restore();
}
const attractEnemies=[
  [.67,-.38],[.73,-.30],[.64,-.25],[-.57,-.32],[-.65,-.25],[-.53,-.20],
  [-.29,.72],[-.18,.72],[.59,.46]
];
export function drawDefense(ctx,{cx,cy,scale,w,h,time=0,visualTime=time,reduced=false,acid=false,run=null,menu=false}){
  if(!(scale>0&&w>0&&h>0))return;
  const t=reduced?0:time,lower=run?.deck==='lower';
  if(acid)drawAcidBackdrop(ctx,{cx,cy,scale,w,h,time:visualTime,rot:0,reduced,menu});
  const board=getBoard({cx,cy,scale,w,h,lower,acid,menu});if(board)ctx.drawImage(board,0,0,w,h);
  ctx.save();ctx.translate(cx,cy);ctx.scale(scale,scale);ctx.lineJoin='round';ctx.lineCap='round';
  const aim=menu?{x:.61+.025*Math.cos(t*.55),y:-.29+.037*Math.sin(t*.5)}:run?.aim??{x:.5,y:-.3};
  const units=menu?attractEnemies.map(([x,y],i)=>({x:x+.017*Math.sin(t*.46+i),y:y+.015*Math.cos(t*.44+i),kind:i===8?'armor':'drone'})):run?.enemies??[];
  const blasts=menu?[{x:.65,y:-.29,r:.16+.015*Math.sin(t*.74),maxR:.4,chain:false},{x:.74,y:-.38,r:.11+.010*Math.sin(t+.3),maxR:.3,chain:true}]:run?.blasts??[];
  for(const blast of blasts){
    if(!menu&&blast.deck!==run.deck)continue;
    const fraction=Math.min(1,blast.r/blast.maxR);
    const rgb=blast.chain?'255,147,206':'108,255,225';
    circle(ctx,blast.x,blast.y,blast.r,'rgba('+rgb+',.05)','rgba('+rgb+','+(.90-.53*fraction)+')',Math.max(.007,1.4/scale));
    circle(ctx,blast.x,blast.y,blast.r*.91,null,'rgba('+rgb+',.36)',.003);
  }
  const turretR=menu?.170:.087;
  const total=run?.maxPods??8;
  const carried=run?.enemies.filter(enemy=>enemy.carrying).length??0;
  podRing(ctx,menu?total:Math.max(0,(run?.pods??total)-carried),total,menu);
  for(const e of units){
    if(!menu&&e.deck!==run.deck)continue;
    enemy(ctx,e,menu?.047:Math.max(.039,6.7/scale));
  }
  for(const beam of run?.beams??[]){
    if(beam.deck!==run.deck)continue;
    const a=Math.atan2(beam.y,beam.x);
    ctx.globalAlpha=Math.min(1,beam.life/beam.maxLife);
    path(ctx,[point(turretR*1.1,a),[beam.x,beam.y]],beam.hit?'#fff0a4':'#88cee8',Math.max(.006,1/scale));
  }
  ctx.globalAlpha=1;turret(ctx,turretR,aim,lower);reticle(ctx,aim,scale,lower||run?.weapon==='shot');ctx.restore();
}
