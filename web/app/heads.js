// 依模擬狀態選擇頭部圖層，保留原有淡入方式與支點。
// 渲染時寫入頭部 Canvas，測試可暫時指定頭部圖層。

import { reaction } from './tuning.js';

import { C, FLOOR, HC, HD, IMG, PIV } from './assets.js';
import { st } from './state.js';
import { M, headC, hg } from './view.js';

const HS={cur:'head_side',prev:null,f:1};
function headCenter(){return{x:HC.x+st.hd.x,y:HC.y+st.hd.y}}
const currentHead=()=>st.ang>reaction.headThreshold?(st.faceR?'head_bite_back':'head_side_angry'):st.S>reaction.headThreshold?'head_side_squint':st.L>reaction.headThreshold?'head_front_tilt':'head_side';
let chooseHead=currentHead;
function drawHeads(){
 hg.setTransform(1,0,0,1,0,0);hg.clearRect(0,0,headC.width,headC.height);M(hg);
 hg.translate(C.bbox[0]+170,FLOOR);hg.rotate(-.022*st.butt);hg.translate(-C.bbox[0]-170,-FLOOR);
 const hd=st.hd;hg.translate(PIV.x+hd.x,PIV.y+hd.y);hg.rotate(hd.r);hg.scale(1+.015*st.press,1-.045*st.press);hg.translate(-PIV.x,-PIV.y);
 const want=chooseHead();
 if(want!==HS.cur){HS.prev=HS.f<1&&HS.prev?HS.prev:HS.cur;HS.cur=want;HS.f=0}
 const put=(key,a)=>{const [n,R]=key.split('|'),p=HD[n],k=p.k;hg.save();if(R){hg.translate(560,0);hg.scale(-1,1);hg.translate(-470,0)}hg.globalAlpha=a;hg.drawImage(IMG[n],p.mx-p.ax*k,p.my-p.ay*k,1536*k,1536*k);hg.restore()};
 if(HS.prev&&HS.f<1)put(HS.prev,1);put(HS.cur,HS.prev&&HS.f<1?HS.f:1);
 hg.globalAlpha=1;hg.globalCompositeOperation='source-over'}

function setHeadOverride(name){chooseHead=()=>name;HS.prev=HS.cur=name;HS.f=1}
function clearHeadOverride(){chooseHead=currentHead}

export { HS, headCenter, drawHeads, setHeadOverride, clearHeadOverride };
