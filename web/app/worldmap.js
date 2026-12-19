// 故事模式的封面、開場轉場與關卡大地圖。
// 地圖是一張 1600×900 的插畫（左邊港邊小鎮、右邊山裡的野生動物收容中心），靜態部分畫進離屏畫布；
// 每格只依鏡頭位置裁切貼上，再疊海浪、燈塔、雲霧與路線進度。關卡點與彈出卡是 DOM 按鈕，
// 手機轉 90 度時由瀏覽器處理點擊位置。

import { catFace } from './storydata.js';
import { sceneThumb, SCENE_NAMES } from './scenes.js';
import { coverArt } from './state.js';
import { mapTravel } from './tuning.js';

const MW=1600,MH=900;
// 每關在地圖上的位置與地點名稱。
const SPOTS={
 '1-1':{x:330,y:600,place:'秀英雜貨'},'1-2':{x:470,y:440,place:'廟口'},'1-3':{x:615,y:590,place:'夜市'},
 '1-4':{x:725,y:430,place:'便利商店'},'1-5':{x:800,y:275,place:'三合院'},
 '2-1':{x:1110,y:215,place:'山岩區'},'2-2':{x:1245,y:480,place:'草原區'},'2-3':{x:1440,y:330,place:'溪邊叢林'},'2-4':{x:1395,y:615,place:'月夜岩丘'},
 '3-1':{x:430,y:700,place:'回到巷口'},
};
const GATE={x:945,y:300};
const ROUTE=['1-1','1-2','1-3','1-4','1-5','gate','2-1','2-2','2-3','2-4','3-1'];
const COVER_CAM={x:360,y:610,z:2.3},FIT={x:MW/2,y:MH/2,z:1};
const PROLOGUE=[
 {cam:{x:300,y:640,z:2.1},text:'港邊小鎮。漁船回港的時候，巷子裡的貓都醒了。'},
 {cam:{x:540,y:500,z:1.55},text:'秀英阿嬤在巷口開雜貨店，餵了牠們二十年。'},
 {cam:{x:1260,y:380,z:1.45},text:'翻過那座山，有一間收容野生動物的中心。'},
 {cam:FIT,text:'這個夏天，你剛搬到這裡。'},
];

function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const lerp=(a,b,t)=>a+(b-a)*t;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- 靜態地圖 ---------- */
const COAST=[[90,0],[1600,0],[1600,735],[1510,770],[1440,748],[1405,800],[1365,800],[1320,760],[1180,805],[1020,772],[880,800],[760,766],[640,790],[540,760],[470,790],[400,770],[345,722],[300,712],[262,750],[205,728],[168,660],[120,612],[150,530],[112,430],[152,330],[98,225],[132,118]];
function smoothPath(g,pts,closed=true){g.beginPath();const n=pts.length;
 const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 if(closed){let m=mid(pts[n-1],pts[0]);g.moveTo(m[0],m[1]);for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n],mm=mid(p,q);g.quadraticCurveTo(p[0],p[1],mm[0],mm[1])}g.closePath()}
 else{g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<n-1;i++){const mm=mid(pts[i],pts[i+1]);g.quadraticCurveTo(pts[i][0],pts[i][1],mm[0],mm[1])}g.lineTo(pts[n-1][0],pts[n-1][1])}}
const P=(id)=>id==='gate'?GATE:SPOTS[id];
function routePoints(from=0,to=ROUTE.length-1){const pts=[];for(let i=from;i<=to;i++){const p=P(ROUTE[i]);pts.push([p.x,p.y])}
 // 收容中心回小鎮那段沿著海岸繞回來。
 return pts}
const ROUTE_BEND={'2-4>3-1':[[1250,740],[980,742],[760,730],[560,720]],'1-5>gate':[[870,250]],'gate>2-1':[[1010,250]]};
function routeCurve(i){const a=ROUTE[i],b=ROUTE[i+1],pa=P(a),pb=P(b);return[[pa.x,pa.y],...(ROUTE_BEND[a+'>'+b]||[]),[pb.x,pb.y]]}

function house(g,x,y,w,h,roof,dk,lit,R){g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x+3,y+4,w,h);
 g.fillStyle=dk?'#5a5450':'#f1ead9';g.fillRect(x,y,w,h);g.fillStyle=roof;g.fillRect(x-1,y-1,w+2,h*.55);
 g.fillStyle='rgba(255,255,255,.18)';g.fillRect(x-1,y-1,w+2,2);
 if(dk&&lit){g.fillStyle=R()<.7?'#ffd57a':'#ffeaa8';g.fillRect(x+w*.25,y+h*.62,w*.18,h*.22);if(w>18)g.fillRect(x+w*.6,y+h*.62,w*.18,h*.22)}}
