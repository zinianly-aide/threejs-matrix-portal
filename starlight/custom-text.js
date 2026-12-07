import * as T from '../vendor/three.module.js';
export const DEFAULT_TEXT=Object.freeze({words:['喜气洋洋','再创辉煌','星河璀璨','2027','携手共创美好未来'],font:'kai',limit:1600,dwell:10,motion:50});
export const FONT_STACKS={kai:'"Kaiti SC","STKaiti","KaiTi","AR PL UKai CN","Noto Serif CJK SC",serif',hei:'"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif',song:'"Songti SC","SimSun","Noto Serif CJK SC",serif',round:'"Yuanti SC","YouYuan","PingFang SC",sans-serif'};
const cache=new Map();
export function normalizeText(raw={}){
 const items=Array.isArray(raw.words)?raw.words:String(raw.words??DEFAULT_TEXT.words.join('\n')).split(/\r?\n/);
 const words=items.map(x=>String(x).trim()).filter(Boolean);
 if(!words.length||words.length>12)throw Error('请输入 1–12 组文字');
 if(words.some(w=>Array.from(w).length>24))throw Error('每组最多 24 个字符');
 const num=(x,f,lo,hi)=>{const v=Number(x??f);if(!Number.isFinite(v))throw Error('数值无效');return Math.max(lo,Math.min(hi,Math.round(v)))};
 return {words,font:Object.hasOwn(FONT_STACKS,raw.font)?raw.font:'kai',limit:num(raw.limit,1600,500,3000),dwell:num(raw.dwell,10,5,30),motion:num(raw.motion,50,0,100)};
}
export function layoutText(word,config){
 const key=JSON.stringify([word,config.font,config.limit]);if(cache.has(key))return cache.get(key);
 const chars=Array.from(word),rows=Math.ceil(chars.length/6),lines=[];
 for(let j=0,start=0;j<rows;j++){let n=Math.ceil((chars.length-start)/(rows-j));lines.push(chars.slice(start,start+n));start+=n;}
 const W=1440,H=660,cv=document.createElement('canvas');cv.width=W;cv.height=H;
 const ctx=cv.getContext('2d',{willReadFrequently:true}),lineH=rows===1?570:590/rows,glyphs=[];
 ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.lineJoin='round';ctx.fillStyle='#fff';ctx.strokeStyle='#fff';
 for(let row=0;row<rows;row++){
  const line=lines[row];let size=Math.min(rows===1?410:lineH*.88,lineH*.88);
  const measure=()=>{ctx.font='bold '+size+'px '+FONT_STACKS[config.font];return line.map(ch=>ctx.measureText(ch))};
  let m=measure(),gap=size*.035,wide=m.reduce((n,x)=>n+x.width,0)+gap*(line.length-1);
  if(wide>1320){size*=1320/wide;m=measure();gap=size*.035;wide=m.reduce((n,x)=>n+x.width,0)+gap*(line.length-1);}
  const ascent=Math.max(...m.map(x=>x.actualBoundingBoxAscent||size*.75)),descent=Math.max(...m.map(x=>x.actualBoundingBoxDescent||0));
  const cy=H/2+(row-(rows-1)/2)*lineH,baseline=cy+(ascent-descent)/2;
  let x=(W-wide)/2;
  ctx.lineWidth=Math.max(1.5,size*.016);
  for(let i=0;i<line.length;i++){ctx.fillText(line[i],x,baseline);ctx.strokeText(line[i],x,baseline);glyphs.push({x:x+m[i].width/2,y:cy,row});x+=m[i].width+gap;}
 }
 const d=ctx.getImageData(0,0,W,H).data;
 let l=W,r=0,top=H,b=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>100){l=Math.min(l,x);r=Math.max(r,x);top=Math.min(top,y);b=Math.max(b,y)}
 if(r<=l||b<=top)throw Error('无法采样文字：'+word);
 const mx=(l+r)/2,my=(top+b)/2,scale=Math.min(13.5/(r-l+1),(rows===1?4.4:5.3)/(b-top+1));
 // Select a uniform lattice by density. No random dropping of narrow strokes.
 function lattice(step){const pts=[];const dy=step*.94;for(let y=top+dy/2;y<=b;y+=dy)for(let x=l+step/2;x<=r;x+=step){
  if(d[(Math.round(y)*W+Math.round(x))*4+3]<110)continue;
  const v=new T.Vector3((x-mx)*scale,(my-y)*scale+.08,0);
  let nearest=glyphs[0],dist=Infinity;for(const g of glyphs){const q=(x-g.x)**2+(y-g.y)**2*1.8;if(q<dist){dist=q;nearest=g}}
  v.px=(nearest.x-mx)*scale;v.py=(my-nearest.y)*scale+.08;v.glyph=glyphs.indexOf(nearest);pts.push(v);
 }return pts}
 let step=3,pts=lattice(step);while(pts.length>config.limit&&step<100){step=Math.max(step+.5,step*Math.sqrt(pts.length/config.limit)*1.015);pts=lattice(step);}
 // Densities are caps, not promises to fill every slot; preserve coherent glyph outlines.
 if(!pts.length)throw Error('文字轮廓为空');
 if(pts.length>config.limit)pts=pts.slice(0,config.limit);
 // Shuffle deterministically for visual transitions without changing sampled positions.
 let seed=2027;for(let i=pts.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[pts[i],pts[j]]=[pts[j],pts[i]]}
 const result={points:pts,tile:Math.min(.25,step*scale*.96),rows,width:(r-l+1)*scale,height:(b-top+1)*scale,word};
 if(cache.size>=48)cache.delete(cache.keys().next().value);cache.set(key,result);return result;
}
const groupQ=new T.Quaternion(),localQ=new T.Quaternion(),groupE=new T.Euler(),localE=new T.Euler();
export function animateCustom(base,t,type,out,q,amplitude){
 const a=amplitude/100,u=t*1.32-base.glyph*.68+type*.53;
 localQ.setFromEuler(localE.set(.036*a*Math.cos(u*.93),.037*a*Math.sin(u+.8),.045*a*Math.sin(u)));
 out.set(base.x-base.px,base.y-base.py,base.z).applyQuaternion(localQ);
 out.x+=base.px;out.y+=base.py+.23*a*Math.sin(u);out.z+=.19*a*Math.cos(u);
 groupQ.setFromEuler(groupE.set(.055*a*Math.sin(t*.91+type*.3),.12*a*Math.sin(t*.72+.35+type*.4),.045*a*Math.sin(t*.88+type*.7)));
 out.applyQuaternion(groupQ);out.y+=.30*a*Math.sin(t*1.18+type*.35);out.x+=.10*a*Math.sin(t*.77+type*.45);
 q.copy(groupQ).multiply(localQ);
}
export const textCode=i=>i<3?i:i+5;
export const textIndex=code=>code<3?code:code>=8?code-5:-1;
export function buildSequence(config){
 const seq=[];let t=0;
 for(let i=0;i<config.words.length;i++){seq.push([t,textCode(i)]);t+=config.dwell+(i?2.5:0);seq.push([t,3]);t+=3;}
 for(const [shape,duration] of [[4,12],[5,11],[6,11],[4,12]]){seq.push([t,shape]);t+=duration}
 seq.push([t,0]);t+=2.5;
 return {seq,duration:t};
}
