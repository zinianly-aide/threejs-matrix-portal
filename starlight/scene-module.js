import * as T from '../vendor/three.module.js';
import {outlines} from './outlines.js';
import {DEFAULT_TEXT,normalizeText,layoutText,animateCustom,textCode,textIndex,buildSequence} from './custom-text.js?v=10';

export function createStarlight(renderer,{header,win}){
let avatarStyle=0,bendStrength=1,optimized=true,lastBG=-Infinity,lastBGPhase=-1,perf={bg:0,tiles:0,submit:0};
const W=1280,H=720,bg=document.createElement('canvas'),c=bg.getContext('2d');bg.width=W;bg.height=H;
let seed=2027;function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const mix=(a,b,t)=>a+(b-a)*t,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
function radial(x,y,r,stops){let g=c.createRadialGradient(x,y,0,x,y,r);stops.forEach(([p,v])=>g.addColorStop(p,v));return g}
const stars=Array.from({length:440},()=>{let edge=rand()<.4;return {x:edge?(rand()<.5?rand()*180:W-rand()*180):rand()*W,y:edge?rand()*H:H*(.56+.43*rand()),r:.6+Math.pow(rand(),4)*7,col:rand()<.4?'255,210,113':rand()<.45?'90,215,255':'183,173,255',p:rand()*6.28,s:.5+rand()*1.6}});
const base=document.createElement('canvas');base.width=W;base.height=H;
function makeBG(){c.fillStyle=radial(640,155,770,[[0,'#0d268e'],[.46,'#081b70'],[1,'#05082d']]);c.fillRect(0,0,W,H);c.fillStyle=radial(640,646,500,[[0,'#0758ff88'],[.25,'#1238c647'],[1,'#00105200']]);c.fillRect(0,360,W,360);
for(let side of [-1,1]){c.save();c.translate(640,0);c.scale(side,1);for(let i=0;i<12;i++){let x=577+i*5;c.beginPath();c.moveTo(x,-45);c.bezierCurveTo(x+14,180,643-i*5,430,498-i*7,576);c.bezierCurveTo(438-i*9,652,300-i*4,680,100,700);c.strokeStyle=i%3===0?'#bcb0ff':'#3858ff';c.globalAlpha=i%3===0?.9:.11;c.lineWidth=i%3===0?1.9:6+i*1.4;c.shadowColor=i%3===0?'#b5a1ff':'#2455ff';c.shadowBlur=i%3===0?15:30;c.stroke()}c.restore()}
c.save();c.translate(640,668);for(let i=0;i<8;i++){c.beginPath();c.ellipse(0,0,525-i*43,36-i*3,0,0,Math.PI*2);c.strokeStyle=i%3===0?'#9ba9ff':'#205bff';c.globalAlpha=i%3===0?.8:.35;c.lineWidth=i%3===0?2:1;c.shadowColor='#336eff';c.shadowBlur=14;c.stroke()}c.restore();c.fillStyle=radial(640,632,70,[[0,'#e6f9ff'],[.035,'#79d7ff'],[.19,'#0669ff88'],[1,'#0055ff00']]);c.fillRect(555,547,170,170);base.getContext('2d').drawImage(bg,0,0)}
makeBG();
function drawBGOriginal(t,win){c.drawImage(base,0,0);for(const s of stars){let a=.3+.6*(.5+.5*Math.sin(t*s.s+s.p));c.fillStyle='rgba('+s.col+','+a+')';c.shadowColor='rgba('+s.col+',.8)';c.shadowBlur=s.r>3?9:3;c.beginPath();c.arc(s.x,s.y-Math.sin(t*.45+s.p)*8,s.r,0,6.283);c.fill()}c.shadowBlur=0;if(win)for(let i=0;i<360;i++){let q=stars[i];c.save();c.translate(q.x+Math.sin(t*1.8+q.p)*28,(q.y+(t-28)*95*q.s)%H);c.rotate(t*2+q.p);c.fillStyle=i%5===0?'#fff4b0':'#d4ac5a';c.globalAlpha=.45+.35*Math.sin(q.p+t)**2;c.fillRect(0,0,2.6,4.4);c.restore()}}
const starSprites=new Map();
function glowSprite(col,r){
 const radius=Math.max(.75,Math.round(r*2)/2),key=col+':'+radius;
 if(starSprites.has(key))return starSprites.get(key);
 const cv=document.createElement('canvas'),side=Math.ceil((radius+12)*2);cv.width=cv.height=side;
 const x=cv.getContext('2d'),mid=side/2,blur=radius>3?9:3;
 x.fillStyle='rgba('+col+',1)';x.shadowColor='rgba('+col+',.8)';x.shadowBlur=blur;x.beginPath();x.arc(mid,mid,radius,0,Math.PI*2);x.fill();
 starSprites.set(key,cv);return cv;
}
for(const s of stars)s.sprite=glowSprite(s.col,s.r);
function drawBG(t,win){
 if(!optimized||win){drawBGOriginal(t,win);return;}
 c.globalAlpha=1;c.shadowBlur=0;c.drawImage(base,0,0);
 for(const s of stars){c.globalAlpha=.3+.6*(.5+.5*Math.sin(t*s.s+s.p));const a=s.sprite;c.drawImage(a,s.x-a.width/2,s.y-Math.sin(t*.45+s.p)*8-a.height/2);}
 c.globalAlpha=1;
}
// Animated floor rings, flowing side highlights and outward-moving sparks.
function drawMotion(t,active){
 c.save();c.globalCompositeOperation='lighter';
 const strength=active?1:.48;
 for(let i=0;i<5;i++){
  const pulse=(t*.65+i/5)%1;
  c.beginPath();c.ellipse(640,653,125+pulse*411,9+pulse*29,0,0,Math.PI*2);
  c.strokeStyle='rgba(78,135,255,'+((1-pulse)*.34*strength)+')';c.lineWidth=1.5;c.shadowBlur=12;c.shadowColor='#567fff';c.stroke();
 }
 for(let side of [-1,1]){
  for(let i=0;i<7;i++){
   let u=(t*(.36+i*.019)+i*.147)%1, v=Math.max(0,u-.045);
   function edge(x){return [640+side*(608-200*x*x-330*x*x*x),H*x]}
   let a=edge(v),b=edge(u),g=c.createLinearGradient(a[0],a[1],b[0],b[1]);
   g.addColorStop(0,'#6284ff00');g.addColorStop(1,i%3===0?'#e4c7ffcc':'#85beffbb');
   c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=1.5+(i%3);c.strokeStyle=g;c.shadowBlur=14;c.shadowColor='#907bff';c.stroke();
  }
 }
 for(let i=0;i<52;i++){
  let a=stars[i],u=(t*(.13+.09*a.s)+a.p)%1,rad=90+u*520,phi=a.p+.18*t;
  let x=640+Math.cos(phi)*rad,y=370+Math.sin(phi)*rad*.56;
  c.globalAlpha=(Math.sin(u*Math.PI)**2)*strength*.6;c.fillStyle=i%6===0?'#ffd695':'#83bcff';c.shadowBlur=6;c.shadowColor=c.fillStyle;
  c.beginPath();c.arc(x,y,1+a.r*.25,0,Math.PI*2);c.fill();
 }
 c.restore();
}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,16/9,.1,100);camera.position.z=14.25;
const bgTexture=new T.CanvasTexture(bg);bgTexture.colorSpace=T.SRGBColorSpace;bgTexture.generateMipmaps=false;bgTexture.minFilter=T.LinearFilter;scene.background=bgTexture;
const names=['何嘉欣','高洋','孙丽','杨慧','孙子涵','罗丽','刘磊','马明','朱芳','黄慧','王杰','李欣','张宇','陈晨','赵阳','林雪','周敏','徐飞','吴昊','郑颖','刘明','王悦','李娜','张鑫','陈涛','周宁','方琪','许诺','沈佳','陆晨','苏雨','叶青'];
const palette=[['#2051cc','#417be5'],['#5640bf','#9673ed'],['#07879d','#45c6c5']];
const atlas=document.createElement('canvas');atlas.width=1024;atlas.height=768;const ac=atlas.getContext('2d');
for(let i=0;i<96;i++){let x=(i%8)*128,y=Math.floor(i/8)*64,co=palette[i%3],g=ac.createLinearGradient(x,y,x+128,y+64);g.addColorStop(0,co[0]);g.addColorStop(1,co[1]);ac.fillStyle=g;ac.fillRect(x+2,y+2,124,60);ac.strokeStyle='#b7cfff88';ac.lineWidth=2;ac.strokeRect(x+3,y+3,122,58);ac.fillStyle='#fff';ac.font='bold 23px "PingFang SC",sans-serif';ac.textAlign='center';ac.textBaseline='middle';ac.fillText(names[Math.floor(i/3)],x+64,y+32)}
const tex=new T.CanvasTexture(atlas);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
let textConfig=normalizeText(DEFAULT_TEXT),layouts=textConfig.words.map(w=>layoutText(w,textConfig)),texts=layouts.map(x=>x.points);
const N=600,M=150,SCATTER=144,SHELL=168;
const isText=type=>textIndex(type)>=0&&textIndex(type)<texts.length;
let timeline=buildSequence(textConfig),seq=timeline.seq;
const geo=new T.PlaneGeometry(1,1),uvCell=new Float32Array(N*2),fade=new Float32Array(N),scatter=Array.from({length:N},()=>new T.Vector3((rand()-.5)*17,(rand()-.5)*10,(rand()-.5)*5)),angles=Array.from({length:N},()=>[rand()*6.283,rand()*6.283,rand()*6.283]),counts=[0,0,0];
for(let i=0;i<N;i++){let r=rand(),color=r<.47?0:r<.82?1:2;counts[color]++;let id=Math.floor(rand()*32)*3+color;uvCell[i*2]=id%8;uvCell[i*2+1]=Math.floor(id/8)}
const originalCells=uvCell.slice();
geo.setAttribute('cell',new T.InstancedBufferAttribute(uvCell,2));geo.setAttribute('visibility',new T.InstancedBufferAttribute(fade,1));
const photoPage=new Float32Array(N),photoPageAttr=new T.InstancedBufferAttribute(photoPage,1);geo.setAttribute('photoPage',photoPageAttr);
const curvedGeo=new T.PlaneGeometry(1,1,4,3);curvedGeo.setAttribute('cell',geo.attributes.cell);curvedGeo.setAttribute('visibility',geo.attributes.visibility);curvedGeo.setAttribute('photoPage',photoPageAttr);
const msaa=renderer.getContext().getParameter(renderer.getContext().SAMPLES)>1;
const mat=new T.ShaderMaterial({uniforms:{atlas:{value:tex},atlas1:{value:tex},atlas2:{value:tex},atlas3:{value:tex},atlasGrid:{value:new T.Vector2(8,12)},photoInset:{value:new T.Vector2(0,0)},avatarShape:{value:0},sphereBend:{value:0}},vertexShader:'uniform float sphereBend; uniform vec2 atlasGrid; uniform vec2 photoInset; attribute vec2 cell; attribute float photoPage; varying float vPhotoPage; attribute float visibility; varying vec2 vUv; varying vec2 vLocal; varying float vFade; void main(){vPhotoPage=photoPage;vLocal=uv;vUv=(mix(photoInset,vec2(1.0)-photoInset,uv)+vec2(cell.x,atlasGrid.y-1.0-cell.y))/atlasGrid;vFade=visibility;vec3 pos=position;vec2 localWorld=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));float R=3.65;pos.z-=sphereBend*(R-sqrt(max(0.001,R*R-dot(localWorld,localWorld))));gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(pos,1.0);}',fragmentShader:'uniform sampler2D atlas; uniform sampler2D atlas1; uniform sampler2D atlas2; uniform sampler2D atlas3; varying float vPhotoPage; uniform float avatarShape; varying vec2 vUv; varying vec2 vLocal; varying float vFade; void main(){vec4 c;if(vPhotoPage<.5)c=texture2D(atlas,vUv);else if(vPhotoPage<1.5)c=texture2D(atlas1,vUv);else if(vPhotoPage<2.5)c=texture2D(atlas2,vUv);else c=texture2D(atlas3,vUv); if(vFade<.01||c.a<.2)discard; if(avatarShape>0.5){float radius=avatarShape>1.5?0.44:0.465; float d=length((vLocal-0.5)*vec2(1.0,0.94));float aa=max(fwidth(d),0.002);float edge=smoothstep(radius-aa*.65,radius+aa*.65,d);if(edge>=1.0)discard;if(avatarShape>1.5){float ring=smoothstep(radius-0.036-aa,radius-0.036+aa,d);c.rgb=mix(c.rgb,vec3(0.83,0.65,0.32),ring*0.90);}else{float ring=smoothstep(radius-0.022-aa,radius-0.022+aa,d);c.rgb=mix(c.rgb,vec3(0.82,0.89,0.96),ring*0.72);}c.a*=1.0-edge;}gl_FragColor=vec4(c.rgb,c.a*vFade);\n#include <colorspace_fragment>\n}',side:T.DoubleSide,transparent:!msaa,alphaToCoverage:msaa,depthWrite:true});
const mesh=new T.InstancedMesh(geo,mat,N);mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
const p=new T.Vector3(),q=new T.Quaternion(),q1=new T.Quaternion(),q2=new T.Quaternion(),normal=new T.Vector3(),zaxis=new T.Vector3(0,0,1),rot=new T.Quaternion(),yaxis=new T.Vector3(0,1,0),o=new T.Object3D(),eu=new T.Euler();
const pcv=document.createElement('canvas');pcv.width=512;pcv.height=700;let pc=pcv.getContext('2d');
let prizeInfo={name:'幸运奖',detail:'',count:3};
function prizeDraw(){pc.clearRect(0,0,512,700);let g=pc.createLinearGradient(0,0,0,700);g.addColorStop(0,'#2442a1');g.addColorStop(.4,'#0c225e');g.addColorStop(1,'#2a2468');pc.fillStyle=g;pc.beginPath();pc.roundRect(9,9,494,682,32);pc.fill();pc.lineWidth=5;pc.strokeStyle='#f0cd75';pc.stroke();pc.strokeStyle='#9e7746';pc.strokeRect(22,22,468,655);let light=pc.createRadialGradient(256,257,10,256,257,220);light.addColorStop(0,'#fff4b5');light.addColorStop(.27,'#ffc65e99');light.addColorStop(1,'#ffb53b00');pc.fillStyle=light;pc.fillRect(30,30,452,450);pc.strokeStyle='#f7d788';pc.lineWidth=5;pc.beginPath();pc.ellipse(256,357,200,35,0,0,6.283);pc.stroke();pc.shadowColor='#ffcd60';pc.shadowBlur=28;pc.fillStyle='#ffe4a1';pc.fillRect(180,210,152,111);pc.fillStyle='#bd7e27';pc.fillRect(247,210,20,111);pc.fillStyle='#fff1b7';pc.fillRect(164,195,184,27);pc.lineWidth=10;pc.strokeStyle='#ffe5a7';pc.beginPath();pc.ellipse(226,180,34,16,.5,0,6.283);pc.ellipse(286,180,34,16,-.5,0,6.283);pc.stroke();pc.shadowBlur=0;pc.textAlign='center';pc.font='bold 47px "PingFang SC",sans-serif';pc.fillStyle='#eef6ff';pc.fillText(prizeInfo.name,256,455,440);pc.fillStyle='#ffe59a';pc.font='bold 44px "PingFang SC",sans-serif';pc.fillText(prizeInfo.detail||'幸运嘉宾即将揭晓',256,535,440);pc.font='25px "PingFang SC",sans-serif';pc.fillStyle='#d9e6ff';pc.fillText('本轮名额 '+prizeInfo.count,256,606,440)}
prizeDraw();let pt=new T.CanvasTexture(pcv);pt.colorSpace=T.SRGBColorSpace;let prize=new T.Mesh(new T.PlaneGeometry(3.05,4.17),new T.MeshBasicMaterial({map:pt,transparent:true}));prize.position.set(0,.12,0);scene.add(prize);
win.innerHTML=names.slice(0,10).map(n=>'<div class="winner">'+n+'</div>').join('');
function setPrize(info){
 const next={name:String(info.name||'幸运奖'),detail:String(info.detail||''),count:Number(info.count)||1};
 if(JSON.stringify(next)===JSON.stringify(prizeInfo)&&header.querySelector('h1').textContent===next.name)return;
 prizeInfo=next;header.querySelector('h1').textContent=next.name;
 header.querySelector('.sub').textContent=next.detail||'本轮名额 '+next.count+' 人';
 prizeDraw();pt.needsUpdate=true;
}
const shellDirs=Array.from({length:SHELL},(_,i)=>{const y=1-2*(i+.5)/SHELL,r=Math.sqrt(1-y*y),phi=i*2.399963;return new T.Vector3(r*Math.cos(phi),y,r*Math.sin(phi));});
function state(type,i,t,out,quat){
 const a=angles[i];quat.identity();
 if(isText(type)){const k=textIndex(type),pts=texts[k],size=layouts[k].tile;if(i<pts.length){animateCustom(pts[i],t,k,out,quat,textConfig.motion);return [size,size*.94,1]}out.copy(scatter[i]);return [size,size*.94,0]}
 if(type===3){
  if(i>=SCATTER){out.set(0,0,-20);return [.01,.01,0]}
  // Evenly spaced drifting portraits instead of a dense cloud.
  const col=i%16,row=Math.floor(i/16);out.set((col-7.5)*.94+.16*Math.sin(t*.65+a[0]),(row-4)*.81+.16*Math.cos(t*.57+a[1]),.38*Math.sin(a[2]+t*.4));
  quat.setFromEuler(eu.set(.12*Math.sin(a[0]+t*.5),.16*Math.cos(a[1]+t*.45),.09*Math.sin(a[2]+t*.5)));return [.58,.545,1];
 }
 if(type===4){
  if(i>=SHELL){out.set(0,0,-20);return [.01,.01,0]}
  normal.copy(shellDirs[i]);out.copy(normal).multiplyScalar(3.65);
 }else if(type===5){
  if(i>=150){out.set(0,0,-20);return [.01,.01,0]}
  const face=i%6,k=Math.floor(i/6),u=(k%5-2)*1.26,v=(Math.floor(k/5)-2)*1.26;
  normal.set(0,0,0);normal.setComponent(Math.floor(face/2),face%2?1:-1);
  if(face<2)out.set(normal.x*3.2,v,u);else if(face<4)out.set(u,normal.y*3.2,v);else out.set(u,v,normal.z*3.2);
 }else if(type===6){
  if(i>=144){out.set(0,0,-20);return [.01,.01,0]}
  const k=i%24,row=Math.floor(i/24),phi=k/24*6.283;normal.set(Math.cos(phi),0,Math.sin(phi));out.copy(normal).multiplyScalar(4.22);out.y=(row-2.5)*1.22;
 }else{out.set(0,0,-20);return [.01,.01,0]}
 rot.setFromAxisAngle(shapeAxis,t*.48+.06*Math.sin(t*.75));out.applyQuaternion(rot);normal.applyQuaternion(rot);quat.setFromUnitVectors(zaxis,normal);
 // V13.1: slightly more breathing room on solid shapes only.
 const size=type===4?.72:type===5?.82:.79;return [size,size*.94,1];
}
const shapeAxis=new T.Vector3(.12,1,.09).normalize();
let lastT=0,avatarMode=false,avatarCount=0,lastState=null;
const tmpA=new T.Vector3(),tmpB=new T.Vector3(),qa=new T.Quaternion(),qb=new T.Quaternion(),lift=new T.Vector3();
const mod=(n,m)=>((n%m)+m)%m;
function phaseAt(t,force=null){if(force!==null)return {target:force,prev:force,blend:1};let idx=0;for(let j=0;j<seq.length;j++)if(t>=seq[j][0])idx=j;let target=seq[idx][1],prev=idx?seq[idx-1][1]:target,blend=idx?ease((t-seq[idx][0])/(target===7?.6:2.5)):1;return {target,prev,blend}}
function transform(i,t,ph,out,quat){
 let {prev,target,blend}=ph;
 if(target===7){if(prev===7){out.set(0,0,-20);quat.identity();return [.01,.01,0]}const a=state(prev,i,t,out,quat);return [a[0],a[1],a[2]*(1-blend)]}
 if(optimized&&(prev===target||blend>=1))return state(target,i,t,out,quat);
 let a=state(prev,i,t,tmpA,qa),b=state(target,i,t,tmpB,qb);
 // Hidden cards start/end near their visible position rather than the far clipping plane.
 if(a[2]===0&&b[2]>0){tmpA.copy(tmpB);qa.copy(qb)}
 if(b[2]===0&&a[2]>0){tmpB.copy(tmpA);qb.copy(qa)}
 out.lerpVectors(tmpA,tmpB,blend);quat.slerpQuaternions(qa,qb,blend);
 return [mix(a[0],b[0],blend),mix(a[1],b[1],blend),mix(a[2],b[2],blend)];
}
function sourceCount(type){return isText(type)?texts[textIndex(type)].length:type===3?SCATTER:type===4?SHELL:type===5?150:type===6?144:0}
function render(t,force=null){
 let ph=phaseAt(t,force),{target,prev,blend}=ph,winners=target===7;
 header.style.opacity=target>=4&&target<=6?'0':'1';win.style.opacity=winners?String(ease((t-28.2)/.7)):'0';
 prize.visible=target>=4&&target<=6;mesh.visible=!winners||blend<.999;

 const begin=performance.now();
 const blending=blend<.999||!msaa;if(mat.transparent!==blending){mat.transparent=blending;mat.alphaToCoverage=msaa&&!blending;mat.needsUpdate=true;}
 const bend=bendStrength*((prev===4?1:0)*(1-blend)+(target===4?1:0)*blend);
 mat.uniforms.sphereBend.value=bend;mesh.geometry=bend>0.0001?curvedGeo:geo;
 // Static star field: one texture upload, no animated canvas redraw or flying cards.
 if(lastBG===-Infinity){drawBG(0,false);bgTexture.needsUpdate=true;lastBG=0;}
 const bgEnd=performance.now();
 mesh.count=Math.min(N,Math.max(sourceCount(target),blend<1?sourceCount(prev):0));
 if(mesh.visible){
  for(let i=0;i<mesh.count;i++){const a=transform(i,t,ph,p,q);o.position.copy(p);o.quaternion.copy(q);o.scale.set(a[0],avatarMode?a[0]*.94:a[1],1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);fade[i]=a[2];}
  mesh.instanceMatrix.needsUpdate=true;geo.attributes.visibility.needsUpdate=true;
 }
 const breath=1+.027*(isText(target)?textConfig.motion/100:1)*Math.sin(t*1.03);mesh.scale.setScalar(breath);
 const tileEnd=performance.now();renderer.render(scene,camera);lastT=t;perf={bg:bgEnd-begin,tiles:tileEnd-bgEnd,submit:performance.now()-tileEnd};
 lastState={t,tiles:N,textCounts:texts.map(a=>a.length),colorCounts:counts,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,phase:target,transition:prev!==target&&blend<.999,extraFlying:0,shell:target===4?SHELL:0,emitRate:0,visibleFlying:0,avatarMode,avatarCount,avatarCapacity:N,words:textConfig.words.slice(),currentWord:isText(target)?textConfig.words[textIndex(target)]:null,textLimit:textConfig.limit,layoutRows:layouts.map(l=>l.rows),layoutBounds:layouts.map(l=>({width:l.width,height:l.height})),motion:textConfig.motion,dwell:textConfig.dwell,avatarStyle,sphereBend:bend,geometryTriangles:mesh.geometry.index.count/3,msaa};
 return lastState;
}