function tree(g,x,y,r,c1,c2){g.fillStyle='rgba(0,0,0,.18)';g.beginPath();g.ellipse(x+r*.3,y+r*.5,r,r*.6,0,0,7);g.fill();g.fillStyle=c1;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle=c2;g.beginPath();g.arc(x-r*.3,y-r*.3,r*.55,0,7);g.fill()}
function label(g,x,y,text,size,dk){g.font=`900 ${size}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';
 const w=g.measureText(text).width+size*1.2,h=size*1.7;g.fillStyle=dk?'rgba(20,24,36,.78)':'rgba(255,250,240,.9)';g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,h/2);g.fill();
 g.strokeStyle=dk?'rgba(255,220,160,.35)':'rgba(120,80,40,.35)';g.lineWidth=2;g.stroke();g.fillStyle=dk?'#ffe2b0':'#5a3a20';g.fillText(text,x,y+1)}

function paintMap(g,dk){const R=rng(2026);
 // 海
 g.fillStyle=g.createLinearGradient(0,0,0,MH);g.fillStyle=dk?'#0f2a40':'#79c1dc';g.fillRect(0,0,MW,MH);
 g.strokeStyle=dk?'rgba(140,190,230,.12)':'rgba(255,255,255,.35)';g.lineWidth=2;
 for(let i=0;i<120;i++){const x=R()*MW,y=R()*MH,w=10+R()*18;g.beginPath();g.arc(x,y,w,Math.PI*1.15,Math.PI*1.85);g.stroke()}
 // 沙灘與陸地
 smoothPath(g,COAST);g.lineJoin='round';g.strokeStyle=dk?'#5a5240':'#f1dcaa';g.lineWidth=26;g.stroke();
 g.strokeStyle=dk?'rgba(200,220,255,.12)':'rgba(255,255,255,.6)';g.lineWidth=36;g.globalCompositeOperation='destination-over';g.stroke();g.globalCompositeOperation='source-over';
 const land=g.createLinearGradient(0,0,MW,MH);land.addColorStop(0,dk?'#2b3d2c':'#b5d68f');land.addColorStop(.6,dk?'#263a2a':'#a3cc84');land.addColorStop(1,dk?'#22362a':'#98c47c');
 smoothPath(g,COAST);g.fillStyle=land;g.fill();
 g.save();smoothPath(g,COAST);g.clip();
 for(let i=0;i<900;i++){g.fillStyle=R()<.5?(dk?'rgba(0,0,0,.08)':'rgba(70,110,40,.12)'):(dk?'rgba(255,255,255,.03)':'rgba(255,255,230,.18)');const s=2+R()*5;g.fillRect(R()*MW,R()*MH,s,s)}
 // 山（收容中心北邊）
 const mtn=(x,y,w,h,c,s)=>{g.fillStyle=c;g.beginPath();g.moveTo(x-w/2,y);g.lineTo(x,y-h);g.lineTo(x+w/2,y);g.closePath();g.fill();g.fillStyle=s;g.beginPath();g.moveTo(x,y-h);g.lineTo(x+w/2,y);g.lineTo(x+w*.08,y);g.closePath();g.fill()};
 for(let i=0;i<14;i++){const x=980+i*46+R()*30,h=90+R()*90;mtn(x,150+R()*30,150+R()*80,h,dk?'#2f4a46':'#7fa98e',dk?'#243a38':'#6a937a')}
 for(let i=0;i<9;i++){const x=1050+i*62+R()*30,h=60+R()*60;mtn(x,215+R()*25,120+R()*60,h,dk?'#36534a':'#8bb592',dk?'#2a443c':'#74a07e')}
 // 小鎮地面
 g.fillStyle=dk?'rgba(120,110,90,.35)':'rgba(240,226,190,.85)';smoothPath(g,[[200,330],[480,250],[760,200],[880,260],[860,420],[780,560],[700,690],[520,730],[330,740],[200,680],[170,520]]);g.fill();
 // 街道
 g.strokeStyle=dk?'#4a4640':'#d8cdb4';g.lineWidth=11;g.lineCap='round';
 for(const s of [[[180,560],[880,520]],[[220,420],[860,380]],[[300,300],[820,250]],[[400,280],[380,740]],[[560,250],[560,730]],[[700,230],[720,690]],[[260,650],[700,660]]]){g.beginPath();g.moveTo(...s[0]);g.lineTo(...s[1]);g.stroke()}
 // 房子（避開關卡點）
 const clear=(x,y)=>Object.values(SPOTS).every(p=>Math.hypot(p.x-x,p.y-y)>62)&&Math.hypot(GATE.x-x,GATE.y-y)>50;
 const roofs=dk?['#6a2e26','#6e4a26','#2e4458','#555048']:['#c8553d','#d98e3a','#6d8fa8','#9a7b5a','#b8463a'];
 for(let i=0;i<260;i++){const x=200+R()*660,y=240+R()*480,w=14+R()*16,h=12+R()*12;
  if(!clear(x,y))continue;if(x>220+(y-240)*.0&&y>700)continue;
  const inside=x>190&&x<870&&y>250-((x-200)*.08)&&y<735;if(!inside)continue;
  house(g,x,y,w,h,roofs[Math.floor(R()*roofs.length)],dk,R()<.75,R)}
 // 地標：雜貨店、廟、夜市、便利商店、三合院
 const sp=SPOTS;
 {const {x,y}=sp['1-1'];house(g,x-40,y-28,46,30,dk?'#7a2a20':'#c9442f',dk,true,R);g.fillStyle=dk?'#a03a2a':'#e85a3c';for(let i=0;i<5;i++){g.fillRect(x-40+i*9.2,y-30,4.6,7)}}
 {const {x,y}=sp['1-2'];g.fillStyle=dk?'#5a1e16':'#b8342a';g.fillRect(x-38,y-36,60,34);g.fillStyle=dk?'#8a6a20':'#e6b448';g.beginPath();g.moveTo(x-46,y-34);g.quadraticCurveTo(x-8,y-52,x+30,y-34);g.lineTo(x+26,y-30);g.quadraticCurveTo(x-8,y-44,x-42,y-30);g.fill();g.fillStyle=dk?'#4c4844':'#bdb5a8';g.fillRect(x-30,y-2,44,10)}
 {const {x,y}=sp['1-3'];const cs=['#e85a3c','#2c7fb8','#3a9a5c','#f1c40f','#e67e22'];for(let i=0;i<6;i++){g.fillStyle=dk?cs[i%5]+'cc':cs[i%5];g.fillRect(x-58+i*16,y-40,13,11);g.fillStyle=dk?'#4a4440':'#eee6d8';g.fillRect(x-58+i*16,y-29,13,10)}}
 {const {x,y}=sp['1-4'];g.fillStyle='rgba(0,0,0,.2)';g.fillRect(x-36,y-30,50,30);g.fillStyle=dk?'#d8e2ea':'#f5f8fa';g.fillRect(x-40,y-34,50,30);g.fillStyle=dk?'#16324e':'#1f5f9a';g.fillRect(x-40,y-34,50,6);g.fillStyle=dk?'#1c6a6a':'#2a9a8a';g.fillRect(x-40,y-28,50,3)}
 {const {x,y}=sp['1-5'];const c=dk?'#6a2e22':'#c0583c',r=dk?'#3a3430':'#6b625a';g.fillStyle=c;g.fillRect(x-52,y-48,70,16);g.fillRect(x-52,y-48,14,44);g.fillRect(x+4,y-48,14,44);g.fillStyle=r;g.fillRect(x-54,y-52,74,6);g.fillStyle=dk?'#4a2a20':'#d8a080';g.fillRect(x-38,y-32,42,28)}
 // 港口：碼頭、燈塔
 g.fillStyle=dk?'#4a3a2a':'#9a7650';for(const [x,y,w,h] of [[230,700,10,60],[270,705,10,48],[215,752,70,8]])g.fillRect(x,y,w,h);
 {const x=150,y=600;g.fillStyle='rgba(0,0,0,.2)';g.fillRect(x-6,y-40,18,46);g.fillStyle='#f4f1ea';g.fillRect(x-9,y-44,18,46);g.fillStyle='#d8432f';g.fillRect(x-9,y-30,18,8);g.fillRect(x-9,y-12,18,8);g.fillStyle='#3a3a3a';g.fillRect(x-11,y-52,22,9)}
 // 通往山上的路、圍籬與大門
 g.strokeStyle=dk?'rgba(255,255,255,.22)':'rgba(255,255,255,.7)';g.lineWidth=3;g.setLineDash([10,10]);
 smoothPath(g,[[960,330],[1000,120],[1300,75],[1560,110],[1570,470],[1520,690],[1250,720],[1020,690],[950,520]]);g.stroke();g.setLineDash([]);
 // 草原
 g.fillStyle=dk?'#5a4a30':'#e8c878';g.beginPath();g.ellipse(1245,500,125,80,-.15,0,7);g.fill();
 g.strokeStyle=dk?'#6a5838':'#d8b060';g.lineWidth=2;for(let i=0;i<160;i++){const a=R()*7,r=R(),x=1245+Math.cos(a)*115*r,y=500+Math.sin(a)*70*r;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*4,y-6-R()*6);g.stroke()}
 for(const [x,y] of [[1180,455],[1310,520],[1290,445]]){g.fillStyle=dk?'#2a2418':'#5a4020';g.fillRect(x-1.5,y-10,3,12);g.beginPath();g.ellipse(x,y-12,16,5,0,0,7);g.fill()}
 // 河流
 const river=[[1480,90],[1470,190],[1430,270],[1455,360],[1420,450],[1450,540],[1400,640],[1415,720],[1385,800]];
 smoothPath(g,river,false);g.strokeStyle=dk?'#1c4260':'#6fb4d4';g.lineWidth=24;g.lineCap='round';g.stroke();g.strokeStyle=dk?'#2a5a80':'#a8dcef';g.lineWidth=8;g.stroke();
 // 叢林
 for(let i=0;i<120;i++){const x=1330+R()*230,y=240+R()*200;if(Math.hypot(x-1440,y-330)<48||Math.abs(x-(1440+Math.sin(y/60)*20))<14)continue;tree(g,x,y,8+R()*8,dk?'#17301e':'#3d7a44',dk?'#1f3e26':'#57a05a')}
 for(let i=0;i<70;i++){const x=1000+R()*300,y=280+R()*120;if(Math.hypot(x-1110,y-215)<60||Math.hypot(x-GATE.x,y-GATE.y)<50)continue;tree(g,x,y,7+R()*6,dk?'#1c3424':'#4f8a52',dk?'#24402c':'#6aa868')}
 // 岩石區
 for(const [x,y,r] of [[1080,190,24],[1135,180,18],[1150,235,16],[1070,240,14]]){g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(x+4,y+6,r,r*.6,0,0,7);g.fill();g.fillStyle=dk?'#5a5a62':'#a8a29a';g.beginPath();g.ellipse(x,y,r,r*.7,0,0,7);g.fill();g.fillStyle=dk?'#6e6e78':'#c4beb4';g.beginPath();g.ellipse(x-r*.25,y-r*.2,r*.5,r*.3,0,0,7);g.fill()}
 // 月夜岩丘
 {const x=1395,y=630;g.fillStyle=dk?'#2a2c40':'#8a7a6a';g.beginPath();g.ellipse(x,y,72,38,0,0,7);g.fill();g.fillStyle=dk?'#34374e':'#a08e7c';g.beginPath();g.ellipse(x-14,y-10,42,20,0,0,7);g.fill()}
 // 大門
 {const {x,y}=GATE;g.fillStyle=dk?'#4a3a2a':'#8a6a44';g.fillRect(x-26,y-30,6,34);g.fillRect(x+20,y-30,6,34);g.fillRect(x-30,y-36,60,9)}
 g.restore();
 // 地名
 label(g,520,232,'港邊小鎮',30,dk);label(g,1260,62,'野生動物收容中心',26,dk);label(g,945,262,'入口',16,dk);
 // 指北針
 {const x=78,y=830;g.fillStyle=dk?'rgba(255,240,210,.6)':'rgba(80,50,30,.6)';g.beginPath();g.moveTo(x,y-34);g.lineTo(x+9,y);g.lineTo(x,y-6);g.lineTo(x-9,y);g.closePath();g.fill();g.font='900 16px "Noto Sans TC",sans-serif';g.textAlign='center';g.fillText('北',x,y+14)}
}

/* ---------- 狀態 ---------- */
let wrap,cv,cx,nodesEl,pop,cap,cover,starsEl,skipBtn;
let W=800,H=450,dpr=1,buf=null,bufKey='',visible=false,coverOn=false,raf=0,t0=performance.now();
let cam={...FIT},anim=null,nodesShown=false,data=null,hooks={};
let introRun=null;
// 過關後的移動轉場：trav 是進行中的時間軸；lockOv 讓還沒「走到」的下一關暫時顯示上鎖；fogA 是轉場中強制保留的雲霧濃度。
let trav=null,lockOv=null,fogA=0,starsPrev=null,foot=[];
const reduceMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

function k0(){return Math.min(W/MW,H/MH)}
function scale(){return k0()*cam.z}
function toScreen(x,y){const k=scale();return{x:(x-cam.x)*k+W/2,y:(y-cam.y)*k+H/2}}

function ensureBuffer(){const s=Math.min(2,Math.max(1,k0()*COVER_CAM.z*dpr)),key=`${s.toFixed(2)}|${hooks.dark()?1:0}`;
 if(key===bufKey&&buf)return;bufKey=key;buf=document.createElement('canvas');buf.width=Math.round(MW*s);buf.height=Math.round(MH*s);
 const g=buf.getContext('2d');g.setTransform(s,0,0,s,0,0);paintMap(g,hooks.dark())}
function resize(){W=Math.max(200,wrap.clientWidth);H=Math.max(150,wrap.clientHeight);dpr=Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);placeNodes()}

/* ---------- 每格繪製 ---------- */
function frame(now){raf=0;if(!visible)return;const t=(now-t0)/1000;
 if(anim){const p=Math.min(1,(now-anim.start)/anim.ms),e=ease(p);cam={x:lerp(anim.from.x,anim.to.x,e),y:lerp(anim.from.y,anim.to.y,e),z:lerp(anim.from.z,anim.to.z,e)};
  if(p>=1){const done=anim.done;anim=null;cam={...cam};done&&done()}placeNodes()}
 if(trav)travTick(now);
 ensureBuffer();const dk=hooks.dark(),k=scale();
 cx.setTransform(1,0,0,1,0,0);cx.fillStyle=dk?'#0f2a40':'#79c1dc';cx.fillRect(0,0,cv.width,cv.height);
 const s=buf.width/MW;cx.setTransform(k*dpr/s,0,0,k*dpr/s,(W/2-cam.x*k)*dpr,(H/2-cam.y*k)*dpr);cx.drawImage(buf,0,0);
 cx.setTransform(k*dpr,0,0,k*dpr,(W/2-cam.x*k)*dpr,(H/2-cam.y*k)*dpr);overlay(t,dk);
 drawTraveler(now,dk);
 raf=requestAnimationFrame(frame)}
function overlay(t,dk){const g=cx;
 // 海面閃光
 for(let i=0;i<26;i++){const x=(i*173)%MW,y=(i*97)%MH;if(insideLand(x,y))continue;const a=.5+.5*Math.sin(t*1.3+i);g.strokeStyle=dk?`rgba(160,200,240,${.12*a})`:`rgba(255,255,255,${.5*a})`;g.lineWidth=2;g.beginPath();g.moveTo(x-8,y);g.lineTo(x+8,y);g.stroke()}
 // 漁船
 for(const [x,y,ph] of [[300,800,0],[200,820,1.7],[90,720,3.1],[560,840,4.2]]){const b=Math.sin(t*1.6+ph)*2.5;g.save();g.translate(x+Math.sin(t*.2+ph)*6,y+b);g.rotate(Math.sin(t*1.6+ph)*.05);g.fillStyle=dk?'#6a3a2a':'#c9442f';g.beginPath();g.moveTo(-16,0);g.lineTo(16,0);g.lineTo(11,7);g.lineTo(-11,7);g.closePath();g.fill();g.fillStyle=dk?'#ddd':'#fff';g.fillRect(-4,-9,8,9);g.restore()}
 // 燈塔光束
 {const x=150,y=552;if(dk){const a=t*.9;g.save();g.translate(x,y);g.rotate(a);const gr=g.createLinearGradient(0,0,260,0);gr.addColorStop(0,'rgba(255,240,180,.55)');gr.addColorStop(1,'rgba(255,240,180,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.lineTo(260,-34);g.lineTo(260,34);g.closePath();g.fill();g.restore()}
  g.fillStyle=`rgba(255,230,140,${dk?.9:.5+.4*Math.sin(t*3)})`;g.beginPath();g.arc(x,y,5,0,7);g.fill()}
 // 廟口與夜市的燈
 if(dk)for(const [x,y,c] of [[440,410,'255,120,60'],[500,410,'255,120,60'],[560,548,'255,200,120'],[600,548,'255,200,120'],[640,548,'255,200,120']]){const a=.6+.4*Math.sin(t*4+x);const gr=g.createRadialGradient(x,y,0,x,y,26);gr.addColorStop(0,`rgba(${c},${.6*a})`);gr.addColorStop(1,`rgba(${c},0)`);g.fillStyle=gr;g.fillRect(x-26,y-26,52,52)}
 // 路線：完成的路段亮起來
 const st=data?data():null;
 for(let i=0;i<ROUTE.length-1;i++){const a=ROUTE[i],b=ROUTE[i+1],done=st&&doneAt(st,a)&&(b==='gate'||doneAt(st,b)||st.unlocked(b));
  const inTrav=trav&&i>=trav.i&&i<trav.j;
  smoothPath(g,routeCurve(i),false);g.lineCap='round';g.setLineDash([2,12]);const lit=done&&!inTrav;g.lineWidth=lit?7:5;g.strokeStyle=lit?(dk?'rgba(255,214,120,.95)':'rgba(232,118,43,.95)'):(dk?'rgba(255,255,255,.25)':'rgba(120,90,60,.35)');
  if(lit)g.lineDashOffset=-t*14;g.stroke();g.setLineDash([]);g.lineDashOffset=0}
 // 移動中：走過的部分即時點亮
 if(trav&&trav.d>0){polyTo(g,trav.pts,trav.cum,trav.d);g.lineCap='round';g.setLineDash([2,12]);g.lineWidth=7;g.strokeStyle=dk?'rgba(255,214,120,.95)':'rgba(232,118,43,.95)';g.lineDashOffset=-t*14;g.stroke();g.setLineDash([]);g.lineDashOffset=0}
 // 未開放的收容中心蓋著雲霧
 const fog=st&&!st.unlocked('2-1')?1:fogA;
 if(fog>0){for(let i=0;i<22;i++){const x=980+(i%6)*110+Math.sin(t*.25+i)*14,y=90+Math.floor(i/6)*170+Math.cos(t*.2+i)*10;const gr=g.createRadialGradient(x,y,0,x,y,140);gr.addColorStop(0,dk?`rgba(70,80,100,${.85*fog})`:`rgba(255,255,255,${.88*fog})`);gr.addColorStop(1,dk?'rgba(70,80,100,0)':'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-140,y-140,280,280)}}
 // 雲影
 for(let i=0;i<4;i++){const x=((t*12+i*420)%(MW+400))-200,y=120+i*190;g.fillStyle=dk?'rgba(0,0,0,.08)':'rgba(30,60,40,.07)';g.beginPath();g.ellipse(x,y,110,40,0,0,7);g.ellipse(x+70,y+10,80,30,0,0,7);g.fill()}
}
const doneAt=(st,id)=>id==='gate'?st.stars['1-5']>0:st.stars[id]>0;
let landPath=null;function insideLand(x,y){if(!landPath){landPath=new Path2D();const o=document.createElement('canvas').getContext('2d');landPath=(()=>{const p=new Path2D();const n=COAST.length,mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];let m=mid(COAST[n-1],COAST[0]);p.moveTo(m[0],m[1]);for(let i=0;i<n;i++){const a=COAST[i],b=COAST[(i+1)%n],mm=mid(a,b);p.quadraticCurveTo(a[0],a[1],mm[0],mm[1])}p.closePath();return p})();insideLand.ctx=o}
 return insideLand.ctx.isPointInPath(landPath,x,y)}

/* ---------- 關卡點與彈出卡 ---------- */
function buildNodes(){nodesEl.innerHTML='';const st=data();
 for(const l of st.levels){const s=SPOTS[l.id],ok=st.unlocked(l.id)&&l.id!==lockOv,stars=st.stars[l.id]||0,next=st.next===l.id&&!stars&&l.id!==lockOv;
  const was=starsPrev&&starsPrev.id===l.id?starsPrev.n:stars;
  const [c1,c2]=st.animal(l.id).sw.split(',');
  const b=document.createElement('button');b.type='button';b.className='wnode'+(ok?'':' locked')+(next?' next':'')+(stars?' done':'')+(l.ch===3?' final':'');b.dataset.level=l.id;
  b.setAttribute('aria-label',`${l.id} ${l.title}，${s.place}${ok?`，${stars} 顆星`:'，未解鎖'}`);
  b.innerHTML=`<span class="wav">${catFace(c1,c2)}</span><span class="wtag">${esc(l.id)}</span>${ok?`<span class="wst">${starMarks(stars,was)}<i>${'★'.repeat(3-stars)}</i></span>`:'<span class="wlock">🔒</span>'}`;
  b.addEventListener('click',e=>{e.stopPropagation();openPop(l.id)});nodesEl.append(b)}
 placeNodes();starsEl.textContent=`★ ${st.total} / ${st.levels.length*3}`}
// 新拿到的星星（was 之後的）加上彈出動畫，等圓形轉場打開後依序出現。
function starMarks(n,was){let h='';for(let i=0;i<n;i++)h+=i<was?'<b>★</b>':`<b class="nw" style="animation-delay:${(.45+(i-was)*.14).toFixed(2)}s">★</b>`;return h}
function placeNodes(){if(!nodesEl)return;for(const b of nodesEl.children){const s=SPOTS[b.dataset.level],p=toScreen(s.x,s.y);b.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`}
 if(pop&&!pop.hidden&&pop.dataset.level)positionPop(pop.dataset.level)}
