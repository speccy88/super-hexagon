// Positions are measured from the turret in units of the playable radius.
const TWO_PI = Math.PI * 2;
const difficulties = [
  {speed: .043, interval: 4.5, pods: 7, group: 3, lowerSpeed: .105, aimRadius: .121},
  {speed: .057, interval: 3.9, pods: 6, group: 3, lowerSpeed: .135, aimRadius: .108},
  {speed: .074, interval: 3.35, pods: 5, group: 4, lowerSpeed: .164, aimRadius: .095},
  {speed: .091, interval: 2.8, pods: 4, group: 4, lowerSpeed: .195, aimRadius: .091},
  {speed: .112, interval: 2.45, pods: 4, group: 5, lowerSpeed: .226, aimRadius: .088}
];

function positionEnemy(enemy) {
  enemy.x = Math.cos(enemy.angle) * enemy.radius;
  enemy.y = Math.sin(enemy.angle) * enemy.radius;
}

function deployGroup(run) {
  const difficulty = difficulties[run.level];
  const first = run.nextId === 1;
  const angle = first ? -.72 : run.lastAngle + 1.4 + run.rng() * 3.25;
  const count = difficulty.group + Math.min(3, Math.floor(run.wave / 4));
  const armoredGroup = run.wave >= 2 && run.groupsLeft % (run.wave < 4 ? 2 : 1) === 0;
  const drift = (run.rng()-.5)*.135;
  for (let i=0; i<count; i++) {
    const kind = armoredGroup && i===count-1 ? 'armor' : 'drone';
    const enemy = {
      id: run.nextId++, kind, deck: 'upper', carrying: false,
      angle: angle + (i-(count-1)/2)*.145, radius: .81 + .07*(i%2) + run.rng()*.025,
      drift, speed: 1 + .04*(i%3), x: 0, y: 0, dead: false
    };
    positionEnemy(enemy);
    run.enemies.push(enemy);
  }
  run.lastAngle = angle % TWO_PI;
  run.groupsLeft--;
  run.spawnIn = Math.max(1.4, difficulty.interval / (1+.045*(run.wave-1)));
}

function beginWave(run) {
  run.wave++;
  run.groupsLeft = Math.min(9, 2 + Math.floor((run.wave-1)/2) + Number(run.level>=3));
  run.intermission = null;
  deployGroup(run);
}

export function makeDefense(level=1, rng=Math.random) {
  level = Number.isInteger(level) ? Math.max(0,Math.min(difficulties.length-1,level)) : 1;
  const pods = difficulties[level].pods;
  const run = {
    level, rng, time: 0, alive: true, score: 0, combo: 0, maxCombo: 0, ammo: 0,
    pods, maxPods: pods, wave: 0, kills: 0, deck: 'upper', enemies: [], blasts: [], beams: [],
    aim: {x: .64, y: -.54}, breached: 0, nextId: 1, chainId: 0,
    lastAngle: 0, groupsLeft: 0, spawnIn: 0, intermission: null,
    bombReady: 0, shotReady: 0
  };
  beginWave(run);
  return run;
}

function shockwave(run, x, y, chain, chainId) {
  run.blasts.push({x, y, deck: 'upper', r: 0, maxR: chain ? .27 : .19, chain, chainId});
}

function destroy(run, enemy, source, chainId) {
  enemy.dead = true;
  run.kills++;
  if (enemy.deck==='lower') {
    run.score += enemy.carrying ? 120 : 60;
    return;
  }
  if (source==='wave') run.ammo++;
  // An older explosion can finish after the player has started a fresh combo.
  // Credit its ammunition, but keep the new chain's multiplier independent.
  if (chainId === run.chainId) {
    run.combo++;
    run.maxCombo = Math.max(run.maxCombo,run.combo);
    run.score += 20 * Math.min(run.combo,50);
  } else {
    run.score += 20;
  }
  shockwave(run,enemy.x,enemy.y,true,chainId);
}

