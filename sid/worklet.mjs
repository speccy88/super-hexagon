import {ScorePlayer} from './renderer.mjs';
class HexagonScore extends AudioWorkletProcessor {
  constructor(options){
    super();
    const {table,frames}=options.processorOptions;
    this.player=new ScorePlayer(table,sampleRate,frames);
    this.active=false;this.fade=0;this.fadeStep=1/(.012*sampleRate);
    this.port.onmessage=({data})=>{this.active=data==='play'};
  }
  process(input,outputs){
    const out=outputs[0][0];
    for(let i=0;i<out.length;i++){
      if(!this.active&&this.fade===0){out.fill(0,i);break}
      const audible=this.active;
      this.fade=audible?Math.min(1,this.fade+this.fadeStep):Math.max(0,this.fade-this.fadeStep);
      out[i]=this.fade>0?this.player.sample()*this.fade:0;
    }
    return true;
  }
}
registerProcessor('hexagon-sid-score',HexagonScore);