const nameCells=originalCells.slice();
let activeLayout=null;
function setPhotoIds(ids){if(!avatarMode||!activeLayout)return;const {cols,capacity}=activeLayout;for(let i=0;i<ids.length&&i<N;i++){const id=ids[i],k=id%capacity;uvCell[i*2]=k%cols;uvCell[i*2+1]=Math.floor(k/cols);photoPage[i]=Math.floor(id/capacity);}geo.attributes.cell.needsUpdate=true;photoPageAttr.needsUpdate=true;}
function setAtlas(texture,layout,count,pages=[]){
 activeLayout=layout;
 avatarMode=!!texture&&count>0;avatarCount=avatarMode?count:0;mat.uniforms.avatarShape.value=avatarMode?avatarStyle:0;
 mat.uniforms.atlas.value=avatarMode?texture:tex;for(let i=1;i<=3;i++)mat.uniforms["atlas"+i].value=avatarMode?(pages[i]||texture):tex;
 mat.uniforms.atlasGrid.value.set(avatarMode?layout.cols:8,avatarMode?layout.rows:12);
 // Parent crops to its rectangular face. Star cards crop the same image centrally, without stretching.
 const pad=avatarMode?((layout.pad||0)+.5)/layout.cell:0;
 const photoAspect=(2.145*.95)/(1.875*.944),cardAspect=1/.94;
 mat.uniforms.photoInset.value.set(avatarMode?pad+(1-2*pad)*Math.max(0,(1-cardAspect/photoAspect)/2):0,pad);
 if(avatarMode){
  for(let i=0;i<N;i++){let k=i%count;originalCells[i*2]=k%layout.cols;originalCells[i*2+1]=Math.floor(k/layout.cols)}
  const cv=texture.image;
  win.replaceChildren();
  for(let i=0;i<10;i++){const k=i%count,x=k%layout.cols*layout.cell,y=Math.floor(k/layout.cols)*layout.cell;
   const d=document.createElement('div');d.className='winner';const thumb=document.createElement('canvas');thumb.width=thumb.height=128;
   const w=layout.cell*(cardAspect/photoAspect);thumb.getContext('2d').drawImage(cv,x+(layout.cell-w)/2,y,w,layout.cell,0,0,128,128);
   d.appendChild(thumb);const label=document.createElement('span');label.textContent='演示 '+String(i+1).padStart(2,'0');d.appendChild(label);win.appendChild(d);
  }
 }else{originalCells.set(nameCells);win.innerHTML=names.slice(0,10).map(n=>'<div class="winner">'+n+'</div>').join('')}
 uvCell.set(originalCells);photoPage.fill(0);geo.attributes.cell.needsUpdate=true;photoPageAttr.needsUpdate=true;if(avatarMode)setPhotoIds(Array.from({length:N},(_,i)=>i%count));
}
function configureText(raw){
 const cfg=normalizeText(raw),next=cfg.words.map(w=>layoutText(w,cfg)),schedule=buildSequence(cfg);
 textConfig=cfg;layouts=next;texts=next.map(l=>l.points);timeline=schedule;seq=schedule.seq;lastBG=-Infinity;
 return getTextConfig();
}
function getTextConfig(){return {config:{...textConfig,words:textConfig.words.slice()},counts:texts.map(x=>x.length),rows:layouts.map(x=>x.rows),bounds:layouts.map(x=>({width:x.width,height:x.height})),duration:timeline.duration,starts:seq.filter(x=>isText(x[1])).slice(0,texts.length).map(x=>x[0]),sequence:seq.map(x=>x.slice())};}
const visMatrix=new T.Matrix4(),visPos=new T.Vector3(),visNormal=new T.Vector3(),visEye=new T.Vector3(),visProj=new T.Vector3();
function getPhotoVisibility(){
 const solid=lastState&&[4,5,6].includes(lastState.phase),out=[];
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,visMatrix);visPos.setFromMatrixPosition(visMatrix).multiplyScalar(mesh.scale.x);
  visNormal.setFromMatrixColumn(visMatrix,2).normalize();visEye.copy(camera.position).sub(visPos).normalize();
  const dot=visEye.dot(visNormal);visProj.copy(visPos).project(camera);
  const inside=Math.abs(visProj.x)<.96&&Math.abs(visProj.y)<.96&&Math.abs(visProj.z)<1&&fade[i]>.8;
  out.push({front:inside&&dot>.50&&(!solid||visPos.z>0.3),replace:inside&&(solid?Math.abs(dot)<.18:true)});
 }
 return out;
}
return {render,setAtlas,setPhotoIds,getPhotoVisibility,setBend(v){bendStrength=v?1:0;},setAvatarStyle(v){avatarStyle=v;mat.uniforms.avatarShape.value=avatarMode?v:0;},getAvatarStyle:()=>avatarStyle,setPrize,getPrize:()=>({...prizeInfo}),configureText,getTextConfig,getState:()=>lastState,scene,camera,cardCount:N,getPerf:()=>perf,setOptimized(v){optimized=v;lastBG=-Infinity;},getActiveCount:()=>mesh.count};
}