function showNodes(v){nodesShown=v;wrap.classList.toggle('nodes-on',v)}
function openPop(id){const st=data(),l=st.levels.find(x=>x.id===id),a=st.animal(id),ok=st.unlocked(id),stars=st.stars[id]||0;
 pop.dataset.level=id;pop.innerHTML='';const th=document.createElement('div');th.className='wthumb';th.append(sceneThumb(l.animal,200,112,!!l.night));
 const body=document.createElement('div');body.className='wbody';
 body.innerHTML=`<small>${esc(id)}　${esc(SPOTS[id].place)}</small><b>${esc(l.title)}</b><span>${esc(l.nick)}・${esc(a.name)}・${esc(SCENE_NAMES[l.animal])}${l.night?'・夜晚':''}</span>`+
  (ok?`<span class="wstars">${'★'.repeat(stars)}<i>${'★'.repeat(3-stars)}</i></span>`:'<span class="wlocked">完成前一關後解鎖</span>');
 const row=document.createElement('div');row.className='wbtns';
 if(ok){const go=document.createElement('button');go.type='button';go.className='primary';go.textContent=stars?'再玩一次':'開始';go.addEventListener('click',e=>{e.stopPropagation();closePop();hooks.pick(id)});row.append(go)}
 const x=document.createElement('button');x.type='button';x.textContent='關閉';x.addEventListener('click',e=>{e.stopPropagation();closePop()});row.append(x);
 body.append(row);pop.append(th,body);pop.hidden=false;positionPop(id);setTimeout(()=>pop.querySelector('button')?.focus({preventScroll:true}),30)}
