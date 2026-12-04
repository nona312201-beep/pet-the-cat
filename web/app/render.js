// 合成舞台、動物圖層、翻肚圖、手及畫面粒子。
// 從模擬與介面讀取狀態，逐畫格繪製到舞台 Canvas。

import { roll, visuals } from './tuning.js';

import { BELLY, C, FLOOR, FUR, HAND, IMG, TAIL } from './assets.js';
import { drawFur } from './fur.js';
import { drawHeads } from './heads.js';
import { SH, W2M, drawWarped, fwdX } from './shape.js';
import { t } from './sim.js';
import { clamp, parts, ptr, st, trail } from './state.js';
import { dark, handOpacity } from './ui.js';
import { H, M, W, belC, bg, catC, cg, cx, dpr, fitView, headC, mg, mixC, oy, s, toModel, toScreen, vw } from './view.js';

function scene(){const dk=dark(),fy=oy+FLOOR*s;
 cx.setTransform(dpr,0,0,dpr,0,0);
 cx.fillStyle=dk?'#262230':'#efdcc2';cx.fillRect(0,0,W,H);
 const g=cx.createLinearGradient(0,fy-H*.3,0,H);g.addColorStop(0,dk?'#33281f':'#c99a66');g.addColorStop(1,dk?'#241c16':'#a87749');
 cx.fillStyle=g;cx.fillRect(0,fy-H*.28,W,H);
 cx.strokeStyle=dk?'rgba(0,0,0,.25)':'rgba(90,50,20,.16)';cx.lineWidth=2;for(let i=1;i<7;i++){const y=fy-H*.28+i*i*H*.009;cx.beginPath();cx.moveTo(0,y);cx.lineTo(W,y);cx.stroke()}
 cx.fillStyle=dk?'rgba(40,32,26,.9)':'rgba(120,80,45,.35)';cx.fillRect(0,fy-H*.28-6,W,6);
 cx.fillStyle=dk?'rgba(180,200,255,.07)':'rgba(255,248,226,.42)';cx.beginPath();cx.moveTo(W*.04,0);cx.lineTo(W*.34,0);cx.lineTo(W*.62,H);cx.lineTo(W*.16,H);cx.closePath();cx.fill();
 const r0=Math.min(W*.9/1880,H*.8/800)/1.05;
 cx.save();cx.translate(W/2+10*r0,H*.86+18*r0);cx.scale(1,.13);
 cx.fillStyle=dk?'#2f4744':'#5d8b86';cx.beginPath();cx.arc(0,0,1080*r0,0,Math.PI*2);cx.fill();
 cx.strokeStyle=dk?'#3d5a56':'#7aa7a1';cx.lineWidth=4/.13*.25;cx.beginPath();cx.arc(0,0,960*r0,0,Math.PI*2);cx.stroke();cx.restore();
 const bw=(C.bbox[2]-C.bbox[0])/1790,c=toScreen(fwdX((C.bbox[0]+C.bbox[2])/2),FLOOR+18),L=s*bw*(1+SH.len*.4);cx.save();cx.translate(c.x,c.y);cx.scale(1,.13);
 const sh=cx.createRadialGradient(-60*L,0,0,-60*L,0,920*L);sh.addColorStop(0,'rgba(25,14,6,.45)');sh.addColorStop(.75,'rgba(25,14,6,.18)');sh.addColorStop(1,'rgba(25,14,6,0)');
 cx.fillStyle=sh;cx.beginPath();cx.arc(-60*L,0,920*L,0,Math.PI*2);cx.fill();cx.restore()}
function drawCat(){
 const g=cg;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,catC.width,catC.height);M(g);
 const br=1+.012*Math.sin(t*visuals.bodyBreathSpeed);g.translate(0,FLOOR);g.scale(1,br);g.translate(0,-FLOOR);
 g.translate(C.bbox[0]+170,FLOOR);g.rotate(-.022*st.butt);g.translate(-C.bbox[0]-170,-FLOOR);
 drawWarped(g,'body',FLOOR);
 {const P=C.paws;g.drawImage(IMG.paws,st.paw*34,P.y0-st.paw*7,P.x1,P.y1-P.y0)}
 const ti=IMG.tail,NS=st.tail.length,sw=ti.width/NS,dw=TAIL.w/NS;
 for(let i=0;i<NS;i++){const c=st.tail[i];g.save();g.translate(c.x,c.y);g.rotate(c.a);g.drawImage(ti,i*sw,0,sw+.6,ti.height,0,-TAIL.oy,dw+1.6,TAIL.h);g.restore()}
 g.globalCompositeOperation='source-atop';
 for(const p0 of trail){const p={...W2M(p0.x,p0.y),life:p0.life,bad:p0.bad};const r=g.createRadialGradient(p.x,p.y,0,p.x,p.y,80);const a=p.life*(p.bad?.07:.1);
  r.addColorStop(0,p.bad?`rgba(70,35,10,${a})`:`rgba(255,238,205,${a})`);r.addColorStop(1,'rgba(255,238,205,0)');g.fillStyle=r;g.fillRect(p.x-80,p.y-80,160,160)}
 drawFur(g,FUR);
 if(ptr.down&&st.zone&&st.zone!=='head'&&st.zone!=='chin'&&st.biteT===0){const m=toModel(ptr.x,ptr.y);const r=g.createRadialGradient(m.x+30,m.y+40,10,m.x+30,m.y+40,150);r.addColorStop(0,'rgba(50,25,8,.22)');r.addColorStop(1,'rgba(50,25,8,0)');g.fillStyle=r;g.fillRect(m.x-130,m.y-120,320,320)}
 g.globalCompositeOperation='source-over';
 drawHeads();g.setTransform(1,0,0,1,0,0);g.drawImage(headC,0,0)}
