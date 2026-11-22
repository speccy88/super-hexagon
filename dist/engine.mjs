export const TAU = Math.PI * 2, sector = TAU / 6;
export const modes = [
  {name:'HEXAGON',speed:.42,turn:.38,interval:1.23,hue:5},
  {name:'HEXAGONER',speed:.55,turn:.67,interval:1.02,hue:283},
  {name:'HEXAGONEST',speed:.69,turn:1.03,interval:.96,hue:196}
];
export const wrap = angle => ((angle % TAU) + TAU) % TAU;
export const playerR = .205;
export function makeRun(level){
  return {level,angle:-sector/2,rotation:-Math.PI/2,time:0,spawn:0,group:0,step:0,gap:0,sign:1,walls:[],alive:true};
}
// Radial distances are measured on the hexagon's circumradius.
export function advance(run,dt,direction,random=Math.random){
  const m=modes[run.level];
  run.time+=dt;
  run.angle=wrap(run.angle+direction*(5.3+run.level*.45)*dt);
  run.rotation+=dt*m.turn*(Math.floor(run.time/16)%2===0?1:-1);
  const pace=1+Math.min(run.time/140,.42);
  run.spawn-=dt;
  if(run.spawn<=0){
    if(run.step===0){ run.group=Math.floor(random()*4);run.sign=random()<.5?-1:1; }
    let jump=run.group===1?(run.step%2===0?1:-1):run.group===2?2:1;
    run.gap=(run.gap+run.sign*jump+6)%6;
    const open=[run.gap];
    if(run.group===0 || run.step===0) open.push((run.gap+1)%6);
    if(run.group===3) open.push((run.gap+3)%6);
    run.walls.push({r:1.56,width:run.group===2?.105:.073,open});
    run.step=(run.step+1)%4;run.spawn+=m.interval/pace;
  }
  // Check the nose and both rear corners of the rendered triangle.
  for(const wall of run.walls){
    wall.r-=m.speed*pace*dt;
    for(const [offset,rad] of [[0,playerR+.032],[-.077,playerR-.022],[.077,playerR-.022],[0,playerR]]){
      const angle=wrap(run.angle+offset), lane=Math.min(5,Math.floor(angle/sector));
      const edgeRadius=rad*Math.cos(angle-(lane+.5)*sector)/Math.cos(sector/2);
      if(!wall.open.includes(lane)&&edgeRadius>=wall.r&&edgeRadius<=wall.r+wall.width)run.alive=false;
    }
  }
  run.walls=run.walls.filter(w=>w.r+w.width>.11);
}
