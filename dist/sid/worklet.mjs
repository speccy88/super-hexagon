import {ScorePlayer} from './renderer.mjs';
class HexagonScore extends AudioWorkletProcessor {
  constructor(options){
    super();
    this.player=new ScorePlayer(options.processorOptions.table,sampleRate);
    this.active=false;this.fade=0;this.fadeStep=1/(.012*sampleRate);
    this.port.onmessage=({data})=>{this.active=data==='play'};
  }
  process(input,outputs){
    const out=outputs[0][0];
    if(!this.active&&this.fade===0){out.fill(0);return true}
    for(let i=0;i<out.length;i++){
      this.fade=this.active?Math.min(1,this.fade+this.fadeStep):Math.max(0,this.fade-this.fadeStep);
      out[i]=this.fade>0?this.player.sample()*this.fade:0;
    }
    return true;
  }
}
registerProcessor('hexagon-sid-score',HexagonScore);