function positionPop(id){const s=SPOTS[id],p=toScreen(s.x,s.y),w=pop.offsetWidth||260,h=pop.offsetHeight||220;
 let x=p.x-w/2,y=p.y-h-34;if(y<8)y=p.y+34;x=Math.max(8,Math.min(W-w-8,x));y=Math.max(8,Math.min(H-h-8,y));pop.style.transform=`translate(${x}px,${y}px)`}
function closePop(){pop.hidden=true;delete pop.dataset.level}

/* ---------- 鏡頭 ---------- */
function moveCam(to,ms,done){if(ms<=0){cam={...to};anim=null;placeNodes();done&&done();return}anim={from:{...cam},to:{...to},start:performance.now(),ms,done};kick()}
function kick(){if(!raf&&visible)raf=requestAnimationFrame(frame)}
function focusOf(id){const s=SPOTS[id]||SPOTS['1-1'];return{x:s.x,y:s.y,z:2.2}}

/* ---------- 過關後的移動轉場 ---------- */
// 把 smoothPath 的開放曲線取樣成折線，回傳點與累積長度。
function sampleCurve(pts,out){const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],n=pts.length;
 const push=(x,y)=>{const l=out.pts[out.pts.length-1];if(l&&Math.hypot(x-l[0],y-l[1])<.5)return;out.cum.push(l?out.cum[out.cum.length-1]+Math.hypot(x-l[0],y-l[1]):0);out.pts.push([x,y])};
 let cur=pts[0];push(cur[0],cur[1]);
 const quad=(c,e)=>{for(let k=1;k<=16;k++){const u=k/16,v=1-u;push(v*v*cur[0]+2*v*u*c[0]+u*u*e[0],v*v*cur[1]+2*v*u*c[1]+u*u*e[1])}cur=e};
 for(let i=1;i<n-1;i++)quad(pts[i],mid(pts[i],pts[i+1]));
 const e=pts[n-1];for(let k=1;k<=8;k++){const u=k/8;push(cur[0]+(e[0]-cur[0])*u,cur[1]+(e[1]-cur[1])*u)}cur=e}
