const assert=require('node:assert/strict');
const reveal=require('../reveal.js');
class FakeElement{
  constructor(tag='div'){this.tag=tag;this.id='';this.className='';this.textContent='';this.hidden=false;this.children=[];this.dataset={};this.attributes={};this.offsetWidth=12;}
  get classList(){return {add:(...names)=>{const s=new Set(this.className.split(/\s+/).filter(Boolean));names.forEach(n=>s.add(n));this.className=[...s].join(' ');},remove:(...names)=>{const s=new Set(this.className.split(/\s+/));names.forEach(n=>s.delete(n));this.className=[...s].join(' ');},contains:n=>this.className.split(/\s+/).includes(n)};}
  appendChild(node){this.children.push(node);return node;}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(key,val){this.attributes[key]=val;}
  querySelector(selector){
    const match=(e)=>selector[0]==='#'?e.id===selector.slice(1):e.className.split(/\s+/).includes(selector.slice(1));
    const find=(e)=>{for(const child of e.children){if(match(child))return child;const node=find(child);if(node)return node;}return null;};
    return find(this);
  }
}
function fakeClock(){let now=0,serial=0,tasks=[];return {get now(){return now;},setTimeout(fn,delay){const task={id:++serial,at:now+delay,fn,cancelled:false};tasks.push(task);return task;},clearTimeout(task){task.cancelled=true;},advance(delta){const end=now+delta;while(true){const available=tasks.filter(t=>!t.cancelled&&t.at<=end).sort((a,b)=>a.at-b.at||a.id-b.id);if(!available.length)break;const next=available[0];next.cancelled=true;now=next.at;next.fn();}now=end;}};}
const host=new FakeElement('section');
for(const id of ['reveal-countdown','reveal-subtitle','reveal-cards','reveal-prize']){const node=new FakeElement('div');node.id=id;host.appendChild(node);}
global.document={createElement:tag=>new FakeElement(tag),body:new FakeElement('body')};
assert.equal(reveal.id6('123'),'000123');
assert.equal(reveal.id6(2000),'002000');
for(const id of ['0','002001','not-an-id','1234567'])assert.throws(()=>reveal.id6(id));
assert.deepEqual(reveal.plan([{id:123}],'normal').steps.map(e=>e.index),[2,1,0]);
assert.deepEqual(reveal.plan([{id:123}],'normal').steps.map(e=>e.lockAt),[1000,2000,3000]);
assert.equal(reveal.plan([{id:123}],'normal').revealAt,3000);
assert.equal(reveal.plan([{id:123}],'grand').settings.countdown,3000);
assert.equal(reveal.plan([{id:123}],'quick').settings.countdown,1000);
for(const [mode,secs] of [['long5',5],['long8',8],['long10',10]])
 assert.equal(reveal.plan([{id:123}],mode).settings.countdown,secs*1000);
assert.throws(()=>reveal.plan(Array.from({length:6},(_,i)=>({id:i+1}))));
const clock=fakeClock(),ctrl=reveal.createController(host,clock);
let revealCount=0,finishCount=0;
const outcome={id:1356,name:'演示员工',department:'制造部',photo:'winner.jpg'};
ctrl.play([outcome],{mode:'normal',prize:'一等奖',previewPhotos:['a.jpg','b.jpg','c.jpg','winner.jpg'],onReveal:()=>revealCount++,onComplete:()=>finishCount++});
const cards=host.querySelector('#reveal-cards');
assert.equal(host.hidden,false);
assert.equal(host.querySelector('#reveal-countdown').textContent,'3');
assert.equal(host.querySelector('#reveal-prize').textContent,'一等奖');
const tile=cards.children[0],digitLine=tile.querySelector('.reveal-digits');
const slots=digitLine.children.filter(c=>c.className.includes('digit-slot'));
assert.equal(slots.length,6);
assert.equal(slots.slice(0,3).map(s=>s.querySelector('.digit-front').textContent).join(''),'???');
assert.equal(slots.slice(3).map(s=>s.querySelector('.digit-front').textContent).join(''),'356');
assert.equal(tile.querySelector('.reveal-profile').hidden,true);
const rolling=tile.querySelector('.reveal-rolling'),rollingImage=rolling.querySelector('.reveal-photo');
assert.equal(rolling.hidden,false);assert.notEqual(rollingImage.src,'winner.jpg');
const first=rollingImage.src;clock.advance(160);assert.notEqual(rollingImage.src,first);
clock.advance(340);assert(slots[2].classList.contains('flipping'));
clock.advance(500);assert.equal(host.querySelector('#reveal-countdown').textContent,'2');
assert.equal(slots.slice(0,3).map(s=>s.querySelector('.digit-front').textContent).join(''),'??1');
assert.equal(tile.querySelector('.reveal-profile').hidden,true);assert.equal(rolling.hidden,false);
clock.advance(1000);assert.equal(host.querySelector('#reveal-countdown').textContent,'1');
assert.equal(slots.slice(0,3).map(s=>s.querySelector('.digit-front').textContent).join(''),'?01');
clock.advance(999);assert.equal(revealCount,0);assert.equal(rolling.hidden,false);
clock.advance(1);assert.equal(host.querySelector('#reveal-countdown').hidden,true);
assert.equal(slots.slice(0,3).map(s=>s.querySelector('.digit-front').textContent).join(''),'001');
assert.equal(revealCount,1);assert.equal(tile.querySelector('.reveal-profile').hidden,false);assert.equal(rolling.hidden,true);
assert.equal(tile.querySelector('.reveal-profile').querySelector('.reveal-photo').src,'winner.jpg');
const stopped=rollingImage.src;clock.advance(200);assert.equal(rollingImage.src,stopped);
clock.advance(2100);assert.equal(finishCount,1);assert.equal(host.hidden,true);
const remaining=Array.from({length:5},(_,i)=>({id:700+i,name:'测试'+i,department:'IT 部'}));
let groupRevealed=0;
const groupPlan=ctrl.play(remaining,{mode:'grand',prize:'特等奖',onReveal:items=>groupRevealed=items.length});
assert.equal(host.dataset.layout,'group');assert.equal(cards.children.length,5);
clock.advance(groupPlan.revealAt);assert.equal(groupRevealed,5);
assert(cards.children.every(t=>t.querySelector('.reveal-profile').hidden===false));
ctrl.cancel();clock.advance(20000);assert.equal(host.hidden,true);assert.equal(finishCount,1);
for(const mode of Object.keys(reveal.MODES)){
 const p=reveal.plan([{id:123}],mode);
 assert.equal(p.steps[2].lockAt,p.settings.countdown);
 assert(p.steps.every((s,i)=>s.at>=0&&s.at<s.lockAt&&(i===0||s.at>=p.steps[i-1].lockAt)));
}
console.log('PASS: suffix fixed, right-to-left locks at 2/1/0, random preview excludes winner, final photo synced, all countdown modes, 5-winner group, cancel');
