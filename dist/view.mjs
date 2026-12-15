import {modes} from './engine.mjs'
const clamp=x=>Math.max(0,Math.min(1,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
export function camera(run,index,w,h,moving){
 const time=run.time,m=modes[run.level]
 const arrival=(1.56-.2)/m.speed
 const progress=run.route?clamp((time+time*time/280)/(arrival+(run.route.length-1)*m.interval)):1-Math.exp(-time/24)
 const f=moving?smooth(time/3.6):0
 const u=run.route?progress*6.28:time*.29
 const sign=index%2?-1:1
 const rise=smooth(progress)
 const phase=sign*(.89*Math.sin(u*1.12+index*.9)+.38*Math.sin(u*2+.2)+.22)
 const tilt=f*(.31+.25*rise+.104*Math.sin(u*1.52+index*.7))
 const vx=Math.sin(phase),vy=Math.cos(phase),sn=Math.sin(tilt),cs=Math.cos(tilt)
 const s=Math.min(w,h)*(.483+f*(.017*Math.sin(u*2)+.047*rise))
 const x=w/2-vx*s*sn*.18,y=h/2-vy*s*sn*.18
 const D=3.45
 // z is measured below the collision plane. The shader inverts this projection.
 function project(px,py,z=0){
  const along=px*vx+py*vy
  const k=s*D/(D-sn*along+cs*z)
  const shift=along*(cs-1)+sn*z
  return [(px+shift*vx)*k,(py+shift*vy)*k]
 }
 return {x,y,s,vx,vy,sn,cs,D,project,depth:.088+rise*.062,progress}
}
