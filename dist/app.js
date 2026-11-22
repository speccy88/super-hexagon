import {TAU,sector,modes,makeRun,advance,playerR} from './engine.mjs';
import {soundOn,unlock,music,silence,crash} from './audio.mjs';
const $=q=>document.querySelector(q), canvas=$('#game'),ctx=canvas.getContext('2d'),screenEl=$('#screen');
const store={get(k,d){try{return localStorage.getItem('hexarcade.'+k)??d}catch{return d}},set(k,v){try{localStorage.setItem('hexarcade.'+k,v)}catch{}}};
let level=Math.max(0,Math.min(2,Number(store.get('level',0))||0))|0, muted=store.get('muted','false')==='true';
let state='menu',run,keys=new Set(),pointers=new Map(),last=0,time=0,w=0,h=0,ratio=1,acc=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function best(){return Math.max(0,Number(store.get('best'+level,0))||0)}
function configure(){ $('#level').textContent=modes[level].name;$('#best').textContent=best().toFixed(2);document.querySelectorAll('.bars i').forEach((i,n)=>i.classList.toggle('active',n<=level));store.set('level',level)}
function updateSound(){soundOn(!muted);$('#sound use').setAttribute('href',muted?'#muted':'#vol');$('#sound span').textContent=muted?'SOUND OFF':'SOUND ON';$('#sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound');store.set('muted',muted)}
function mode(direction){level=(level+direction+3)%3;configure()}
$('#next').onclick=()=>mode(1);$('#prev').onclick=()=>mode(-1);
$('#sound').onclick=()=>{unlock();muted=!muted;updateSound()};
function clearInput(){keys.clear();pointers.clear();acc=0}
function display(next){state=next;clearInput();$('#menu').hidden=next!=='menu';$('.live').hidden=next!=='play';$('.result').hidden=!['over','paused'].includes(next);screenEl.classList.toggle('playing',next!=='menu');$('#status').textContent={menu:'READY',play:modes[level].name,paused:'PAUSED',over:'RUN COMPLETE'}[next];$('.touchHint').hidden=!(next==='play'&&matchMedia('(pointer:coarse)').matches)}
function start(){unlock();run=makeRun(level);display('play');$('#timer').textContent='0.00';music(level);document.activeElement?.blur()}
function pause(){if(state!=='play')return;silence();display('paused');$('#resultTitle').textContent='PAUSED';$('#resultText').textContent='Survival time  '+run.time.toFixed(2)+' s';$('#again').textContent='RESUME';$('#again').focus({preventScroll:true})}
function resume(){unlock();display('play');music(level);document.activeElement?.blur()}
function gameOver(){const elapsed=run.time,record=elapsed>best();if(record)store.set('best'+level,elapsed);configure();crash();display('over');$('#resultTitle').textContent='GAME OVER';$('#resultText').textContent=(record?'New best':'Survival time')+'  '+elapsed.toFixed(2)+' s';$('#again').textContent='TRY AGAIN';$('#again').focus({preventScroll:true})}
$('#start').onclick=start;$('#again').onclick=()=>state==='paused'?resume():start();$('#pause').onclick=pause;$('#back').onclick=()=>{silence();display('menu');$('#start').focus()};
$('#full').onclick=async()=>{const shell=$('.shell');try{if(document.fullscreenElement)await document.exitFullscreen();else if(shell.requestFullscreen)await shell.requestFullscreen();else shell.classList.toggle('expanded')}catch{shell.classList.toggle('expanded')}fullLabel()};
function fullLabel(){$('#full').setAttribute('aria-label',document.fullscreenElement||$('.shell').classList.contains('expanded')?'Exit fullscreen':'Enter fullscreen')}
document.addEventListener('fullscreenchange',fullLabel);
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;const k=e.code;if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){e.preventDefault();if(state==='menu'&&!e.repeat)mode(k==='ArrowLeft'||k==='KeyA'?-1:1);else keys.add(k)}
 if(k==='Space'){if(state==='menu'&&document.activeElement?.matches('button:not(#start)'))return;e.preventDefault();if(!e.repeat){if(state==='over'||state==='menu')start();else if(state==='paused')resume()}}
 if(k==='Escape'&&!e.repeat){if(state==='play')pause();else if(state==='paused')resume();else if(state==='over')display('menu')}
 if(k==='KeyM'&&!e.repeat)$('#sound').click()});
