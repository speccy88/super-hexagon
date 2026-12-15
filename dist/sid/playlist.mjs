// Complete Web-SID streams at 50 register frames per second.
export const titles=['Comic Bakery','Commando','Auf Wiedersehen Monty','Cybernoid II','Monty on the Run','International Karate','Last Ninja 2','Delta','Cybernoid','Last Ninja 3','Ocean Loader 2','The Great Giana Sisters','Crazy Comets','Lightforce','Batman: The Movie','IK+','Ghouls ’n Ghosts','Master of Magic','Thrust','Thing on a Spring']
export const seconds=[189.78,212.22,360.56,347.1,355.18,399.9,244.16,255.96,402.44,291,253.96,104.92,276.36,426.22,180.32,372.2,214.36,178.54,251.64,163.2]
export const overlap=2
export function shuffle(last=-1,random=Math.random){
 const ids=titles.map((_,i)=>i)
 for(let j=ids.length-1;j>0;j--){
  const k=Math.floor(random()*(j+1))
  ;[ids[j],ids[k]]=[ids[k],ids[j]]
 }
 if(ids[0]===last){
  const k=1+Math.floor(random()*(ids.length-1))
  ;[ids[0],ids[k]]=[ids[k],ids[0]]
 }
 return ids
}
export function track(id,start,fadeIn=true){
 const end=start+seconds[id],chunks=[]
 for(let j=0;j*30<seconds[id];j++){
  const at=start+j*30
  chunks.push({id,key:id+'-'+String(j).padStart(2,'0'),at,until:Math.min(at+30,end),start,end,fadeIn})
 }
 return {id,start,end,chunks}
}
