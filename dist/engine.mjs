export const TAU = Math.PI * 2;
export const sector = TAU / 6;
export const wrap = angle => ((angle % TAU) + TAU) % TAU;
export const playerR = .205;

export const modes = [
  {
    id: 'practice', name: 'PRACTICE', rank: 1, legacyIndex: null, hue: 155,
    description: 'Three open lanes. Constant speed.',
    speed: .26, turn: .10, interval: 1.90, steering: 4.35, ramp: 0
  },
  {
    id: 'easy', name: 'EASY', rank: 2, legacyIndex: null, hue: 14,
    description: 'Wide gaps and slow rotation.',
    speed: .33, turn: .20, interval: 1.56, steering: 4.65, ramp: .15
  },
  {
    id: 'hexagon', name: 'HEXAGON', rank: 3, legacyIndex: 0, hue: 5,
    description: 'Narrow gaps and reversing rotation.',
    speed: .42, turn: .38, interval: 1.23, steering: 5.3, ramp: .42
  },
  {
    id: 'hexagoner', name: 'HEXAGONER', rank: 4, legacyIndex: 1, hue: 283,
    description: 'Faster walls and tighter turns.',
    speed: .55, turn: .67, interval: 1.02, steering: 5.75, ramp: .42
  },
  {
    id: 'hexagonest', name: 'HEXAGONEST', rank: 5, legacyIndex: 2, hue: 196,
    description: 'Fastest walls and rotation.',
    speed: .69, turn: 1.03, interval: .96, steering: 6.2, ramp: .42
  }
];

export function makeRun(level) {
  return {
    level, angle: wrap(-sector / 2), rotation: -Math.PI / 2,
    time: 0, spawn: 0, group: 0, step: 0, gap: 5, sign: 1,
    chain:0, peak:0, gems:0, lastGem:-5, spawned: 0, cleared: 0, walls: [], alive: true
  };
}

const lane = n => (n + 6) % 6;
const routes=[
 [0,1,1,0,-1,-1,0,1,1,-1],
 [0,1,1,1,1,1,1,0,-1,-1,-1,-1],
 [0,1,-1,1,-1,1,1,-1,1,-1,1,-1,-1,1],
 [0,1,2,0,-1,-2,0,1,2,1,0,-2,-1,1,2,0],
 [0,1,1,-1,-1,-1,2,0,-2,1,1,-1,2,0,-1,-1,1,1],
 [0,1,2,-1,0,-2,-1,2,0,1,1,-2,1,-1,-1,2,1,0,-2,1]
];
export function mission(index,seed){
 const daily=index===6;
 const run=makeRun([1,1,2,2,3,4,2][index]);
 run.route=daily?Array.from({length:18},(_,i)=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return i===0?0:[1,1,-1,-1,2,-2,0][seed%7]
 }):routes[index];
 run.index=index;run.charge=0;run.breakTime=-1;
 return run;
}
function spawnWall(run, random) {
  if(run.route){
    const i=run.spawned++,n=run.index;
    run.gap=lane(run.gap+run.route[i]);
    const open=[run.gap];
    if(n<2||i%4===0)open.push(lane(run.gap+1));
    if(n===0||n===3)open.push(lane(run.gap+(n===0?-1:3)));
    run.walls.push({r:1.56,width:.078,open,target:(run.gap+.5)*sector,passed:false});
    return;
  }
  const mode = modes[run.level];
  const practice = mode.id === 'practice';
  const easy = mode.id === 'easy';
  if (run.step === 0) {
    run.group = Math.floor(random() * 4);
    run.sign = random() < .5 ? -1 : 1;
  }

  // Beginner gates move by at most one lane. The first gate surrounds the cursor.
  if (run.spawned > 0 || (!practice && !easy)) {
    let shift = 1;
    if (!practice && run.group === 1 && run.step % 2 === 1) shift = -1;
    if (!practice && !easy && run.group === 2) shift = 2;
    run.gap = lane(run.gap + run.sign * shift);
  }
  const open = [run.gap];
  if (practice || easy || run.group === 0 || run.step === 0) open.push(lane(run.gap + 1));
  if (practice || (easy && run.step === 0)) open.push(lane(run.gap - 1));
  if (!practice && !easy && run.group === 3) open.push(lane(run.gap + 3));
  const width = !practice && !easy && run.group === 2 ? .105 : .073;
  run.walls.push({r: 1.56, width, open, target:(run.gap+.5)*sector, passed: false});
  run.step = (run.step + 1) % 4;
  run.spawned++;
}

