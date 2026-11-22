// The SID playback and the game simulation have independent clocks.
// Geometry in this module is decorative and always stays behind the obstacles.
const circle = Math.PI * 2;
const sector = circle / 6;
const palette = [308, 266, 210, 170, 45, 335];
const cycle = (n, length) => ((n % length) + length) % length;

function paletteHue(position) {
  const floor = Math.floor(position);
  const from = palette[cycle(floor, palette.length)];
  const to = palette[cycle(floor + 1, palette.length)];
  const delta = cycle(to - from + 180, 360) - 180;
  const fraction = position - floor;
  return from + delta * fraction * fraction * (3 - 2 * fraction);
}

// Depth is a wall's current radius divided by the arena scale.
export function acidColor(time, lane, depth, lightness = 60, reduced = false) {
  const motion = reduced ? 0 : time * .067;
  const hue = paletteHue(lane + depth * .53 + motion);
  return `hsl(${hue.toFixed(1)} 95% ${lightness}%)`;
}

function contourPoint(t, shape, edge) {
  const angle = t * circle;
  const lobe = Math.cos(6 * angle + shape * .48);
  const fold = Math.cos(12 * angle + shape * .81 - .72);
  const radius = 1 + .107*lobe + .033*fold + edge*(.041 + .020*lobe);
  const sway = .045*Math.sin(6*angle + .9*shape);
  return [radius*Math.cos(angle+sway),radius*Math.sin(angle+sway)];
}

function contour(shape, edge, closed) {
  const path = new Path2D();
  const count = 144;
  for (let i = 0; i < count; i++) {
    const point = contourPoint(i/count,shape,edge);
    if (i === 0) path.moveTo(...point);
    else path.lineTo(...point);
  }
  path.closePath();
  if (closed) {
    for (let i = count-1; i >= 0; i--) {
      const point = contourPoint(i/count,shape,-1);
      if (i === count-1) path.moveTo(...point);
      else path.lineTo(...point);
    }
    path.closePath();
  }
  return path;
}

function makePaths() {
  // Spiral arms paint broad interleaved areas of pigment under the fine contours.
  const arm = new Path2D();
  arm.moveTo(0,0);
  arm.bezierCurveTo(.12,-.10,.39,.25,.99,-.15);
  arm.bezierCurveTo(1.50,-.59,1.72,-.51,2.7,-.22);
  arm.lineTo(2.7,.48);
  arm.bezierCurveTo(1.65,-.12,1.33,-.05,1.02,.16);
  arm.bezierCurveTo(.46,.56,.14,.02,0,0);
  arm.closePath();
  return {
    arm,
    contours: Array.from({length:4},(_,shape)=>({
      ribbon:contour(shape,1,true),
      edge:contour(shape,1,false),
      thread:contour(shape,-1.95,false)
    }))
  };
}

let paths;
const wash = [288, 214, 179, 251, 323, 41];

function drawArms(ctx, radius, time, menu) {
  ctx.save();
  ctx.rotate(-.34 + .11*Math.sin(time*.09));
  ctx.scale(radius,radius);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = `hsla(${wash[i]} 84% 40% / ${menu ? .26 : .16})`;
    ctx.fill(paths.arm);
    ctx.rotate(sector);
  }
  ctx.restore();
}

function drawContours(ctx, scale, extent, time, menu) {
  const spacing = .188;
  // Travel one ribbon roughly every ten seconds. Indexing by the absolute band
  // gives it the same color and profile from the outside through to the center.
  const flow = time*.095;
  const nearest = Math.floor(flow);
  const last = Math.ceil(Math.log(extent / (.16*scale))/spacing) + 3;
  for (let i = last; i >= 0; i--) {
    const index = nearest + i;
    const depth = index - flow;
    const radius = .16*scale*Math.exp(depth*spacing);
    const shape = paths.contours[cycle(index,paths.contours.length)];
    const hue = paletteHue(index*.58 + time*.026);
    const visibility = Math.max(0,Math.min(1,(radius/scale-.16)/.33));
    const opacity = (menu ? .67 : .35) * visibility;
    if (!opacity) continue;
    ctx.save();
    ctx.rotate(depth*.108 + .12*Math.sin(depth*.54 + time*.13));
    ctx.scale(radius,radius);
    ctx.fillStyle = `hsla(${hue} 90% 37% / ${opacity})`;
    ctx.fill(shape.ribbon,'evenodd');
    ctx.lineWidth = Math.max(.8/radius,.009);
    ctx.strokeStyle = `hsla(${hue+10} 94% 67% / ${opacity*.8})`;
    ctx.stroke(shape.edge);
    ctx.lineWidth = Math.max(.7/radius,.0042);
    ctx.strokeStyle = `hsla(${hue-20} 98% 65% / ${opacity*.65})`;
    ctx.stroke(shape.thread);
    ctx.restore();
  }
}

// Cache in logical pixels at a capped resolution. Wall rendering and player input
// continue at the browser's native refresh rate independent of this background.
let buffer, bufferContext, lastKey, lastUpdate = -Infinity;
function getBuffer() {
  if (!buffer) {
    buffer = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1,1) : document.createElement('canvas');
    bufferContext = buffer.getContext('2d',{alpha:false});
  }
  return bufferContext;
}

export function drawAcidBackdrop(ctx, {w,h,cx,cy,scale,rot=0,time=0,reduced=false,menu=false}) {
  if (!(w>0 && h>0 && scale>0)) return;
  const ink = getBuffer();
  if (!ink) {ctx.fillStyle='#1b0c31';ctx.fillRect(0,0,w,h);return;}
  paths ||= makePaths();
  const sceneTime = reduced ? 0 : time;
  const key = [w,h,cx,cy,scale,menu,reduced].join('/');
  if (key!==lastKey || sceneTime<lastUpdate || (!reduced && sceneTime-lastUpdate>=1/30)) {
    lastKey = key;
    lastUpdate = sceneTime;
    const density = Math.min(1,1024/Math.max(w,h));
    const bw=Math.max(1,Math.round(w*density)), bh=Math.max(1,Math.round(h*density));
    if (buffer.width!==bw || buffer.height!==bh) {buffer.width=bw;buffer.height=bh;}
    ink.setTransform(bw/w,0,0,bh/h,0,0);
    ink.fillStyle = '#100c23';
    ink.fillRect(0,0,w,h);
    const extent = Math.hypot(Math.max(cx,w-cx),Math.max(cy,h-cy));
    const base = ink.createRadialGradient(cx,cy,0,cx,cy,extent);
    base.addColorStop(0,'#100b1d');
    base.addColorStop(.38,menu?'#251145':'#1b102b');
    base.addColorStop(1,menu?'#170c35':'#110e23');
    ink.fillStyle = base;
    ink.fillRect(0,0,w,h);
    ink.save();
    ink.translate(cx,cy);
    ink.rotate(reduced ? -.23 : rot*.26 + sceneTime*.025);
    drawArms(ink,Math.max(.6*extent,scale),sceneTime,menu);
    drawContours(ink,scale,extent,sceneTime,menu);
    ink.restore();
    const quiet = ink.createRadialGradient(cx,cy,.10*scale,cx,cy,.50*scale);
    quiet.addColorStop(0,'rgba(11,7,27,.82)');
    quiet.addColorStop(.52,'rgba(11,7,27,.50)');
    quiet.addColorStop(1,'rgba(11,7,27,0)');
    ink.fillStyle = quiet;
    ink.fillRect(cx-.5*scale,cy-.5*scale,scale,scale);
  }
  ctx.drawImage(buffer,0,0,w,h);
}
