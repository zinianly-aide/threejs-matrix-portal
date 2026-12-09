/* Split-flap reveal choreography. Winner IDs are predetermined; animations never select winners. */
(function(root) {
  'use strict';
  const MODES = Object.freeze({
    normal: {countdown:3000,flip:500,hold:2300},
    grand:  {countdown:3000,flip:720,hold:3800},
    quick:  {countdown:1000,flip:260,hold:1400},
    long5:  {countdown:5000,flip:500,hold:2500},
    long8:  {countdown:8000,flip:560,hold:2900},
    long10: {countdown:10000,flip:620,hold:3200}
  });
  function id6(value) {
    if (!/^[0-9]{1,6}$/.test(String(value))) throw new Error('Invalid employee ID');
    const n=Number(value);
    if(!Number.isInteger(n)||n<1||n>2000)throw new Error('Employee ID out of demo pool');
    return String(n).padStart(6,'0');
  }
  function plan(items,mode='normal') {
    if(!Array.isArray(items)||!items.length||items.length>5)throw new Error('1-5 winners per reveal');
    const settings=MODES[mode]||MODES.normal;
    const ids=items.map(item=>id6(item.id));
    const interval=Math.min(1000,settings.countdown/3);
    const duration=Math.min(settings.flip,interval*.8);
    const steps=[2,1,0].map((index,i)=>{const lockAt=Math.round(settings.countdown-(2-i)*interval);return {index,at:Math.round(lockAt-duration),lockAt,duration:Math.round(duration)};});
    const revealAt=settings.countdown;
    return {mode,settings,ids,steps,revealAt,totalMs:revealAt+settings.hold};
  }
  function element(tag,className,text) {
    const e=document.createElement(tag);
    if(className)e.className=className;
    if(text!==undefined)e.textContent=text;
    return e;
  }
  function createController(host,clock={setTimeout:root.setTimeout.bind(root),clearTimeout:root.clearTimeout.bind(root)}) {
    if(!host)throw new Error('Missing reveal overlay');
    const countdown=host.querySelector('#reveal-countdown');
    const subtitle=host.querySelector('#reveal-subtitle');
    const cards=host.querySelector('#reveal-cards');
    const prizeLabel=host.querySelector('#reveal-prize');
    const timers=[];
    let version=0,active=false;
    function schedule(at,run) {
      const ticket=version;
      timers.push(clock.setTimeout(()=>{if(version===ticket)run();},at));
    }
    function cancel() {
      version++;
      while(timers.length)clock.clearTimeout(timers.pop());
      host.classList.remove('visible','celebrate');
      host.hidden=true;
      document.body.classList.remove('reveal-running');
      host.setAttribute('aria-hidden','true');
      cards.replaceChildren();
      active=false;
    }
    function prepareCard(item,num) {
      const number=id6(item.id);
      const tile=element('article','reveal-tile');
      const rank=element('div','reveal-tile-rank',num?`幸运嘉宾 ${num}`:'幸运嘉宾');
      const digits=element('div','reveal-digits');
      digits.setAttribute('aria-label','六位工号，后三位直接展示，前三位从右向左依次上下翻牌');
      const slots=[];
      for(let i=0;i<6;i++) {
        if(i===3)digits.appendChild(element('span','reveal-divider','·'));
        const slot=element('div','digit-slot '+(i<3?'digit-flip':'digit-fixed'));
        const face=element('span','digit-front',i<3?'?':number[i]);
        slot.appendChild(face);
        if(i<3){slot.appendChild(element('span','digit-back',number[i]));slots.push(slot);}
        digits.appendChild(slot);
      }
      const profile=element('div','reveal-profile');
      profile.hidden=true;
      const portrait=element('div','reveal-portrait',(item.name||'星').slice(-1));
      if(item.photo){portrait.textContent='';const img=element('img','reveal-photo');img.src=item.photo;img.alt='中奖员工头像';img.onerror=()=>{portrait.replaceChildren();portrait.textContent=(item.name||'星').slice(-1);};portrait.appendChild(img);}
      const rolling=element('div','reveal-rolling');
      const rollingPortrait=element('div','reveal-portrait reveal-rolling-portrait');
      const rollingImage=element('img','reveal-photo');rollingImage.alt='随机轮播头像';rollingImage.hidden=true;
      const placeholder=element('span','reveal-avatar-placeholder','✦');
      rollingPortrait.appendChild(placeholder);rollingPortrait.appendChild(rollingImage);
      rolling.appendChild(rollingPortrait);const rollingInfo=element('div','reveal-profile-text');
      rollingInfo.appendChild(element('strong','reveal-person','头像轮播中'));
      rollingInfo.appendChild(element('span','reveal-department','中奖名单已锁定'));rolling.appendChild(rollingInfo);
      const info=element('div','reveal-profile-text');
      info.appendChild(element('strong','reveal-person',item.name||'幸运嘉宾'));
      info.appendChild(element('span','reveal-department',item.department||'演示人员'));
      profile.appendChild(portrait);profile.appendChild(info);
      tile.appendChild(rank);tile.appendChild(digits);tile.appendChild(rolling);tile.appendChild(profile);
      return {tile,slots,profile,number,rolling,rollingImage,placeholder};
    }
    function play(items,options={}) {
      cancel();
      const current=plan(items,options.mode||'normal');
      if(Number.isFinite(options.holdMs)&&options.holdMs>=0)current.totalMs=current.revealAt+options.holdMs;
      const prepared=items.map((item,i)=>prepareCard(item,items.length>1?i+1:0));
      prepared.forEach(({tile})=>cards.appendChild(tile));
      host.dataset.layout=items.length>1?'group':'single';host.dataset.count=String(items.length);host.dataset.mode=current.mode;
      prizeLabel.textContent=options.prize||'星耀幸运奖';
      countdown.textContent=String(Math.ceil(current.settings.countdown/1000));
      countdown.hidden=false;
      subtitle.textContent='中奖名单已锁定 · 倒计时揭晓';
      host.hidden=false;
      host.classList.add('visible');
      document.body.classList.add('reveal-running');
      host.setAttribute('aria-hidden','false');
      active=true;
      const ticks=Math.ceil(current.settings.countdown/1000);
      for(let x=1;x<ticks;x++)schedule(x*1000,()=>{countdown.textContent=String(ticks-x);countdown.classList.remove('pop');void countdown.offsetWidth;countdown.classList.add('pop');});
      // Preview-only portraits. Winner records remain immutable throughout.
      const winnerPhotos=new Set(items.map(x=>x.photo).filter(Boolean));
      const pool=[...new Set((Array.isArray(options.previewPhotos)?options.previewPhotos:[]).filter(x=>typeof x==='string'&&x&&!winnerPhotos.has(x)))];
      const last=prepared.map(()=>-1);
      function roll(){
        const used=new Set();
        prepared.forEach(({rollingImage,placeholder},i)=>{
          if(!pool.length)return;
          let k=Math.floor(Math.random()*pool.length);
          for(let j=0;j<pool.length;j++){if((pool.length===1||k!==last[i])&&(!used.has(k)||pool.length<prepared.length))break;k=(k+1)%pool.length;}
          last[i]=k;used.add(k);rollingImage.src=pool[k];rollingImage.hidden=false;placeholder.hidden=true;
        });
      }
      roll();for(let at=160;at<current.revealAt;at+=160)schedule(at,roll);
      current.steps.forEach(({index,at,lockAt,duration})=>{
        schedule(at,()=>{
          prepared.forEach(({slots,number})=>{
            const slot=slots[index];slot.style?.setProperty('--flip-duration',duration+'ms');
            slot.querySelector('.digit-back').textContent=number[index];
            slot.classList.add('flipping');
          });
        });
        schedule(lockAt,()=>{
          prepared.forEach(({slots,number})=>{
            const slot=slots[index];slot.querySelector('.digit-front').textContent=number[index];
            slot.classList.remove('flipping');slot.classList.add('revealed');
            slot.setAttribute('aria-label',`第 ${index+1} 位：${number[index]}`);
          });
        });
      });
      schedule(current.revealAt,()=>{
        countdown.hidden=true;
        subtitle.textContent=items.length>1?`${items.length} 位幸运嘉宾同时揭晓`:'恭喜这位幸运嘉宾';host.classList.add('celebrate');
        prepared.forEach(({profile,rolling,slots})=>{
          slots.forEach(slot=>slot.classList.add('revealed'));
          rolling.hidden=true;profile.hidden=false;profile.classList.add('in');
        });
        if(options.onReveal)options.onReveal(items);
      });
      schedule(current.totalMs,()=>{
        cancel();
        if(options.onComplete)options.onComplete(items);
      });
      return current;
    }
    return {play,cancel,get active(){return active;}};
  }
  const api={id6,plan,createController,MODES};
  root.LotteryReveal=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