function pointAt(pts,cum,d){if(d<=0)return{x:pts[0][0],y:pts[0][1],a:0};let i=1;while(i<cum.length-1&&cum[i]<d)i++;
 const a=pts[i-1],b=pts[i],seg=cum[i]-cum[i-1]||1,u=Math.min(1,(d-cum[i-1])/seg);return{x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,a:Math.atan2(b[1]-a[1],b[0]-a[0])}}
function polyTo(g,pts,cum,d){g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++){if(cum[i]>=d){const p=pointAt(pts,cum,d);g.lineTo(p.x,p.y);return}g.lineTo(pts[i][0],pts[i][1])}}
// 鏡頭框住整段路線（留邊）。
function frameOf(pts){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const [x,y] of pts){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
 const pad=mapTravel.framePad,k=k0(),z=Math.min(W/k/(x1-x0+pad*2),H/k/(y1-y0+pad*2));
 return{x:(x0+x1)/2,y:(y0+y1)/2,z:Math.max(1,Math.min(mapTravel.frameMaxZoom,z))}}
function startTravel(from,to){const i=ROUTE.indexOf(from),j=ROUTE.indexOf(to);if(i<0||j<=i)return false;
 const out={pts:[],cum:[]};for(let k=i;k<j;k++)sampleCurve(routeCurve(k),out);
 const len=out.cum[out.cum.length-1],gi=ROUTE.slice(i,j+1).indexOf('gate');
 let gateD=-1;if(gi>0){const G=P('gate');let best=1e9;out.pts.forEach((p,n)=>{const dd=Math.hypot(p[0]-G.x,p[1]-G.y);if(dd<best){best=dd;gateD=out.cum[n]}})}
 const T=mapTravel,D=Math.max(T.walkMin,Math.min(T.walkMax,len/T.walkSpeed));
 trav={from,to,i,j,pts:out.pts,cum:out.cum,len,gateD,D,d:0,t0:performance.now(),fired:{},fogT:0,lastFoot:0,side:1};
 lockOv=to;fogA=gateD>=0?1:0;foot=[];wrap.classList.add('traveling');return true}
