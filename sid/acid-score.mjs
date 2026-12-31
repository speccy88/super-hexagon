// Prism Drift — E Phrygian dominant, 128 BPM, three SID voices.
// Sixteenth-note positions can be fractional in the triplet bridge.
import { SID_CLOCK } from './dsp.mjs';
import { LENGTH } from './score.mjs';
const BAR = 192, stepTicks = 12;
const tri=16,saw=32,pulse=64,noise=128;
const palette=[0,1,4,5,7,8,10];
const rootAt=bar=>[40,41,40,38,40,45,41,35][bar%8];
const toNote=d=>64+12*Math.floor(d/7)+palette[(d%7+7)%7];
const hz=n=>440*2**((n-69)/12);
function voice(r,index,note,width,wave,ad,sr,gate){
  const k=index*7, freq=Math.min(65535,Math.round(hz(note)*16777216/SID_CLOCK));
  r[k]=freq;r[k+1]=freq>>8;r[k+2]=width;r[k+3]=width>>8;
  r[k+4]=wave|Number(gate);r[k+5]=ad;r[k+6]=sr;
}
// Scale degrees form a rising hook, its answer, a high-register expansion,
// and a sparse triplet bridge before the closing variation.
const melodies=[
  [[0,0,1.6],[2,1,.7],[3,2,2.4],[6,4,1.8],[9,3,1.1],[11,2,2.2],[14,1,1]],
  [[0,0,2.3],[3,1,.8],[4,3,2.5],[8,5,1.5],[11,4,1.1],[13,2,2]],
  [[0,0,1.6],[2,1,.7],[3,2,2.4],[6,7,2],[9,6,1.7],[12,4,2.8]],
  [[0,3,2.5],[4,2,1.6],[7,1,2],[10,0,1],[12,-1,3.5]],
  [[0,7,3.1],[4,8,1.5],[7,9,2.3],[10,11,1.5],[13,10,2]],
  [[0,9,2],[3,8,1.4],[6,7,3.8],[11,5,1.6],[14,6,1.5]],
  [[0,7,2.3],[3,4,1.4],[6,5,2.3],[9,7,2.7],[13,8,2.2]],
  [[0,9,3],[4,8,2.2],[8,7,1.5],[11,4,1.6],[14,2,1.5]],
  [[0,0,4.8],[16/3,1,2],[8,4,4.4],[40/3,3,1.7]],
  [[0,2,3.8],[16/3,1,2.2],[32/3,-1,3.5]],
  [[0,4,3.8],[16/3,5,1.7],[8,7,3.9],[40/3,8,1.6]],
  [[0,9,4.5],[8,7,2.7],[12,2,2.3]]
];
const form=[0,1,2,3,0,1,6,3, 4,5,6,7,4,5,6,7, 8,9,10,11,8,9,6,7, 0,1,4,5,2,6,7,3];
const bassGrooves=[
 [[0,0,2.55],[3,0,.73],[4,12,1.95],[6,7,1.55],[8,0,1.65],[10,0,.7],[11,12,2.6],[14,7,1.3]],
 [[0,0,2.7],[3,7,2.7],[6,12,1.55],[8,0,1.1],[10,7,2.65],[13,0,1.5],[15,12,.8]],
 [[0,0,5.4],[6,7,2.65],[9,12,3.7],[13,7,2.5]]
];
function lastIndex(events,t){
  for(let i=events.length-1;i>=0;i--)if(events[i][0]<=t)return i;
  return -1;
}
function melody(bar,t){
  const events=melodies[form[(bar+32)%32]],i=lastIndex(events,t);
  if(i<0)return null;
  const [start,degree,length]=events[i];
  return {age:t-start,degree,length};
}
function lead(r,bar,t,position){
  const event=melody(bar,t);
  if(!event){voice(r,0,64,1800,tri,0x23,0x95,false);return}
  const {age,degree,length}=event;
  const bridge=bar>=16&&bar<22;
  const vibrato=Math.sin(age*3.9+position*.14)*Math.min(age/2,.65)*.23;
  const bends=length>2?-.82*Math.exp(-age*4.5):0;
  const pw=Math.round(2010+650*Math.sin(position*.052)+440*Math.sin(position*.46+.8));
  const wave=bridge?tri:pulse;
  voice(r,0,toNote(degree)+vibrato+bends,pw,wave,bridge?0x45:0x24,bridge?0xb7:0x86,age<length);
}
function bass(r,bar,t,position){
  const bridge=bar>=16&&bar<22,pattern=bassGrooves[bridge?2:bar%2];
  const i=lastIndex(pattern,t),[start,interval,length]=pattern[i],age=t-start;
  const portamento=i>0&&(i+bar)%3===1;
  const glide=portamento?(pattern[i-1][1]-interval)*Math.exp(-age*3.6):0;
  const accent=i%3===0;
  const filterSweep=(1+Math.sin(position*Math.PI/32-.75))*.5;
  const cutoff=160+360*filterSweep+Math.exp(-age*(bridge?.9:2.4))*(accent?580:340);
  r[22]=Math.min(1350,Math.round(cutoff))>>3;
  r[23]=(Math.round(6+4*filterSweep)<<4)|2;
  r[24]=0x1f;
  voice(r,1,rootAt(bar)+interval+glide,1340,saw,0x04,accent?0xc3:0x72,age<length);
}
function percussionOrEcho(r,bar,t,position){
  const beat=Math.floor(t),age=t-beat,bridge=bar>=16&&bar<22;
  const kick=beat===0||beat===8||(!bridge&&bar%4===2&&beat===6);
  const snare=beat===12||!bridge&&beat===4;
  if(kick&&age<.87){
    voice(r,2,30+23*Math.exp(-age*6),2048,tri,0x04,0x62,age<.81);return;
  }
  if(snare&&age<.73){
    const attack=age<.18;
    voice(r,2,attack?56:84-age*9,2048,attack?tri:noise,0x03,0x52,age<.62);return;
  }
  // Echo is performed by the third oscillator itself. It repeats the lead
  // three sixteenths later, moves into a fifth in the bridge and is slightly
  // detuned against the dry phrase. The last section repeats a twelfth below.
  const delayed=t-(bridge?8/3:3);
  const e=melody(bar+(delayed<0?-1:0),delayed<0?16+delayed:delayed);
  if(e&&e.age<Math.min(1.65,e.length*.81)){
    const harmony=bridge?7:(bar>=24?-12:0);
    const cents=.095+.075*Math.sin(position*.14);
    const pw=Math.round(1250+300*Math.sin(position*.12));
    voice(r,2,toNote(e.degree)+harmony+cents,pw,tri,0x24,0x54,e.age<Math.min(1.48,e.length*.73));
  }else if(!bridge&&((beat+bar)%3===2)&&age<.26){
    voice(r,2,93,2048,noise,0x02,0x12,age<.17);
  }else r[18]&=0xfe;
}
export function makeAcidScore(){
  const frames=new Uint8Array(LENGTH*25), r=new Uint8Array(25);
  for(let i=0;i<LENGTH;i++){
    const bar=Math.floor(i/BAR),t=(i%BAR)/stepTicks,pos=i/stepTicks;
    lead(r,bar,t,pos);bass(r,bar,t,pos);percussionOrEcho(r,bar,t,pos);
    frames.set(r,i*25);
  }
  return frames;
}