addEventListener('keyup',e=>keys.delete(e.code));
screenEl.addEventListener('pointerdown',e=>{if(state!=='play'||e.target.closest('button'))return;e.preventDefault();const box=screenEl.getBoundingClientRect();pointers.set(e.pointerId,e.clientX-box.left<box.width/2?-1:1);screenEl.setPointerCapture(e.pointerId)});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])screenEl.addEventListener(ev,e=>pointers.delete(e.pointerId));
addEventListener('blur',()=>{clearInput();pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function resize(){w=canvas.clientWidth;h=canvas.clientHeight;ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
new ResizeObserver(resize).observe(canvas);
function point(r,a){return [r*Math.cos(a),r*Math.sin(a)]}
function poly(v,color){ctx.beginPath();v.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
function ring(r,width,start,n,rotation,color){let pts=[];for(let i=0;i<=n;i++)pts.push(point(r+width,rotation+(start+i)*sector));for(let i=n;i>=0;i--)pts.push(point(r,rotation+(start+i)*sector));poly(pts,color)}
function core(r,rot,hue,menu){poly(Array.from({length:6},(_,i)=>point(r,rot+i*sector)),menu?'#ff6148':'#ffeede');poly(Array.from({length:6},(_,i)=>point(r*.84,rot+i*sector)),'#1c1714');if(menu){poly(Array.from({length:6},(_,i)=>point(r*.65,rot+i*sector)),'hsl('+hue+' 44% 24%)');poly(Array.from({length:6},(_,i)=>point(r*.54,rot+i*sector)),'#251a16')}}
const backColors=[9,14,10,16,11,14];
function rays(radius,rot,hue){for(let n=0;n<6;n++)poly([[0,0],point(radius,rot+n*sector),point(radius,rot+(n+1)*sector)],'hsl('+hue+' 47% '+backColors[n]+'%)')}
function hero(){
 const mobile=w<640&&h>w*.85, cx=mobile?w*.69:w*.745, cy=mobile?h*.241:h*.515, scale=mobile?Math.min(w*.52,h*.32):Math.min(w*.273,h*.50);
 const rot=-.23+Math.sin(time*.16)*.065;
 const hue=modes[level].hue,col=(s,l)=>'hsl('+hue+' '+s+'% '+l+'%)';
 ctx.save();ctx.translate(cx,cy);rays(Math.max(w,h)*3,rot,hue);
 // Fine guide rings and sector seams behind the attract-mode obstacles.
 for(let i=1;i<17;i++)ring(scale*i*.17,1,0,6,rot,col(38,17));
 const bands=[[.28,.105,0,5],[.54,.135,2,4],[.85,.16,4,5],[1.20,.155,1,4],[1.58,.22,4,4],[2.05,.18,0,5]];
 bands.forEach(([r,th,from,len],i)=>{const R=r*scale,T=th*scale;ctx.save();ctx.translate(0,Math.max(4,scale*.027));ring(R,T,from,len,rot,col(73,24));ctx.restore();
 for(let j=0;j<len;j++){const l=[53,58,49,43,55,48][(from+j+6)%6]-(i>3?7:0);ring(R,T,from+j,1,rot,col(94,l))}
 ring(R+T-1.2,1.2,from,len,rot,col(92,65));
 });
 core(scale*.168,rot,hue,true);
 const a=-1.34+Math.sin(time*.45)*.07;poly([point(scale*.267,a),point(scale*.193,a-.148),point(scale*.193,a+.148)],'#d5ff72');
 // Sparse fixed pixel fragments soften the otherwise exact geometry.
 for(let i=0;i<53;i++){const x=((i*7919)%1021)/1021*w-cx,y=((i*479)%1013)/1013*h-cy;ctx.fillStyle=i%4===0?'#edc1a777':'#db705566';ctx.fillRect(x,y,i%4===0?3:2,i%7===0?4:2)}
 ctx.restore();
}
function arena(){const m=modes[level],s=Math.min(w,h)*.48,rot=run.rotation;
 const hue=m.hue+(reduced?0:12*Math.sin(run.time*.32));ctx.save();ctx.translate(w/2,h/2);rays(Math.max(w,h)*2,rot,hue);
 for(let j=0;j<6;j++)ring(s*(.35+j*.27),1,0,6,rot,'hsla('+hue+' 35% 45% / .17)');
 for(const wall of run.walls){for(let i=0;i<6;i++)if(!wall.open.includes(i)){ring(Math.max(0,wall.r)*s,wall.width*s,i,1,rot,'hsl('+hue+' 94% '+(i%2?58:52)+'%)')}}
 core(s*(.127+(reduced?0:.004*Math.sin(run.time*12))),rot,hue,false);
 const a=rot+run.angle;poly([point(s*(playerR+.032),a),point(s*(playerR-.022),a-.077),point(s*(playerR-.022),a+.077)],'#d5ff75');ctx.restore()}
function frame(ts){const dt=Math.min((ts-(last||ts))/1000,.09);last=ts;if(!reduced)time+=dt;
 if(state==='play'){const directions=[...pointers.values()];const right=keys.has('ArrowRight')||keys.has('KeyD')||directions.includes(1),left=keys.has('ArrowLeft')||keys.has('KeyA')||directions.includes(-1);acc+=dt;while(acc>=1/120&&run.alive){advance(run,1/120,Number(right)-Number(left));acc-=1/120}$('#timer').textContent=run.time.toFixed(2);if(!run.alive)gameOver()}
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#181512';ctx.fillRect(0,0,w,h);if(state==='menu')hero();else arena();requestAnimationFrame(frame)}
configure();updateSound();resize();requestAnimationFrame(frame);
