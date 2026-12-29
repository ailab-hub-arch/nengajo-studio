export function random(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function partition(n, r, rng, aspect) {
  if (n === 1) return [r];
  const vertical = r.w * aspect / r.h > 1.45 * (0.75 + rng() * 0.5);
  const k = Math.max(1, Math.min(n - 1, Math.round(n * (0.32 + rng() * 0.36))));
  const ratio = Math.max(0.22, Math.min(0.78, k / n + (rng() - 0.5) * 0.12));
  const a = vertical ? {...r, w:r.w*ratio} : {...r, h:r.h*ratio};
  const b = vertical ? {...r, x:r.x+r.w*ratio, w:r.w*(1-ratio)} : {...r, y:r.y+r.h*ratio, h:r.h*(1-ratio)};
  return [...partition(k,a,rng,aspect),...partition(n-k,b,rng,aspect)];
}
function match(rects, photos, aspect, heroId) {
  const assigned = Array(rects.length), available = photos.map((p,i)=>({p,i}));
  if(heroId && rects.length > 1){
    const hi=available.findIndex(v=>v.p.id===heroId);
    if(hi>=0){const ri=rects.reduce((best,r,i)=>r.w*r.h>rects[best].w*rects[best].h?i:best,0); assigned[ri]=available.splice(hi,1)[0];}
  }
  const ranked=rects.map((r,i)=>({i,ratio:r.w*aspect/r.h})).filter(r=>!assigned[r.i]).sort((a,b)=>a.ratio-b.ratio);
  available.sort((a,b)=>a.p.width/a.p.height-b.p.width/b.p.height);
  ranked.forEach((r,i)=>assigned[r.i]=available[i]);
  const score=rects.reduce((sum,r,i)=>sum+Math.abs(Math.log((r.w*aspect/r.h)/(assigned[i].p.width/assigned[i].p.height)))*Math.sqrt(r.w*r.h),0);
  return {rects,order:assigned.map(v=>v.p.id),score};
}
export function makeLayout(photos,{mode='mosaic',seed=1,band=.56,heroId=null}={}){
  const n=photos.length, aspect=1.48/band;
  if(!n) return {rects:[],order:[]};
  if(mode==='grid'){
    const rows=Math.max(1,Math.round(Math.sqrt(n/aspect*1.3)));
    let remaining=n, rects=[];
    for(let y=0;y<rows;y++){const cols=Math.ceil(remaining/(rows-y));for(let x=0;x<cols;x++)rects.push({x:x/cols,y:y/rows,w:1/cols,h:1/rows});remaining-=cols;}
    return match(rects,photos,aspect,heroId);
  }
  const rng=random(seed), hero=photos.find(p=>p.id===heroId)||photos[0];
  let best;
  for(let t=0;t<80;t++){
    let rects;
    if(mode==='hero'&&n>2){
      const portrait=hero.width/hero.height<1.05;
      if(portrait) rects=[{x:0,y:0,w:.31,h:1},...partition(n-1,{x:.31,y:0,w:.69,h:1},rng,aspect)];
      else {const k=Math.max(1,Math.min(n-2,Math.round((n-1)*.27)));rects=[{x:0,y:0,w:.43,h:.61},...partition(k,{x:0,y:.61,w:.43,h:.39},rng,aspect),...partition(n-1-k,{x:.43,y:0,w:.57,h:1},rng,aspect)];}
    } else rects=partition(n,{x:0,y:0,w:1,h:1},rng,aspect);
    const candidate=match(rects,photos,aspect,mode==='hero'?hero.id:heroId);
    candidate.score+=rects.reduce((s,r)=>s+Math.max(0,.016-r.w*r.h)*8,0);
    if(!best||candidate.score<best.score)best=candidate;
  }
  return best;
}
export function coverCrop(photo,rect){
  const scale=Math.max(rect.w/photo.width,rect.h/photo.height)*(photo.zoom||1);
  const sw=rect.w/scale,sh=rect.h/scale;
  return {sx:(photo.width-sw)*(photo.fx??.5),sy:(photo.height-sh)*(photo.fy??.5),sw,sh};
}