export function fireDefense(run, x, y, weapon) {
  if (!run.alive || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (Math.hypot(x,y)>1.06) return false;
  if (weapon==='bomb') {
    if (run.deck!=='upper' || run.time<run.bombReady) return false;
    run.chainId++;
    run.combo=0;
    run.bombReady=run.time+.3;
    run.aim={x,y};
    shockwave(run,x,y,false,run.chainId);
    return true;
  }
  if (weapon!=='shot' || run.time<run.shotReady || (run.deck==='upper' && run.ammo===0)) return false;
  run.shotReady=run.time+.115;
  if (run.deck==='upper') run.ammo--;
  run.aim={x,y};
  let target=null, closest=difficulties[run.level].aimRadius;
  for (const enemy of run.enemies) {
    if (enemy.dead || enemy.deck!==run.deck) continue;
    const distance=Math.hypot(enemy.x-x,enemy.y-y);
    if (distance<=closest) {closest=distance;target=enemy;}
  }
  run.beams.push({
    x:target?.x??x, y:target?.y??y, deck:run.deck, life:.16, maxLife:.16, hit:Boolean(target)
  });
  if (target) {
    destroy(run,target,'shot',run.chainId);
    run.enemies=run.enemies.filter(enemy=>!enemy.dead);
    if (target.deck==='lower') run.breached--;
  }
  return true;
}

export function switchDeck(run) {
  if (!run.alive) return false;
  run.deck=run.deck==='upper' ? 'lower' : 'upper';
  return true;
}

function moveEnemies(run, dt) {
  const difficulty=difficulties[run.level];
  const progress=1+Math.min(.9,(run.wave-1)*.055);
  let carried=run.enemies.reduce((count,enemy)=>count+Number(enemy.carrying && !enemy.dead),0);
  for (const enemy of run.enemies) {
    if (enemy.deck==='upper') {
      enemy.radius-=dt*difficulty.speed*progress*enemy.speed;
      enemy.angle+=enemy.drift*dt;
      if (enemy.radius<=.115) {
        enemy.deck='lower';
        enemy.radius=.79;
        run.breached++;
      }
    } else if (!enemy.carrying) {
      enemy.radius=Math.max(.145,enemy.radius-dt*difficulty.lowerSpeed*progress);
      enemy.angle-=dt*.055;
      if (enemy.radius<=.145 && carried<run.pods) {
        enemy.carrying=true;
        carried++;
      }
    } else {
      enemy.radius+=dt*difficulty.lowerSpeed*progress;
      if (enemy.radius>=.97) {
        enemy.dead=true;
        run.breached--;
        run.pods--;
        carried--;
        if (run.pods===0) {run.alive=false;break;}
      }
    }
    positionEnemy(enemy);
  }
}

function processBlasts(run, dt) {
  const active=run.blasts.length;
  for (let i=0; i<active; i++) {
    const blast=run.blasts[i], prev=blast.r;
    blast.r=Math.min(blast.maxR,prev+dt*.64);
    for (const enemy of run.enemies) {
      if (enemy.dead || enemy.deck!=='upper' || enemy.kind==='armor') continue;
      const distance=Math.hypot(enemy.x-blast.x,enemy.y-blast.y);
      if (distance>=prev-.032 && distance<=blast.r+.032) destroy(run,enemy,'wave',blast.chainId);
    }
  }
  run.blasts=run.blasts.filter(blast=>blast.r<blast.maxR);
}

function tick(run, dt) {
  run.time+=dt;
  moveEnemies(run,dt);
  if (run.alive) processBlasts(run,dt);
  run.enemies=run.enemies.filter(enemy=>!enemy.dead);
  for (const beam of run.beams) beam.life-=dt;
  run.beams=run.beams.filter(beam=>beam.life>0);
  if (!run.alive) return;
  if (run.groupsLeft>0) {
    run.spawnIn-=dt;
    if (run.spawnIn<=0) deployGroup(run);
  } else if (!run.enemies.length && !run.blasts.length) {
    run.intermission=(run.intermission??1.2)-dt;
    if (run.intermission<=0) beginWave(run);
  }
}

export function stepDefense(run,dt) {
  if (!run.alive || !(dt>0) || !Number.isFinite(dt)) return;
  // Subdivide long frames so an expanding shockwave cannot skip a nearby target.
  const steps=Math.ceil(dt*60);
  for (let i=0; i<steps && run.alive; i++) tick(run,dt/steps);
}
