// Sequential Web-SID synthesis for browsers without Opus decoding.
import {ScorePlayer} from './renderer.mjs'
let table,chip,last=-1,cursor=0
async function render({id,start,length,rate}){
 table??=new Uint8Array(await (await fetch(new URL('./assets/CombinedWaveforms.bin',import.meta.url))).arrayBuffer())
 if(last!==id||cursor>start){
  const response=await fetch(new URL('./full/'+id+'.bin',import.meta.url))
  if(!response.ok)throw Error('SID')
  const data=new Response(response.body.pipeThrough(new DecompressionStream('gzip')))
  chip=new ScorePlayer(table,rate,new Uint8Array(await data.arrayBuffer()))
  cursor=0;last=id
 }
 while(cursor<start){chip.sample();cursor++}
 const samples=new Float32Array(length)
 for(let i=0;i<length;i++)samples[i]=chip.sample()*.82
 cursor+=length
 return samples
}
let tasks=Promise.resolve()
onmessage=({data})=>{
 tasks=tasks.then(()=>render(data)).then(samples=>postMessage({key:data.key,samples},[samples.buffer])).catch(()=>postMessage({key:data.key}))
}
