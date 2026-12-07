import * as T from './vendor/three.module.js';
import {createMeter} from './perf-meter.js?v=6.1';
import {DEFAULT_TEXT,normalizeText,textCode} from './starlight/custom-text.js?v=7';
import {createStarlight} from './starlight/scene-module.js?v=8';
const p=new URLSearchParams(location.search), clean=p.has('clean'), fixed=p.has('t');
if(clean)document.body.classList.add('clean');
const useStarlight=p.get('scene')!=='corridor', STAR_START=23, INTRO_SCALE=useStarlight?23/17.7:1;
let STAR_DURATION=85,TOTAL=useStarlight?108:18.5;
const overlay=document.querySelector('#starOverlay'),sceneStatus=document.querySelector('#sceneStatus');
const hud=document.querySelector('#perfHud'),meter=createMeter(hud);hud.hidden=!p.has('fps');
let quality=p.get('quality')||'auto';
if(!['auto','high','low','baseline'].includes(quality))quality='auto';
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:fixed});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0x000000,1);renderer.autoClear=false;document.body.prepend(renderer.domElement);
const star=useStarlight?createStarlight(renderer,{header:document.querySelector('#starHeader'),win:document.querySelector('#starWinners')}):null;
star?.setOptimized(quality!=='baseline');
const TEXT_KEY='matrix-portal-text-v7';
let initialText=DEFAULT_TEXT;
try{const raw=localStorage.getItem(TEXT_KEY);if(raw)initialText=normalizeText(JSON.parse(raw));}catch{}
if(star){try{STAR_DURATION=star.configureText(initialText).duration;}catch{STAR_DURATION=star.configureText(DEFAULT_TEXT).duration;}TOTAL=STAR_START+STAR_DURATION;}

