import {initNeon} from './neon.mjs'
import {sector as S,playerR} from './engine.mjs'
const canvas=document.querySelector('#art'),c=canvas.getContext('2d'),gpu=document.querySelector('#gpu'),api=document.querySelector('#api')
let render,trail=[],old
initNeon(gpu).then(f=>render=f).catch(console.warn)
const motion=!matchMedia('(prefers-reduced-motion:reduce)').matches
const pt=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r]
function path(points,fill,stroke,width=1){
 c.beginPath();for(const p of points)c.lineTo(...p);c.closePath()
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
const hex=(r,a,...opts)=>path(Array.from({length:6},(_,i)=>pt(r,a+i*S)),...opts)
function arc(r,a,b,color,width){
 c.beginPath();c.arc(0,0,r,a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function glow(r,color){
 const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2)
}
const cyan='#80f5ff',hot='#ff6639'
export function draw(run,menu,clock,index){
 const w=innerWidth,h=innerHeight,k=Math.min(devicePixelRatio,2),portrait=h>=w
 if(canvas.width!==Math.round(w*k)||canvas.height!==Math.round(h*k)){canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)}
 c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,w,h)
 const t=motion?(menu?clock:run.time):0
 const x=menu&&!portrait?w*.745:w/2,y=menu&&portrait?h*.266:h/2
 const s=menu?(portrait?Math.min(w*.45,h*.213):Math.min(w*.24,h*.43)):Math.min(w,h)*.49
 const a=menu?-.28+t*.075:run.rotation
 const hue=[12,191,287,153,338,26,215][index]
 const bands=menu?[[.33,.075,55,1],[.49,.139,61,0],[.72,.088,30,1],[.915,.155,55,0],[1.22,.045,45,1],[1.49,.19,59,0]]:run.walls.filter(b=>!b.broken).map(b=>[b.r,b.width,b.open.reduce((m,n)=>m&~(1<<n),63),0])
 let active=false
 try{active=render?.(w,h,x,y,s,a,t,hue,bands)}catch(e){render=null;console.warn(e)}
 gpu.hidden=!active
 const label=active?'WebGPU':'Canvas 2D';if(api.textContent!==label)api.textContent=label
 c.save();c.translate(x,y)
 if(!active){
  glow(s*1.7,'#144780')
  for(let j=0;j<18;j++)hex(s*(.18+j*.13-(t*.06)%.13),a,null,'#53d4ff21')
  for(const [r,d,m,ice] of bands)for(let i=0;i<6;i++)if(m&(1<<i)){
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
 }else{
  for(let i=0;i<72;i++){
   const q=i*Math.PI/36+a
   arc(s*.94,q,q+.005,i%6?'#9cddff38':'#a6e5ff88',s*(i%6?.013:.044))
  }
  if(motion&&run.time-run.lastGem<.38){
   const age=(run.time-run.lastGem)/.38
   c.save();c.translate(...pt(s*playerR,a+run.gemAngle));c.globalAlpha=1-age
   for(let i=0;i<12;i++){c.fillStyle=i%2?'#fff':'#ffbf3b';c.fillRect(...pt(s*age*(i%2?.105:.17),i*S/2),3,3)}
   c.restore()
  }
  arc(s*playerR,0,7,'#ffffff4d',1)
  for(const wall of run.walls)if(!wall.checked){
   c.save();c.translate(...pt((wall.r+wall.width/2)*s*.866,a+wall.target));c.rotate(a+wall.target)
   const d=Math.max(6,s*.027);glow(d*3,'#ffb821ba');path([[d,0],[0,d*.78],[-d,0],[0,-d*.78]],'#ffbb19','#fff7b6',2);c.restore()
  }
  if(run.charge===4)arc(.166*s,0,7,cyan,3)
  if(run.time-run.breakTime<.5&&motion)arc(s*(.2+run.time-run.breakTime),0,7,cyan,2)
 }
 const r=s*(menu?.23:.126)
 hex(r,a,'#061124',cyan,2)
 hex(r*.81,-a,null,'#437da9',1)
 glow(r*.9,'#009dffaa')
 hex(r*.45,a+t*.4,'#0f3758',cyan,2)
 hex(r*.24,-a,'#d8ffff')
 const b=menu?-1.24+.32*Math.sin(t):run.angle+a,d=menu?.28:playerR,z=menu?.048:.032
 if(old!==run||menu)trail=[];old=run
 if(motion&&!menu){trail.push(run.angle);if(trail.length>11)trail.shift();for(let j=0;j<trail.length;j++){c.globalAlpha=j/15;const [px,py]=pt(s*d,trail[j]+a);c.fillStyle=cyan;c.fillRect(px-2,py-2,4,4)}c.globalAlpha=1}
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
