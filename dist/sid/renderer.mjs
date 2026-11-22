import {SIDcog,INTERNAL_RATE} from './dsp.mjs';
import {LENGTH,TICK_RATE,makeScore} from './score.mjs';

import {makeAcidScore} from './acid-score.mjs';

export class ScorePlayer {
  constructor(table,rate,acid=false){
    this.chip=new SIDcog(table);
    this.rate=rate;
    this.scores=[makeScore(),makeAcidScore()];
    this.frames=this.scores[Number(acid)];
    this.sourcePhase=0;this.tickPhase=0;this.row=0;
    this.left=0;this.right=0;this.dc=0;this.input=0;this.tone=0;
    this.dcCoeff=Math.exp(-2*Math.PI*18/rate);
    this.toneCoeff=1-Math.exp(-2*Math.PI*6600/rate);
    this.chip.load(this.frames,0);
  }
  setAcid(acid){
    this.frames=this.scores[Number(acid)];
    this.chip.load(this.frames,this.row*25);
  }
  sample(){
    this.sourcePhase+=INTERNAL_RATE/this.rate;
    while(this.sourcePhase>=1){
      this.sourcePhase--;
      this.tickPhase+=TICK_RATE/INTERNAL_RATE;
      if(this.tickPhase>=1){
        this.tickPhase--;
        this.row=(this.row+1)%LENGTH;
        this.chip.load(this.frames,this.row*25);
      }
      this.left=this.right;
      this.right=this.chip.sample();
    }
    const x=this.left+(this.right-this.left)*this.sourcePhase;
    this.dc=x-this.input+this.dcCoeff*this.dc;this.input=x;
    this.tone+=this.toneCoeff*(this.dc-this.tone);
    return this.tone*1.42;
  }
}