// 時間軸：星星 → 拉遠 → 走路（過入口時雲霧散開）→ 抵達 → 推近並打開下一關。
function travTick(now){const T=mapTravel,r=trav,e=(now-r.t0)/1000,once=k=>!r.fired[k]&&(r.fired[k]=1);
 if(e>=T.starsAt&&once('stars'))hooks.chime&&hooks.chime('star');
 if(e>=T.pullAt&&once('pull'))moveCam(frameOf(r.pts),T.pullMs,null);
 const w0=T.pullAt+T.pullMs/1000;
 if(e>=w0){const p=Math.min(1,(e-w0)/r.D),q=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;r.d=r.len*q;
  if(r.gateD>=0&&r.d>=r.gateD&&!r.fogT)r.fogT=now;
  if(r.d-r.lastFoot>=T.footStep){r.lastFoot=r.d;r.side=-r.side;const p2=pointAt(r.pts,r.cum,r.d);foot.push({x:p2.x+Math.cos(p2.a+Math.PI/2)*5*r.side,y:p2.y+Math.sin(p2.a+Math.PI/2)*5*r.side,a:p2.a,t:now})}}
 if(r.fogT)fogA=Math.max(0,1-(now-r.fogT)/T.fogMs);
 if(e>=w0+r.D&&once('arrive'))arrive();
 if(e>=w0+r.D+T.arriveMs/1000&&once('end'))endTravel()}
