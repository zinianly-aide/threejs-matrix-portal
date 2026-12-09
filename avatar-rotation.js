// Presentation only; independent of the lottery.
export function createRotation(total,random=Math.random){
 total=Math.max(0,Math.floor(total));const order=Array.from({length:total},(_,i)=>i);
 for(let i=total-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 const counts=new Uint32Array(total);let slots=[],cursor=0,elapsed=0,changes=0,seen=0,completed=0,mode='',lastTick=-Infinity;
 function pick(used){
  if(!total)return -1;
  let best=-1,score=Infinity,offset=-1;
  for(let j=0;j<total;j++){const k=(cursor+j)%total,id=order[k];if(used.has(id))continue;
   if(counts[id]<score){best=id;score=counts[id];offset=k;if(!score)break;}}
  if(best<0){best=order[cursor%total];offset=cursor%total;}
  cursor=(offset+1)%total;return best;
 }
 function resize(n,nextMode){
  if(nextMode!==mode){slots=[];mode=nextMode;}
  if(slots.length>n)slots.length=n;
  const used=new Set(slots.map(s=>s.id));
  while(slots.length<n){const id=pick(used);used.add(id);slots.push({id,age:0,dwell:0,shown:false});}
 }
 function tick(now,n,kind,visibility,enabled=true){
  if(!total||!enabled){lastTick=now;return null;}
  if(now-lastTick<200)return null;
  const dt=Math.min(.25,Math.max(0,(now-lastTick)/1000));lastTick=now;elapsed+=dt;
  const oldMode=mode,oldLength=slots.length;resize(n,kind);
  let dirty=oldMode!==mode||oldLength!==n;
  for(let i=0;i<slots.length;i++){
   const s=slots[i];if(oldMode!==mode||i>=oldLength)continue;s.age+=dt;
   if(visibility[i]?.front){s.dwell+=dt;if(s.dwell>=.8&&!s.shown){s.shown=true;if(counts[s.id]++===0)seen++;}}
  }
  if(seen===total&&counts.every(v=>v>completed)){completed++;for(let i=total-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}cursor=0;}
  const candidates=slots.map((s,i)=>({s,i})).filter(({s,i})=>s.shown&&s.age>=2.6&&visibility[i]?.replace);
  candidates.sort((a,b)=>b.s.age-a.s.age);
  const batch=Math.max(1,Math.ceil(n*.022)),used=new Set(slots.map(s=>s.id));
  if(total>n)for(const {s,i} of candidates.slice(0,batch)){
   const id=pick(used);if(id===s.id||used.has(id))continue;
   used.delete(s.id);used.add(id);slots[i]={id,age:0,dwell:0,shown:false};changes++;dirty=true;
  }
  return dirty?slots.map(s=>s.id):null;
 }
 return {tick,resetClock(now){lastTick=now},getIds:()=>slots.map(s=>s.id),stats:()=>({total,seen,remaining:total-seen,round:completed+1,changes,elapsed:Math.round(elapsed),min:total?Math.min(...counts):0,max:total?Math.max(...counts):0,mode,active:slots.length}),counts:()=>Array.from(counts)};
}
