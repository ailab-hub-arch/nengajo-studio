// 写真1枚の縮小・再圧縮と一覧用サムネイル作成を、画面を止めずに行う。
async function encode(bitmap,ratio,quality){
  const c=new OffscreenCanvas(Math.round(bitmap.width*ratio),Math.round(bitmap.height*ratio)),ctx=c.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);
  return c.convertToBlob({type:'image/jpeg',quality});
}
self.onmessage=async({data:{id,file,max}})=>{
  try{
    const bitmap=await createImageBitmap(file),longest=Math.max(bitmap.width,bitmap.height);
    const blob=longest>max?await encode(bitmap,max/longest,.95):file;
    const thumb=await encode(bitmap,Math.min(1,320/longest),.8);
    bitmap.close();self.postMessage({id,blob,thumb});
  }catch(e){self.postMessage({id,error:String(e)});}
};