function arrive(){const r=trav;lockOv=null;buildNodes();showNodes(true);const n=nodesEl.querySelector(`.wnode[data-level="${r.to}"]`);
 if(n){n.classList.add('unlocked-now');n.insertAdjacentHTML('beforeend','<span class="wbreak" aria-hidden="true">🔒</span>')}
 hooks.chime&&hooks.chime('star');const s=SPOTS[r.to];moveCam({x:s.x,y:s.y,z:Math.max(cam.z,mapTravel.arriveZoom)},mapTravel.arriveMs,null)}
function endTravel(){const r=trav;if(!r)return;trav=null;lockOv=null;fogA=0;starsPrev=null;wrap.classList.remove('traveling');
 if(!nodesEl.querySelector(`.wnode[data-level="${r.to}"].unlocked-now`)){buildNodes();showNodes(true)}
 openPop(r.to);hooks.travelDone&&hooks.travelDone(r.to)}
// 點一下或按鍵：直接跳到終點（鏡頭停在下一關、彈出卡打開）。
function skipTravel(){const r=trav;if(!r)return;anim=null;const s=SPOTS[r.to];cam={x:s.x,y:s.y,z:Math.max(frameOf(r.pts).z,mapTravel.arriveZoom)};
 foot=[];trav=null;lockOv=null;fogA=0;starsPrev=null;wrap.classList.remove('traveling');buildNodes();showNodes(true);placeNodes();kick();
 openPop(r.to);hooks.travelDone&&hooks.travelDone(r.to)}
// 玩家記號（手）與腳印：畫在螢幕座標，大小不隨鏡頭縮放。
function drawTraveler(now,dk){if(!foot.length&&!trav)return;const g=cx;g.setTransform(dpr,0,0,dpr,0,0);
 foot=foot.filter(f=>now-f.t<mapTravel.footFadeMs);
 for(const f of foot){const p=toScreen(f.x,f.y),a=1-(now-f.t)/mapTravel.footFadeMs;g.save();g.translate(p.x,p.y);g.rotate(f.a);g.fillStyle=dk?`rgba(255,230,170,${.85*a})`:`rgba(110,62,24,${.7*a})`;
  g.beginPath();g.ellipse(0,0,4.6,3.6,0,0,7);g.fill();for(const [tx,ty] of [[5.6,-3.6],[7,-1.2],[7,1.2],[5.6,3.6]]){g.beginPath();g.arc(tx,ty,1.5,0,7);g.fill()}g.restore()}
 const r=trav;if(!r||r.d<=0&&!r.fired.pull)return;
 const p0=pointAt(r.pts,r.cum,r.d),p=toScreen(p0.x,p0.y),walking=r.d>0&&r.d<r.len,bob=walking?Math.abs(Math.sin(now/90))*-4:0,R=mapTravel.tokenRadius;
 g.save();g.translate(p.x,p.y-R-8+bob);g.fillStyle='rgba(0,0,0,.28)';g.beginPath();g.ellipse(0,R+8-bob,R*.75,R*.28,0,0,7);g.fill();
 // 圖釘形狀：圓底加一個朝下的尖角，指著目前位置。
 g.fillStyle='#fffaf2';g.strokeStyle=dk?'#ffd678':'#e8762b';g.lineWidth=3.5;g.beginPath();g.arc(0,0,R,Math.PI*.62,Math.PI*2.38);g.lineTo(0,R+7);g.closePath();g.fill();g.stroke();
 const h=hooks.hand;if(h&&h.complete&&h.naturalWidth){const s=R*1.75/Math.max(h.naturalWidth,h.naturalHeight);g.save();g.beginPath();g.arc(0,0,R-2,0,7);g.clip();g.drawImage(h,-h.naturalWidth*s/2,-h.naturalHeight*s/2,h.naturalWidth*s,h.naturalHeight*s);g.restore()}
 g.restore()}

/* ---------- 對外 ---------- */
// travel：{to} 播放從 from 走到 to 的移動轉場；prev：from 這關原本的星數（新星星會彈出）；noFade：外面另有轉場時不淡入。
function show({from=null,start=null,travel=null,prev=null,noFade=false}={}){visible=true;wrap.hidden=false;wrap.classList.remove('fadein');void wrap.offsetWidth;if(!noFade)wrap.classList.add('fadein');closePop();resize();
 trav=null;lockOv=null;fogA=0;foot=[];wrap.classList.remove('traveling');starsPrev=from&&prev!=null?{id:from,n:prev}:null;
 cap.hidden=true;skipBtn.hidden=true;
 cam=start?{...start}:from?focusOf(from):{...FIT,z:1.08};
 if(travel&&from&&startTravel(from,travel.to)){buildNodes();showNodes(true);if(reduceMotion())skipTravel();kick();return}
 buildNodes();showNodes(!!starsPrev);
 if(!start)moveCam(FIT,from?(starsPrev?1300:1100):500,()=>showNodes(true));
 kick()}
