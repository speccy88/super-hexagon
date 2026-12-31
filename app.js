import {arcade,variants,snapshot,flip,mission,makeRun,modes,advance,sector,playerR} from './engine.mjs'
import {soundOn,nextTrack,music,silence,crash,defenseCue as note} from './audio.mjs'
import {draw} from './scene.mjs'
const $=q=>document.querySelector(q),tabs=[...document.querySelectorAll('nav button')]
const get=k=>{try{return +localStorage.getItem('hexarcade.'+k)||0}catch{return 0}}
const save=(k,v)=>{try{localStorage.setItem('hexarcade.'+k,v)}catch{}}
let moving=!get('fixedCamera')
function cameraButton(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 $('#camera').textContent=reduced?'Reduced motion':moving?'Dynamic view':'Fixed view'
 $('#camera').disabled=reduced
 $('#camera').setAttribute('aria-pressed',String(moving&&!reduced))
}
$('#camera').onclick=()=>{moving=!moving;save('fixedCamera',Number(!moving));cameraButton()}
cameraButton()
const names=['Introduction','Spiral','Zigzag','Fork','Reversal','Convergence']
const tips=['Pass through the gaps. Four diamonds charge a shield.','Follow the spiral and anticipate its reversal.','Alternate left and right. Watch for two-sector shifts.','Choose the nearest gap or the one with a diamond.','Anticipate rotation reversals and two-sector jumps.','Combine the previous patterns at full speed.']
const levels=['Practice','Easy','Normal','Hard','Extreme']
let personalBest=0,variant=0,checkpoints=[],checkpoint,mode=0,stage=Math.min(5,get('chapter')),level=1,state='menu',run,key,stamp,started=false,muted=get('muted2'),last=null,clock=0
const keys=new Set(),touch=new Map(),coarse=matchMedia('(pointer:coarse)').matches
if(coarse)$('#guide').textContent='Hold the left or right side'
function theme(){
 if(!started)return
 if(muted||state==='pause'||document.hidden)silence()
 else music()
}
$("#song").onclick=()=>{started=true;muted=0;audio();nextTrack()}
function activate(){started=true;theme()}
addEventListener('pointerdown',e=>{if(!e.target.closest('#sound'))activate()},{once:true})
addEventListener('keydown',activate,{once:true})
function audio(){soundOn(!muted);$('#sound').textContent=muted?'Sound off':'Sound on';save('muted2',muted);started=started||!!navigator.userActivation?.isActive;theme()}
audio()
$('#sound').onclick=()=>{started=true;muted=+!muted;audio()}
if(!document.fullscreenEnabled)$('#full').hidden=true
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
function prepare(){
 stamp=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Toronto'})
 run=mode===3?arcade(variant):mode===1?makeRun(level):mission(mode===0?stage:6,+stamp.replaceAll('-',''))
 key=mode===3?'arcade.'+variant:mode===0?'course.'+stage:mode===1?'best.'+modes[level].id:'daily.'+stamp
}
function best(){return Math.max(get(key),mode===1&&level>=2?get('best'+(level-2)):0)}
function menu(){
 state='menu';prepare();theme();show()
 tabs.forEach((b,i)=>{b.classList.toggle('on',mode===i);b.setAttribute('aria-pressed',mode===i)})
 $('#num').textContent=mode===3?'Challenge 0'+(variant+1)+' / 04':mode===0?'Stage 0'+(stage+1)+' / 06':mode===1?'Difficulty '+(level+1)+' / 5':stamp
 $('#name').textContent=mode===3?variants[variant].name:mode===0?names[stage]:mode===1?levels[level]:'Daily course'
 for(const q of ['#prev','#next'])$(q).style.visibility=mode===2?'hidden':''
 $('#progress').innerHTML=Array.from({length:[6,5,1,4][mode]},(_,i)=>'<i class="'+(i===[stage,level,0,variant][mode]?'sel':(!mode&&get('win.'+i)||mode===3&&get('win.arcade.'+i))?'done':'')+'"></i>').join('')
 const medals=get('medals.'+key)
 $('#name').textContent+=medals?' '+ '★'.repeat(medals):''
 if(mode===3){
  $('#hint').textContent=variants[variant].tip+' '+(variant===3?best().toFixed(2)+' / 60 s':best()+'/'+run.route.length+' gates.')
  return
 }
 $('#hint').textContent=mode===1?'Avoid the walls without a shield. Survival record: '+best().toFixed(2)+' s.':(mode===2?'The same course for everyone until midnight in Quebec.':tips[stage])+' '+(get('win.'+key)||(!mode&&get('win.'+stage))?'✓ ':'')+best()+'/'+run.route.length+' gates.'
}
function show(){
 keys.clear();touch.clear();last=null
 for(const q of ['header','main','footer'])$(q).hidden=state!=='menu'
 $('#hud').hidden=state!=='play';$('aside').hidden=['play','menu'].includes(state)
 document.activeElement?.blur()
}
function move(d){if(!mode)stage=(stage+d+6)%6;if(mode===1)level=(level+d+5)%5;if(mode===3)variant=(variant+d+variants.length)%variants.length;menu()}
tabs.forEach((b,i)=>b.onclick=()=>{mode=i;menu()})
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1)
function start(resume=false){
 if(!resume){prepare();personalBest=best();checkpoints=[];checkpoint=null}
 $('#flip').hidden=run.variant!==0
 $('#charge').classList.toggle('withFlip',run.variant===0)
 state='play';show();started=true;theme();hud()
}
const stats=$('#stats'),charge=$('#charge'),bar=$('#bar')
let lastProgress=-1
function hud(){
 const sprint=run.variant===3
 const text=(run.training?'65% · ':'')+(sprint?Math.max(0,60-run.time).toFixed(2)+' s':run.route?run.cleared+' / '+run.route.length+' gates':run.time.toFixed(2)+' s')+'   ·   ♦ '+run.gems
 if(stats.textContent!==text)stats.textContent=text
 const target=15*(1+Math.floor(run.time/15))
 const progress=mode===1?100*(run.time%15)/15:sprint?Math.min(100,run.time*100/60):run.route?100*run.cleared/run.route.length:0
 if(progress!==lastProgress){bar.style.transform='scaleX('+progress/100+')';lastProgress=progress}
 if(run.variant===0){
  const ready=run.time-run.flipped>=.55
  if($('#flip').disabled===ready)$('#flip').disabled=!ready
 }
 const objective=personalBest>0&&run.time<personalBest&&personalBest<target?('Record at '+personalBest.toFixed(2)+' s'):run.time>=personalBest&&personalBest>0&&run.time-personalBest<2&&!run.training?'New record':('Target '+target+' s')
 const shield=mode===1?objective+' · Streak ×'+run.chain:sprint?'Phase '+Math.min(4,1+Math.floor(run.time/15))+' / 4  ·  Streak ×'+run.chain:run.route?run.time-run.breakTime<.7?'Impact absorbed':run.charge===4?'⬡ Shield active':'Shield  '+'◆'.repeat(run.charge)+'◇'.repeat(4-run.charge):'Streak ×'+run.chain
 if(charge.textContent!==shield)charge.textContent=shield
}
function stop(s){
 if(state!=='play')return
 state=s;show();theme()
 const win=s==='win',pause=s==='pause',value=run.route?run.cleared:run.time
 if(!pause&&!run.training){
  save(key,Math.max(best(),value));save('gems.'+key,Math.max(get('gems.'+key),run.gems))
  if(win){
   const total=run.route?.length??run.cleared
   const stars=1+Number(run.gems>=Math.ceil(total*.6))+Number(run.gems>=total)
   save('medals.'+key,Math.max(get('medals.'+key),stars))
   $('#tag').textContent='★'.repeat(stars)+'☆'.repeat(3)
   note('chain',8);save('win.'+key,1);if(!mode){save('win.'+stage,1);save('chapter',Math.max(get('chapter'),Math.min(5,stage+1)))}}
  else crash()
 }
 if(!pause&&!win&&!run.training)checkpoint=checkpoints[0]
 $('#practice').hidden=pause||win||!checkpoint
 if(!$('#practice').hidden)$('#practice').textContent='Resume at '+checkpoint.time.toFixed(1)+' s · 65% speed'
 if(!win||run.training)$('#tag').textContent=$('#name').textContent
 $('#title').textContent=pause?'Pause':win?(!mode&&stage===5?'Final completed':'Stage completed'):'Collision'
 $('#summary').innerText=$('#stats').textContent+'\nBest streak ×'+run.peak+' · '+(run.route?'Diamond record: '+get('gems.'+key):'Record: '+best().toFixed(2)+' s')
 if(run.training){
  $('#tag').textContent='Practice · unranked'
  $('#summary').innerText='Slow motion runs at 65% speed. Green arcs show the gaps.'
 }else if(win)$('#summary').innerText+='\nStars: finish, 60% and 100% of diamonds.'
 if(run.variant===3&&!run.training)$('#summary').innerText='Time survived: '+run.time.toFixed(2)+' s · Record: '+best().toFixed(2)+' s\n'+run.gems+' diamonds · Best streak ×'+run.peak
 $('#again').textContent=pause?'Resume':run.training?'Retry at normal speed':win&&mode===3&&variant<3?'Next challenge':win&&!mode&&stage<5?'Next stage':'Retry'
 $('#camera').hidden=!pause
 $('#retry').hidden=!(pause||win&&!run.training&&((!mode&&stage<5)||(mode===3&&variant<3)))
}
function primary(){
 if(state==='win'&&!run.training){
  if(!mode&&stage<5)stage++
  if(mode===3&&variant<3)variant++
  menu()
 }
 start(state==='pause')
}
$('#practice').onclick=()=>{
 if(!checkpoint)return
 run=snapshot(checkpoint);run.training=true;start(true)
}
function jump(){
 if(state==='play'&&flip(run)){note('chain',4);hud()}
}
$('#flip').onclick=jump
$('#again').onclick=primary;$('#start').onclick=$('#retry').onclick=()=>start();$('#back').onclick=menu
$('#pause').onclick=()=>stop('pause')
onkeydown=e=>{
 const k=e.code
 if(k==='Enter'&&e.target.closest('button'))return
 if(k==='Space'&&state==='play'){e.preventDefault();if(!e.repeat)jump();return}
 if(k==='Space'||k==='Enter'){e.preventDefault();if(!e.repeat&&state!=='play')primary();return}
 if(k==='Escape'&&!e.repeat){if(state==='play')stop('pause');else if(state==='pause')start(true);else menu();return}
 const dir=['KeyA','ArrowLeft'].includes(k)?-1:['KeyD','ArrowRight'].includes(k)?1:0
 if(!dir)return
 e.preventDefault();if(state==='menu'&&!e.repeat)move(dir);else if(state==='play')keys.add(k)
}
onkeyup=e=>keys.delete(e.code)
onpointerdown=e=>{if(state==='play'&&!e.target.closest('button')){e.target.setPointerCapture(e.pointerId);touch.set(e.pointerId,e.clientX<innerWidth/2?-1:1)}}
onpointermove=e=>{
 const previous=touch.get(e.pointerId)
 if(!previous)return
 const side=e.clientX<innerWidth/2?-1:1
 if(previous!==side)touch.set(e.pointerId,side)
}
onpointerup=onpointercancel=e=>touch.delete(e.pointerId)
addEventListener('lostpointercapture',onpointerup)
onblur=()=>stop('pause');document.onvisibilitychange=()=>{if(document.hidden)stop('pause');theme()}
function frame(t){
 const dt=Math.min(.08,Math.max(0,(t-(last??t))/1000));last=t
 if(state==='menu')clock+=dt
 if(state==='play'){
  let right=keys.has('KeyD')||keys.has('ArrowRight'),left=keys.has('KeyA')||keys.has('ArrowLeft')
  for(const side of touch.values()){if(side===1)right=true;else left=true}
  if(!run.training&&(!checkpoints.length||run.time-checkpoints.at(-1).time>=.24999)){
   checkpoints.push(snapshot(run))
   if(checkpoints.length>11)checkpoints.shift()
  }
  const dir=Number(right)-Number(left),gems=run.gems
  // Integrate the fractional tail before presenting this frame. Keep every
  // collision check at most 1/120 s apart, even after a missed frame.
  for(let remaining=dt*(run.training?.65:1);remaining>1e-10&&run.alive;remaining-=1/120){
   const step=Math.min(remaining,1/120)
   advance(run,run.variant===3?Math.min(step,60-run.time):step,dir)
   if(run.variant===3&&run.time>=60)break
  }
  if(run.gems>gems)note('chain',run.chain)
  hud()
  if(!run.alive)stop('lost');else if(run.cleared===run.route?.length||run.variant===3&&run.time>=60)stop('win')
 }
 draw(run,state==='menu',clock,mode===1?level:run.index,moving)
 requestAnimationFrame(frame)
}
menu();requestAnimationFrame(frame)
