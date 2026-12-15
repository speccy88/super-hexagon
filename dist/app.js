import {mission,makeRun,modes,advance,sector,playerR} from './engine.mjs'
import {soundOn,nextTrack,music,silence,crash,defenseCue as note} from './audio.mjs'
import {draw} from './scene.mjs'
const $=q=>document.querySelector(q),tabs=[...document.querySelectorAll('nav button')]
const get=k=>{try{return +localStorage.getItem('hexarcade.'+k)||0}catch{return 0}}
const save=(k,v)=>{try{localStorage.setItem('hexarcade.'+k,v)}catch{}}
let moving=!get('fixedCamera')
function cameraButton(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 $('#camera').textContent=reduced?'Mouvements réduits':moving?'Vue dynamique':'Vue fixe'
 $('#camera').disabled=reduced
 $('#camera').setAttribute('aria-pressed',String(moving&&!reduced))
}
$('#camera').onclick=()=>{moving=!moving;save('fixedCamera',Number(!moving));cameraButton()}
cameraButton()
const names=['Initiation','Spirale','Zigzag','Bifurcation','Inversion','Convergence']
const tips=['Traverse les ouvertures. Quatre diamants chargent un bouclier.','Suis la spirale et anticipe son changement de sens.','Alterne gauche et droite. Repère les doubles déplacements.','Choisis entre le passage le plus proche et celui du diamant.','Anticipe les inversions de rotation et les sauts de deux secteurs.','Combine les motifs précédents à pleine vitesse.']
const levels=['Entraînement','Facile','Normal','Difficile','Extrême']
let mode=0,stage=Math.min(5,get('chapter')),level=1,state='menu',run,key,stamp,started=false,muted=get('muted2'),last=null,clock=0
const keys=new Set(),touch=new Map(),coarse=matchMedia('(pointer:coarse)').matches
if(coarse)$('#guide').textContent='Maintiens le côté gauche ou droit'
function theme(){
 if(!started)return
 if(muted||state==='pause'||document.hidden)silence()
 else music()
}
$("#song").onclick=()=>{started=true;muted=0;audio();nextTrack()}
function activate(){started=true;theme()}
addEventListener('pointerdown',e=>{if(!e.target.closest('#sound'))activate()},{once:true})
addEventListener('keydown',activate,{once:true})
function audio(){soundOn(!muted);$('#sound').textContent=muted?'Son coupé':'Son actif';save('muted2',muted);started=started||!!navigator.userActivation?.isActive;theme()}
audio()
$('#sound').onclick=()=>{started=true;muted=+!muted;audio()}
if(!document.fullscreenEnabled)$('#full').hidden=true
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
function prepare(){
 stamp=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Toronto'})
 run=mode===1?makeRun(level):mission(mode===0?stage:6,+stamp.replaceAll('-',''))
 key=mode===0?'course.'+stage:mode===1?'best.'+modes[level].id:'daily.'+stamp
}
function best(){return Math.max(get(key),mode===1&&level>=2?get('best'+(level-2)):0)}
function menu(){
 state='menu';prepare();theme();show()
 tabs.forEach((b,i)=>{b.classList.toggle('on',mode===i);b.setAttribute('aria-pressed',mode===i)})
 $('#num').textContent=mode===0?'Parcours 0'+(stage+1)+' / 06':mode===1?'Difficulté '+(level+1)+' / 5':stamp
 $('#name').textContent=mode===0?names[stage]:mode===1?levels[level]:'Circuit quotidien'
 for(const q of ['#prev','#next'])$(q).style.visibility=mode===2?'hidden':''
 $('#progress').innerHTML=Array.from({length:[6,5,1][mode]},(_,i)=>'<i class="'+(i===[stage,level,0][mode]?'sel':!mode&&get('win.'+i)?'done':'')+'"></i>').join('')
 const medals=get('medals.'+key)
 $('#name').textContent+=medals?' '+ '★'.repeat(medals):''
 $('#hint').textContent=mode===1?'Évite les murs sans bouclier. Record de survie : '+best().toFixed(2)+' s.':(mode===2?'Même parcours pour tous jusqu’à minuit au Québec.':tips[stage])+' '+(get('win.'+key)||(!mode&&get('win.'+stage))?'✓ ':'')+best()+'/'+run.route.length+' portes.'
}
function show(){
 keys.clear();touch.clear();last=null
 for(const q of ['header','main','footer'])$(q).hidden=state!=='menu'
 $('#hud').hidden=state!=='play';$('aside').hidden=['play','menu'].includes(state)
 document.activeElement?.blur()
}
function move(d){if(!mode)stage=(stage+d+6)%6;if(mode===1)level=(level+d+5)%5;menu()}
tabs.forEach((b,i)=>b.onclick=()=>{mode=i;menu()})
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1)
function start(resume=false){
 if(!resume)prepare()
 state='play';show();started=true;theme();hud()
}
const stats=$('#stats'),charge=$('#charge'),bar=$('#bar')
let lastProgress=-1
function hud(){
 const text=(run.route?run.cleared+' / '+run.route.length+' portes':run.time.toFixed(2)+' s')+'   ·   ♦ '+run.gems
 if(stats.textContent!==text)stats.textContent=text
 const progress=run.route?100*run.cleared/run.route.length:0
 if(progress!==lastProgress){bar.style.width=progress+'%';lastProgress=progress}
 const shield=run.route?run.time-run.breakTime<.7?'Impact absorbé':run.charge===4?'⬡ Bouclier actif':'Bouclier  '+'◆'.repeat(run.charge)+'◇'.repeat(4-run.charge):'Série ×'+run.chain
 if(charge.textContent!==shield)charge.textContent=shield
}
function stop(s){
 if(state!=='play')return
 state=s;show();theme()
 const win=s==='win',pause=s==='pause',value=run.route?run.cleared:run.time
 if(!pause){
  save(key,Math.max(best(),value));save('gems.'+key,Math.max(get('gems.'+key),run.gems))
  if(win){
   const stars=1+Number(run.gems>=Math.ceil(run.route.length*.6))+Number(run.gems===run.route.length)
   save('medals.'+key,Math.max(get('medals.'+key),stars))
   $('#tag').textContent='★'.repeat(stars)+'☆'.repeat(3)
   note('chain',8);save('win.'+key,1);if(!mode){save('win.'+stage,1);save('chapter',Math.max(get('chapter'),Math.min(5,stage+1)))}}
  else crash()
 }
 if(!win)$('#tag').textContent=$('#name').textContent
 $('#title').textContent=pause?'Pause':win?(!mode&&stage===5?'Finale réussie':'Parcours réussi'):'Collision'
 $('#summary').innerText=$('#stats').textContent+'\nMeilleure série ×'+run.peak+' · '+(run.route?'Record de diamants : '+get('gems.'+key):'Record : '+best().toFixed(2)+' s')
 if(win)$('#summary').innerText+='\nÉtoiles : arrivée, 60 % et 100 % des diamants.'
 $('#again').textContent=pause?'Reprendre':win&&!mode&&stage<5?'Parcours suivant':'Rejouer'
 $('#camera').hidden=!pause
 $('#retry').hidden=!(pause||win&&!mode&&stage<5)
}
function primary(){if(state==='win'&&!mode&&stage<5)stage++;start(state==='pause')}
$('#again').onclick=primary;$('#start').onclick=$('#retry').onclick=()=>start();$('#back').onclick=menu
$('#pause').onclick=()=>stop('pause')
onkeydown=e=>{
 const k=e.code
 if(k==='Enter'&&e.target.closest('button'))return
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
  const dir=Number(right)-Number(left),gems=run.gems
  // Integrate the fractional tail before presenting this frame. Keep every
  // collision check at most 1/120 s apart, even after a missed frame.
  for(let remaining=dt;remaining>1e-10&&run.alive;remaining-=1/120){
   advance(run,Math.min(remaining,1/120),dir)
  }
  if(run.gems>gems)note('chain',run.chain)
  hud()
  if(!run.alive)stop('lost');else if(run.cleared===run.route?.length)stop('win')
 }
 draw(run,state==='menu',clock,mode===1?level:run.index,moving)
 requestAnimationFrame(frame)
}
menu();requestAnimationFrame(frame)