function hide(){if(trav){trav=null;lockOv=null;fogA=0;foot=[];wrap.classList.remove('traveling')}visible=false;wrap.hidden=true;wrap.classList.remove('fadein');closePop();cancelIntro();if(raf){cancelAnimationFrame(raf);raf=0}}
function zoomInto(id,done){closePop();showNodes(false);moveCam(focusOf(id),650,done)}
// 封面蓋在活的場景上（巷口的阿橘），可以先摸摸牠。
function showCover(){coverOn=true;coverArt.on=true;cover.hidden=false;renderCover()}
function hideCover(){coverOn=false;coverArt.on=false;coverArt.a=0;cover.hidden=true}
function renderCover(){const st=data(),started=st.total>0;
 cover.querySelector('.cstart').textContent=started?'繼續故事':'開始故事';
 const free=cover.querySelector('.cfree');free.disabled=!st.freeUnlocked;free.textContent=st.freeUnlocked?'自由撫摸':'🔒 自由撫摸（全破後解鎖）'}
function leaveCover(playIntro){hideCover();show({start:COVER_CAM});
 if(!playIntro){moveCam(FIT,1500,()=>showNodes(true));return}
 let i=0;skipBtn.hidden=false;
 const step=()=>{if(!introRun)return;if(i>=PROLOGUE.length){finishIntro();return}const s=PROLOGUE[i++];cap.hidden=false;cap.classList.remove('on');void cap.offsetWidth;cap.textContent=s.text;cap.classList.add('on');moveCam(s.cam,2200,()=>{introRun.timer=setTimeout(step,1300)})};
 introRun={timer:0};step()}
function finishIntro(){cancelIntro();cap.hidden=true;skipBtn.hidden=true;moveCam(FIT,500,()=>{showNodes(true);hooks.introDone&&hooks.introDone()})}
function cancelIntro(){if(introRun){clearTimeout(introRun.timer);introRun=null}}
function skipIntro(){if(!introRun)return;finishIntro()}

function initWorldMap(stage,opts){hooks=opts;data=opts.data;
 wrap=document.createElement('div');wrap.className='wmap';wrap.id='wmap';wrap.hidden=true;
 wrap.innerHTML=`<canvas aria-hidden="true"></canvas><div class="wnodes" role="group" aria-label="關卡地圖"></div>
 <div class="wstat"></div><p class="wcap" aria-live="polite" hidden></p><button type="button" class="wskip" hidden>略過</button>
 <div class="wpop" role="dialog" aria-label="關卡資訊" hidden></div>`;
 cover=document.createElement('div');cover.className='cover';cover.hidden=true;// 大標題畫在畫布上、阿橘的身後（render.js 的 coverTitle）；這裡只留給螢幕閱讀器的文字與底部的按鈕列。
 cover.innerHTML=`<h2 class="ctitle sr-only">摸摸看：港邊小鎮的貓</h2>
  <div class="cbar"><div class="ccats" aria-hidden="true"></div><div class="cbtn"><button type="button" class="cstart primary">開始故事</button><button type="button" class="cfree">🔒 自由撫摸（全破後解鎖）</button></div><p class="chint">順著毛慢慢摸。先摸摸阿橘也可以。</p></div>`;
 stage.append(wrap,cover);cv=wrap.querySelector('canvas');cx=cv.getContext('2d');nodesEl=wrap.querySelector('.wnodes');pop=wrap.querySelector('.wpop');cap=wrap.querySelector('.wcap');
 starsEl=wrap.querySelector('.wstat');skipBtn=wrap.querySelector('.wskip');
 const cats=cover.querySelector('.ccats');for(const a of opts.animals)cats.insertAdjacentHTML('beforeend',`<span title="${esc(a.name)}">${catFace(...a.sw.split(','))}</span>`);
 cover.querySelector('.cstart').addEventListener('click',e=>{e.stopPropagation();opts.start()});
 cover.querySelector('.cfree').addEventListener('click',e=>{e.stopPropagation();opts.free()});
 skipBtn.addEventListener('click',e=>{e.stopPropagation();skipIntro()});
 cap.addEventListener('click',e=>{e.stopPropagation();skipIntro()});
 wrap.addEventListener('pointerdown',e=>e.stopPropagation());
 wrap.addEventListener('click',()=>{if(trav)skipTravel();else closePop()});
 addEventListener('keydown',e=>{if(trav&&visible&&[' ','Enter','Escape'].includes(e.key)){e.preventDefault();skipTravel()}});
 new ResizeObserver(()=>{if(visible){resize();kick()}}).observe(wrap)}

const mapApi={show,hide,zoomInto,showCover,hideCover,leaveCover,skipIntro,refresh:()=>{renderCover();if(visible)buildNodes()},
 isVisible:()=>visible,isCover:()=>coverOn,introPlaying:()=>!!introRun,openPop,cam:()=>({...cam}),
 travelPlaying:()=>!!trav,skipTravel,popLevel:()=>pop&&!pop.hidden?pop.dataset.level:null,
 nodeScreen:id=>{const s=SPOTS[id];return s?toScreen(s.x,s.y):null}};
export { initWorldMap, mapApi, SPOTS };