const toPoint = (angle, radius) => ({x: Math.cos(angle) * radius, y: Math.sin(angle) * radius});
const corners = Array.from({length: 6}, (_, n) => toPoint(n * sector, 1));
const scale = (point, amount) => ({x: point.x * amount, y: point.y * amount});
const noseRadius = playerR + .032;
const rearRadius = playerR - .022;
const minPlayerRadius = rearRadius * Math.cos(.077);
const apothem = Math.cos(sector / 2);

// Separating-axis test for the visible triangle and one solid trapezoid.
// Both polygons are in arena coordinates, so screen rotation cannot affect a hit.
function overlaps(a, b) {
  for (const polygon of [a, b]) {
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i], q = polygon[(i + 1) % polygon.length];
      const nx = p.y - q.y, ny = q.x - p.x;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const v of a) {
        const projection = v.x * nx + v.y * ny;
        amin = Math.min(amin, projection);
        amax = Math.max(amax, projection);
      }
      for (const v of b) {
        const projection = v.x * nx + v.y * ny;
        bmin = Math.min(bmin, projection);
        bmax = Math.max(bmax, projection);
      }
      if (amax < bmin || bmax < amin) return false;
    }
  }
  return true;
}

function hitsWall(wall, angle) {
  if (wall.r * apothem > noseRadius || wall.r + wall.width < minPlayerRadius) return false;
  const ship = [toPoint(angle, noseRadius), toPoint(angle - .077, rearRadius), toPoint(angle + .077, rearRadius)];
  // Only sectors spanned by the ship can intersect it, including across angle zero.
  const first = Math.floor((angle - .077) / sector), last = Math.floor((angle + .077) / sector);
  for (let n = first; n <= last; n++) {
    const i = lane(n);
    if (wall.open.includes(i)) continue;
    const a = corners[i], b = corners[lane(i + 1)], outer = wall.r + wall.width;
    if (overlaps(ship, [scale(a, wall.r), scale(b, wall.r), scale(b, outer), scale(a, outer)])) return true;
  }
  return false;
}

export function advance(run, dt, direction, random = Math.random) {
  if (!run.alive) return;
  const mode = modes[run.level];
  run.time += dt;
  run.angle = wrap(run.angle + direction * mode.steering * dt);
  const phase = run.time % 16;
  let turnFactor = 1;
  if (mode.legacyIndex !== null && run.time > 16) {
    // Ease through a reversal over one second.
    const sign = Math.floor(run.time / 16) % 2 === 0 ? 1 : -1;
    const t = Math.min(phase, 1);
    turnFactor = sign * (2 * t * t * (3 - 2 * t) - 1);
  }
  run.rotation += dt * mode.turn * turnFactor;

  const pace = 1 + Math.min(run.time / 140, mode.ramp);
  run.spawn -= dt;
  if (run.spawn <= 0 && (!run.route||run.spawned<run.route.length)) {
    spawnWall(run, random);
    run.spawn += mode.interval / pace;
  }

  for (const wall of run.walls) {
    wall.r -= mode.speed * pace * dt;
    if (!wall.broken && hitsWall(wall, run.angle)) {
      if(run.charge===4){
        run.charge=0;run.chain=0;run.breakTime=run.time;wall.broken=true;wall.checked=true;
      } else {
      run.alive = false;}
      return;
    }
    if (!wall.checked && wall.r + wall.width/2 <= playerR/.8660254) {
      wall.checked=true;
      if(Math.abs(wrap(run.angle-wall.target+Math.PI)-Math.PI)<.22){
        run.gems++;if(run.route)run.charge=Math.min(4,run.charge+1);
        run.peak=Math.max(run.peak,++run.chain);
        run.lastGem=run.time;
        run.gemAngle=wall.target;
      } else run.chain=0;
    }
    if (!wall.passed && wall.r + wall.width < minPlayerRadius) {
      wall.passed = true;
      run.cleared++;
    }
  }
  run.walls = run.walls.filter(w => w.r + w.width > .11);
}
