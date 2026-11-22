import {ScorePlayer} from './renderer.mjs';
class HexagonScore extends AudioWorkletProcessor {
  constructor(options){
    super();
    const {table,acid=false}=options.processorOptions;
    this.player=new ScorePlayer(table,sampleRate,acid);
    this.active=false;this.fade=0;this.fadeStep=1/(.012*sampleRate);
    this.acid=acid;this.nextAcid=acid;
    this.port.onmessage=({data})=>{
      if(typeof data==='object')this.nextAcid=data.acid;
      else this.active=data==='play';
    };
  }
  process(input,outputs){
    const out=outputs[0][0];
    for(let i=0;i<out.length;i++){
      if(this.fade===0&&this.acid!==this.nextAcid){
        this.acid=this.nextAcid;
        this.player.setAcid(this.acid);
      }
      if(!this.active&&this.fade===0){out.fill(0,i);break}
      const audible=this.active&&this.acid===this.nextAcid;
      this.fade=audible?Math.min(1,this.fade+this.fadeStep):Math.max(0,this.fade-this.fadeStep);
      out[i]=this.fade>0?this.player.sample()*this.fade:0;
    }
    return true;
  }
}
registerProcessor('hexagon-sid-score',HexagonScore);
