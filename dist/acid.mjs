// The SID playback and the game simulation have independent clocks.
// Geometry in this module is decorative and always stays behind the obstacles.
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

export const acidPatternNames = ['Liquid marble', 'Silk ribbons', 'Oil pools'];
let pattern = -1;
let cacheKey = '';
export function setAcidPattern(index) {
  const next = Number.isInteger(index) && index >= 0 && index < 3 ? index : -1;
  if (next !== pattern) {pattern = next; cacheKey = '';}
}

const vertexSource = `
attribute vec2 position;
void main() {gl_Position = vec4(position, 0.0, 1.0);}`;

// This is an original liquid material. Each family has a separate height field.
// A small directional derivative lights its folds; pigment travels with the fluid.
const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 size, focus;
uniform float aspect, unit, clock, angle, isMenu, family, nextFamily, blend;
const float TAU = 6.2831853;

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 warp(vec2 p,float t) {
  p += .62*vec2(sin(1.36*p.y+.52*t+.65*sin(1.11*p.x-.22*t)),
                 cos(1.15*p.x-.41*t+.77*cos(1.38*p.y+.23*t)));
  p += .32*vec2(sin(2.43*p.y-.44*p.x-.23*t),cos(2.26*p.x+.54*p.y+.28*t));
  return p;
}
float heightField(vec2 p, float id, float t) {
  if(id<.5){
    vec2 q=warp(p,t);
    float grain=.65*noise(1.38*q+vec2(.15*t,3.2))+.35*noise(2.94*q+vec2(7.,-.1*t));
    return .88*q.y+.29*q.x+.62*sin(1.67*q.x-.35*t)+.44*grain;
  }
  if(id<1.5){
    vec2 q=spin(-.42)*p;
    q.y+=.63*sin(1.17*q.x+.33*t)+.41*cos(.93*q.x+.71*q.y-.21*t);
    q.x+=.44*sin(1.3*q.y+.37*t);
    return q.y+.50*sin(1.92*q.x+1.22*q.y-.28*t)+.16*sin(3.85*q.y-.25*t);
  }
  vec2 q=warp(.95*p+vec2(1.8,-.8),t*.83);
  return .84*sin(1.80*q.x+.17*t)*cos(1.53*q.y-.16*t)
        +.50*cos(1.47*q.x+1.04*q.y-.22*t)+.20*sin(2.32*q.y+.94*q.x);
}
vec3 pigment(float x) {
  // Deep ultramarine, cyan, jade, gold, warm coral and magenta.
  x=fract(x)*7.0;
  vec3 a,b;
  if(x<1.){a=vec3(.15,.055,.51);b=vec3(.055,.63,.95);}
  else if(x<2.){a=vec3(.055,.63,.95);b=vec3(.07,.86,.65);}
  else if(x<3.){a=vec3(.07,.86,.65);b=vec3(.97,.77,.24);}
  else if(x<4.){a=vec3(.97,.77,.24);b=vec3(.99,.29,.15);}
  else if(x<5.){a=vec3(.99,.29,.15);b=vec3(.91,.12,.62);}
  else if(x<6.){a=vec3(.91,.12,.62);b=vec3(.57,.16,.92);}
  else{a=vec3(.57,.16,.92);b=vec3(.15,.055,.51);}
  return mix(a,b,smoothstep(0.,1.,fract(x)));
}
vec3 material(vec2 p,float id,float t){
  float f=heightField(p,id,t);
  float slope=clamp((heightField(p+vec2(-.014,.019),id,t)-f)*17.,-1.,1.);
  float pitch=id<.5?1.78:(id<1.5?1.05:1.22);
  float z=f*pitch+.08*t;
  float light=cos(TAU*z);
  float valley=smoothstep(-.97,-.19,light);
  float narrow=cos(TAU*(z*3. + .12*sin(f+t*.21)));
  float lip=smoothstep(.87,1.,narrow);
  float highlight=smoothstep(.52,.99,light)*(.36+.64*slope);
  float pigmentPos=f*(id<.5?.51:.40)+.13*p.x+.075*p.y+.027*t+id*.28;
  vec3 dye=pigment(pigmentPos+.085*sin(TAU*z));
  float gain=.39+.50*valley+.17*slope+.085*lip;
  vec3 rgb=dye*gain + (.10+.12*lip)*highlight*vec3(.81,.87,1.);
  rgb+=.12*pow(max(0.,narrow),16.)*dye;
  return clamp(rgb,0.,1.);
}
void main(){
  vec2 uv=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
  vec2 p=(uv-focus)*vec2(aspect,1.)/unit;
  vec2 q=spin(angle)*p+vec2(.39,-.23);
  vec3 rgb=material(q,family,clock);
  if(blend>.001)rgb=mix(rgb,material(q,nextFamily,clock),blend);
  float away=smoothstep(.16,1.15,length(p));
  float luminosity=mix(.48+.28*away,.83+.13*away,isMenu);
  gl_FragColor=vec4(rgb*luminosity+vec3(.020,.012,.043),1.);
}`;

function surface() {
  // A detached HTML canvas can use WebGL on browsers whose OffscreenCanvas is 2D-only.
  return typeof document!=='undefined' ? document.createElement('canvas') : new OffscreenCanvas(1,1);
}
let gpu, gpuSurface, cpu, cpuSurface, pixels;
let attempted=false, lastTime=-Infinity;

function compile(gl,type,source) {
  const shader=gl.createShader(type);
  gl.shaderSource(shader,source);
  gl.compileShader(shader);
  if(gl.getShaderParameter(shader,gl.COMPILE_STATUS))return shader;
  gl.deleteShader(shader);return null;
}
function openGpu() {
  attempted=true;
  try {
    if(!gpuSurface){
      gpuSurface=surface();
      gpuSurface.addEventListener('webglcontextlost',event=>{event.preventDefault();gpu=null;cacheKey='';});
      gpuSurface.addEventListener('webglcontextrestored',()=>{gpu=null;attempted=false;cacheKey='';});
    }
    const gl=gpuSurface.getContext('webgl',{alpha:false,depth:false,stencil:false,antialias:false,
      premultipliedAlpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
    if(!gl || gl.isContextLost())return;
    const vs=compile(gl,gl.VERTEX_SHADER,vertexSource),fs=compile(gl,gl.FRAGMENT_SHADER,fragmentSource);
    if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return;}
    const program=gl.createProgram();
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
    gl.useProgram(program);
    const tri=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,tri);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'position');
    gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    const u={};
    for(const name of ['size','focus','aspect','unit','clock','angle','isMenu','family','nextFamily','blend'])
      u[name]=gl.getUniformLocation(program,name);
    gpu={gl,u};
  }catch{gpu=null;}
}
function patternAt(t) {
  if(pattern!==-1) return [pattern,pattern,0];
  const step=Math.floor(t/16),current=cycle(step,3);
  const linear=Math.max(0,Math.min(1,(t-step*16-11)/5));
  return [current,(current+1)%3,linear*linear*(3-2*linear)];
}
function fit(buffer,w,h,limit) {
  const density=Math.min(1,limit/Math.max(w,h));
  const bw=Math.max(1,Math.round(w*density)),bh=Math.max(1,Math.round(h*density));
  if(buffer.width!==bw||buffer.height!==bh){buffer.width=bw;buffer.height=bh;}
}
function shaderFrame(w,h,cx,cy,scale,angle,time,menu,families) {
  fit(gpuSurface,w,h,880);
  const {gl,u}=gpu,bw=gpuSurface.width,bh=gpuSurface.height;
  gl.viewport(0,0,bw,bh);gl.uniform2f(u.size,bw,bh);gl.uniform2f(u.focus,cx/w,cy/h);
  gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.unit,scale/h);gl.uniform1f(u.clock,time*.38);
  gl.uniform1f(u.angle,angle);gl.uniform1f(u.isMenu,menu?1:0);
  gl.uniform1f(u.family,families[0]);gl.uniform1f(u.nextFamily,families[1]);gl.uniform1f(u.blend,families[2]);
  gl.drawArrays(gl.TRIANGLES,0,3);
  return gpuSurface;
}

// The software path evaluates a smaller liquid color field with a shared pigment table.
// Upscaling this buffer lets the game keep painting its crisp geometry at native resolution.
const pigments=[[.15,.055,.51],[.055,.63,.95],[.07,.86,.65],[.97,.77,.24],[.99,.29,.15],[.91,.12,.62],[.57,.16,.92]];
const colorTable=new Uint8Array(1024*3);
for(let i=0;i<1024;i++){
  const q=i/1024*pigments.length,lo=Math.floor(q),a=pigments[lo],b=pigments[(lo+1)%pigments.length];
  const f=q-lo,s=f*f*(3-2*f);
  for(let k=0;k<3;k++)colorTable[i*3+k]=Math.round(255*(a[k]+(b[k]-a[k])*s));
}
function softField(x,y,t,id){
  if(id===1){
    const u=.913*x+.408*y;
    const v=-.408*x+.913*y+.65*Math.sin(1.25*u+.33*t)+.38*Math.cos(.9*u+.68*y-.21*t);
    return v+.47*Math.sin(1.92*u+1.22*v-.28*t)+.15*Math.sin(3.85*v-.25*t);
  }
  let u=x+.66*Math.sin(1.39*y+.52*t+.70*Math.sin(x-.22*t));
  let v=y+.65*Math.cos(1.17*x-.41*t+.70*Math.cos(1.43*y+.23*t));
  u+=.33*Math.sin(2.43*v-.44*u-.23*t);v+=.32*Math.cos(2.26*u+.54*v+.28*t);
  if(id===2)return .83*Math.sin(1.8*u+.17*t)*Math.cos(1.53*v-.16*t)+.51*Math.cos(1.47*u+1.04*v-.22*t)+.2*Math.sin(2.32*v+.94*u);
  return .88*v+.29*u+.64*Math.sin(1.67*u-.35*t)+.12*Math.sin(2.87*v+u);
}
function softFrame(w,h,cx,cy,scale,angle,time,menu,[id,other,blend]){
  if(!cpuSurface){cpuSurface=surface();cpu=cpuSurface.getContext('2d',{alpha:false});}
  fit(cpuSurface,w,h,230);
  const width=cpuSurface.width,height=cpuSurface.height;
  if(!pixels||pixels.width!==width||pixels.height!==height)pixels=cpu.createImageData(width,height);
  const out=pixels.data,t=time*.38,c=Math.cos(angle),s=Math.sin(angle);
  let idx=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const px=((x+.5)*w/width-cx)/scale,py=((y+.5)*h/height-cy)/scale;
    const u=.39+c*px-s*py,v=-.23+s*px+c*py;
    const distance=Math.min(1,Math.sqrt(px*px+py*py));
    const strength=menu?.83+.13*distance:.48+.28*distance;
    for(let layer=0;layer<(blend>0?2:1);layer++){
      const type=layer===0?id:other,f=softField(u,v,t,type);
      const z=6.283*(f*[1.78,1.05,1.22][type]+.08*t);
      const glint=Math.cos(z*3+.6*Math.sin(f+.21*t));
      const gain=(.54+.29*Math.cos(z)+.12*Math.max(0,glint))*strength;
      const tint=.12*Math.max(0,glint-.7)*255;
      const i=((Math.floor(1024*(f*.48+.13*u+.075*v+.027*t+type*.28+.085*Math.sin(z)))%1024+1024)%1024)*3;
      for(let k=0;k<3;k++){
        const channel=colorTable[i+k]*gain+tint+(k===2?11:4);
        out[idx+k]=layer===0?channel:out[idx+k]+(channel-out[idx+k])*blend;
      }
    }
    out[idx+3]=255;idx+=4;
  }
  cpu.putImageData(pixels,0,0);
  return cpuSurface;
}

export function drawAcidBackdrop(ctx,{w,h,cx,cy,scale,rot=0,time=0,reduced=false,menu=false}) {
  if(!(w>0&&h>0&&scale>0))return;
  if(!attempted)openGpu();
  const t=reduced?0:time,angle=reduced?-.12:.08*Math.sin(rot)+.055*Math.sin(t*.095);
  const key=[w,h,cx,cy,scale,menu,reduced,pattern,Boolean(gpu)].join('/');
  if(key!==cacheKey||t<lastTime||(!reduced && t-lastTime>=1/(gpu?30:15))){
    const settings=[w,h,cx,cy,scale,angle,t,menu,patternAt(t)];
    if(gpu)shaderFrame(...settings);else softFrame(...settings);
    cacheKey=key;lastTime=t;
  }
  ctx.drawImage(gpu?gpuSurface:cpuSurface,0,0,w,h);
}