const grid=new T.Scene(), tunnel=new T.Scene();
const gc=new T.PerspectiveCamera(45,1,.1,200);gc.position.z=42;
const tc=new T.PerspectiveCamera(65,1,.1,120);tc.position.set(0,0,1.5);tc.lookAt(0,0,-40);
const COL=44,ROW=15,CW=1.17,CH=1, GW=COL*CW, GH=ROW;
const dummy=new T.Object3D(), geo=new T.BoxGeometry(1,1,1);
const pal=[0x00dced,0xffce57,0xffe7af,0xd6f4f4,0xc58e9e,0x593743,0x8c959e,0xffaa71];
const frontMat=new T.MeshBasicMaterial({color:0xffffff});
// Per-face tint is encoded in vertex colors; per-instance tint drives colored sides.
const baseGeo=new T.PlaneGeometry(1,1), sideGeo=geo.clone();
const colors=[];for(let i=0;i<24;i++){const face=Math.floor(i/4);const shade=[.72,.90,1,.48,1,.54][face];colors.push(shade,shade,shade)}
sideGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
const boxes=new T.InstancedMesh(sideGeo,new T.MeshBasicMaterial({vertexColors:true}),COL*ROW);
const caps=new T.InstancedMesh(baseGeo,frontMat,COL*ROW);
boxes.frustumCulled=false;caps.frustumCulled=false;grid.add(boxes,caps);
// A single atlas and per-instance UV rectangle keep all 660 portraits in one draw call.
const uvRects=new Float32Array(COL*ROW*4);
const uvAttribute=new T.InstancedBufferAttribute(uvRects,4);
baseGeo.setAttribute('photoRect',uvAttribute);
const whiteTexture=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1,T.RGBAFormat);
whiteTexture.colorSpace=T.SRGBColorSpace;whiteTexture.needsUpdate=true;
frontMat.map=whiteTexture;
frontMat.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 photoRect;').replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv=mix(photoRect.xy,photoRect.zw,vMapUv);\n#endif');
};
frontMat.customProgramCacheKey=()=> 'matrix-photo-atlas-v2';
let photoOn=p.get('photos')!=='0',photoCount=0,atlasTexture=null,currentLayout=null,loadSequence=0;
const demoUrls=Array.from({length:12},(_,i)=> './photos/portrait-'+String(i+1).padStart(2,'0')+'.jpg');
const photoStatus=document.querySelector('#photoStatus');
function atlasLayout(count,maxSize=4096){
 const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols);
 const cell=Math.min(256,Math.floor(maxSize/Math.max(cols,rows)));
 return {cols,rows,cell,width:cols*cell,height:rows*cell};
}
function fillUV(count,layout){
 const {cols,cell,width,height}=layout,pad=1.5;
 // Coprime permutation for 660 cells; each source is used once before repetition.
 for(let i=0;i<COL*ROW;i++){
  const k=((i*137+53)%(COL*ROW))%count,x=(k%cols)*cell,y=Math.floor(k/cols)*cell;
  uvRects.set([(x+pad)/width,1-(y+cell-pad)/height,(x+cell-pad)/width,1-(y+pad)/height],i*4);
 }
 uvAttribute.needsUpdate=true;
}
fillUV(1,{cols:1,cell:256,width:256,height:256});
function loadPhoto(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('图片读取失败'));im.src=src;});}
async function installPhotos(sources,label){
 const id=++loadSequence;
 photoStatus.textContent='加载 '+sources.length+' 张…';
 const loaded=[];
 // Decode in small batches and release image objects once painted.
 const limit=Math.min(sources.length,COL*ROW),maxSize=Math.min(renderer.capabilities?.maxTextureSize||4096,4096);
 const layout=atlasLayout(limit,maxSize),{cols,cell,width,height}=layout;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#252c35';ctx.fillRect(0,0,width,height);
 for(let start=0;start<limit;start+=12){
  const batch=await Promise.allSettled(sources.slice(start,Math.min(limit,start+12)).map(loadPhoto));
  if(id!==loadSequence)return;
  for(const item of batch)if(item.status==='fulfilled'){
   const im=item.value,n=loaded.length,x=(n%cols)*cell,y=Math.floor(n/cols)*cell;
   const ratio=(CW*.95)/(CH*.944),sw=Math.min(im.naturalWidth,im.naturalHeight*ratio),sh=sw/ratio;
   ctx.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,x,y,cell,cell);
   loaded.push(true);
  }
 }
 if(!loaded.length)throw new Error('没有可读取的图片');
 if(id!==loadSequence)return;
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 const previous=atlasTexture;atlasTexture=tex;photoCount=loaded.length;fillUV(photoCount,layout);
 currentLayout=layout;frontMat.map=photoOn?atlasTexture:whiteTexture;frontMat.needsUpdate=true;star?.setAtlas(photoOn?atlasTexture:null,layout,photoCount);if(previous)previous.dispose();
 photoStatus.textContent=label+' '+photoCount+' 张 / 660 格'+(photoCount<limit?'（部分读取失败）':'');
 draw();
}
function updatePhotoToggle(){
 document.querySelector('#photoToggle').textContent='照片：'+(photoOn?'开':'关');
 frontMat.map=photoOn&&atlasTexture?atlasTexture:whiteTexture;frontMat.needsUpdate=true;star?.setAtlas(photoOn?atlasTexture:null,currentLayout,photoCount);draw();
}

