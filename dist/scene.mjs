import {camera} from './view.mjs'
import {initNeon} from './neon.mjs'
import {variants,playerR} from './engine.mjs'
const canvas=document.querySelector('#art'),c=canvas.getContext('2d'),gpu=document.querySelector('#gpu'),api=document.querySelector('#api')
let render,trail=[],old
initNeon(gpu).then(f=>render=f).catch(console.warn)
const reduce=matchMedia("(prefers-reduced-motion: reduce)")
let motion=!reduce.matches
reduce.onchange=()=>{motion=!reduce.matches;trail=[]}
const pt=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r]
function path(points,fill,stroke,width=1){
 c.beginPath();for(const p of points)c.lineTo(...p);c.closePath()
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}

function arc(r,a,b,color,width){
 c.beginPath();c.arc(0,0,r,a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function glow(r,color){
 const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2)
}
const cyan='#80f5ff',hot='#ff6639'
function playfield(run,cam,a,t,hue,bands,active){
 const count=run.sides||6,S=2*Math.PI/count,apothem=Math.cos(S/2)
 const {project:P,s,depth,progress}=cam
 const polar=(r,b,z=0)=>P(r*Math.cos(b),r*Math.sin(b),z)
 function ring(r,b,z,fill,line,width=1){path(Array.from({length:count},(_,i)=>polar(r,b+i*S,z)),fill,line,width)}
 function orbit(r,start,end,color,width){
  c.beginPath()
  const steps=Math.ceil((end-start)*14)
  for(let i=0;i<=steps;i++)c.lineTo(...polar(r,start+(end-start)*i/steps))
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 if(!active){
  glow(s*1.7,'#144780')
  for(let j=0;j<20;j++){
   ring(.18+j*.13-(t*.06)%.13,a,0,null,'#53d4ff21')
   ring(.34+j*.18-(t*.08)%.18,a*.42,.26+.13*progress,null,'#53d4ff1c')
  }
  for(const [r,d,m] of bands)for(let i=0;i<count;i++)if(m&(1<<i)){
   const b=a+i*S,mid=b+S/2,g=c.createLinearGradient(...polar(r*apothem,mid),...polar((r+d)*apothem,mid))
   const tone=hue+i*3
   for(const [v,l] of [[0,90],[.08,61],[.55,42],[.88,65],[1,36]])g.addColorStop(v,'hsl('+tone+' 96% '+l+'%)')
   const corners=z=>[polar(r,b,z),polar(r+d,b,z),polar(r+d,b+S,z),polar(r,b+S,z)]
   const top=corners(0),k=Math.min(1,Math.max(0,(r-.15)/.49)),base=corners(depth*k*k*(3-2*k))
   for(let j=0;j<4;j++){
    const n=(j+1)%4
    path([top[j],top[n],base[n],base[j]],'hsl('+tone+' 72% '+(j%2?22:35)+'%)','#ffffff34')
   }
   path(top,g,'#ffffff9a')
  }
 }
 // Batch the dial into two strokes instead of one per tick.
 c.lineWidth=1.3
 for(let group=0;group<2;group++){
  c.beginPath()
  for(let i=0;i<count*12;i++){
   if((i%6===0)!==(group===1))continue
   const b=i*S/12+a
   c.moveTo(...polar(.94,b));c.lineTo(...polar(group?.984:.954,b))
  }
  c.strokeStyle=group?'#a6e5ff88':'#9cddff38';c.stroke()
 }
 orbit(playerR,0,Math.PI*2,'#ffffff61',1)
 if(run.charge===4)orbit(.166,0,Math.PI*2,cyan,3)
 if(run.time-run.breakTime<.5&&motion)orbit(.2+run.time-run.breakTime,0,Math.PI*2,cyan,2)
 for(const wall of run.walls)if(!wall.checked){
  const b=a+wall.target,dist=(wall.r+wall.width/2)*apothem
  c.save();c.translate(...polar(dist,b));c.rotate(b)
  const d=Math.max(6,s*.027)
  glow(d*3,'#ffb821ba')
  path([[d,0],[0,d*.78],[-d,0],[0,-d*.78]],'#ffad0a','#fff7b6',1.5)
  path([[d,0],[0,-d*.78],[-d,0],[0,.18*d]],'#ffef98')
  c.restore()
 }
 if(motion&&run.time-run.lastGem<.38){
  const age=(run.time-run.lastGem)/.38
  c.save();c.translate(...polar(playerR,a+run.gemAngle));c.globalAlpha=1-age
  for(let i=0;i<12;i++){c.fillStyle=i%2?'#fff':'#ffbf3b';c.fillRect(...pt(s*age*(i%2?.105:.17),i*S/2),3,3)}
  c.restore()
 }
 // Recessed central shaft with a floating crystal.
 ring(.126,a,0,'#030916',cyan,2)
 c.save();c.clip()
 for(let i=5;i>=1;i--)ring(.113,a,.023*i,null,'#287d9c',1)
 c.restore()
 glow(s*.109,'#009dffaa')
 const z=-.027-.012*Math.sin(t*2.6)
 for(let i=0;i<count;i++){
  const b=a+t*.42+i*S
  path([polar(.071,b,z),polar(.071,b+S,z),P(0,0,z-.064)],['#117899','#42defb','#ddffff','#67edff','#228fbf','#164976'][i%6])
 }
 if(old!==run||run.flipped>0&&trail.at(-1)?.time<=run.flipped){trail=[];old=run}
 if(motion){
  if(trail.at(-1)?.time!==run.time)trail.push({angle:run.angle,time:run.time,rotation:a})
  while(trail.length&&run.time-trail[0].time>.15)trail.shift()
  for(const v of trail){c.globalAlpha=.7*(1-(run.time-v.time)/.15);const [px,py]=polar(playerR,v.angle+(run.variant===1?v.rotation:a));c.fillStyle=cyan;c.fillRect(px-2,py-2,4,4)}
  c.globalAlpha=1
 }
 if(run.variant===0){
  const dest=run.angle+a+Math.PI
  const ready=run.time-run.flipped>=.55
  path([polar(.237,dest),polar(.183,dest-.077),polar(.183,dest+.077)],null,ready?'#e4c5ff':'#ffffff55',1.5)
  if(motion&&run.time-run.flipped<.2)orbit(.215,0,Math.PI*2,'#e4bcff88',1.5)
 }
 if(run.training){
  const next=run.walls.find(w=>!w.passed&&!w.broken)
  if(next)for(const n of next.open)orbit(.254,a+n*S+.09,a+(n+1)*S-.09,'#abff9d',3)
 }
 const b=run.angle+a
 c.save();c.translate(...polar(playerR,b));glow(Math.max(17,s*.066),'#09eeffbd');c.restore()
 c.shadowColor=cyan;c.shadowBlur=10;c.lineJoin='round'
 path([polar(playerR+.032,b),polar(playerR-.022,b-.077),polar(playerR-.022,b+.077)],'#fff','#dbffff',s<240?1.8:1)
}
export function draw(run,menu,clock,index,moving){
 const S=2*Math.PI/(run.sides||6)
 const hex=(r,b,...opts)=>path(Array.from({length:run.sides||6},(_,i)=>pt(r,b+i*S)),...opts)
 const w=innerWidth,h=innerHeight,k=Math.min(devicePixelRatio,2),portrait=h>=w
 if(canvas.width!==Math.round(w*k)||canvas.height!==Math.round(h*k)){canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)}
 c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,w,h)
 const t=motion?(menu?clock:run.time):0
 const cam=menu?null:camera(run,index,w,h,moving&&motion)
 // Keep the ship anchored even as the camera tilts in the moving arena.
 if(cam&&run.variant===1){
  const [dx,dy]=cam.project(0,-playerR)
  cam.x=w/2-dx;cam.y=h/2-playerR*Math.min(w,h)*.483-dy
 }
 const x=menu?(portrait?w/2:w*.745):cam.x,y=menu?(portrait?h*.266:h/2):cam.y
 const s=menu?(portrait?Math.min(w*.45,h*.213):Math.min(w*.24,h*.43)):cam.s
 const a=menu?-.28+t*.075:run.rotation
 const count=run.sides||6
 const hue=(variants[run.variant]?.hue??[12,191,287,153,338,26,215][index])+(run.variant===3&&motion?85*Math.min(3,Math.floor(t/15)+Math.max(0,t%15-14)):0)
 const bands=menu&&count===8?[[.33,.075,247,1],[.49,.139,223,0],[.72,.088,125,1],[.915,.155,239,0],[1.22,.045,189,1],[1.49,.19,252,0]]:menu?[[.33,.075,55,1],[.49,.139,61,0],[.72,.088,30,1],[.915,.155,55,0],[1.22,.045,45,1],[1.49,.19,59,0]]:run.walls.filter(b=>!b.broken).map(b=>[b.r,b.width,b.open.reduce((m,n)=>m&~(1<<n),(1<<count)-1),0])
 let active=false
 try{active=render?.(w,h,x,y,s,a,t,hue,bands,cam,count)}catch(e){render=null;console.warn(e)}
 if(gpu.hidden!==!active)gpu.hidden=!active
 const label=active?'WebGPU':'Canvas 2D';if(api.textContent!==label)api.textContent=label
 c.save();c.translate(x,y)
 if(!menu){playfield(run,cam,a,t,hue,bands,active);c.restore();return}
 if(!active){
  glow(s*1.7,'#144780')
  for(let j=0;j<18;j++)hex(s*(.18+j*.13-(t*.06)%.13),a,null,'#53d4ff21')
  for(const [r,d,m,ice] of bands)for(let i=0;i<count;i++)if(m&(1<<i)){
   const b=a+i*S,mid=b+S/2,g=c.createLinearGradient(...pt(r*s*.866,mid),...pt((r+d)*s*.866,mid))
   const tone=ice?190:hue+i*3
   for(const [v,l] of [[0,90],[.08,61],[.55,42],[.88,65],[1,36]])g.addColorStop(v,'hsl('+tone+' 96% '+l+'%)')
   path([pt(r*s,b),pt((r+d)*s,b),pt((r+d)*s,b+S),pt(r*s,b+S)],g,'#ffffff88')
  }
 }
 if(menu){
  for(let j=0;j<220;j++){
   c.fillStyle=j%4?'#bbeeff70':'#fff';c.fillRect((j*379%997)/997*w-x,(j*127%991)/991*h-y,1+j%2,1)
  }
  for(let i=0;i<144;i++){
   const b=i*Math.PI/72-t*.043
   arc(s*1.12,b,b+.005,i%6?'#aee6ff80':'#fff',s*(i%6?.014:.05))
  }
  for(let i=0;i<6;i++){
   const b=i*S+t*.107
   arc(s*.68,b,b+.72,'#bfebff80',1);arc(s*.68,b,b+.11,'#ffffff',3)
   arc(s*1.35,b,b+.43,'#96dbff66',1)
  }
 }
 const r=s*(menu?.23:.126)
 hex(r,a,'#061124',cyan,2)
 hex(r*.81,-a,null,'#437da9',1)
 glow(r*.9,'#009dffaa')
 hex(r*.45,a+t*.4,'#0f3758',cyan,2)
 hex(r*.24,-a,'#d8ffff')
 const b=menu?-1.24+.32*Math.sin(t):run.angle+a,d=menu?.28:playerR,z=menu?.048:.032
 c.save();c.translate(...pt(s*d,b));glow(Math.max(17,s*.066),'#09eeffbd');c.restore()
 c.shadowColor=cyan;c.shadowBlur=12
 c.lineJoin='round' 
 path([pt(s*(d+z),b),pt(s*(d-.69*z),b-.077),pt(s*(d-.69*z),b+.077)],'#fff','#dbffff',s<240?1.8:1)
 c.restore()
 if(menu){
  const g=c.createLinearGradient(0,0,portrait?0:w,portrait?h:0)
  for(const [n,v] of portrait?[[0,'#05102099'],[.29,'#050c1900'],[.52,'#050c19ed'],[.74,'#050c19']]:[[0,'#050c19'],[.34,'#050c19fa'],[.55,'#050c1977'],[.72,'#050c1900']])g.addColorStop(n,v)
  c.fillStyle=g;c.fillRect(0,0,w,h)
 }
}
