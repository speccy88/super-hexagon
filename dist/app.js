import {acidColor,drawAcidBackdrop} from './acid.mjs';
import {sector,modes,makeRun,advance,playerR} from './engine.mjs';
import {soundOn,soundVolume,unlock,music,silence,crash,readWaveform} from './audio.mjs';

const $ = selector => document.querySelector(selector);
const canvas = $('#game'), ctx = canvas.getContext('2d'), screenEl = $('#screen');
const store = {
  get(key, fallback) { try {return localStorage.getItem('hexarcade.' + key) ?? fallback;} catch {return fallback;} },
  set(key, value) { try {localStorage.setItem('hexarcade.' + key, value);} catch {} }
};
const savedMode = store.get('mode', null), oldLevel = store.get('level', null);
let level = modes.findIndex(m => m.id === savedMode);
if (level < 0 && oldLevel !== null) level = modes.findIndex(m => m.legacyIndex === Number(oldLevel));
if (level < 0) level = modes.findIndex(m => m.id === 'easy');

let muted = store.get('muted','false') === 'true';
let volume = Math.max(0, Math.min(100, Number(store.get('volume','65'))));
if (!Number.isFinite(volume)) volume=65;
let playingMusic=false, musicEnabled=true, backgroundMusic=false;
let state='menu',run,last=0,time=0,w=0,h=0,ratio=1,acc=0,trail=[];
const keys=new Set(), pointers=new Map();
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
let reduced=motionPreference.matches;
motionPreference.addEventListener('change', e=>{reduced=e.matches;trail=[];});
const requestedVisual=new URLSearchParams(location.search).get('visual');
let acid=requestedVisual==='acid'||(requestedVisual!=='classic'&&store.get('visual','classic')==='acid');
function applyVisual(){
  $('.shell').classList.toggle('acid',acid);
  $('#acidToggle').setAttribute('aria-pressed',String(acid));
}
function toggleVisual(){
  acid=!acid;
  applyVisual();
  store.set('visual',acid?'acid':'classic');
  const url=new URL(location.href);
  if(url.searchParams.has('visual')){
    url.searchParams.set('visual',acid?'acid':'classic');
    history.replaceState(history.state,'',url);
  }
}
$('#acidToggle').onclick=toggleVisual;
applyVisual();
const waveform=new Uint8Array(128), scope=$('#scope'), trace=scope.getContext('2d');
function best() {
  const m=modes[level];
  const legacy=m.legacyIndex===null ? 0 : store.get('best'+m.legacyIndex,0);
  return Math.max(0,Number(store.get('best.'+m.id,legacy))||0);
}
function configure() {
  const m=modes[level];
  $('#level').textContent=m.name;
  $('#difficultyDescription').textContent=m.description;
  $('#best').textContent=best().toFixed(2);
  $('#prev').disabled=level===0;
  $('#next').disabled=level===modes.length-1;
  document.querySelectorAll('.bars i').forEach((bar,n)=>bar.classList.toggle('active',n<=level));
  store.set('mode',m.id);
}
function changeLevel(delta) {
  level=Math.max(0,Math.min(modes.length-1,level+delta));
  configure();
}
$('#next').onclick=()=>changeLevel(1);
$('#prev').onclick=()=>changeLevel(-1);

