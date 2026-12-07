import * as T from './vendor/three.module.js';
export const EXTRA=156, RATE_ALL=60;
const mod=(n,m)=>((n%m)+m)%m, hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)}, smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const orig=new T.Vector3(),after=new T.Vector3(),velocity=new T.Vector3(),dir=new T.Vector3(),axis=new T.Vector3(0,1,0),tangent=new T.Vector3(),q0=new T.Quaternion(),q1=new T.Quaternion(),twist=new T.Quaternion(),eul=new T.Euler();
// sample(t,event,out,q) returns the original card id and its actual transform.
// Fixed-rate deterministic events, independent of rendering FPS.
export function flight(slot,t,sample,out,q){
 const last=Math.floor(t*RATE_ALL),event=last-mod(last-slot,EXTRA),birth=event/RATE_ALL,age=t-birth;
 const a=sample(birth,event,orig,q0),b=sample(birth+.012,event,after,q1,a.id);
 if(!a.active){out.set(0,0,-20);q.identity();return {id:a.id,texId:a.texId??a.id,w:.01,h:.01,alpha:0}}
 velocity.subVectors(after,orig).multiplyScalar(1/.012);
 if(velocity.length()>6.5)velocity.setLength(6.5);
 dir.copy(orig);dir.z+=.3; if(dir.lengthSq()<.01)dir.set(hash(event)-.5,hash(event+2)-.5,.4);dir.normalize();
 tangent.crossVectors(axis,dir);
 velocity.addScaledVector(dir,1.55+1.8*hash(event+7)).addScaledVector(tangent,(hash(event+11)-.35)*2.4);
 velocity.z+=.8+1.4*hash(event+9);
 const travel=(1-Math.exp(-.32*age))/.32, life=1.65+.65*hash(event+3);
 out.copy(orig).addScaledVector(velocity,travel);out.y-=.28*age*age;
 q.copy(q0).multiply(twist.setFromEuler(eul.set(age*(hash(event+4)-.5)*6,age*(hash(event+6)-.5)*6,age*(hash(event+8)-.5)*6)));
 const alpha=smooth(age/.055)*(1-smooth((age-life+.45)/.45));
 const size=Math.max(a.w,a.text?.22:.34)*(1+.18*smooth(age/.65));
 return {id:a.id,texId:a.texId??a.id,w:size,h:size*.72,alpha:alpha*a.alpha};
}
