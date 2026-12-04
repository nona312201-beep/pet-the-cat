// 依模擬狀態選擇頭部圖層，保存表情過渡的時間、支點和最後顯示的輪廓。
// 靜止時直接畫原圖；中途改變表情時，用上一個混合畫格接續。

import { headTransition as tuning, reaction } from './tuning.js';
import { C, FLOOR, HC, HD, IMG, PIV } from './assets.js';
import { createHeadMixer, paintHead } from './head_transition.js';
import { st } from './state.js';
import { M, headC, hg } from './view.js';

const HS={cur:'head_side',prev:null,f:1};
const neutral={zoom:0,tilt:0};
const front='head_front_tilt',biteBack='head_bite_back';
let mixer,from,via,poseStart=neutral,paintedPose=neutral,paintedBlend=false,lastNative=HS.cur;
const currentHead=()=>st.ang>reaction.headThreshold?(st.faceR?'head_bite_back':'head_side_angry'):st.S>reaction.headThreshold?'head_side_squint':st.L>reaction.headThreshold?'head_front_tilt':'head_side';
let chooseHead=currentHead;

function headCenter(){return{x:HC.x+st.hd.x,y:HC.y+st.hd.y}}

function resetHead(){
 HS.cur='head_side';HS.prev=null;HS.f=1;
 mixer=null;from=null;via=null;paintedBlend=false;lastNative=HS.cur;
 paintedPose=neutral;poseStart=neutral;chooseHead=currentHead;
}

function advanceHead(dt){
 if(HS.f>=1)return;
 HS.f+=dt/tuning.seconds;
 if(HS.f>=1-Number.EPSILON*8)HS.f=1;
}

function beginHead(name){
 from=paintedBlend?mixer.capture():lastNative;
 // 從面向左側的表情轉到回頭咬時，沿既有的正面頭圖轉過去。
 const crossesFront=typeof from==='string'&&from!==front&&name!==front
  &&(from===biteBack)!==(name===biteBack);
 via=crossesFront?front:null;
 poseStart=paintedPose;
 HS.prev=HS.cur;HS.cur=name;HS.f=0;
}

function smooth(p){return p*p*(3-2*p)}

function bend(value,peak,eased,pulse){
 return value*(1-eased)+peak*pulse*(1-Math.min(1,Math.abs(value/peak)));
}

function drawHeads(){
 hg.setTransform(1,0,0,1,0,0);hg.clearRect(0,0,headC.width,headC.height);M(hg);
 hg.translate(C.bbox[0]+170,FLOOR);hg.rotate(-.022*st.butt);hg.translate(-C.bbox[0]-170,-FLOOR);
 const hd=st.hd;hg.translate(PIV.x+hd.x,PIV.y+hd.y);hg.rotate(hd.r);hg.scale(1+.015*st.press,1-.045*st.press);hg.translate(-PIV.x,-PIV.y);

 const want=chooseHead();
 if(want!==HS.cur)beginHead(want);
 if(HS.f>=1){
  paintHead(hg,IMG[HS.cur],HD[HS.cur]);
  lastNative=HS.cur;paintedBlend=false;paintedPose=neutral;
  HS.prev=null;from=null;
  return;
 }

 const eased=smooth(HS.f),pulse=Math.sin(Math.PI*eased);
 const tilt=HS.cur==='head_bite_back'?tuning.tilt:-tuning.tilt;
 const zoom=bend(poseStart.zoom,tuning.zoom,eased,pulse);
 const angle=bend(poseStart.tilt,tilt,eased,pulse);
 hg.translate(PIV.x,PIV.y);hg.rotate(angle);hg.scale(1+zoom,1+zoom);hg.translate(-PIV.x,-PIV.y);
 paintedPose={zoom,tilt:angle};
 if(HS.f===0&&typeof from==='string'){
  paintHead(hg,IMG[from],HD[from]);
  lastNative=from;paintedBlend=false;
  return;
 }

 if(!mixer)mixer=createHeadMixer(IMG,HD);
 const part=via?HS.f*2:HS.f;
 const segmentStart=via&&part>=1?via:from;
 const segmentEnd=via&&part<1?via:HS.cur;
 const shapeWeight=smooth(via&&part>=1?part-1:part);
 const image=HS.f===0?from.canvas:mixer.compose(segmentStart,segmentEnd,smooth(shapeWeight),shapeWeight);
 mixer.paint(hg,image);
 paintedBlend=true;
}

function setHeadOverride(name,transition=false){
 chooseHead=()=>name;
 if(transition)return;
 HS.prev=null;HS.cur=name;HS.f=1;
 lastNative=name;from=null;paintedBlend=false;paintedPose=neutral;
}

function clearHeadOverride(){chooseHead=currentHead}

export { HS, advanceHead, headCenter, drawHeads, resetHead, setHeadOverride, clearHeadOverride };
