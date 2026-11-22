let ctx,master,next=0,step=0,clock,enabled=true;
const melody=[0,7,12,10,7,3,10,7,0,12,15,12,10,7,3,7];
function tone(freq,time,length,type,volume,endFreq){
 const osc=ctx.createOscillator(),env=ctx.createGain();osc.type=type;
 osc.frequency.setValueAtTime(freq,time);if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,time+length);
 env.gain.setValueAtTime(.0001,time);env.gain.exponentialRampToValueAtTime(volume,time+.005);env.gain.exponentialRampToValueAtTime(.0001,time+length);
 osc.connect(env);env.connect(master);osc.start(time);osc.stop(time+length+.012);
}
export function soundOn(on){enabled=on;if(master)master.gain.setTargetAtTime(on?.29:0,ctx.currentTime,.015)}
export function unlock(){try{if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=enabled?.29:0;master.connect(ctx.destination)}if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}}
export function music(level){silence();if(!ctx)return;step=0;next=ctx.currentTime+.03;
 function tick(){while(next<ctx.currentTime+.12){const root=[110,98,82.41,98][Math.floor(step/16)%4];const beat=step%16;
 if(beat%4===0)tone(120,next,.12,'sine',.35,39);
 if(beat%2===0)tone(root/2,next,.14,'sawtooth',.12);
 tone(root*2*2**(melody[beat]/12),next,.07,'square',beat%2?.035:.065);
 if(beat%4===2)tone(6200,next,.035,'triangle',.06,1100);
 step++;next+=.128-level*.009;}}
 tick();clock=setInterval(tick,45);
}
export function silence(){clearInterval(clock)}
export function crash(){silence();if(ctx)tone(142,ctx.currentTime,.25,'sawtooth',.19,30)}
