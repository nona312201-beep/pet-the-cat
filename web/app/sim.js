// 逐畫格更新舒服、煩躁、翻肚、警告與咬人狀態。
// 依目前動物、指標和時間差更新狀態，渲染與介面讀取結果。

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
 {const kk=1-Math.exp(-dt*8);SH.size=lerp(SH.size,SHT.size,kk);SH.fat=SHT.fat;SH.len=SHT.len}
 if(keys.space||keys.c){simX+=dt;let m;
  if(keys.c){const hc=headCenter(),q=C.ratio;m={x:hc.x-60*q+Math.sin(simX*5)*50*q,y:hc.y+120*q}}
  else{const u=(simX*.45)%1;if(u<(st.simU||0))st.simWrap=true;st.simU=u;m={x:lerp(PIV.x+250*C.ratio,C.root-150,u),y:C.backY+Math.sin(u*Math.PI)*-15}}
  const w=keys.c?m:W2M(m.x,m.y),p=toScreen(w.x,w.y);ptr.x=p.x;ptr.y=p.y;if(st.simWrap){ptr.px=p.x;ptr.py=p.y;ptr.vx=ptr.vy=0;st.simWrap=false}ptr.in=true;ptr.down=true;ptr.kb=true}
 else if(ptr.kb){ptr.kb=false;ptr.down=false;ptr.in=false}
 const vx=(ptr.x-ptr.px)/dt/s,vy=(ptr.y-ptr.py)/dt/s;ptr.vx=lerp(ptr.vx,vx,.35);ptr.vy=lerp(ptr.vy,vy,.35);ptr.px=ptr.x;ptr.py=ptr.y;
 const sp=hyp(ptr.vx,ptr.vy);ptr.ang=lerp(ptr.ang,clamp(ptr.vx/9000,-.18,.18),.08);
 const m=toModel(ptr.x,ptr.y);
 st.zone=ptr.in?zoneAt(m):null;
 let petting=false;st.against=false;st.rough=false;
 if(st.biteT>0){
  st.biteT+=dt;const b=st.biteT;st.lunge=b<.16?b/.16:b<.45?1:Math.max(0,1-(b-.45)/.35);
  if(b>=.16&&!st.hit){st.hit=true;st.shake=.45;st.flash=1;st.bites++;burst('hiss');buzz([60,40,140]);ptr.marks=4;ptr.rx=70;ptr.ry=60;
   parts.push({x:ptr.x,y:ptr.y-30,vy:-40,life:1.2,txt:'咬！',big:1});st.run=0;st.happy*=.35;st.flipped=false;store('pet2-best-'+A.id,st.best.toFixed(1))}
  if(b>.85){st.biteT=0;st.lunge=0;st.irr=60;st.cool=2.8;st.petT=0}
 }else if(ptr.down&&st.zone&&sp>110){
  petting=true;st.petT+=dt;st.run+=dt;
  let q=A.pref[st.zone];if(st.zone==='belly'&&st.F>.5&&q<0)q*=1.4;
  const fast=sp>4800;st.rough=fast;
  if(againstGrain(st.zone,st.F,ptr.vx,ptr.vy)){q-=.9;st.against=true}
  const sf=sp<300?.4:1;st.q=q;
  if(st.cool>0)st.irr+=22*A.irr*dt;
  else if(q>0){st.happy+=q*11*A.hap*sf*dt;st.irr+=1.2*dt}
  else st.irr+=-q*26*A.irr*dt;
  if(fast)st.irr+=22*A.irr*dt;
  if(st.petT>A.tol)st.irr+=(st.petT-A.tol)*A.over*7*dt;
  if(st.F<.5&&['back','rump','belly'].includes(st.zone)){const ux=ptr.vx/sp,uy=ptr.vy/sp;
   const mb=M2B(m.x,m.y);strokeFur(FUR,mb,ux,uy,dt)}
  if(q>0&&st.happy>45&&st.irr<45&&Math.random()<dt*1.6){const hc=headCenter(),p=toScreen(hc.x+60*C.ratio,hc.y-170*C.ratio);parts.push({x:p.x,y:p.y,vy:-35,life:1.6,heart:1,sx:(Math.random()-.5)*20})}
  if(A.sound==='chuff'&&q>0&&st.happy>45&&t-st.lastChuff>3.4){st.lastChuff=t;burst('chuff');burst('chuff',.24)}
 }else{
  if(!ptr.down||!st.zone)st.petT=Math.max(0,st.petT-dt*2.5);
  st.irr-=(st.cool>0?6:11)*dt;st.happy-=1.4*dt}
 if(st.biteT===0&&st.irr>=100&&ptr.down&&st.zone&&st.cool<=0){st.biteT=.001;st.hit=false}
 st.cool=Math.max(0,st.cool-dt);st.happy=clamp(st.happy,0,100);st.irr=clamp(st.irr,0,100);
 if(st.run>st.best)st.best=st.run;
 if(A.flip&&!st.flipped&&st.happy>A.flipAt&&st.irr<25&&st.cool<=0){st.flipped=true;const p=toScreen((C.bbox[0]+C.bbox[2])/2,C.bbox[1]+90);parts.push({x:p.x,y:p.y,vy:-20,life:1.4,txt:'翻肚！'})}
 if(st.flipped&&(st.irr>50||st.happy<40))st.flipped=false;
 {const hz=petting&&st.F<.5&&(st.zone==='head'||st.zone==='chin')&&st.q>0&&st.cool<=0,hc0=HC;
  const tx=hz?clamp((m.x-hc0.x)*.12,-20,20):0,ty=hz?clamp((m.y-hc0.y)*.1,-12,16):0;
  st.rub.x=lerp(st.rub.x,tx,1-Math.exp(-dt*3));st.rub.y=lerp(st.rub.y,ty,1-Math.exp(-dt*3));
  st.press=lerp(st.press,ptr.down&&st.zone==='head'&&st.F<.5&&st.biteT===0?1:0,1-Math.exp(-dt*10));
  st.butt=lerp(st.butt,petting&&st.zone==='rump'&&st.q>0&&st.F<.5?1:0,1-Math.exp(-dt*(petting&&st.zone==='rump'?3:1.5)));
  if(ptr.down&&st.zone==='paw'&&st.F<.5){if(st.pawHold<=0){burst('flinch');buzz(20)}st.pawHold=.7}else st.pawHold-=dt;
  st.paw=lerp(st.paw,st.pawHold>0?1:0,1-Math.exp(-dt*(st.pawHold>0?18:4)));
  if(A.sound==='purr'&&petting&&st.q>0&&st.happy>55&&st.irr<50&&t-st.lastBuzz>1.3){st.lastBuzz=t;buzz([12,22,12,22,12,22,12])}}
 const ir=st.irr/100,vis=.35+.65*A.warn;
 const sT=(petting&&st.q>0&&st.irr<60)?clamp(st.happy/55):(st.happy>60&&st.irr<40?.5:0);
 const lT=(st.cool>0||st.irr>60||st.petT>A.look)?1:0;
 const aT=(st.biteT>0||st.cool>0)?1:clamp((st.irr-80)/10)*vis;
 const k=1-Math.exp(-dt*7);st.S=lerp(st.S,sT,k);st.L=lerp(st.L,lT,1-Math.exp(-dt*4));st.ang=lerp(st.ang,aT,1-Math.exp(-dt*10));
 st.F=lerp(st.F,st.flipped?1:0,1-Math.exp(-dt*6));
 st.fq=lerp(st.fq,.4+ir*ir*2.6*vis+(st.cool>0?1.2:0),k*.4);st.amp=lerp(st.amp,.1+ir*.5*vis,k*.4);st.lift=lerp(st.lift,.03+ir*.25*vis+st.butt*.35,k*.4);
 // head pose
 const bob=Math.sin(t*1.7)*3,tw=st.irr>60?Math.sin(t*31)*1.5*clamp((st.irr-60)/40)*vis:0;
 let hx=0,hy=bob,hr=-st.L*.07+tw*.01;
 if(st.biteT===0)st.faceR=ptr.in&&m.x>HC.x+120*C.ratio;
 {const R=st.faceR,ex=m.x-(R?HC.x+120*C.ratio:HC.x),ey=m.y-HC.y,aim=R?clamp(Math.atan2(ey,ex),-.25,.3):clamp(-Math.atan2(ey,-ex),-.3,.25);
  const pre=ptr.in?st.ang*.35:0;hr+=aim*(pre+st.lunge*.65);
  if(st.lunge>0){const q=C.ratio,dx=R?clamp(ex,0,70*q):clamp(ex,-70*q,0),dy=clamp(ey,-40*q,50*q);hx+=dx*st.lunge*.8;hy+=dy*st.lunge*.8}}
 hx+=st.rub.x;hy+=st.rub.y+st.press*7;hr+=st.rub.x*.0025+st.rub.y*-.002;
 st.hd={x:hx,y:hy,r:hr};
 HS.f=Math.min(1,HS.f+dt*6);
 st.shake=Math.max(0,st.shake-dt);st.flash=Math.max(0,st.flash-dt*2.5);ptr.marks=Math.max(0,ptr.marks-dt);ptr.rx*=Math.exp(-dt*5);ptr.ry*=Math.exp(-dt*5);
 const twk=clamp((st.irr-60)/40)*vis;
 recoverFur(FUR,dt,t,twk);
 const ch=tailChain();st.tail=ch;st.tailPts=ch.filter((_,i)=>i%5===2);
 for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.life-=dt;p.y+=p.vy*dt;if(p.sx)p.x+=Math.sin(p.life*5)*p.sx*dt;if(p.life<=0)parts.splice(i,1)}
 updateAudio(A,st,petting,sp,vis);
 st.petting=petting}

export { update, t };
