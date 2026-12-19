// 建立舞台與離屏 Canvas，維護尺寸及座標轉換。
// 渲染傳入體型與模型參數，再使用這裡的投影和 Canvas 物件。

import { visuals } from './tuning.js';

const $=id=>document.getElementById(id);
const stage=$('stage'),cv=$('cv'),cx=cv.getContext('2d');
const mk=()=>{const c=document.createElement('canvas');return[c,c.getContext('2d')]};
const [catC,cg]=mk(),[headC,hg]=mk(),[mixC,mg]=mk(),[belC,bg]=mk();
const MW=2048,MH=1024;
let W=800,H=450,dpr=1,s=.4,vw=.4,ox=0,oy=0;
function resize(){const rc=stage.getBoundingClientRect(),rot=document.documentElement.classList.contains('rot');
 // 轉 90 度時外框的寬高對調，改用版面本身的尺寸。
 W=Math.max(200,rot?stage.clientWidth:rc.width);H=Math.max(150,rot?stage.clientHeight:rc.height);dpr=Math.min(visuals.pixelRatioLimit,window.devicePixelRatio||1);
 for(const c of [cv,catC,headC,mixC,belC]){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}}
function fitView(C,FLOOR,SH,fwdX){
 {const SZ=SH.size,ext=(C.bbox[2]-C.bbox[0]+90)+SH.len*visuals.shapeLengthScale,ht=(FLOOR-C.bbox[1]+50)*(1+Math.max(0,SH.fat)*.35);
  vw=Math.min(W*.9/1880,H*.8/800)/1.05;vw=Math.min(vw,W*.96/(ext*SZ),H*.86/(ht*SZ));s=vw*SZ;
  const cxm=(C.bbox[0]-40+fwdX(C.bbox[2]+20))/2;ox=W/2-cxm*s;oy=H*.86-FLOOR*s}
}
const toModel=(x,y)=>({x:(x-ox)/s,y:(y-oy)/s});
const toScreen=(x,y)=>({x:ox+x*s,y:oy+y*s});
const M=(g)=>g.setTransform(dpr*s,0,0,dpr*s,dpr*ox,dpr*oy);

export { $, stage, cv, cx, catC, cg, headC, hg, mixC, mg, belC, bg, MW, MH, W, H, dpr, s, vw, ox, oy, M, resize, fitView, toModel, toScreen };
