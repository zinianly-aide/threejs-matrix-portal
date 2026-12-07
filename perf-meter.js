export function createMeter(host){
 let samples=[],last=0,lastHUD=0,report=null;
 const quant=(a,p)=>a.length?a[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:0;
 const round=n=>Math.round(n*10)/10;
 function add(now,ms,parts,meta){
  if(last&&now>last)samples.push({dt:now-last,ms,bg:parts.bg||0,tiles:parts.tiles||0,submit:parts.submit||0});
  last=now;if(samples.length>240)samples.shift();
  if(now-lastHUD<500||!samples.length)return;
  lastHUD=now;const a=samples.slice(-120),d=a.map(s=>s.dt).sort((x,y)=>x-y),mean=k=>a.reduce((n,s)=>n+s[k],0)/a.length;
  report={fps:round(1000/mean('dt')),p95:round(quant(d,.95)),low1:round(1000/quant(d,.99)),over33:round(100*a.filter(x=>x.dt>33.4).length/a.length),cpu:round(mean('ms')),bg:round(mean('bg')),tiles:round(mean('tiles')),submit:round(mean('submit')),samples:a.length,...meta};
  if(!host.hidden)host.textContent=report.fps.toFixed(1)+' FPS  |  P95 '+report.p95+' ms\nP99 等效 '+report.low1+' FPS  |  >33ms '+report.over33+'%\nCPU '+report.cpu+' ms · 背景 '+report.bg+' · 卡片 '+report.tiles+' · 提交 '+report.submit+'\n'+report.res+'  |  '+report.quality+'  |  '+report.calls+' draws';
 }
 return {add,reset(){samples=[];last=0;lastHUD=0;report=null},get:()=>report};
}
