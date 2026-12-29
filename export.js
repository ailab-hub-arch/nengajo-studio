export function canvasBlob(c,type='image/png',q=.96){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('画像を保存できませんでした')),type,q));}
// Claude上では downloads 機能で保存し、通常のWebサーバー上ではブラウザのダウンロードを使う。
// 閲覧者がキャンセルした場合などは {code} を持つ値で reject する。
export async function download(blob,name){
  if(window.claude?.use){
    const downloads=await window.claude.use('downloads');
    if(!downloads)throw {code:'unavailable'};
    await downloads.save({filename:name,data:blob});
    return;
  }
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function saveError(e,fallback){
  if(e?.code==='declined')return '保存をキャンセルしました。';
  if(e?.code==='rate_limited')return '少し待ってから、もう一度お試しください。';
  if(['unavailable','host_unavailable','not_granted','capability_disabled','capability_removed'].includes(e?.code))return 'この画面では保存できません。パソコンなどのブラウザで開いてお試しください。';
  return fallback;
}
// PNG pixels-per-metre metadata for the selected print resolution.
function crc32(bytes){let crc=-1;for(const byte of bytes){crc^=byte;for(let b=0;b<8;b++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^-1)>>>0;}
export async function pngDPI(blob,dpi){const bytes=new Uint8Array(await blob.arrayBuffer()),chunk=new Uint8Array(21),view=new DataView(chunk.buffer);view.setUint32(0,9);chunk.set([112,72,89,115],4);view.setUint32(8,Math.round(dpi/0.0254));view.setUint32(12,Math.round(dpi/0.0254));chunk[16]=1;view.setUint32(17,crc32(chunk.subarray(4,17)));let parts=[bytes.subarray(0,33),chunk];for(let offset=33;offset<bytes.length;){const length=new DataView(bytes.buffer,bytes.byteOffset+offset,4).getUint32(0)+12;if(length<12||offset+length>bytes.length)throw Error('PNG error');const type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));if(type!=='pHYs')parts.push(bytes.subarray(offset,offset+length));offset+=length;}return new Blob(parts,{type:'image/png'});}
export async function pdfFromCanvas(c){const jpg=new Uint8Array(await(await canvasBlob(c,'image/jpeg',.97)).arrayBuffer()),enc=new TextEncoder(),parts=[],offsets=[0];let length=0;function add(v){const bytes=typeof v==='string'?enc.encode(v):v;parts.push(bytes);length+=bytes.length;}function obj(n,body){offsets[n]=length;add(`${n} 0 obj\n${body}\nendobj\n`);}add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 419.527559 283.464567] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');offsets[4]=length;add(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);add(jpg);add('\nendstream\nendobj\n');const stream='q\n419.527559 0 0 283.464567 0 0 cm\n/Im0 Do\nQ\n';obj(5,`<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}endstream`);const xref=length;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);return new Blob(parts,{type:'application/pdf'});}
