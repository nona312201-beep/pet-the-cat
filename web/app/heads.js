// 依模擬狀態挑選頭圖，在動作幅度最大時換表情。
// 直接繪製原圖。中斷時先重現最後畫格的權重與支點，再接到新的表情。

import { headTransition as tuning, reaction } from './tuning.js';
import { C, FLOOR, HC, HD, IMG, PIV } from './assets.js';
import { st, clamp, film } from './state.js';
import { M, headC, hg } from './view.js';

const side='head_side',squint='head_side_squint';
const HS={cur:side,f:1};
const neutral={zoom:0,tilt:0};
const full=(name,placement)=>[{name,weight:1,placement}];
const alphaBounds=new WeakMap();
let painted=full(side),from=painted,dominant=side;
let poseStart=neutral,paintedPose=neutral,soft=false;
const currentHead=()=>st.ang>reaction.headThreshold?(st.faceR?'head_bite_back':'head_side_angry'):st.S>reaction.headThreshold?squint:st.L>reaction.headThreshold?'head_front_tilt':side;
let chooseHead=currentHead;
// 片尾動畫（音樂錄影帶）裡換表情要柔和：時間拉長、點頭的縮放與傾斜減到三成，
// 同向側臉（張眼與瞇眼）一律交叉淡化。遊戲中維持原本俐落的反應。
const FILM={seconds:.6,pulse:.3,mixSeconds:.45};
const secs=()=>film.on?FILM.seconds:tuning.seconds;

function headCenter(){return{x:HC.x+st.hd.x,y:HC.y+st.hd.y}}

function resetHead(){
 HS.cur=side;HS.f=1;
 painted=full(side);from=painted;dominant=side;
 poseStart=neutral;paintedPose=neutral;soft=false;chooseHead=currentHead;
}

function advanceHead(dt){
 if(HS.f>=1)return;
 HS.f+=dt/secs();
 if(HS.f>=1-Number.EPSILON*8)HS.f=1;
}

function beginHead(name){
 from=painted;
 dominant=from.reduce((a,b)=>a.weight>=b.weight?a:b).name;
 poseStart=paintedPose;
 const sameProfile=(dominant===side&&name===squint)||(dominant===squint&&name===side);
 soft=sameProfile&&(film.on||earsOverlap(IMG[dominant],IMG[name]));
 HS.cur=name;HS.f=0;
}

function smooth(p){return p*p*(3-2*p)}

function bend(value,peak,eased,pulse){
 return value*(1-eased)+peak*pulse*(1-Math.min(1,Math.abs(value/peak)));
}

function blend(layers,name,weight,placement){
 if(weight<=0)return layers;
 if(weight>=1)return full(name,placement);
 const next=layers.map(layer=>({...layer,weight:layer.weight*(1-weight)}));
 const existing=next.find(layer=>layer.name===name);
 if(existing)existing.weight+=weight;
 else next.push({name,weight,placement});
 return next;
}

function nativePlacement(name){
 const {k,ax,ay,mx,my}=HD[name],size=1536*k;
 return {x:mx-ax*k,y:my-ay*k,w:size,h:size};
}

function silhouetteBounds(image){
 if(alphaBounds.has(image))return alphaBounds.get(image);
 const canvas=document.createElement('canvas'),size=128;
 canvas.width=size;canvas.height=size;
 const context=canvas.getContext('2d',{willReadFrequently:true});
 context.drawImage(image,0,0,size,size);
 const pixels=context.getImageData(0,0,size,size).data;
 let l=size,r=0,t=size,b=0;
 for(let y=0;y<size;y++){
  for(let x=0;x<size;x++){
   if(pixels[(y*size+x)*4+3]<128)continue;
   l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);
  }
 }
 const bounds=r>l&&b>t?{x:l/size,y:t/size,w:(r-l)/size,h:(b-t)/size}:{x:0,y:0,w:1,h:1};
 const width=64,height=16,earMask=new Uint8Array(width*height);
 if(r>l&&b>t){
  for(let y=0;y<height;y++){
   for(let x=0;x<width;x++){
    const px=Math.floor(l+(x+.5)*(r-l)/width);
    const py=Math.floor(t+(y+.5)*(b-t)/width);
    earMask[y*width+x]=pixels[(py*size+px)*4+3]>=128;
   }
  }
 }
 bounds.earMask=earMask;
 alphaBounds.set(image,bounds);
 return bounds;
}

function visibleBounds(placement,bounds){
 return {x:placement.x+bounds.x*placement.w,y:placement.y+bounds.y*placement.h,
  w:placement.w*bounds.w,h:placement.h*bounds.h};
}

function interpolate(left,right,f){
 return {
  x:left.x+(right.x-left.x)*f,y:left.y+(right.y-left.y)*f,
  w:left.w+(right.w-left.w)*f,h:left.h+(right.h-left.h)*f,
 };
}

