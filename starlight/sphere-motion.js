import * as T from './vendor/three.module.js';
// Deterministic time-based emission: stable at any frame rate and seekable.
export const SHELL=220, RATE=46, FLY=108;
const R=3.65, PERIOD=FLY/RATE, AXIS=new T.Vector3(.13,1,.10).normalize();
const Z=new T.Vector3(0,0,1), spin=new T.Quaternion(), tumble=new T.Quaternion(), euler=new T.Euler(), n=new T.Vector3(), v=new T.Vector3(), tangent=new T.Vector3();
const mod=(x,m)=>((x%m)+m)%m, clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const hash=x=>{const y=Math.sin(x*127.1+311.7)*43758.5453;return y-Math.floor(y)};
const dirs=Array.from({length:SHELL},(_,i)=>{let y=1-2*(i+.5)/SHELL,r=Math.sqrt(1-y*y),p=i*2.399963;return new T.Vector3(r*Math.cos(p),y,r*Math.sin(p))});
const angle=t=>1.14*t+.18*Math.sin(t*1.35);
function at(i,t,out){spin.setFromAxisAngle(AXIS,angle(t));return out.copy(dirs[i]).applyQuaternion(spin)}
function size(i){return .57+.13*hash(i+87)}
export function sphereCard(i,t,out,q){
 if(i<SHELL){
  // Each ejection maps to exactly one shell position. Refill gently after departure.
  const last=Math.floor(t*RATE), event=last-mod(last-mod(i*217,SHELL),SHELL), age=t-event/RATE;
  const refill=smooth((age-.045)/.36), s=size(i);
  at(i,t,n);out.copy(n).multiplyScalar(R+.07*Math.sin(2*t+i*.61));
  q.setFromUnitVectors(Z,n);q.multiply(tumble.setFromEuler(euler.set(.10*Math.sin(i+t*2),.09*Math.cos(i*2+t),.1*Math.sin(i*.2+t))));
  return [s*(.72+.28*refill),s*.68*(.72+.28*refill),refill];
 }
 if(i<SHELL+FLY){
  const slot=i-SHELL,last=Math.floor(t*RATE), event=last-mod(last-slot,FLY), birth=event/RATE, age=t-birth;
  const j=mod(event*73,SHELL), s=size(j), life=1.65+.55*hash(event+17);
  at(j,birth,n);out.copy(n).multiplyScalar(R+.07*Math.sin(2*birth+j*.61));
  // Inherit the tangential velocity of the rotating shell at the exact release time.
  tangent.crossVectors(AXIS,n).multiplyScalar(R*(1.14+.243*Math.cos(birth*1.35)));
  v.copy(tangent).multiplyScalar(.82+.25*hash(event+3)).addScaledVector(n,.65+1.10*hash(event+8));
  v.y+=.35*(hash(event+12)-.35);
  const travel=(1-Math.exp(-.31*age))/.31;
  out.addScaledVector(v,travel);out.y-=.20*age*age;out.z+=.15*age*age;
  q.setFromUnitVectors(Z,n);
  q.multiply(tumble.setFromEuler(euler.set(age*(hash(event+1)-.5)*5.6,age*(hash(event+4)-.5)*5.6,age*(hash(event+7)-.5)*5.0)));
  const f=1-smooth((age-life+.40)/.40), scale=1+.13*smooth(age/.6);
  return [s*scale,s*.68*scale,f];
 }
 out.set(0,0,-20);q.identity();return [.01,.01,0];
}
export function flyingSource(i,t){const last=Math.floor(t*RATE), event=last-mod(last-(i-SHELL),FLY);return mod(event*73,SHELL)}
