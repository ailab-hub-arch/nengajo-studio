import {makeLayout} from './layout.js';

export const DEFAULTS={mode:'mosaic',seed:27,band:.56,gap:6,border:'#101010',greeting:'HAPPY NEW YEAR',year:2027,sender:'',footer:'',message:'',tracking:8,heroId:null};
export function newProject(){return {version:3,settings:{...DEFAULTS},photos:[],rects:[],order:[]};}
export function compose(project){
  if(!project.photos.length){project.rects=[];project.order=[];return;}
  const input=[...project.photos];if(project.settings.message.trim())input.push({id:'blank',width:800,height:1000});
  const result=makeLayout(input,project.settings);project.rects=result.rects;project.order=result.order;
  if(project.settings.message.trim()){const from=project.order.indexOf('blank');let to=0;project.rects.forEach((r,i)=>{const b=project.rects[to];if(r.x+r.w+r.y+r.h>b.x+b.w+b.y+b.h)to=i;});[project.order[from],project.order[to]]=[project.order[to],project.order[from]];}
}
const EPS=1e-7;
function buildTree(rects,indices,bounds,nodes){
  if(indices.length===1)return {index:indices[0]};
  for(const vertical of [true,false]){
    const pos=vertical?'x':'y',size=vertical?'w':'h';
    const cuts=[...new Set(indices.flatMap(i=>[rects[i][pos],rects[i][pos]+rects[i][size]]))].filter(v=>v>bounds[pos]+EPS&&v<bounds[pos]+bounds[size]-EPS).sort((a,b)=>Math.abs(a-bounds[pos]-bounds[size]/2)-Math.abs(b-bounds[pos]-bounds[size]/2));
    for(const cut of cuts){
      const left=indices.filter(i=>rects[i][pos]+rects[i][size]<=cut+EPS),right=indices.filter(i=>rects[i][pos]>=cut-EPS);
      if(!left.length||!right.length||left.length+right.length!==indices.length)continue;
      const ratio=(cut-bounds[pos])/bounds[size],a={...bounds,[size]:cut-bounds[pos]},b={...bounds,[pos]:cut,[size]:bounds[pos]+bounds[size]-cut};
      const node={vertical,ratio,original:ratio};nodes.push(node);node.a=buildTree(rects,left,a,nodes);node.b=buildTree(rects,right,b,nodes);return node;
    }
  }
  throw Error('This layout cannot be split into rectangular groups');
}
function flatten(node,bounds,out){
  if(node.index!==undefined){out[node.index]=bounds;return;}
  if(node.vertical){flatten(node.a,{...bounds,w:bounds.w*node.ratio},out);flatten(node.b,{...bounds,x:bounds.x+bounds.w*node.ratio,w:bounds.w*(1-node.ratio)},out);}
  else{flatten(node.a,{...bounds,h:bounds.h*node.ratio},out);flatten(node.b,{...bounds,y:bounds.y+bounds.h*node.ratio,h:bounds.h*(1-node.ratio)},out);}
}
export function cropLoss(rects,order,photos,band){const ratios=new Map(photos.map(p=>[p.id,p.width/p.height]));return rects.reduce((s,r,i)=>s+Math.abs(Math.log((r.w*1.48/(r.h*band))/(ratios.get(order[i])||.8))),0);}
export function movePhoto(project,id,targetIndex){
  const from=project.order.indexOf(id),target=project.order[targetIndex];
  if(from<0||targetIndex<0||targetIndex>=project.order.length||from===targetIndex||target==='blank')return false;
  [project.order[from],project.order[targetIndex]]=[target,id];
  const nodes=[];
  try{
    const tree=buildTree(project.rects,project.rects.map((_,i)=>i),{x:0,y:0,w:1,h:1},nodes);
    let best=project.rects.map(r=>({...r})),loss=cropLoss(best,project.order,project.photos,project.settings.band);
    for(let pass=0;pass<3;pass++)for(const node of nodes){
      const current=node.ratio;let chosen=current;
      for(const delta of [-.08,-.035,.035,.08]){
        node.ratio=Math.max(Math.max(.12,node.original-.18),Math.min(Math.min(.88,node.original+.18),current+delta));
        const rects=[];flatten(tree,{x:0,y:0,w:1,h:1},rects);
        if(rects.some(r=>r.w<.025||r.h<.055))continue;
        const trial=cropLoss(rects,project.order,project.photos,project.settings.band);
        if(trial<loss-1e-6){loss=trial;chosen=node.ratio;best=rects;}
      }
      node.ratio=chosen;
    }
    project.rects=best;
  }catch{/* A legacy non-guillotine layout can still swap and fit its photos. */}
  for(const p of project.photos)if(p.id===id||p.id===target)Object.assign(p,{zoom:1,fx:.5,fy:.5});
  return true;
}
export function removePhotos(project,ids){const removed=new Set(ids);project.photos=project.photos.filter(p=>!removed.has(p.id));if(removed.has(project.settings.heroId))project.settings.heroId=null;compose(project);}
export function geometryValid(rects,count){if(rects.length!==count)return false;if(!count)return true;if(Math.abs(rects.reduce((s,r)=>s+r.w*r.h,0)-1)>1e-6)return false;for(let i=0;i<count;i++){const a=rects[i];if(!['x','y','w','h'].every(k=>Number.isFinite(a[k]))||a.x<0||a.y<0||a.w<=0||a.h<=0||a.x+a.w>1+EPS||a.y+a.h>1+EPS)return false;for(let j=i+1;j<count;j++){const b=rects[j];if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>EPS&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>EPS)return false;}}return true;}