function drawBelly(){const g=bg;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,belC.width,belC.height);M(g);
 const br=1+.015*Math.sin(t*visuals.bellyBreathSpeed),wig=Math.sin(t*visuals.bellySwaySpeed)*.004;const bx=(C.bbox[0]+C.bbox[2])/2;g.translate(bx,BELLY.cy);g.rotate(wig);g.scale(1+(1-st.F)*.04,br);g.translate(-bx,-BELLY.cy);drawWarped(g,'belly',BELLY.cy)}
function drawHand(){if(!ptr.in||handOpacity===0)return;const x=ptr.x+ptr.rx,y=ptr.y+ptr.ry,pr=ptr.down&&st.zone,k=.45*vw*(pr?.97:1);
 const opacity=handOpacity/100;
 cx.save();cx.setTransform(dpr,0,0,dpr,0,0);cx.translate(x,y);cx.rotate(ptr.ang);
 cx.globalAlpha=opacity;cx.shadowColor='rgba(40,20,5,.35)';cx.shadowBlur=(pr?10:26)*dpr;cx.shadowOffsetX=(pr?6:22)*dpr;cx.shadowOffsetY=(pr?10:34)*dpr;
 cx.drawImage(HAND,-650*k,-700*k,1536*k,1536*k);cx.shadowColor='transparent';
 if(ptr.marks>0){cx.globalAlpha=opacity*clamp(ptr.marks)*.85;cx.fillStyle='#b8322a';for(const [a,b,r] of [[-60,40,7],[30,10,7],[-50,110,5],[40,80,5]]){cx.beginPath();cx.ellipse(a*k*2,b*k*2,r*k*3,r*k*2.2,0,0,Math.PI*2);cx.fill()}cx.globalAlpha=1}
 cx.restore()}
function heart(x,y,z){cx.beginPath();cx.moveTo(x,y+z*.3);cx.bezierCurveTo(x,y,x-z*.5,y-z*.1,x-z*.5,y+z*.25);cx.bezierCurveTo(x-z*.5,y+z*.6,x,y+z*.8,x,y+z);cx.bezierCurveTo(x,y+z*.8,x+z*.5,y+z*.6,x+z*.5,y+z*.25);cx.bezierCurveTo(x+z*.5,y-z*.1,x,y,x,y+z*.3);cx.fill()}
function draw(){
 fitView(C,FLOOR,SH,fwdX);
 scene();
 const F=st.F;
 if(F<roll.almostShown)drawCat();if(F>roll.almostHidden)drawBelly();
 let out;
 if(F<=roll.almostHidden)out=catC;else if(F>=roll.almostShown)out=belC;
 else{mg.setTransform(1,0,0,1,0,0);mg.clearRect(0,0,mixC.width,mixC.height);mg.globalCompositeOperation='lighter';mg.globalAlpha=1-F;mg.drawImage(catC,0,0);mg.globalAlpha=F;mg.drawImage(belC,0,0);mg.globalAlpha=1;mg.globalCompositeOperation='source-over';out=mixC}
 cx.setTransform(1,0,0,1,0,0);
 if(st.shake>0)cx.translate((Math.random()-.5)*visuals.shakePixels*st.shake*dpr,(Math.random()-.5)*visuals.shakePixels*st.shake*dpr);
 cx.drawImage(out,0,0);
 cx.setTransform(dpr,0,0,dpr,0,0);
 if(dark()){cx.globalCompositeOperation='multiply';cx.fillStyle='#b4b2cc';cx.fillRect(0,0,W,H);cx.globalCompositeOperation='source-over'}
 drawHand();
 const z=Math.max(14,40*vw*2.2);
 for(const p of parts){cx.globalAlpha=clamp(p.life);if(p.heart){cx.fillStyle='#ff6b7d';heart(p.x,p.y,z)}
  else{cx.font=`900 ${Math.round(p.big?z*2:z*1.2)}px "Noto Sans TC",sans-serif`;cx.textAlign='center';cx.lineWidth=5;cx.strokeStyle='#fff';cx.strokeText(p.txt,p.x,p.y);cx.fillStyle=p.big?'#d8432f':'#7a4a20';cx.fillText(p.txt,p.x,p.y)}}
 cx.globalAlpha=1;
 if(st.flash>0){cx.setTransform(dpr,0,0,dpr,0,0);cx.fillStyle=`rgba(216,67,47,${st.flash*.25})`;cx.fillRect(0,0,W,H)}}

export { draw };
