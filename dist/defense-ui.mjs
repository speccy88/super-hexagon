import {fireDefense,switchDeck} from './akka-engine.mjs';
import {defenseCue} from './audio.mjs';

const $=s=>document.querySelector(s);
export const defenseNames=['PRACTICE','EASY','STANDARD','HARD','EXPERT'];
export const defenseDescriptions=['Slow drones and seven pods.','Slow waves and six pods.','Five pods and larger formations.','Four pods and faster attacks.','Four pods and the fastest waves.'];
export function defensePower(run){return run.deck==='lower'?'shot':run.weapon;}
export function defenseStatus(run){
  const lower=run.deck==='lower';
  const shot=defensePower(run)==='shot';
  $('#deckName').textContent=lower?'LOWER DECK':'UPPER DECK';
  $('#breachNote').textContent=run.breached?(lower?'Shoot the intruders':run.breached+' below · switch decks'):run.intermission!==null?'Wave cleared':lower?'Deck clear':run.kills===0?'Bomb the pink drones':run.wave===2?'Shoot gold armor':'';
  $('#podCount').textContent=run.pods+'/'+run.maxPods;
  $('#chainCount').textContent='×'+run.combo;
  $('#shotCount').textContent=lower?'∞':run.ammo;
  $('#bomb').disabled=lower;
  $('#bomb').setAttribute('aria-pressed',String(!shot));
  $('#shot').setAttribute('aria-pressed',String(shot));
  $('#deckSwitch').textContent=lower?'Upper deck':'Lower deck';
  $('#deckSwitch').classList.toggle('breach',!lower&&run.breached>0);
}
export function changeDeck(run){switchDeck(run);defenseStatus(run);}
export function fire(run,weapon){
  if(fireDefense(run,run.aim.x,run.aim.y,weapon)){defenseCue(weapon);run.hudDirty=true;}
  else if(weapon==='shot'&&run.deck==='upper'&&!run.ammo){$('#breachNote').textContent='Bomb drones to earn shots';}
}
export function fieldDimensions(w,h,menu){
  const narrow=w<675&&h>w*.85;
  if(menu)return {cx:w*(narrow?.67:.735),cy:h*(narrow?.22:.5),scale:narrow?Math.min(w*.43,h*.23):Math.min(w*.30,h*.49)};
  return {cx:w/2,cy:h*.47,scale:Math.min(w*.465,h*.37)};
}
export function steerAim(run,dx,dy){
  const x=run.aim.x+dx,y=run.aim.y+dy;
  const limit=Math.max(1,Math.hypot(x,y));
  run.aim={x:x/limit,y:y/limit};
}