function earsOverlap(a,b){
 const first=silhouetteBounds(a).earMask,second=silhouetteBounds(b).earMask;
 let intersection=0,union=0;
 for(let i=0;i<first.length;i++){
  intersection+=first[i]&second[i];
  union+=first[i]|second[i];
 }
 return union>0&&intersection/union>=tuning.minimumEarOverlap;
}

function placeUsingBounds(visible,bounds){
 const w=visible.w/bounds.w,h=visible.h/bounds.h;
 return {x:visible.x-w*bounds.x,y:visible.y-h*bounds.y,w,h};
}

function transitionLayers(){
 if(HS.f===0)return from;
 const seconds=HS.f*secs();
 if(seconds<tuning.interruptSeconds&&from.length>1){
  return blend(from,dominant,smooth(seconds/tuning.interruptSeconds));
 }
 // 兩張側臉耳形接近，可在峰值短淡接。其餘表情在峰值直接換圖，
 // 避免正面與側面、直耳與壓耳同時出現。
 const oldPlacement=from.find(layer=>layer.name===dominant).placement;
 const native=nativePlacement(dominant);
 if(!soft&&film.on){
  // 片尾：不同角度（側臉、正臉、生氣）也用交叉淡化，取代中點直接換圖。
  const w=smooth(clamp((seconds-(secs()-FILM.mixSeconds)/2)/FILM.mixSeconds));
  return blend(full(dominant,oldPlacement),HS.cur,w,null);
 }
 if(!soft){
  if(HS.f>=.5)return full(HS.cur);
  return full(dominant,oldPlacement?interpolate(oldPlacement,native,smooth(HS.f*2)):null);
 }
 // 以不透明區域估測同向側臉的相對位置，再縮放平移完整頭圖。
 // 兩張圖同時出現時共用框位，連透明周緣、耳尖和鬍鬚也一併保留。
 const source=silhouetteBounds(IMG[dominant]),target=silhouetteBounds(IMG[HS.cur]);
 const shared=interpolate(visibleBounds(oldPlacement||native,source),
  visibleBounds(nativePlacement(HS.cur),target),smooth(HS.f));
 const mix=film.on?FILM.mixSeconds:tuning.relatedMixSeconds,start=(secs()-mix)/2;
 return blend(full(dominant,placeUsingBounds(shared,source)),HS.cur,
  smooth(clamp((seconds-start)/mix)),placeUsingBounds(shared,target));
}

function drawLayers(layers){
 hg.globalCompositeOperation=layers.length>1?'lighter':'source-over';
 for(const {name,weight,placement} of layers){
  const box=placement||nativePlacement(name);
  hg.globalAlpha=weight;
  hg.drawImage(IMG[name],box.x,box.y,box.w,box.h);
 }
 hg.globalAlpha=1;
 hg.globalCompositeOperation='source-over';
}

function drawHeads(){
 const want=chooseHead();
 if(want!==HS.cur)beginHead(want);
 hg.setTransform(1,0,0,1,0,0);hg.clearRect(0,0,headC.width,headC.height);M(hg);
 hg.translate(C.bbox[0]+170,FLOOR);hg.rotate(-.022*st.butt);hg.translate(-C.bbox[0]-170,-FLOOR);
 const hd=st.hd;hg.translate(PIV.x+hd.x,PIV.y+hd.y);hg.rotate(hd.r);hg.scale(1+.015*st.press,1-.045*st.press);hg.translate(-PIV.x,-PIV.y);

 if(HS.f>=1){
  painted=full(HS.cur);paintedPose=neutral;
 }else{
  const eased=smooth(HS.f),pulse=Math.sin(Math.PI*eased);
  const amp=film.on?FILM.pulse:1,tilt=(HS.cur==='head_bite_back'?tuning.tilt:-tuning.tilt)*amp;
  const zoom=bend(poseStart.zoom,tuning.zoom*amp,eased,pulse);
  const angle=bend(poseStart.tilt,tilt,eased,pulse);
  hg.translate(PIV.x,PIV.y);hg.rotate(angle);hg.scale(1+zoom,1+zoom);hg.translate(-PIV.x,-PIV.y);
  paintedPose={zoom,tilt:angle};
  painted=transitionLayers();
 }
 drawLayers(painted);
}

function setHeadOverride(name,transition=false){
 chooseHead=()=>name;
 if(transition)return;
 HS.cur=name;HS.f=1;
 painted=full(name);from=painted;paintedPose=neutral;
}

function clearHeadOverride(){chooseHead=currentHead}

function headWeights(){return Object.fromEntries(painted.map(({name,weight})=>[name,weight]))}


export { HS, advanceHead, headCenter, drawHeads, headWeights, resetHead, setHeadOverride, clearHeadOverride };
