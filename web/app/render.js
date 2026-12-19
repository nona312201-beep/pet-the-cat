// 合成舞台、動物圖層、翻肚圖、手及畫面粒子。
// 從模擬與介面讀取狀態，逐畫格繪製到舞台 Canvas。

import { roll, visuals } from './tuning.js';

import { A, BELLY, C, FLOOR, FUR, HAND, IMG, TAIL } from './assets.js';
import { drawScene } from './scenes.js';
import { drawFur } from './fur.js';
import { drawHeads } from './heads.js';
import { SH, W2M, drawWarped, fwdX } from './shape.js';
import { t } from './sim.js';
import { clamp, coverArt, film, keys, parts, ptr, st, trail } from './state.js';
import { dark, handOpacity } from './ui.js';
import { H, M, W, belC, bg, catC, cg, cx, dpr, fitView, headC, mg, mixC, oy, s, toModel, toScreen, vw } from './view.js';

function scene(){const dk=dark();
 drawScene(cx,A.id,W,H,dpr,dk,t);
 cx.setTransform(dpr,0,0,dpr,0,0);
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
// 手的大小跟著動物的真實體型：家貓 0.8、賓士 0.69、老虎 0.24（見 animals.js）。
// 畫面再小也至少畫 80 像素寬，手機上仍看得見。
function handScale(){return Math.max(.45*vw*A.hand,80/1536)}
// 片尾的手淡入淡出；順毛到尾巴根時淡出、回到脖子再淡入，不會瞬間跳回去。
const strokeFade=u=>Math.min(1,u/.14,(1-u)/.14);
function drawHand(){if(film.on?film.handA<.01:(!ptr.in||handOpacity===0))return;const x=ptr.x+ptr.rx,y=ptr.y+ptr.ry,pr=ptr.down&&st.zone,hs=handScale(),k=hs*(pr?.97:1),f=clamp(hs/(.45*vw*.8),.3,1.1);
 const opacity=film.on?.72*film.handA*(keys.space?strokeFade(st.simU||0):1):handOpacity/100;
 cx.save();cx.setTransform(dpr,0,0,dpr,0,0);cx.translate(x,y);cx.rotate(ptr.ang);
 cx.globalAlpha=opacity;cx.shadowColor='rgba(40,20,5,.35)';cx.shadowBlur=(pr?10:26)*f*dpr;cx.shadowOffsetX=(pr?6:22)*f*dpr;cx.shadowOffsetY=(pr?10:34)*f*dpr;
 cx.drawImage(HAND,-650*k,-700*k,1536*k,1536*k);cx.shadowColor='transparent';
 if(ptr.marks>0){cx.globalAlpha=opacity*clamp(ptr.marks)*.85;cx.fillStyle='#b8322a';for(const [a,b,r] of [[-60,40,7],[30,10,7],[-50,110,5],[40,80,5]]){cx.beginPath();cx.ellipse(a*k*2,b*k*2,r*k*3,r*k*2.2,0,0,Math.PI*2);cx.fill()}cx.globalAlpha=1}
 cx.restore()}
// 封面標題「摸摸看」：位置以阿橘的身體座標決定（背的頂端約在 y≈395），
// 字的下緣藏到背後，臉不被擋住。每格畫在場景之後、動物之前。
let lastCover=0,titleC=null;
function coverTitle(g=cx,advance=true){const now=performance.now(),dt=Math.min(.1,(now-(lastCover||now))/1000);if(advance){lastCover=now;
 coverArt.a=clamp(coverArt.a+(coverArt.on?dt*1.6:-dt*3))}if(coverArt.a<=0)return false;
 const cx=g,a=coverArt.a,ease=1-Math.pow(1-a,3),dk=dark(),left=toScreen(fwdX(700),0).x,size=330*s,base=toScreen(0,440).y+(1-ease)*24*s;
 cx.save();cx.setTransform(dpr,0,0,dpr,0,0);cx.globalAlpha=ease;cx.textBaseline='alphabetic';cx.textAlign='left';
 // 小標
 cx.font=`900 ${Math.round(58*s)}px "Noto Sans TC",sans-serif`;if('letterSpacing' in cx)cx.letterSpacing=`${Math.round(16*s)}px`;
 cx.shadowColor='rgba(30,16,8,.55)';cx.shadowBlur=10*s;cx.fillStyle=dk?'#ffd9a8':'#fff1dc';cx.fillText('港邊小鎮的貓',left+8*s,base-size*.95);
 if('letterSpacing' in cx)cx.letterSpacing=`${Math.round(10*s)}px`;
 // 主標：深色描邊＋暖色漸層，讓它在磚牆與鐵捲門上都看得清楚。
 cx.font=`900 ${Math.round(size)}px "Noto Sans TC",sans-serif`;cx.lineJoin='round';
 cx.shadowColor='rgba(30,16,8,.45)';cx.shadowBlur=24*s;cx.shadowOffsetY=10*s;cx.lineWidth=26*s;cx.strokeStyle=dk?'rgba(26,16,10,.92)':'rgba(70,36,14,.9)';cx.strokeText('摸摸看',left,base);
 cx.shadowColor='transparent';const gr=cx.createLinearGradient(0,base-size*.85,0,base);gr.addColorStop(0,dk?'#fff4e0':'#fffaf0');gr.addColorStop(1,dk?'#ffc07a':'#ffcf8f');
 cx.fillStyle=gr;cx.fillText('摸摸看',left,base);
 if('letterSpacing' in cx)cx.letterSpacing='0px';cx.restore();return true}
// 夜晚整張畫面會乘上冷色而變暗；標題在變暗後再疊一次，並挖掉動物的形狀，維持「躺在字前面」。
function brightTitle(catLayer){if(!titleC||titleC.width!==cx.canvas.width||titleC.height!==cx.canvas.height){titleC=document.createElement('canvas');titleC.width=cx.canvas.width;titleC.height=cx.canvas.height}
 const g=titleC.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,titleC.width,titleC.height);if(!coverTitle(g,false))return;
 g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='destination-out';g.drawImage(catLayer,0,0);g.globalCompositeOperation='source-over';
 cx.setTransform(1,0,0,1,0,0);cx.drawImage(titleC,0,0);cx.setTransform(dpr,0,0,dpr,0,0)}
