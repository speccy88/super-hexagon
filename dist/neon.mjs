const code=`
@group(0) @binding(0) var<uniform> u:array<vec4f,12>;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 return vec4f(array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3))[i],0,1);
}
@fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f{
 let p=(pos.xy-u[0].xy)/u[0].z;
 let t=u[1].x;
 let angle=atan2(p.y,p.x+0.000001)-u[0].w;
 let a=fract(angle/6.2831853)*6.;
 let side=min(5u,u32(a));
 let f=fract(a);
 let r=length(p)*cos((f-.5)*1.04719755)*1.15470054;
 let aa=1.25/u[0].z;
 let tint=.56+.44*cos(vec3f(0,4.18879,2.0944)+u[1].y+0.36*sin(angle*2.+t*.4));
 let line=abs(fract(log(.11+r)*2.9+t*.34)-.5);
 let spoke=min(f,1.-f)*r;
 var col=vec3f(.014,.024,.068)+tint*(.035+.052*f32(side%2u)+.09*exp(-line*65.)+.13*exp(-spoke*170.));
 let uv=vec2f(a*19.,log(.12+r)*15.+t*2.);
 let seed=fract(sin(dot(floor(uv),vec2f(13.13,77.7)))*4351.7);
 col+=step(.88,seed)*exp(-length((fract(uv)-.5)*vec2f(18.,8.)))*(.27+tint);
 for(var i=0u;i<u32(u[1].z);i++){
   let b=u[2u+i];
   if((u32(b.z)&(1u<<side))==0u){continue;}
   let d=r-b.x;
   let edge=max(-d,d-b.y);
   let x=clamp(d/b.y,0.,1.);
   let c=mix(tint,vec3f(.16,.83,1.),b.w);
   let light=c*(.63+.31*cos(angle*3.+t*.38)+.42*x)+vec3f(.11,.025,.06);
   let bevel=exp(-abs(edge)*240.);
   let stripe=exp(-abs(x-.82)*95.);
   col+=c*(.36*exp(-abs(edge)*36.)+.48*exp(-abs(edge)*112.));
   col=mix(col,c*.24,(1.-smoothstep(.012,.015,edge))*step(b.y,d));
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
 const data=new Float32Array(48);
 const buffer=device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer}}]});
 let lost=false;
 device.lost.then(()=>{lost=true;canvas.hidden=true});
 return (w,h,cx,cy,s,rot,t,hue,bands)=>{
  if(lost||!w||!h||bands.length>10)return false;
  const k=Math.min(devicePixelRatio,2,Math.sqrt(2100000/(w*h)));
  if(canvas.width!==Math.round(w*k))canvas.width=Math.round(w*k);
  if(canvas.height!==Math.round(h*k))canvas.height=Math.round(h*k);
  data.set([cx*k,cy*k,s*k,rot,t,hue*Math.PI/180,bands.length,0]);
  bands.forEach((b,i)=>data.set(b,8+4*i));
  device.queue.writeBuffer(buffer,0,data);
  const e=device.createCommandEncoder();
  const pass=e.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]});
  pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.draw(3);pass.end();device.queue.submit([e.finish()]);
  return true;
 };
}