function rand(i){let x=Math.sin(i*127.1+311.7)*43758.5453123;return x-Math.floor(x)}
function clamp(x){return Math.max(0,Math.min(1,x))}
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
function lerp(a,b,t){return a+(b-a)*t}
const color=new T.Color(),gray=new T.Color(),tint=new T.Color(),pink=new T.Color(0xf18a9e);
const cPalette=pal.map(c=>new T.Color(c));
const materials={};
function mat(hex,light=false){const key=hex+':'+light;if(!materials[key])materials[key]=light?new T.MeshBasicMaterial({color:hex}):new T.MeshStandardMaterial({color:hex,roughness:.63,metalness:.44});return materials[key]}
function box(x,y,z,w,h,d,c,lit=false){const m=new T.Mesh(geo,mat(c,lit));m.position.set(x,y,z);m.scale.set(w,h,d);tunnel.add(m);return m}
function beam(a,b,width,depth,c,lit=false){const va=new T.Vector3(...a),vb=new T.Vector3(...b),delta=vb.clone().sub(va);const m=new T.Mesh(geo,mat(c,lit));m.position.copy(va.add(vb).multiplyScalar(.5));m.scale.set(width,delta.length(),depth);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());tunnel.add(m);return m}
const A=5.55,H=3.65,L=48;
tunnel.add(new T.AmbientLight(0x91a6bc,1.05));
const hemi=new T.HemisphereLight(0x90c9ff,0x553849,1.6);tunnel.add(hemi);
const directional=new T.DirectionalLight(0xb5e3ff,1.8);directional.position.set(0,5,6);tunnel.add(directional);
box(0,-H-.12,-L/2,2*A,.24,L,0x4b586b);
box(0,H+.12,-L/2,2*A,.24,L,0x303744);
for(const s of [-1,1]){
 box(s*(A+.12),0,-L/2,.24,H*2,L,0x242c3b);
 // Continuous ribs, floor rails and orange shoulder lights.
 for(const [x,y,w,h,c,lit] of [[.16,-H+.04,.08,.05,0x182d42,0],[.75,-H+.05,.1,.06,0x162534,0],[1.55,-H+.04,.18,.07,0x182536,0],[2.6,-H+.05,.04,.04,0x8da0a9,0],[3.2,-H+.06,.06,.04,0x141c29,0],[4.65,-H+.19,.5,.3,0x293c52,0],[4.65,-H+.38,.04,.05,0x4ca2ce,1],[5.13,-2.75,.13,.16,0x111924,0],[5.2,-2.48,.08,.09,0x6398c2,1],[5.4,2.55,.1,.09,0xff9d31,1],[5.36,2.38,.1,.045,0x8e431f,1],[.85,H-.07,.04,.045,0x51bddb,1],[1.02,H-.13,.06,.05,0x275478,1],[2.1,H-.1,.15,.1,0x141e2e,0],[4.2,H-.13,.18,.14,0x20232a,0]]){
   box(s*x,y,-L/2,w,h,L-.1,c,!!lit)
 }
 for(let z=-2;z>-L;z-=5.2){
  // Octagonal support ribs: chamfered upper and lower corners.
  const pts=[[s*2.95,H-.05,z],[s*4.82,2.48,z],[s*5.05,-1.94,z],[s*4.15,-H+.12,z]];
  for(let j=0;j<pts.length-1;j++){
    beam(pts[j],pts[j+1],.30,.40,0x5d6676);
    const a=pts[j].map((v,i)=>i===2?v+.23:v),b=pts[j+1].map((v,i)=>i===2?v+.23:v);
    beam(a,b,.07,.035,0x355f79,true);
  }
  // Inset side panels and layered sill.
  box(s*5.48,-.15,z-2.65,.18,3.28,4.3,0x30394a);
  box(s*5.34,-.12,z-2.65,.08,2.66,3.75,0x424958);
  box(s*5.28,.79,z-2.8,.06,.09,2.34,0x98a8b6,true);
  box(s*5.22,-1.75,z-2.65,.14,.14,3.95,0x14242e);
  box(s*5.14,-1.88,z-2.65,.045,.035,3.92,0xb07447,true);
  box(s*5.17,-2.20,z-2.65,.22,.35,4.25,0x374859);
  box(s*5.09,-2.12,z-2.65,.10,.06,4.12,0x5387a9,true);
  for(let n=0;n<3;n++)box(s*5.28,.55-n*.36,z-.48,.22,.19,.47,0x8c3625);
  for(let n=0;n<10;n++)box(s*3.58,H-.27,z-.4-n*.42,2.2,.11,.13,0x42454c);
 }
}
for(let z=-1;z>-L;z-=2.4){
 box(0,H-.16,z,1.2,.17,.83,0x304c62);
 box(0,H-.26,z,.91,.03,.67,0x5089aa,true);
 box(0,-H+.015,z,1.0,.025,.035,0x263d52);
}
for(let z=-4;z>-L;z-=10){
 const light=new T.PointLight(0x55aaff,18,12,2);light.position.set(0,H-.5,z);tunnel.add(light);
}
box(0,0,-L,2*A,H*2,.4,0x263442);
for(const s of [-1,1]){
 box(s*2.15,0,-L+.3,3.9,5.9,.25,0x414d60);
 for(let y=-2;y<=2;y+=.72)box(s*2.2,y,-L+.49,3.4,.09,.08,0x7c9aac,true);
 beam([s*.13,-2.85,-L+.7],[s*1.25,-.65,-L+.7],.15,.15,0x778898);
 beam([s*1.25,-.65,-L+.7],[s*1.25,.65,-L+.7],.15,.15,0x778898);
 beam([s*1.25,.65,-L+.7],[s*.13,2.85,-L+.7],.15,.15,0x778898);
}
box(0,0,-L+.85,.9,1.05,.2,0x614b4d);
// Batch static corridor meshes by material to reduce GPU draw calls.
const batches=new Map();
for(const m of [...tunnel.children])if(m.isMesh){m.updateMatrix();const a=batches.get(m.material)||[];a.push(m.matrix.clone());batches.set(m.material,a);tunnel.remove(m);}
for(const [material,matrices] of batches){const mesh=new T.InstancedMesh(geo,material,matrices.length);matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;tunnel.add(mesh);}
function stage(t){
 let wave=-100,amp=0,kind=0,opening=0;
 if(t>=.75&&t<5.8){wave=lerp(-6,50,(t-.75)/5.05);amp=1.25;kind=1}
 if(t>=6.65&&t<13.2){wave=lerp(-6,51,(t-6.65)/6.55);amp=7.4;kind=2}
 if(t>=13.6){const knots=[[13.6,0],[14,2],[15,7],[16,12],[17,20],[17.7,27]];opening=27;for(let k=1;k<knots.length;k++){if(t<knots[k][0]){opening=lerp(knots[k-1][1],knots[k][1],(t-knots[k-1][0])/(knots[k][0]-knots[k-1][0]));break}}kind=3; amp=6.8}
 for(let r=0;r<ROW;r++)for(let c=0;c<COL;c++){
  const i=r*COL+c,rx=rand(i),ry=rand(i+995),rz=rand(i+2048),x=(c-(COL-1)/2)*CW,y=((ROW-1)/2-r)*CH;
  let dist=Math.abs(c-wave+(ry-.5)*1.8),a=0,hide=false,dx=0;
  if(kind===1||kind===2){const w=kind===1?2.8:2.5;a=Math.exp(-dist*dist/(2*w*w));}
  if(kind===3){const rad=Math.abs(c-(COL-1)/2), edge=rad-opening;hide=edge<-.55;a=Math.exp(-Math.pow((edge-.65+(ry-.5)*1.2)/1.65,2)/2)*smooth((t-13.6)/.38);if(edge<.65&&!hide)dx=Math.sign(x)*CW*(.65-edge)*.7;}
  const breath=kind<3?.095*(.5+.5*Math.sin(t*1.75+c*.17+r*.12)):0;
  const z=.06+breath+amp*a*(.30+.78*rx);
  const height=CH*.944,width=CW*.95;
  if(hide){boxes.setColorAt(i,new T.Color(0x858c98));caps.setColorAt(i,new T.Color(0x858c98));dummy.position.set(0,0,-100);dummy.scale.set(0,0,0);dummy.updateMatrix();boxes.setMatrixAt(i,dummy.matrix);caps.setMatrixAt(i,dummy.matrix);continue}
  dummy.position.set(x+dx,y,z/2-.10);dummy.scale.set(width,height,z+.20);dummy.updateMatrix();boxes.setMatrixAt(i,dummy.matrix);
  gray.setRGB(.265+rx*.035,.297+rx*.035,.335+rx*.035);
  color.copy(gray);
  if(kind===1){color.lerp(pink,a*.58*(.25+ry*.75));}
  if(kind>=2){const chosen=rz<.22?0:rz<.40?1:rz<.52?2:rz<.65?3:rz<.79?4:rz<.86?5:rz<.95?6:7;color.lerp(cPalette[chosen],smooth(a*1.5));}
  boxes.setColorAt(i,color);
  dummy.position.set(x+dx,y,z+.012);dummy.scale.set(width*.985,height*.985,1);dummy.updateMatrix();caps.setMatrixAt(i,dummy.matrix);
  const grad=.91+.09*Math.cos((c/(COL-1)-.47)*Math.PI)+.05*Math.sin(r/ROW*Math.PI);
  tint.copy(gray).multiplyScalar(grad);
  if(kind===1)tint.lerp(pink,a*.45*Math.pow(ry,2));
  if(photoOn&&photoCount){const brightness=.76+.16*a+.07*grad;tint.setRGB(brightness,brightness,brightness);}
  caps.setColorAt(i,tint);
 }
 window.__opening=opening;boxes.instanceMatrix.needsUpdate=true;caps.instanceMatrix.needsUpdate=true;boxes.instanceColor.needsUpdate=true;caps.instanceColor.needsUpdate=true;
}
let W=0,Hh=0,SH=0;
function resize(){W=innerWidth;Hh=innerHeight;const native=Math.min(devicePixelRatio,2);const cap=quality==='auto'?Math.min(1.5,Math.sqrt(2500000/(W*Hh))):quality==='low'?Math.min(1,Math.sqrt(1200000/(W*Hh))):native;renderer.setPixelRatio(Math.min(native,cap));SH=Math.min(Hh*.64,W/(GW/GH));renderer.setSize(W,Hh);gc.aspect=W/Hh;gc.fov=2*Math.atan(GH*Hh/(2*42*SH))*180/Math.PI;gc.updateProjectionMatrix();tc.aspect=W/SH;tc.fov=2*Math.atan(H/(6.4))*180/Math.PI;tc.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
let t=Math.max(0,Math.min(TOTAL,Number(p.get(fixed?'t':'start'))||0)),paused=fixed,last=performance.now(),speed=1,showHold=null,drawHold=null,holdClock=0,flow=null;
const seek=document.querySelector('#seek'),clock=document.querySelector('#clock'),play=document.querySelector('#play');seek.max=TOTAL;
function draw(){
 const mt=t/INTRO_SCALE;
 if(t<STAR_START||!useStarlight)stage(mt);
 const reveal=!!star&&mt>=13.6,starT=Math.max(0,Math.min(STAR_DURATION,t-STAR_START));
 const full=reveal&&t>=STAR_START;
 const fraction=full?1:clamp(window.__opening/(COL/2)),expansion=smooth((mt-17.0)/.7);
 const contentWidth=Math.min(W,SH*GW/GH);
 const revealWidth=lerp(contentWidth*fraction,W,expansion),revealHeight=lerp(SH,Hh,expansion);
 let starState=null;
 overlay.style.visibility=reveal?'visible':'hidden';
 overlay.style.clipPath='inset('+Math.max(0,(Hh-revealHeight)/2)+'px '+Math.max(0,(W-revealWidth)/2)+'px)';
 // Keep the header behind the opening until the door has completely cleared.
 overlay.style.opacity=String(full?1:smooth((mt-17.2)/.5));
 renderer.setClearColor(0x000000,1);renderer.setScissorTest(false);renderer.setViewport(0,0,W,Hh);renderer.clear();
 if(reveal&&revealWidth>0){
  const sw=Math.min(W,Hh*16/9),sh=sw*9/16,sx=(W-sw)/2,sy=(Hh-sh)/2;
  const clipW=Math.min(sw,revealWidth),clipH=Math.min(sh,revealHeight);
  renderer.setViewport(sx,sy,sw,sh);renderer.setScissor((W-clipW)/2,(Hh-clipH)/2,clipW,clipH);renderer.setScissorTest(true);
  const held=drawHold||showHold;starState=star.render(held?holdClock:starT,held?.shape??null);renderer.setScissorTest(false);
 }
 if(!useStarlight&&t>=13.6){renderer.setViewport(0,Math.round((Hh-SH)/2),W,Math.round(SH));const width=Math.min(W,Math.max(0,window.__opening*2*CW/GW*W));renderer.setScissor(Math.floor((W-width)/2),Math.round((Hh-SH)/2),Math.ceil(width),Math.round(SH));renderer.setScissorTest(true);renderer.render(tunnel,tc);renderer.setScissorTest(false)}
 if(!full){renderer.setViewport(0,0,W,Hh);renderer.clearDepth();renderer.render(grid,gc);}
 seek.value=t;clock.textContent=t.toFixed(1)+' / '+TOTAL.toFixed(1);
 sceneStatus.textContent=!useStarlight?'原版走廊':mt<13.6?'照片矩阵':t<STAR_START?'星光舞台开启':(starState?.currentWord||'星光舞台')+' '+starT.toFixed(1)+'s';
 window.__portal={time:t,boxes:COL*ROW,drawCalls:renderer.info.render.calls,photos:photoCount,photoOn,ready:true,scene:!useStarlight?'corridor':reveal?'starlight':'matrix',starReady:!!star,starTime:starT,starPhase:starState?.phase??null,starAvatarCount:starState?.avatarCount??0,starAvatarMode:starState?.avatarMode??false,currentWord:starState?.currentWord??null,speed,held:!!(drawHold||showHold),lotteryBusy:!!flow?.stats().busy,starTiles:star?.cardCount??0,revealWidth,revealHeight,total:TOTAL,rendererCount:1,iframeCount:document.querySelectorAll('iframe').length};
}
document.addEventListener('visibilitychange',()=>{meter.reset();last=performance.now();});
function frame(now){
 if(document.hidden){last=now;requestAnimationFrame(frame);return;}
 const dt=Math.min(.1,(now-last)/1000);last=now;
 if(drawHold)holdClock+=dt*.65;
 else if(!paused){
  if(showHold)holdClock+=dt*speed;
  else{t+=dt*speed;if(t>=TOTAL)t=useStarlight?STAR_START+(t-TOTAL):t%TOTAL;}
 }
 const begin=performance.now();draw();
 const parts=window.__portal.scene==='starlight'?star?.getPerf()||{}:{};
 meter.add(now,performance.now()-begin,parts,{quality,res:renderer.domElement.width+'×'+renderer.domElement.height,calls:renderer.info.render.calls,phase:window.__portal.starPhase,active:window.__portal.scene==='starlight'?star?.getActiveCount()||0:COL*ROW});
 requestAnimationFrame(frame);
}
const byId=id=>document.getElementById(id);
const panel=byId('lotteryPanel'),holdBtn=byId('holdShape');
const qualityControl=byId('perfQuality');qualityControl.value=quality;
function setQuality(v){quality=v;qualityControl.value=v;star?.setOptimized(v!=='baseline');resize();meter.reset();draw();}
qualityControl.onchange=e=>setQuality(e.target.value);
function togglePerf(){hud.hidden=!hud.hidden}
byId('perfToggle').onclick=togglePerf;

byId('showSpeed').value='1';byId('showSpeed').onchange=e=>{speed=Number(e.target.value)||1;};
function toggleHold(){
 if(!star||drawHold)return;
 if(showHold){showHold=null;holdBtn.textContent='驻留形态';}
 else{if(t<STAR_START)t=STAR_START;draw();let shape=star.getState()?.phase??0;showHold={shape};holdClock=Math.max(0,t-STAR_START);paused=false;play.textContent='暂停';holdBtn.textContent='继续切换';}
 draw();
}
holdBtn.onclick=toggleHold;
function togglePanel(){if(!drawHold){panel.hidden=!panel.hidden;if(!panel.hidden)textPanel.hidden=true;}}
byId('operatorToggle').onclick=togglePanel;byId('quickOperator').onclick=togglePanel;byId('operatorClose').onclick=()=>{panel.hidden=true};
play.onclick=()=>{if(drawHold)return;paused=!paused;play.textContent=paused?'播放':'暂停'};
byId('replayShow').onclick=()=>{if(drawHold)return;t=0;showHold=null;holdBtn.textContent='驻留形态';paused=false;play.textContent='暂停';draw()};
seek.oninput=()=>{if(drawHold)return;t=Number(seek.value);showHold=null;holdBtn.textContent='驻留形态';paused=true;play.textContent='播放';draw()};
byId('full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.()};
addEventListener('keydown',e=>{
 if(e.target?.matches?.('input,select,textarea,button')||e.repeat)return;
 if(e.code==='Space'){e.preventDefault();play.click()}
 if(e.key.toLowerCase()==='h')document.body.classList.toggle('clean');
 if(e.key.toLowerCase()==='o')togglePanel();
 if(e.key.toLowerCase()==='f')togglePerf();
 if(e.key.toLowerCase()==='t')toggleTextPanel();
});
let timer;addEventListener('pointermove',()=>{if(clean)return;document.body.classList.remove('hide');clearTimeout(timer);timer=setTimeout(()=>{if(!paused)document.body.classList.add('hide')},2400)});
function demoPerson(id){
 let photo=null;
 if(photoCount&&atlasTexture&&currentLayout){const k=(id-1)%photoCount,{cols,cell}=currentLayout,x=(k%cols)*cell,y=Math.floor(k/cols)*cell;const cv=document.createElement('canvas');cv.width=cv.height=128;const ctx=cv.getContext('2d'),crop=cell*.84;ctx.drawImage(atlasTexture.image,x+(cell-crop)/2,y+2,crop,cell-4,0,0,128,128);photo=cv.toDataURL('image/jpeg',.85)}
 return {id,name:'演示嘉宾 '+String(id).padStart(6,'0'),department:'虚拟奖池 · 非正式名单',photo};
}
const prizeSelect=byId('prize-select'),prizeDetail=byId('prizeDetail'),drawCount=byId('draw-count');
const PRIZE_KEY='matrix-portal-prize-v8';
let prizeDetails=Object.create(null),activePrize=null;
try{const saved=JSON.parse(localStorage.getItem(PRIZE_KEY)||'null');if(saved&&typeof saved==='object'){for(const o of prizeSelect.options){if(typeof saved.details?.[o.value]==='string')prizeDetails[o.value]=saved.details[o.value].slice(0,40)}if([...prizeSelect.options].some(o=>o.value===saved.selected))prizeSelect.value=saved.selected;}}catch{}
function syncPrize(){
 const info=activePrize||{name:prizeSelect.value,detail:prizeDetails[prizeSelect.value]||'',count:Number(drawCount.value)||1};
 star?.setPrize(info);if(!activePrize)byId('reveal-prize').textContent=info.name;return info;
}
function savePrize(){try{localStorage.setItem(PRIZE_KEY,JSON.stringify({selected:prizeSelect.value,details:prizeDetails}))}catch{}}
prizeDetail.value=prizeDetails[prizeSelect.value]||'';
prizeSelect.addEventListener('change',()=>{prizeDetail.value=prizeDetails[prizeSelect.value]||'';savePrize();syncPrize()});
prizeDetail.addEventListener('input',()=>{prizeDetails[prizeSelect.value]=prizeDetail.value.trim().slice(0,40);savePrize();syncPrize()});
drawCount.addEventListener('change',syncPrize);syncPrize();
function beginDraw(items,name){
 if(!star)return;
 activePrize={name,detail:prizeDetails[name]||'',count:items.length};syncPrize();
 const early=t<STAR_START;if(early){t=STAR_START+(star.getTextConfig().sequence.find(x=>x[1]===4)?.[0]||0)+3;showHold=null;holdBtn.textContent='驻留形态';}
 if(!drawHold){const shape=early?4:(showHold?.shape??star.getState()?.phase??4);drawHold={shape};holdClock=showHold?holdClock:Math.max(0,t-STAR_START);}
 draw();
}
function endDraw(){if(showHold&&drawHold){showHold.shape=drawHold.shape;}drawHold=null;activePrize=null;syncPrize();draw();}
flow=window.LotteryFlow.create({person:demoPerson,holdMs:()=>Number(byId('winnerHold').value),onStart:beginDraw,onReveal:()=>draw(),onComplete:endDraw,onReset:endDraw});
if(!star){byId('quickOperator').hidden=true;byId('operatorToggle').disabled=true;holdBtn.disabled=true;}
const textPanel=byId('textPanel'),wordBox=byId('textWords'),fontBox=byId('textFont'),limitBox=byId('textLimit'),dwellBox=byId('textDwell'),motionBox=byId('textMotion'),previewBox=byId('textPreview'),textNote=byId('textNote');
let editTimer=null;
function toggleTextPanel(){if(star&&!drawHold){textPanel.hidden=!textPanel.hidden;if(!textPanel.hidden)panel.hidden=true;}}
byId('textToggle').onclick=toggleTextPanel;byId('textClose').onclick=()=>{textPanel.hidden=true};
function textFields(info){
 const cfg=info.config;
 wordBox.value=cfg.words.join('\n');fontBox.value=cfg.font;limitBox.value=cfg.limit;dwellBox.value=cfg.dwell;motionBox.value=cfg.motion;
 previewBox.replaceChildren(...cfg.words.map((w,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=w+' · '+info.counts[i]+' 粒子'+(info.rows[i]>1?' · '+info.rows[i]+' 行':'');return o}));
}
function currentFields(){return {words:wordBox.value,font:fontBox.value,limit:limitBox.value,dwell:dwellBox.value,motion:motionBox.value}}
function previewText(index=0){
 if(!star||drawHold)return;
 const info=star.getTextConfig(),k=Math.max(0,Math.min(info.config.words.length-1,Number(index)||0));
 t=STAR_START+info.starts[k]+(k?2.5:0);showHold={shape:textCode(k)};holdClock=Math.max(0,t-STAR_START);paused=false;holdBtn.textContent='继续切换';play.textContent='暂停';previewBox.value=String(k);draw();
}
function applyText(raw=currentFields(),preview=true){
 if(!star||drawHold)return null;
 const info=star.configureText(raw);STAR_DURATION=info.duration;TOTAL=STAR_START+STAR_DURATION;seek.max=TOTAL;
 let saved=true;try{localStorage.setItem(TEXT_KEY,JSON.stringify(info.config))}catch{saved=false}
 const k=Math.max(0,Math.min(info.config.words.length-1,Number(previewBox.value)||0));
 textFields(info);previewBox.value=String(k);
 textNote.textContent=(saved?'已保存':'浏览器存储不可用，配置仅本次生效')+' · '+info.config.words.length+' 组 · '+info.counts.join(' / ')+' 粒子 · 轮播 '+Math.round(STAR_DURATION)+'s';
 if(preview)previewText(k);else{t=Math.min(t,TOTAL);showHold=null;draw();}
 return info;
}
function tryApply(raw,preview=true){try{return applyText(raw,preview)}catch(e){textNote.textContent=e.message;return null}}
if(star){textFields(star.getTextConfig());textNote.textContent='当前配置已加载 · '+star.getTextConfig().counts.join(' / ')+' 粒子';}else byId('textToggle').disabled=true;
for(const field of [wordBox,fontBox,limitBox,dwellBox,motionBox])field.addEventListener('input',()=>{clearTimeout(editTimer);editTimer=setTimeout(()=>tryApply(currentFields()),650)});
byId('textApply').onclick=()=>{clearTimeout(editTimer);tryApply(currentFields())};
previewBox.onchange=()=>previewText(previewBox.value);
byId('textPlay').onclick=()=>{clearTimeout(editTimer);if(!tryApply(currentFields(),false))return;showHold=null;paused=false;holdBtn.textContent='驻留形态';play.textContent='暂停';textPanel.hidden=true;draw()};
byId('textDefaults').onclick=()=>{clearTimeout(editTimer);tryApply(DEFAULT_TEXT)};
byId('textExport').onclick=()=>{if(!star)return;const blob=new Blob([JSON.stringify(star.getTextConfig().config,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='portal-text-config.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
byId('textImport').onclick=()=>byId('textImportFile').click();
byId('textImportFile').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>100000)throw Error('配置文件过大');tryApply(JSON.parse(await f.text()))}catch(err){textNote.textContent=err.message}e.target.value=''};
if(p.has('text')){const k=Number(p.get('text'));if(star&&Number.isInteger(k)&&k>=1&&k<=star.getTextConfig().config.words.length)previewText(k-1);}
if(p.has('textconfig')&&star)textPanel.hidden=false;
window.__directQA={seekAt(value){t=Math.max(0,Math.min(TOTAL,Number(value)||0));paused=true;showHold=null;draw();return window.__portal},getStar:()=>star?.getState(),getCanvas:()=>renderer.domElement,getFlow:()=>flow,hold:toggleHold,setQuality,getPerf:()=>meter.get(),resetPerf:()=>meter.reset(),getParts:()=>star?.getPerf(),getActive:()=>star?.getActiveCount(),getText:()=>star?.getTextConfig(),getPrize:()=>star?.getPrize(),applyText,previewText};
if(p.has('operator')&&star)panel.hidden=false;
draw();if(p.has('hold')&&star&&!showHold)toggleHold();requestAnimationFrame(frame);
document.querySelector('#photoToggle').onclick=()=>{photoOn=!photoOn;updatePhotoToggle()};
document.querySelector('#importPhotos').onclick=()=>document.querySelector('#photoFiles').click();
const fileInput=document.querySelector('#photoFiles');
fileInput.onchange=async()=>{
 const files=Array.from(fileInput.files||[]).filter(f=>f.type.startsWith('image/')||/\.(jpe?g|png|webp|avif|gif|bmp)$/i.test(f.name)).slice(0,COL*ROW);
 if(!files.length)return;
 const urls=files.map(f=>URL.createObjectURL(f));
 try{photoOn=true;await installPhotos(urls,'本地照片');updatePhotoToggle();}
 catch(e){photoStatus.textContent=e.message;}
 finally{urls.forEach(u=>URL.revokeObjectURL(u));fileInput.value='';}
};
document.querySelector('#demoPhotos').onclick=async()=>{try{photoOn=true;await installPhotos(demoUrls,'演示照片');updatePhotoToggle();}catch(e){photoStatus.textContent=e.message;}};
if(typeof Image!=='undefined'){installPhotos(demoUrls,'演示照片').then(updatePhotoToggle).catch(e=>{photoStatus.textContent=e.message;console.error(e);});}

// Direct local QA only; never loaded from the normal presentation server.