function heart(x,y,z){cx.beginPath();cx.moveTo(x,y+z*.3);cx.bezierCurveTo(x,y,x-z*.5,y-z*.1,x-z*.5,y+z*.25);cx.bezierCurveTo(x-z*.5,y+z*.6,x,y+z*.8,x,y+z);cx.bezierCurveTo(x,y+z*.8,x+z*.5,y+z*.6,x+z*.5,y+z*.25);cx.bezierCurveTo(x+z*.5,y-z*.1,x,y,x,y+z*.3);cx.fill()}
function draw(){
 fitView(C,FLOOR,SH,fwdX);
 scene();
 coverTitle();
 const F=st.F;
 if(F<roll.almostShown)drawCat();if(F>roll.almostHidden)drawBelly();
 let out;
 if(F<=roll.almostHidden)out=catC;else if(F>=roll.almostShown)out=belC;
 else{mg.setTransform(1,0,0,1,0,0);mg.clearRect(0,0,mixC.width,mixC.height);mg.globalCompositeOperation='lighter';mg.globalAlpha=1-F;mg.drawImage(catC,0,0);mg.globalAlpha=F;mg.drawImage(belC,0,0);mg.globalAlpha=1;mg.globalCompositeOperation='source-over';out=mixC}
 cx.setTransform(1,0,0,1,0,0);
 if(st.shake>0)cx.translate((Math.random()-.5)*visuals.shakePixels*st.shake*dpr,(Math.random()-.5)*visuals.shakePixels*st.shake*dpr);
 cx.drawImage(out,0,0);
 cx.setTransform(dpr,0,0,dpr,0,0);
 if(dark()){cx.globalCompositeOperation='multiply';cx.fillStyle='#b4b2cc';cx.fillRect(0,0,W,H);cx.globalCompositeOperation='source-over';if(coverArt.a>0)brightTitle(out)}
 drawHand();
 const z=Math.max(14,40*vw*2.2);
 for(const p of parts){cx.globalAlpha=clamp(p.life);if(p.heart){cx.fillStyle='#ff6b7d';heart(p.x,p.y,z)}
  else{cx.font=`900 ${Math.round(p.big?z*2:z*1.2)}px "Noto Sans TC",sans-serif`;cx.textAlign='center';cx.lineWidth=5;cx.strokeStyle='#fff';cx.strokeText(p.txt,p.x,p.y);cx.fillStyle=p.big?'#d8432f':'#7a4a20';cx.fillText(p.txt,p.x,p.y)}}
 cx.globalAlpha=1;
 if(st.flash>0){cx.setTransform(dpr,0,0,dpr,0,0);cx.fillStyle=`rgba(216,67,47,${st.flash*.25})`;cx.fillRect(0,0,W,H)}}

export { draw };
