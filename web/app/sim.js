// 逐畫格更新舒服、煩躁、翻肚、警告與咬人狀態。
// 依目前動物、指標和時間差更新狀態，渲染與介面讀取結果。

import { bite, meter, reaction, roll, touch, visuals } from './tuning.js';

import { A, C, FUR, HC, PIV, TAIL } from './assets.js';
import { burst, buzz, updateAudio } from './audio.js';
import { recoverFur, strokeFur } from './fur.js';
import { HS, headCenter } from './heads.js';
import { M2B, SH, SHT, W2M } from './shape.js';
import { clamp, hyp, keys, lerp, parts, ptr, st, trail } from './state.js';
import { store } from './ui.js';
import { s, toModel, toScreen } from './view.js';
import { againstGrain, zoneAt } from './zones.js';

let t=0,simX=0;
function tailAngle(u){return -st.lift*u**1.5+st.amp*Math.sin(t*Math.PI*2*st.fq-u*2.6)*u**1.2}
function tailChain(){const N=60,dw=TAIL.w/N,p0=W2M(TAIL.x,TAIL.y);let x=p0.x,y=p0.y;const out=[];for(let i=0;i<N;i++){const a=tailAngle(i/N);out.push({x,y,a});x+=Math.cos(a)*dw;y+=Math.sin(a)*dw}return out}

