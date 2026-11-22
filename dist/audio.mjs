// Original score played through the Web-SID / SIDcog DSP. The file fallback is
// the same register score rendered by that engine for browsers without worklets.
let context,master,scoreGain,analyser,node,loading,rendered,source;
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
function syncTransport(){
  if(node){node.port.postMessage(requested?'play':'pause');return}
  if(!rendered)return;
  if(requested&&!source){
    source=context.createBufferSource();
    source.buffer=rendered;source.loop=true;source.connect(scoreGain);
    startedAt=context.currentTime;
    source.start(0,pausedAt);
    scoreGain.gain.setTargetAtTime(1,startedAt,.006);
  }else if(!requested&&source){
    const time=context.currentTime;
    pausedAt=(pausedAt+time-startedAt)%rendered.duration;
    scoreGain.gain.setTargetAtTime(0,time,.003);
    const stopped=source;source=null;stopped.onended=()=>stopped.disconnect();
    stopped.stop(time+.014);
  }
}
async function prepare(){
  if(context.audioWorklet){
    try{
      const [table]=await Promise.all([getTable(),context.audioWorklet.addModule(new URL('./sid/worklet.mjs',import.meta.url))]);
      node=new AudioWorkletNode(context,'hexagon-sid-score',{
        numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:{table}
      });
      node.connect(scoreGain);
      syncTransport();
      return;
    }catch{node=null}
  }
  const response=await fetch(asset('phase-angle.m4a'));
  if(!response.ok)throw new Error('Rendered soundtrack unavailable');
  rendered=await context.decodeAudioData(await response.arrayBuffer());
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
    if(!node&&!rendered&&!loading)loading=prepare().catch(()=>{}).finally(()=>{loading=null});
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
