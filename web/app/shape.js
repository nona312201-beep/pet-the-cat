// 計算胖瘦、身長及模型與變形後座標的對應。
// 輸入目前動物的素材和體型設定，繪製時重用每種身體圖的變形快取。

import { visuals } from './tuning.js';

import { C, FLOOR, IMG } from './assets.js';
import { clamp } from './state.js';
import { MW, MH } from './view.js';

const SHD={size:1,fat:0,len:0},SH={...SHD},SHT={...SHD};
function bumpF(x){const u=clamp((x-C.bump[0])/(C.bump[1]-C.bump[0]));return Math.pow(Math.sin(Math.PI*u),1.5)}
function rampL(x){const u=clamp((x-C.ramp[0])/(C.ramp[1]-C.ramp[0]));return u*u*(3-2*u)}
const fwdX=x=>x+SH.len*visuals.shapeLengthScale*rampL(x),fyAt=x=>1+SH.fat*bumpF(x);
function invX(X){if(Math.abs(SH.len)<visuals.warpEpsilon)return X;let a=-400,b=2600;for(let i=0;i<26;i++){const c=(a+b)/2;if(fwdX(c)<X)a=c;else b=c}return(a+b)/2}
const W2M=(x,y,cy=FLOOR)=>({x:fwdX(x),y:cy+(y-cy)*fyAt(x)});
const M2B=(X,Y,cy=FLOOR)=>{const x=invX(X);return{x,y:cy+(Y-cy)/fyAt(x)}};
const WC={};
function srcData(img){if(!img._d){const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);img._d=g.getImageData(0,0,c.width,c.height)}return img._d}
function warpedImg(name,cy){const img=IMG[name];if(Math.abs(SH.fat)<visuals.warpEpsilon&&Math.abs(SH.len)<visuals.warpEpsilon)return null;
 const key=SH.fat.toFixed(3)+','+SH.len.toFixed(3),e=WC[name];if(e&&e.key===key)return e.c;
 let S;try{S=srcData(img).data}catch(err){return null}
 const r=img.width/MW,Wi=img.width,Hh=img.height,ext=Math.ceil((MW+Math.max(0,SH.len)*visuals.shapeLengthScale+4)*r),cyp=cy*r;
 const c=e?e.c:document.createElement('canvas');c.width=ext;c.height=Hh;const g=c.getContext('2d'),out=g.createImageData(ext,Hh),O=out.data;
 for(let X=0;X<ext;X++){const xm=invX(X/r),f=fyAt(xm),sx=xm*r;if(sx<0||sx>=Wi-1)continue;const x0=sx|0,fx=sx-x0;
  for(let Y=0;Y<Hh;Y++){const sy=cyp+(Y-cyp)/f;if(sy<0||sy>=Hh-1)continue;const y0=sy|0,fy=sy-y0,i00=(y0*Wi+x0)*4,i01=i00+Wi*4,o=(Y*ext+X)*4;
   for(let ch=0;ch<4;ch++)O[o+ch]=(S[i00+ch]*(1-fx)+S[i00+4+ch]*fx)*(1-fy)+(S[i01+ch]*(1-fx)+S[i01+4+ch]*fx)*fy}}
 g.putImageData(out,0,0);WC[name]={c,key};return c}
function drawWarped(g,name,cy){const img=IMG[name],w=warpedImg(name,cy);if(!w)g.drawImage(img,0,0,MW,MH);else g.drawImage(w,0,0,w.width*MW/img.width,MH)}

export { SHD, SH, SHT, fwdX, W2M, M2B, WC, drawWarped };