function update(dt){
 t+=dt;
 {const kk=1-Math.exp(-dt*visuals.shapeSpeed);SH.size=lerp(SH.size,SHT.size,kk);SH.fat=SHT.fat;SH.len=SHT.len}
 if(keys.space||keys.c){simX+=dt;let m;
  if(keys.c){const hc=headCenter(),q=C.ratio;m={x:hc.x-60*q+Math.sin(simX*touch.keyboardChinSpeed)*50*q,y:hc.y+120*q}}
  else{const u=(simX*touch.keyboardBackSpeed)%1;if(u<(st.simU||0))st.simWrap=true;st.simU=u;m={x:lerp(PIV.x+250*C.ratio,C.root-150,u),y:C.backY+Math.sin(u*Math.PI)*-15}}
  const w=keys.c?m:W2M(m.x,m.y),p=toScreen(w.x,w.y);ptr.x=p.x;ptr.y=p.y;if(st.simWrap){ptr.px=p.x;ptr.py=p.y;ptr.vx=ptr.vy=0;st.simWrap=false}ptr.in=true;ptr.down=true;ptr.kb=true}
 else if(ptr.kb){ptr.kb=false;ptr.down=false;ptr.in=false}
 const vx=(ptr.x-ptr.px)/dt/s,vy=(ptr.y-ptr.py)/dt/s;ptr.vx=lerp(ptr.vx,vx,touch.motionSmoothing);ptr.vy=lerp(ptr.vy,vy,touch.motionSmoothing);ptr.px=ptr.x;ptr.py=ptr.y;
 const sp=hyp(ptr.vx,ptr.vy);ptr.ang=lerp(ptr.ang,clamp(ptr.vx/touch.angleScale,-touch.angleLimit,touch.angleLimit),touch.angleSmoothing);
 const m=toModel(ptr.x,ptr.y);
 st.zone=ptr.in?zoneAt(m):null;
 let petting=false;st.against=false;st.rough=false;
 if(st.biteT>0){
  st.biteT+=dt;const b=st.biteT;st.lunge=b<bite.windup?b/bite.windup:b<bite.holdUntil?1:Math.max(0,1-(b-bite.holdUntil)/bite.retreatSeconds);
  if(b>=bite.windup&&!st.hit){st.hit=true;st.shake=bite.shakeSeconds;st.flash=1;st.bites++;burst('hiss');buzz([60,40,140]);ptr.marks=bite.markSeconds;ptr.rx=70;ptr.ry=60;
   parts.push({x:ptr.x,y:ptr.y-30,vy:-40,life:1.2,txt:'咬！',big:1});st.run=0;st.happy*=bite.happyRetained;st.flipped=false;store('pet2-best-'+A.id,st.best.toFixed(1))}
  if(b>bite.end){st.biteT=0;st.lunge=0;st.irr=bite.afterIrritation;st.cool=bite.cooldownSeconds;st.petT=0}
 }else if(ptr.down&&st.zone&&sp>touch.minSpeed){
  petting=true;st.petT+=dt;st.run+=dt;
  let q=A.pref[st.zone];if(st.zone==='belly'&&st.F>roll.sideThreshold&&q<0)q*=touch.bellyPenalty;
  const fast=sp>touch.roughSpeed;st.rough=fast;
  if(againstGrain(st.zone,st.F,ptr.vx,ptr.vy)){q-=touch.reversePenalty;st.against=true}
  const sf=sp<touch.slowSpeed?touch.slowGain:1;st.q=q;
  if(st.cool>0)st.irr+=touch.cooldownIrritation*A.irr*dt;
  else if(q>0){st.happy+=q*touch.happyGain*A.hap*sf*dt;st.irr+=touch.goodIrritation*dt}
  else st.irr+=-q*touch.dislikeIrritation*A.irr*dt;
  if(fast)st.irr+=touch.roughIrritation*A.irr*dt;
  if(st.petT>A.tol)st.irr+=(st.petT-A.tol)*A.over*touch.overPettingIrritation*dt;
  if(st.F<roll.sideThreshold&&['back','rump','belly'].includes(st.zone)){const ux=ptr.vx/sp,uy=ptr.vy/sp;
   const mb=M2B(m.x,m.y);strokeFur(FUR,mb,ux,uy,dt)}
  if(q>0&&st.happy>reaction.heartHappy&&st.irr<reaction.heartIrritation&&Math.random()<dt*reaction.heartRate){const hc=headCenter(),p=toScreen(hc.x+60*C.ratio,hc.y-170*C.ratio);parts.push({x:p.x,y:p.y,vy:-35,life:1.6,heart:1,sx:(Math.random()-.5)*20})}
  if(A.sound==='chuff'&&q>0&&st.happy>reaction.chuffHappy&&t-st.lastChuff>reaction.chuffInterval){st.lastChuff=t;burst('chuff');burst('chuff',reaction.chuffDelay)}
 }else{
  if(!ptr.down||!st.zone)st.petT=Math.max(0,st.petT-dt*touch.pettingDecay);
  st.irr-=(st.cool>0?touch.cooldownDecay:touch.calmDecay)*dt;st.happy-=touch.happyDecay*dt}
 if(st.biteT===0&&st.irr>=meter.max&&ptr.down&&st.zone&&st.cool<=0){st.biteT=bite.start;st.hit=false}
 st.cool=Math.max(0,st.cool-dt);st.happy=clamp(st.happy,0,meter.max);st.irr=clamp(st.irr,0,meter.max);
 if(st.run>st.best)st.best=st.run;
 if(A.flip&&!st.flipped&&st.happy>A.flipAt&&st.irr<roll.rollIrritation&&st.cool<=0){st.flipped=true;const p=toScreen((C.bbox[0]+C.bbox[2])/2,C.bbox[1]+90);parts.push({x:p.x,y:p.y,vy:-20,life:1.4,txt:'翻肚！'})}
 if(st.flipped&&(st.irr>roll.standIrritation||st.happy<roll.standHappy))st.flipped=false;
 {const hz=petting&&st.F<roll.sideThreshold&&(st.zone==='head'||st.zone==='chin')&&st.q>0&&st.cool<=0,hc0=HC;
  const tx=hz?clamp((m.x-hc0.x)*.12,-20,20):0,ty=hz?clamp((m.y-hc0.y)*.1,-12,16):0;
  st.rub.x=lerp(st.rub.x,tx,1-Math.exp(-dt*reaction.rubSmoothing));st.rub.y=lerp(st.rub.y,ty,1-Math.exp(-dt*reaction.rubSmoothing));
  st.press=lerp(st.press,ptr.down&&st.zone==='head'&&st.F<roll.sideThreshold&&st.biteT===0?1:0,1-Math.exp(-dt*reaction.pressSmoothing));
  st.butt=lerp(st.butt,petting&&st.zone==='rump'&&st.q>0&&st.F<roll.sideThreshold?1:0,1-Math.exp(-dt*(petting&&st.zone==='rump'?reaction.rumpRise:reaction.rumpFall)));
  if(ptr.down&&st.zone==='paw'&&st.F<roll.sideThreshold){if(st.pawHold<=0){burst('flinch');buzz(20)}st.pawHold=reaction.pawSeconds}else st.pawHold-=dt;
  st.paw=lerp(st.paw,st.pawHold>0?1:0,1-Math.exp(-dt*(st.pawHold>0?reaction.pawRise:reaction.pawFall)));
  if(A.sound==='purr'&&petting&&st.q>0&&st.happy>reaction.purrHappy&&st.irr<reaction.purrIrritation&&t-st.lastBuzz>reaction.vibrationInterval){st.lastBuzz=t;buzz([12,22,12,22,12,22,12])}}
 const ir=st.irr/meter.max,vis=.35+.65*A.warn;
 const sT=(petting&&st.q>0&&st.irr<meter.look)?clamp(st.happy/reaction.squintHappy):(st.happy>reaction.relaxedHappy&&st.irr<reaction.relaxedIrritation?reaction.relaxedSquint:0);
 const lT=(st.cool>0||st.irr>meter.look||st.petT>A.look)?1:0;
 const aT=(st.biteT>0||st.cool>0)?1:clamp((st.irr-meter.angry)/reaction.angerRamp)*vis;
 const k=1-Math.exp(-dt*reaction.squintSmoothing);st.S=lerp(st.S,sT,k);st.L=lerp(st.L,lT,1-Math.exp(-dt*reaction.lookSmoothing));st.ang=lerp(st.ang,aT,1-Math.exp(-dt*reaction.angerSmoothing));
 st.F=lerp(st.F,st.flipped?1:0,1-Math.exp(-dt*roll.speed));
 st.fq=lerp(st.fq,reaction.tailIdleFrequency+ir*ir*reaction.tailFrequencyGain*vis+(st.cool>0?reaction.tailCooldownFrequency:0),k*reaction.tailSmoothing);st.amp=lerp(st.amp,reaction.tailIdleAmplitude+ir*reaction.tailAmplitudeGain*vis,k*reaction.tailSmoothing);st.lift=lerp(st.lift,reaction.tailIdleLift+ir*reaction.tailIrritationLift*vis+st.butt*reaction.tailRumpLift,k*reaction.tailSmoothing);
 // head pose
 const bob=Math.sin(t*reaction.headBobSpeed)*3,tw=st.irr>meter.look?Math.sin(t*reaction.headTwitchSpeed)*1.5*clamp((st.irr-meter.look)/40)*vis:0;
 let hx=0,hy=bob,hr=-st.L*.07+tw*.01;
 if(st.biteT===0)st.faceR=ptr.in&&m.x>HC.x+120*C.ratio;
 {const R=st.faceR,ex=m.x-(R?HC.x+120*C.ratio:HC.x),ey=m.y-HC.y,aim=R?clamp(Math.atan2(ey,ex),-.25,.3):clamp(-Math.atan2(ey,-ex),-.3,.25);
  const pre=ptr.in?st.ang*.35:0;hr+=aim*(pre+st.lunge*.65);
  if(st.lunge>0){const q=C.ratio,dx=R?clamp(ex,0,70*q):clamp(ex,-70*q,0),dy=clamp(ey,-40*q,50*q);hx+=dx*st.lunge*.8;hy+=dy*st.lunge*.8}}
 hx+=st.rub.x;hy+=st.rub.y+st.press*7;hr+=st.rub.x*.0025+st.rub.y*-.002;
 st.hd={x:hx,y:hy,r:hr};
 HS.f=Math.min(1,HS.f+dt*reaction.headBlend);
 st.shake=Math.max(0,st.shake-dt);st.flash=Math.max(0,st.flash-dt*bite.flashDecay);ptr.marks=Math.max(0,ptr.marks-dt);ptr.rx*=Math.exp(-dt*bite.recoilDecay);ptr.ry*=Math.exp(-dt*bite.recoilDecay);
 const twk=clamp((st.irr-meter.look)/40)*vis;
 recoverFur(FUR,dt,t,twk);
 const ch=tailChain();st.tail=ch;st.tailPts=ch.filter((_,i)=>i%5===2);
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;p.y+=p.vy*dt;if(p.sx)p.x+=Math.sin(p.life*visuals.particleSwaySpeed)*p.sx*dt;if(p.life<=0)parts.splice(i,1)}
 updateAudio(A,st,petting,sp,vis);
 st.petting=petting}

export { update, t };
