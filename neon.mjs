const code=`
@group(0) @binding(0) var<uniform> u:array<vec4f,23>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 return vec4f(array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3))[i],0,1);
}
@fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f{
 let screen=(pos.xy-u[0].xy)/u[0].z;
 let axis=u[12].xy;
 let sn=u[12].z;
 let cs=u[12].w;
 let dist=u[13].x;
 let along=dot(screen,axis);
 let denom=max(.16,cs+along*sn/dist);
 let p=(screen*cs+axis*along*(1.-cs))/denom;
 // Intersection of the viewing ray with planes below the playing surface.
 let ray=(p-axis*(sn*dist))/(dist*cs);
 let stage=u[13].z;
 let t=u[1].x;
 let angle=atan2(p.y,p.x+0.000001)-u[0].w;
 let geo=u[22];
 let a=fract(angle/6.2831853)*geo.x;
 let side=min(u32(geo.x)-1u,u32(a));
 let f=fract(a);
 let r=length(p)*cos((f-.5)*geo.y)/geo.z;
 let aa=1.25/u[0].z;
 let tint=.46+.44*cos(vec3f(0,4.18879,2.0944)+u[1].y+0.36*sin(angle*2.+t*.4));
 let line=abs(fract(log(.11+r)*2.9+t*.34)-.5);
 let spoke=min(f,1.-f)*r;
 var col=vec3f(.016,.038,.092)+tint*(.035+.052*f32(side%2u)+.09*exp(-line*65.)+.13*exp(-spoke*170.));
 let uv=vec2f(a*19.,log(.12+r)*15.+t*2.);
 let seed=fract(sin(dot(floor(uv),vec2f(13.13,77.7)))*4351.7);
 col+=step(.88,seed)*exp(-length((fract(uv)-.5)*vec2f(18.,8.)))*(.27+tint);
 if(u[13].w>0.){
  let floorP=p+ray*(.26+.13*stage);
  let fa=atan2(floorP.y,floorP.x+.000001)-u[0].w*.42;
  let k=fract(fa/geo.y);
  let rr=length(floorP)*cos((k-.5)*geo.y);
  let grid=abs(fract(log(rr+.2)*3.9+t*.56)-.5);
  let power=.55+.45*cos(geo.x*fa+t*.62);
  col+=vec3f(.13,.51,.83)*(.1+.23*stage)*power*(exp(-grid*42.)+exp(-min(k,1.-k)*98.));
  col*=1.-.56*smoothstep(1.,2.8,length(screen));
 }
 for(var i=0u;i<u32(u[1].z);i++){
   let b=u[2u+i];
   // Outside this range both the extrusion and its glow are negligible.
   if(r<b.x-.29 || r>b.x+b.y+.29){continue;}
   let bits=u32(b.z);
   let solid=(bits&(1u<<side))!=0u;
   let thick=u[13].y*smoothstep(.15,.64,b.x);
   // Clip the ray to the four half-spaces of each extruded trapezoid.
   if(thick>0. && (!solid||r<b.x||r>b.x+b.y)){
    var first=thick;
    var shade=0.;
    let nearSide=select(u32(geo.x)-1u,1u,f>.5);
    for(var j=0u;j<2u;j++){
     let n=(side+nearSide*j)%u32(geo.x);
     if((bits&(1u<<n))==0u){continue;}
     let norm=u[14u+n].xy;
     let tanV=vec2f(-norm.y,norm.x);
     let nx=dot(norm,p);let ny=dot(tanV,p);
     let dx=dot(norm,ray);let dy=dot(tanV,ray);
     let gap=vec4f(nx-b.x*geo.z,(b.x+b.y)*geo.z-nx,nx*geo.w-ny,nx*geo.w+ny);
     let slope=vec4f(dx,-dx,dx*geo.w-dy,dx*geo.w+dy);
     let hit=-gap/select(slope,vec4f(.000001),abs(slope)<vec4f(.000001));
     let lo=select(vec4f(-100.),hit,slope>=vec4f(0.));
     let hi=select(hit,vec4f(100.),slope>=vec4f(0.));
     let enter=max(max(lo.x,lo.y),max(lo.z,lo.w));
     let leave=min(min(hi.x,hi.y),min(hi.z,hi.w));
     if(enter>=0. && enter<first && enter<=leave){
      first=enter;
      shade=select(u[14u+n].z,.88,enter==lo.z||enter==lo.w);
     }
    }
    if(first<thick){
     let z=first/thick;
     let seam=exp(-abs(z-.78)*38.);
     let ribs=step(.95,fract(f*14.))*smoothstep(.14,.24,z)*(1.-smoothstep(.55,.66,z));
     col=tint*(shade*(.86-.65*z)+.66*seam+.28*ribs)+vec3f(.022,.042,.095)+vec3f(.22,.42,.48)*seam;
    }
   }
   if(!solid){continue;}
   let d=r-b.x;
   let edge=max(-d,d-b.y);
   let x=clamp(d/b.y,0.,1.);
   let c=mix(tint,vec3f(.04,.72,1.),b.w);
   let light=c*(.63+.31*cos(angle*3.+t*.38)+.42*x)+vec3f(.11,.025,.06);
   let bevel=exp(-abs(edge)*240.);
   let stripe=exp(-abs(x-.82)*95.);
   col+=c*(.36*exp(-abs(edge)*36.)+.48*exp(-abs(edge)*112.));
   if(thick==0.){col=mix(col,c*.24,(1.-smoothstep(.012,.015,edge))*step(b.y,d));}
   col=mix(col,light+bevel*.76+stripe*.38+.22*exp(-spoke*170.),1.-smoothstep(-aa,aa,edge));
 }
 col+=tint*.29*exp(-abs(r-.145)*24.);
 return vec4f(col,1);
}`;
export async function initNeon(canvas){
 const adapter=await navigator.gpu?.requestAdapter();
 if(!adapter)return;
 const device=await adapter.requestDevice(),format=navigator.gpu.getPreferredCanvasFormat();
 const context=canvas.getContext('webgpu');
 const module=device.createShaderModule({code});
 const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format}]}});
 context.configure({device,format,alphaMode:'opaque'});
 const data=new Float32Array(92);
 const buffer=device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer}}]});
 let lost=false;
 device.lost.then(()=>{lost=true;canvas.hidden=true});
 return (w,h,cx,cy,s,rot,t,hue,bands,cam,sides=6)=>{
  if(lost||!w||!h||bands.length>10)return false;
  const k=Math.min(devicePixelRatio,2,Math.sqrt(2100000/(w*h)));
  if(canvas.width!==Math.round(w*k))canvas.width=Math.round(w*k);
  if(canvas.height!==Math.round(h*k))canvas.height=Math.round(h*k);
  data.set([cx*k,cy*k,s*k,rot,t,hue*Math.PI/180,bands.length,0]);
  data.set(cam?[cam.vx,cam.vy,cam.sn,cam.cs,cam.D,cam.depth,cam.progress,1]:[0,1,0,1,3.45,0,0,0],48);
  data.set([sides,2*Math.PI/sides,Math.cos(Math.PI/sides),Math.tan(Math.PI/sides)],88);
  for(let i=0;i<sides;i++){
   const theta=rot+(i+.5)*2*Math.PI/sides,base=56+4*i
   data[base]=Math.cos(theta);data[base+1]=Math.sin(theta)
   data[base+2]=.45+.19*Math.sin(theta+t*.4)
  }
  bands.forEach((b,i)=>data.set(b,8+4*i));
  device.queue.writeBuffer(buffer,0,data);
  const e=device.createCommandEncoder();
  const pass=e.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]});
  pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.draw(3);pass.end();device.queue.submit([e.finish()]);
  return true;
 };
}