function updateSound() {
  soundOn(!muted);
  soundVolume(volume/100);
  $('#sound use').setAttribute('href',muted?'#muted':'#vol');
  $('#sound span').textContent=muted?'SOUND OFF':'SOUND ON';
  $('#sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound');
  $('#volume').value=volume;
  $('#volumeValue').textContent=volume+'%';
  store.set('muted',muted);
  store.set('volume',volume);
}
function transport(on) {
  if(on){unlock();music(level);} else silence();
  playingMusic=on;
  const label=on?'Pause soundtrack':'Play soundtrack';
  $('#previewMusic').setAttribute('aria-label',label);
  $('#previewMusic').title=label;
  $('#previewMusic use').setAttribute('href',on?'#stopmusic':'#play');
  $('#previewMusic span').textContent=on?'PAUSE':'LISTEN';
}
$('#previewMusic').onclick=()=>{
  musicEnabled=!playingMusic;
  if(musicEnabled && muted){muted=false;updateSound();}
  transport(musicEnabled);
};
$('#sound').onclick=()=>{unlock();muted=!muted;updateSound();};
$('#volume').oninput=e=>{volume=Number(e.target.value);if(volume>0)muted=false;updateSound();};
function clearInput(){keys.clear();pointers.clear();acc=0;}
function display(next) {
  state=next;
  clearInput();
  $('#menu').hidden=next!=='menu';
  $('.live').hidden=next!=='play';
  $('.result').hidden=!['over','paused'].includes(next);
  screenEl.classList.toggle('playing',next!=='menu');
  $('#status').textContent={menu:'READY',play:modes[level].name,paused:'PAUSED',over:'RUN COMPLETE'}[next];
  $('.touchHint').hidden=!(next==='play'&&matchMedia('(pointer:coarse)').matches);
}
function start() {
  unlock();
  run=makeRun(level);trail=[];last=0;
  display('play');
  $('#timer').textContent='0.00';
  if(musicEnabled)transport(true);
  document.activeElement?.blur();
}
function showResult(paused,record=false) {
  display(paused?'paused':'over');
  $('#resultMode').textContent=modes[level].name;
  $('#resultTitle').textContent=paused?'PAUSED':'GAME OVER';
  $('#scoreTime').textContent=run.time.toFixed(2)+' s';
  $('#passed').textContent=run.cleared;
  $('#resultText').textContent=record?'New personal best':'Best time  '+best().toFixed(2)+' s';
  $('#again').textContent=paused?'RESUME':'TRY AGAIN';
  $('#easier').hidden=paused||level===0;
  if(level>0)$('#easier').textContent='Try '+modes[level-1].name.toLowerCase()+' mode';
  $('#again').focus({preventScroll:true});
}
function pause(){if(state==='play'){transport(false);showResult(true);}}
function resume(){unlock();display('play');last=0;if(musicEnabled)transport(true);document.activeElement?.blur();}
function gameOver(){
  const record=run.time>best();
  if(record)store.set('best.'+modes[level].id,run.time);
  configure();crash();showResult(false,record);
}
function toMenu(){display('menu');$('#start').focus({preventScroll:true});}
$('#start').onclick=start;
$('#again').onclick=()=>state==='paused'?resume():start();
$('#easier').onclick=()=>{changeLevel(-1);start();};
$('#pause').onclick=pause;
$('#back').onclick=toMenu;
$('#full').onclick=async()=>{
  const shell=$('.shell');
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(shell.requestFullscreen)await shell.requestFullscreen();
    else shell.classList.toggle('expanded');
  }catch{shell.classList.toggle('expanded');}
  fullLabel();
};
function fullLabel(){$('#full').setAttribute('aria-label',document.fullscreenElement||$('.shell').classList.contains('expanded')?'Exit fullscreen':'Enter fullscreen');}
document.addEventListener('fullscreenchange',fullLabel);
const leftKeys=['ArrowLeft','KeyA'],rightKeys=['ArrowRight','KeyD'];
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input'))return;
  const k=e.code;
  if(k==='Escape'&&!e.repeat){
    if(state==='play')pause();else if(state==='paused')resume();else if(state==='over')toMenu();
  }else if(k==='KeyV'&&!e.repeat)toggleVisual();
  else if(k==='KeyM'&&!e.repeat)$('#sound').click();
  else if(leftKeys.includes(k)||rightKeys.includes(k)){
    e.preventDefault();
    if(state==='menu'&&!e.repeat)changeLevel(leftKeys.includes(k)?-1:1);
    if(state==='play')keys.add(k);
  }else if(k==='Space'){
    if(e.target.closest('button')&&!e.target.matches('#again,#start,#prev,#next'))return;
    e.preventDefault();
    if(!e.repeat){if(state==='over'||state==='menu')start();else if(state==='paused')resume();}
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
function setPointer(e){
  const box=screenEl.getBoundingClientRect();
  pointers.set(e.pointerId,e.clientX-box.left<box.width/2?-1:1);
}
screenEl.addEventListener('pointerdown',e=>{
  if(state!=='play'||e.target.closest('button'))return;
  e.preventDefault();setPointer(e);screenEl.setPointerCapture(e.pointerId);
});
screenEl.addEventListener('pointermove',e=>{if(pointers.has(e.pointerId))setPointer(e);});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])screenEl.addEventListener(ev,e=>pointers.delete(e.pointerId));
addEventListener('blur',()=>{clearInput();pause();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    backgroundMusic=playingMusic&&state!=='play';
    pause();
    if(playingMusic)transport(false);
  }else if(backgroundMusic){backgroundMusic=false;transport(true);}
});
function resize(){w=canvas.clientWidth;h=canvas.clientHeight;ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
new ResizeObserver(resize).observe(canvas);
function point(r,a){return [r*Math.cos(a),r*Math.sin(a)]}
function poly(v,color){ctx.beginPath();v.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=color;ctx.fill()}
function ring(r,width,start,n,rotation,color){let pts=[];for(let i=0;i<=n;i++)pts.push(point(r+width,rotation+(start+i)*sector));for(let i=n;i>=0;i--)pts.push(point(r,rotation+(start+i)*sector));poly(pts,color)}
function core(r,rot,hue,menu){poly(Array.from({length:6},(_,i)=>point(r,rot+i*sector)),menu?'#ff6148':'#ffeede');poly(Array.from({length:6},(_,i)=>point(r*.84,rot+i*sector)),'#1c1714');if(menu){poly(Array.from({length:6},(_,i)=>point(r*.65,rot+i*sector)),'hsl('+hue+' 44% 24%)');poly(Array.from({length:6},(_,i)=>point(r*.54,rot+i*sector)),'#251a16')}}
const backColors=[9,14,10,16,11,14];
function rays(radius,rot,hue){for(let n=0;n<6;n++)poly([[0,0],point(radius,rot+n*sector),point(radius,rot+(n+1)*sector)],'hsl('+hue+' 47% '+backColors[n]+'%)')}
function prismCore(radius,rotation,clock){
  // Concentric petals sit inside the hub, clear of the player's collision path.
  const shape=(r,angle,fill)=>poly(Array.from({length:6},(_,i)=>point(r,angle+i*sector)),fill);
  shape(radius,rotation,'#defeff');
  shape(radius*.94,rotation,'#21123e');
  for(let layer=0;layer<4;layer++){
    const r=radius*(.81-layer*.17);
    const angle=rotation+layer*.24+(reduced?0:.17*Math.sin(clock*.8+layer*.8));
    ring(r,radius*.032,0,6,angle,acidColor(clock,layer,layer*.32,70,reduced));
  }
  shape(radius*.12,rotation,'#f4ffff');
}
function hero(){
 const mobile=w<640&&h>w*.85, cx=mobile?w*.69:w*.745, cy=mobile?h*.241:h*.515, scale=mobile?Math.min(w*.52,h*.32):Math.min(w*.273,h*.50);
 const rot=-.23+Math.sin(time*.16)*.065;
 const hue=modes[level].hue,col=(s,l)=>'hsl('+hue+' '+s+'% '+l+'%)';
 if(acid)drawAcidBackdrop(ctx,{w,h,cx,cy,scale,rot,time,reduced,menu:true});
 ctx.save();ctx.translate(cx,cy);
 if(!acid){
   rays(Math.max(w,h)*3,rot,hue);
   for(let i=1;i<17;i++)ring(scale*i*.17,1,0,6,rot,col(38,17));
 }
 const bands=[[.28,.105,0,5],[.54,.135,2,4],[.85,.16,4,5],[1.20,.155,1,4],[1.58,.22,4,4],[2.05,.18,0,5]];
 bands.forEach(([r,th,from,len],i)=>{
   const R=r*scale,T=th*scale;
   const angle=acid?rot+.14*i+(reduced?0:.19*Math.sin(time*.34+i*.8)):rot;
   ctx.save();ctx.translate(0,Math.max(4,scale*.027));
   ring(R,T,from,len,angle,acid?'#2d1549':col(73,24));ctx.restore();
   for(let j=0;j<len;j++){
     const side=from+j;
     const l=[53,58,49,43,55,48][side%6]-(i>3?7:0);
     if(acid){
       const gradient=ctx.createLinearGradient(...point(R,angle+side*sector),...point(R+T,angle+(side+1)*sector));
       gradient.addColorStop(0,acidColor(time,side,r,50,reduced));
       gradient.addColorStop(1,acidColor(time,side+1,r,50,reduced));
       ring(R,T,side,1,angle,gradient);
       ring(R+T*.23,Math.max(1,T*.06),side,1,angle,'#14092d85');
     }else ring(R,T,side,1,angle,col(94,l));
   }
   ring(R+T-1.2,1.2,from,len,angle,acid?'#e1e3ff':col(92,65));
 });
 if(acid)prismCore(scale*.168,rot,time);else core(scale*.168,rot,hue,true);
 const a=-1.34+Math.sin(time*.45)*.07;poly([point(scale*.267,a),point(scale*.193,a-.148),point(scale*.193,a+.148)],acid?'#ffffff':'#d5ff72');
 if(!acid)for(let i=0;i<53;i++){const x=((i*7919)%1021)/1021*w-cx,y=((i*479)%1013)/1013*h-cy;ctx.fillStyle=i%4===0?'#edc1a777':'#db705566';ctx.fillRect(x,y,i%4===0?3:2,i%7===0?4:2)}
 ctx.restore();
}
function arena() {
  const m=modes[level],s=Math.min(w,h)*.48,rot=run.rotation,clock=run.time;
  const hue=m.hue+(reduced?0:9*Math.sin(clock*.32));
  const ink=(sat,l)=>'hsl('+hue+' '+sat+'% '+l+'%)';
  if(acid)drawAcidBackdrop(ctx,{w,h,cx:w/2,cy:h/2,scale:s,rot,time:clock,reduced,menu:false});
  ctx.save();ctx.translate(w/2,h/2);
  if(!acid){
    rays(Math.max(w,h)*2,rot,hue);
    for(let j=0;j<10;j++)ring(s*(.33+j*.19),1,0,6,rot,ink(38,19));
  }
  for(const wall of run.walls){
    const r=Math.max(0,wall.r)*s,thickness=wall.width*s;
    for(let i=0;i<6;i++){
      if(wall.open.includes(i))continue;
      const color=acid?acidColor(clock,i,wall.r,57,reduced):ink(87,[49,55,52,57,50,53][i]);
      ring(r,thickness,i,1,rot,color);
      ring(r,Math.min(2,thickness),i,1,rot,acid?'#fffcff':ink(96,73));
      if(acid)ring(r+thickness-1.4,1.4,i,1,rot,'#19102f');
    }
  }
  const guide=m.id==='practice'&&run.walls.find(wall=>!wall.passed);
  if(guide){
    ctx.strokeStyle=acid?'#edffb5ba':'#c8ff7877';ctx.lineWidth=2;
    for(const i of guide.open){
      ctx.beginPath();ctx.arc(0,0,playerR*s,rot+i*sector+.014,rot+(i+1)*sector-.014);ctx.stroke();
    }
  }
  const coreSize=s*(.126+(reduced?0:.003*Math.cos(clock*7)));
  if(acid)prismCore(coreSize,rot,clock);else core(coreSize,rot,hue,false);
  const a=rot+run.angle;
  if(!reduced && trail.length>1){
    ctx.lineWidth=Math.max(2,s*(acid?.017:.012));ctx.lineCap='round';
    for(let i=1;i<trail.length;i++){
      const p=point(playerR*s,rot+trail[i-1]),q=point(playerR*s,rot+trail[i]);
      if(acid){
        ctx.globalAlpha=.8*i/trail.length;
        ctx.strokeStyle=acidColor(clock,5*i/trail.length,.2,71,false);
      }else ctx.strokeStyle='rgba(211,255,124,'+(.4*i/trail.length)+')';
      ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  const ship=[point(s*(playerR+.032),a),point(s*(playerR-.022),a-.077),point(s*(playerR-.022),a+.077)];
  if(acid){ctx.lineJoin='round';ctx.strokeStyle='#210a36';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...ship[0]);ctx.lineTo(...ship[1]);ctx.lineTo(...ship[2]);ctx.closePath();ctx.stroke();}
  poly(ship,acid?'#ffffff':'#e0ff89');
  ctx.restore();
}
function drawScope(){
  if(!scope.clientWidth)return;
  const width=Math.round(scope.clientWidth*ratio),height=Math.round(scope.clientHeight*ratio);
  if(scope.width!==width||scope.height!==height){scope.width=width;scope.height=height;}
  readWaveform(waveform);
  trace.clearRect(0,0,width,height);trace.beginPath();
  waveform.forEach((sample,i)=>{
    const x=width*i/(waveform.length-1),y=height*(.5+(sample-128)/150);
    if(i===0)trace.moveTo(x,y);else trace.lineTo(x,y);
  });
  trace.strokeStyle=playingMusic&&!muted?'#bbf16d':'#697458';
  trace.lineWidth=1.2*ratio;trace.stroke();
}
function frame(ts){
  const dt=Math.min((ts-(last||ts))/1000,.09);last=ts;
  if(!reduced)time+=dt;
  if(state==='play'){
    const touch=[...pointers.values()];
    const direction=Number(rightKeys.some(k=>keys.has(k))||touch.includes(1))-Number(leftKeys.some(k=>keys.has(k))||touch.includes(-1));
    acc+=dt;
    while(acc>=1/120&&run.alive){advance(run,1/120,direction);acc-=1/120;}
    trail.push(run.angle);const trailLength=acid?14:6;
    if(trail.length>trailLength)trail.splice(0,trail.length-trailLength);
    $('#timer').textContent=run.time.toFixed(2);
    if(!run.alive)gameOver();
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#181512';ctx.fillRect(0,0,w,h);
  if(state==='menu')hero();else arena();
  drawScope();
  requestAnimationFrame(frame);
}
configure();updateSound();resize();requestAnimationFrame(frame);
