import {canvasBlob} from './export.js';
// 印刷用600dpi(横3496px)に足りる大きさを残す。
const MAX=3600;
let pool=null,nextId=0;
function startPool(count){
  if(pool)return pool;
  pool=[];
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined')return pool;
  try{for(let i=0;i<count;i++){
    const slot={worker:new Worker(new URL('./photo-worker.js',import.meta.url)),jobs:new Map()};
    slot.worker.onmessage=({data})=>{const job=slot.jobs.get(data.id);slot.jobs.delete(data.id);if(data.error)job?.reject(Error(data.error));else job?.resolve(data);};
    slot.worker.onerror=()=>{slot.dead=true;for(const job of slot.jobs.values())job.reject(Error('worker'));slot.jobs.clear();};
    pool.push(slot);
  }}catch{pool=[];}
  return pool;
}
function inWorker(slot,file){return new Promise((resolve,reject)=>{const id=nextId++;slot.jobs.set(id,{resolve,reject});slot.worker.postMessage({id,file,max:MAX});});}
// Workerを使えないブラウザ向け。
async function onPage(file){
  const url=URL.createObjectURL(file),img=new Image();img.src=url;
  try{
    await img.decode();const longest=Math.max(img.naturalWidth,img.naturalHeight);if(longest<=MAX)return {blob:file};
    const c=document.createElement('canvas'),ratio=MAX/longest;c.width=Math.round(img.naturalWidth*ratio);c.height=Math.round(img.naturalHeight*ratio);
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
    return {blob:await canvasBlob(c,'image/jpeg',.95)};
  }finally{URL.revokeObjectURL(url);}
}
// 選んだ順のまま結果を返す。失敗した写真は null。
export async function loadPhotos(files,toPhoto,onProgress){
  const touch=matchMedia('(pointer:coarse)').matches,count=Math.max(1,Math.min(touch?2:3,(navigator.hardwareConcurrency||2)-1));
  const slots=startPool(count),results=Array(files.length).fill(null);let next=0,done=0;
  async function run(slot){
    while(next<files.length){
      const i=next++,file=files[i];
      try{
        if(file.size>60*1024*1024)throw Error('large');
        let out;if(slot&&!slot.dead)try{out=await inWorker(slot,file);}catch{}
        out??=await onPage(file);
        results[i]=await toPhoto(out.blob,{name:file.name,...(out.thumb&&{thumb:URL.createObjectURL(out.thumb)})});
      }catch{}
      onProgress(++done,files.length);
    }
  }
  await Promise.all(slots.length?slots.map(run):[run(null)]);
  return results;
}
