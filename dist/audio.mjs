import {titles,seconds,shuffle,track,overlap} from './sid/playlist.mjs'
export {titles as trackTitles}
const song=document.querySelector('#song'),cache=new Map(),voices=new Map()
let context,master,scoreGain,analyser,enabled=true,volume=.72,requested=false,playing=false
let position=0,origin=0,queue=shuffle(),previous,current=track(queue.shift(),0,false)
let next=track(queue.shift(),current.end-overlap)
const now=()=>playing?context.currentTime-origin:position
function advance(manual){
 previous=manual?null:current
 current=manual?track(next.id,0,false):next
 if(!queue.length)queue=shuffle(current.id)
 next=track(queue.shift(),current.end-overlap)
}
function clock(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function label(t){
 const text='♫ '+titles[current.id]+'　'+clock(Math.max(0,t-current.start))+' / '+clock(seconds[current.id])+'  ⏭︎'
 if(song.textContent!==text)song.textContent=text
}
label(0)
let worker,compat=false
const jobs=new Map()
function synthesize(chunk){
 if(!worker){
  worker=new Worker(new URL('./sid/compat.mjs',import.meta.url),{type:'module'})
  worker.onmessage=({data})=>{
   const job=jobs.get(data.key)
   if(!job)return
   jobs.delete(data.key)
   if(!data.samples)return job.reject(Error('SID'))
   const b=context.createBuffer(1,data.samples.length,context.sampleRate)
   b.copyToChannel(data.samples,0);job.resolve(b)
  }
  worker.onerror=()=>{for(const job of jobs.values())job.reject(Error('SID'));jobs.clear();worker.terminate();worker=null}
 }
 const {key,id,at,start,until}=chunk,rate=context.sampleRate
 if(!jobs.has(key)){
  const job={}
  job.promise=new Promise((resolve,reject)=>Object.assign(job,{resolve,reject}))
  jobs.set(key,job)
  worker.postMessage({key,id,rate,start:Math.round((at-start)*rate),length:Math.round((until-at)*rate)})
 }
 return jobs.get(key).promise
}
function load(chunk){
 const key=chunk.key
 if(cache.has(key))return
 const ctrl=new AbortController(),entry={ctrl}
 cache.set(key,entry)
 const timeout=setTimeout(()=>ctrl.abort(),25000)
 const request=compat?synthesize(chunk):fetch(new URL('./sid/full/'+key+'.ogg',import.meta.url),{signal:ctrl.signal})
 .then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
 .then(data=>context.decodeAudioData(data))
 .then(buffer=>{
  if(Math.abs(buffer.duration-(chunk.until-chunk.at))>.002)throw Error('Durée incorrecte')
  return buffer
 }).catch(e=>{if(ctrl.signal.aborted)throw e;compat=true;return synthesize(chunk)})
 request.then(buffer=>{
  entry.buffer=buffer
  if(cache.get(key)===entry)pump()
 }).catch(()=>{entry.failed=true}).finally(()=>clearTimeout(timeout))
}
function envelope(chunk,t){
 const left=chunk.end-t,elapsed=t-chunk.start
 if(left<overlap)return Math.sin(Math.max(0,left)*Math.PI/(2*overlap))
 if(chunk.fadeIn&&elapsed<overlap)return Math.sin(Math.max(0,elapsed)*Math.PI/(2*overlap))
 return 1
}
function schedule(chunk,buffer){
 const start=Math.max(chunk.at,context.currentTime-origin),length=chunk.until-start
 if(length<.0001)return
 const player=context.createBufferSource(),fade=context.createGain(),gate=context.createGain()
 player.buffer=buffer;player.connect(fade);fade.connect(gate);gate.connect(scoreGain)
 const gain=fade.gain
 gain.setValueAtTime(envelope(chunk,start),origin+start)
 // Contiguous audio within each song. Automate gain only at song boundaries.
 for(const edge of [chunk.fadeIn?chunk.start:-Infinity,chunk.end-overlap]){
  const a=Math.max(edge,start),b=Math.min(edge+overlap,chunk.until)
  if(b<=a)continue
  gain.setValueAtTime(envelope(chunk,a),origin+a)
  for(let j=1;j<=64;j++){
   const t=a+(b-a)*j/64
   gain.linearRampToValueAtTime(envelope(chunk,t),origin+t)
  }
 }
 if(start===position){gate.gain.setValueAtTime(0,origin+start);gate.gain.linearRampToValueAtTime(1,origin+start+.012)}
 voices.set(chunk.key,{player,gate})
 player.onended=()=>{if(voices.get(chunk.key)?.player===player)voices.delete(chunk.key);player.disconnect();fade.disconnect();gate.disconnect()}
 player.start(origin+start,start-chunk.at,length)
}
function stop(){
 if(playing)position=Math.max(position,now())
 playing=false
 for(const {player,gate} of voices.values()){
  const t=context.currentTime
  gate.gain.cancelScheduledValues(t);gate.gain.setTargetAtTime(0,t,.004);player.stop(t+.024)
 }
 voices.clear()
}
function pump(){
 if(!requested||!context)return
 let t=Math.max(position,now())
 if(t>=next.start)advance(false)
 if(previous&&t>=previous.end)previous=null
 const near=[previous,current,next].filter(Boolean).flatMap(s=>s.chunks).filter(c=>c.until>t&&c.at<=t+14)
 for(const [key,entry] of cache)if(!near.some(c=>c.key===key)){entry.ctrl.abort();cache.delete(key)}
 for(const chunk of near)load(chunk)
 label(t)
 const missing=near.find(c=>c.at<=t&&!cache.get(c.key)?.buffer)
 if(missing){
  if(playing){stop();position=missing.at}
  const item=cache.get(missing.key)
  if(item.failed){
   song.textContent='Nouvel essai…  ⏭︎'
   if(!item.retry)item.retry=setTimeout(()=>{if(cache.get(missing.key)===item)cache.delete(missing.key)},2000)
  }
  return
 }
 if(!playing){origin=context.currentTime+.04-position;playing=true}
 for(const chunk of near){
  const buffer=cache.get(chunk.key)?.buffer
  if(buffer&&!voices.has(chunk.key))schedule(chunk,buffer)
 }
}
setInterval(pump,160)
export function nextTrack(){
 stop();advance(true);position=0;label(0);music()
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
