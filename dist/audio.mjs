// Original score played through the Web-SID / SIDcog DSP. The file fallback is
// the same register score rendered by that engine for browsers without worklets.
let context,master,scoreGain,analyser,node,loading,source;
let acid=false,fallback=false;
const tracks=[
  {title:"Phase Angle",file:"phase-angle.m4a"},
  {title:"Prism Drift",file:"prism-drift.m4a"}
];
export const trackTitles=tracks.map(track=>track.title);
let requested=false,enabled=true,volume=.72,pausedAt=0,startedAt=0;
let tableRequest;
const asset = name => new URL('./sid/assets/'+name,import.meta.url);
function getTable(){
  tableRequest ??= fetch(asset('CombinedWaveforms.bin')).then(async response=>{
    if(!response.ok)throw new Error('Waveform table unavailable');
    return new Uint8Array(await response.arrayBuffer());
  }).catch(error=>{tableRequest=null;throw error});
  return tableRequest;
}
function applyGain(){
  if(master)master.gain.setTargetAtTime(enabled?volume*.85:0,context.currentTime,.014);
}
export function soundOn(value){enabled=Boolean(value);applyGain()}
export function soundVolume(fraction){
  const value=Number(fraction);
  if(Number.isFinite(value))volume=Math.min(1,Math.max(0,value));
  applyGain();
}
export {soundVolume as setVolume};
export function readWaveform(target){
  if(analyser&&enabled&&context.state==='running')analyser.getByteTimeDomainData(target);
  else target.fill(128);
}
// Both arrangements have the same 60-second form. Starting the new buffer at
// the old bar position keeps the change aligned even on the AAC fallback.
function releaseSource(time){
  const previous=source;
  if(!previous)return;
  pausedAt=(pausedAt+time-startedAt)%previous.buffer.duration;
  source=null;
  previous.gain.gain.cancelScheduledValues(time);
  previous.gain.gain.setTargetAtTime(0,time,.003);
  previous.node.onended=()=>{previous.node.disconnect();previous.gain.disconnect()};
  previous.node.stop(time+.024);
}
function loadTrack(index){
  const track=tracks[index];
  if(track.buffer||track.pending)return;
  track.pending=(async()=>{
    const response=await fetch(asset(track.file));
    if(!response.ok)throw new Error('Rendered soundtrack unavailable');
    track.buffer=await context.decodeAudioData(await response.arrayBuffer());
    syncTransport();
  })().catch(()=>{}).finally(()=>{track.pending=null});
}
function syncTransport(){
  if(node){node.port.postMessage(requested?'play':'pause');return}
  if(!fallback)return;
  const index=Number(acid),track=tracks[index];
  const time=context.currentTime;
  if(!track.buffer)loadTrack(index);
  if(!requested){releaseSource(time);return}
  if(!track.buffer||source?.index===index)return;
  releaseSource(time);
  const player=context.createBufferSource(),gain=context.createGain();
  gain.gain.value=0;
  player.buffer=track.buffer;player.loop=true;
  player.connect(gain);gain.connect(scoreGain);
  source={node:player,gain,buffer:track.buffer,index};startedAt=time;
  player.start(time,pausedAt%track.buffer.duration);
  gain.gain.setTargetAtTime(1,time,.006);
}
export function setAcidMusic(value){
  const selected=Boolean(value);
  if(acid===selected)return;
  acid=selected;
  if(node)node.port.postMessage({acid});
  else syncTransport();
}
async function prepare(){
  if(context.audioWorklet){
    try{
      const [table]=await Promise.all([getTable(),context.audioWorklet.addModule(new URL('./sid/worklet.mjs',import.meta.url))]);
      node=new AudioWorkletNode(context,'hexagon-sid-score',{
        numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:{table,acid}
      });
      node.connect(scoreGain);
      syncTransport();
      return;
    }catch{node=null}
  }
  fallback=true;
  syncTransport();

}
export function unlock(){
  try{
    if(!context){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      context=new Audio({latencyHint:'interactive'});
      master=context.createGain();scoreGain=context.createGain();analyser=context.createAnalyser();
      analyser.fftSize=256;
      master.gain.value=enabled?volume*.85:0;
      scoreGain.connect(master);master.connect(analyser);analyser.connect(context.destination);
    }
    if(context.state!=='running')context.resume().catch(()=>{});
    if(!node&&!fallback&&!loading)loading=prepare().catch(()=>{}).finally(()=>{loading=null});
  }catch{}
}
// Calling music again after a collision or a difficulty change continues the bar.
export function music(){unlock();requested=true;syncTransport()}
export function silence(){requested=false;syncTransport()}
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
