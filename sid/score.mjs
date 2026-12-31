// Phase Angle · 128 BPM · 32 bars · three SID voices
// Time values in the score are sixteenth notes; control changes run at 102.4 Hz.
import { SID_CLOCK } from './dsp.mjs';

export const TEMPO = 128;
const TICKS = 12;
const BARS = 32;
export const TICK_RATE = TEMPO * 4 * TICKS / 60;
export const LENGTH = BARS * 16 * TICKS;
export const DURATION = LENGTH / TICK_RATE;

// Each melody event has a position, a MIDI pitch and a sounding duration.
// Two interlocking two-bar phrases recur with changed endings at the cadences.
const phrases = [
  [[0,69,2.6],[3,72,1.3],[5,74,3.4],[10,69,1.3],[12,67,2.8]],
  [[0,65,3.6],[5,67,1.5],[7,69,2.2],[11,64,1.6],[14,62,1.5]],
  [[0,65,2.6],[3,69,1.4],[5,72,4.4],[11,74,1.5],[14,72,1.2]],
  [[0,71,3.5],[6,67,1.5],[9,64,2.6],[13,67,2]],
  [[0,69,2.6],[3,72,1.3],[5,74,4.4],[11,76,1.5],[14,74,1.3]],
  [[0,77,4.2],[6,76,1.5],[8,74,2.5],[12,69,2.4]],
  [[0,72,2.5],[3,74,1.4],[5,77,3.5],[10,76,1.4],[13,72,2.5]],
  [[0,73,4.5],[6,69,1.5],[8,67,2],[11,64,1.6],[14,61,1.4]],
  [[0,77,5.5],[7,74,2],[10,72,1.6],[13,69,2]],
  [[0,67,2.5],[3,70,1.5],[6,74,4],[12,72,2.5]],
  [[0,69,4],[5,72,1.4],[7,77,4.4],[13,76,2]],
  [[0,79,5.3],[7,76,1.5],[10,72,4.5]],
  [[0,77,5],[6,81,1.5],[9,79,2.6],[13,77,2.2]],
  [[0,74,6.2],[8,77,2.5],[12,76,2.5]],
  [[0,72,2.5],[3,74,1.6],[6,77,3],[10,81,1.4],[13,79,2]],
  [[0,76,5],[6,73,2.2],[10,69,2.3],[14,73,1.6]],
  [[2,69,4.9],[10,65,4.2]],
  [[0,67,5.5],[8,62,4.8]],
  [[1,65,5],[9,69,3.7]],
  [[0,64,5.8],[9,67,4]]
];
const forms = [
  0,1,2,3,4,5,6,7, 8,9,10,11,12,13,14,15,
  16,17,18,19,16,17,6,7, 0,1,2,3,12,13,14,15
];
const chords = [
  {bass:38,tones:[62,65,69,76]}, {bass:43,tones:[62,67,70,74]},
  {bass:34,tones:[62,65,69,70]}, {bass:36,tones:[60,64,67,74]},
  {bass:38,tones:[62,65,69,76]}, {bass:31,tones:[62,67,70,77]},
  {bass:41,tones:[60,65,69,76]}, {bass:33,tones:[61,64,67,69]}
];
const ostinato = [
  [[0,0,2.4],[3,0,1],[5,12,1.8],[8,0,2.4],[11,7,1.8],[14,12,1.3]],
  [[0,0,2.4],[3,12,1.4],[6,7,1.6],[8,0,3],[12,12,1.6],[15,7,.8]],
  [[0,0,3.2],[4,12,2],[7,7,.8],[8,0,2.4],[11,7,1.8],[14,12,1.3]],
  [[0,0,2.8],[4,7,1.6],[7,12,1.5],[10,0,2.4],[13,7,1.2],[15,12,.8]],
  [[0,0,6],[8,7,3.4],[13,12,1.8]]
];
const pulse = 0x40, saw = 0x20, tri = 0x10, noise = 0x80;
const noteHz = n => 440 * 2 ** ((n - 69) / 12);
function voice(image,channel,hz,width,shape,ad,sr,gate){
  const base=channel*7, freq=Math.min(65535,Math.round(hz*16777216/SID_CLOCK));
  image[base]=freq; image[base+1]=freq>>8;
  image[base+2]=width; image[base+3]=width>>8;
  image[base+4]=shape|Number(gate); image[base+5]=ad; image[base+6]=sr;
}

