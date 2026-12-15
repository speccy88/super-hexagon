// Web-SID register dumps, rendered offline with reSIDfp at the PAL clock.
// Each 32-second clip shares two seconds with the following clip.
export const trackTitles=['Comic Bakery','Commando','Auf Wiedersehen Monty','Cybernoid II','Monty on the Run','International Karate','Last Ninja 2','Delta','Cybernoid','Last Ninja 3']
const count=trackTitles.length, stride=30, overlap=2
const song=document.querySelector('#song'), cache=new Map(), voices=new Map()
let context,master,scoreGain,analyser,enabled=true,volume=.72,requested=false,playing=false
let origin=0,position=0,serial=0,waiting=false
const mod=n=>((n%count)+count)%count
const now=()=>playing?context.currentTime-origin:position
const curve=Float32Array.from({length:129},(_,i)=>Math.sin(i*Math.PI/256))
const out=curve.slice().reverse()
function label(i){
 const name=trackTitles[mod(i)]
 if(song.textContent!=='♫ '+name+'  ⏭︎')song.textContent='♫ '+name+'  ⏭︎'
}
async function decode(i){
 for(const ext of ['flac','m4a']){
  try{
   const r=await fetch(new URL('./sid/mix/'+i+'.'+ext,import.meta.url),{signal:AbortSignal.timeout(15000)})
   if(!r.ok)continue
   const audio=await context.decodeAudioData(await r.arrayBuffer())
   if(audio.duration>=31.99)return audio
  }catch{}
 }
 throw Error('Audio indisponible')
}
function load(i){
 const k=mod(i)
 if(!cache.has(k))cache.set(k,decode(k).catch(e=>{cache.delete(k);throw e}))
 return cache.get(k)
}
function schedule(i,buffer,first){
 if(voices.has(i))return
 const start=origin+i*stride,t=Math.max(start,context.currentTime),offset=t-start
 if(offset>=32)return
 const player=context.createBufferSource(),fade=context.createGain(),gate=context.createGain()
 player.buffer=buffer;player.connect(fade);fade.connect(gate);gate.connect(scoreGain)
 const g=fade.gain
 if(!first&&offset<overlap){
  const part=curve.slice(Math.min(127,Math.floor(offset/overlap*128)))
  g.setValueCurveAtTime(part,t,overlap-offset)
 }
 if(offset<=stride)g.setValueCurveAtTime(out,start+stride,overlap)
 else {g.setValueAtTime(Math.cos((offset-stride)*Math.PI/4),t);g.linearRampToValueAtTime(0,start+32)}
 if(first){gate.gain.setValueAtTime(0,t);gate.gain.linearRampToValueAtTime(1,t+.018)}
 voices.set(i,{player,gate})
 player.onended=()=>{if(voices.get(i)?.player===player)voices.delete(i);player.disconnect();fade.disconnect();gate.disconnect()}
 player.start(t,offset,32-offset)
}
function stop(){
 position=now();playing=false;serial++;waiting=false
 for(const {player,gate} of voices.values()){
  const t=context.currentTime
  gate.gain.cancelScheduledValues(t);gate.gain.setTargetAtTime(0,t,.006);player.stop(t+.04)
 }
 voices.clear()
}
async function pump(){
 if(!requested||!context||waiting)return
 const token=serial,i=Math.floor(now()/stride)
 label(i)
 for(const k of cache.keys())if(![mod(i-1),mod(i),mod(i+1)].includes(k))cache.delete(k)
 waiting=true
 try{
  if(!playing){
   const first=await load(i)
   if(token!==serial)return
   origin=context.currentTime-position;playing=true
   if(i>0&&position-i*stride<overlap&&cache.has(mod(i-1))){
    const prev=await load(i-1)
    if(token!==serial)return
    schedule(i-1,prev,true);schedule(i,first,false)
   }else schedule(i,first,true)
  }
  for(const n of [i,i+1]){
   if(voices.has(n))continue
   const buf=await load(n)
   if(token!==serial)return
   schedule(n,buf,false)
  }
 }catch{
  if(token!==serial)return
  if(!playing||!voices.size){
   stop();position=(i+1)*stride
   song.textContent='Nouvel essai…'
   waiting=true
   const next=serial
   setTimeout(()=>{if(serial===next)waiting=false},1500)
  }
 }finally{if(token===serial)waiting=false}
}
setInterval(pump,350)
export function nextTrack(){
 const i=Math.floor(now()/stride)+1
 stop();position=i*stride;cache.delete(mod(i-1));label(i);music()
}
export function soundOn(v){
 enabled=!!v
 if(master)master.gain.setTargetAtTime(enabled?volume*.85:0,context.currentTime,.012)
}
export function readWaveform(a){
 if(analyser&&enabled)analyser.getByteTimeDomainData(a)
 else a.fill(128)
}
export function unlock(){
 try{
  if(!context){
   const Audio=window.AudioContext||window.webkitAudioContext
   context=new Audio({latencyHint:'interactive'})
   master=context.createGain();scoreGain=context.createGain();analyser=context.createAnalyser()
   analyser.fftSize=256;master.gain.value=enabled?volume*.85:0
   scoreGain.connect(master);master.connect(analyser);analyser.connect(context.destination)
  }
  if(context.state!=='running')context.resume().catch(()=>{})
 }catch{}
}
export function music(){unlock();requested=true;pump()}
export function silence(){requested=false;stop()}
export function crash(){
  if(!context||!master||!enabled||!volume)return;
  const t=context.currentTime;
  scoreGain.gain.cancelScheduledValues(t);
  scoreGain.gain.setTargetAtTime(.62,t,.009);
  scoreGain.gain.setTargetAtTime(1,t+.09,.05);
  const osc=context.createOscillator(),env=context.createGain();
  osc.type='triangle';
  osc.frequency.setValueAtTime(118,t);
  osc.frequency.exponentialRampToValueAtTime(38,t+.13);
  env.gain.setValueAtTime(.001,t);env.gain.linearRampToValueAtTime(.19,t+.006);
  env.gain.exponentialRampToValueAtTime(.0001,t+.19);
  osc.connect(env);env.connect(master);osc.onended=()=>{osc.disconnect();env.disconnect()};
  osc.start(t);osc.stop(t+.2);
}

export function defenseCue(action,combo=1){
  if(!context || !master || !volume || !enabled)return;
  const t=context.currentTime;
  const pitch=action==='bomb'?135:action==='shot'?760:220*2**([0,3,7,10,12,15,19,22][Math.max(0,combo-1)%8]/12);
  const target=action==='bomb'?48:action==='shot'?310:pitch*1.005;
  const duration=action==='bomb'?.16:.105;
  const osc=context.createOscillator(),env=context.createGain();
  osc.type=action==='chain'?'sine':'triangle';osc.frequency.setValueAtTime(pitch,t);
  osc.frequency.exponentialRampToValueAtTime(target,t+duration);
  env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(.12,t+.006);
  env.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(env);env.connect(master);osc.onended=()=>{osc.disconnect();env.disconnect();};
  osc.start(t);osc.stop(t+duration+.01);
}