function eventAt(events,time){
  for(let i=events.length-1;i>=0;i--)if(time>=events[i][0])return events[i];
  return null;
}

function writeLead(image,bar,step,elapsed){
  const event=eventAt(phrases[forms[bar]],step);
  const airy=bar>=16&&bar<22;
  if(!event){voice(image,0,220,1800,tri,0x25,0x82,false);return}
  const [pos,note,len]=event, age=step-pos;
  const vibrato=Math.sin(age*3.9)*Math.min(.16,Math.max(0,age-1.6)*.06);
  // A little portamento into sustained hook notes, then gradual pulse movement.
  const scoop=len>3?-.52*Math.exp(-age*8):0;
  const width=Math.round(1560+450*Math.sin(elapsed*.021)+120*Math.sin(age*.9));
  voice(image,0,noteHz(note+scoop+vibrato),width,airy?tri:pulse,airy?0x46:0x25,airy?0xb7:0x85,age<len);
}

function writeBass(image,bar,step){
  const chord=chords[bar%8],quiet=bar>=16&&bar<20;
  const [pos,interval,len]=eventAt(ostinato[quiet?4:bar%4],step);
  const age=step-pos,subphrase=bar%8;
  const cutoff=Math.round(47+52*Math.exp(-age*1.8)+(quiet?0:17)+10*Math.sin(bar*.7));
  image[22]=cutoff;image[23]=0x52;image[24]=0x1f;
  const pickup=bar%8===7&&pos===15?-1:0;
  voice(image,1,noteHz(chord.bass+interval+pickup),Math.round(1250+160*Math.sin(step*.34)),subphrase===1||subphrase===5?pulse:saw,0x14,0x83,age<len);
}

function writeRhythm(image,bar,step){
  const beat=Math.floor(step),age=step-beat;
  const quiet=bar>=16&&bar<20;
  const fill=bar%8===7&&beat>=13;
  if(beat===0||(!quiet&&beat===8)||(!quiet&&bar%4===2&&beat===11)){
    const f=43+137*Math.exp(-age*6.3);
    voice(image,2,f,2048,tri,0x04,0x62,age<.88);
  }else if((beat===4||beat===12)&&!quiet || fill){
    // Each snare has a pitched body followed by a band of SID noise.
    const body=age<.17;
    voice(image,2,body?155:1450-640*age,2048,body?tri:noise,0x03,0x42,age<(fill?.47:.8));
  }else if((beat%4===2)&&!quiet){
    voice(image,2,2510,2048,noise,0x02,0x12,age<.18);
  }else if(quiet || beat===1||beat===5||beat===9||beat===13||bar>=8&&beat%2===1){
    const chord=chords[bar%8].tones;
    const which=(Math.floor(beat/2)+bar)%chord.length;
    // The third voice briefly outlines the chord between percussion hits.
    voice(image,2,noteHz(chord[which]-12),1450,tri,0x24,0x43,age<(quiet?.65:.53));
  }else{
    image[18]&=0xfe;
  }
}

// A precomputed row of 25 bytes is the complete register image for one tick.
// The renderer streams these original frames to the unchanged Web-SID DSP.
export function makeScore(){
  const data=new Uint8Array(LENGTH*25),image=new Uint8Array(25);
  for(let tick=0;tick<LENGTH;tick++){
    const bar=Math.floor(tick/(16*TICKS)),step=(tick%(16*TICKS))/TICKS;
    writeLead(image,bar,step,tick);writeBass(image,bar,step);writeRhythm(image,bar,step);
    data.set(image,tick*25);
  }
  return data;
}
