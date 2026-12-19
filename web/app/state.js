// 保存跨畫格的互動狀態及共用數學函式。
// 輸入、模擬和渲染共用這些物件，儲存到瀏覽器的資料由 ui 處理。

import { meter } from './tuning.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,hyp=Math.hypot;
const st={faceR:false,rub:{x:0,y:0},press:0,butt:0,paw:0,pawHold:0,ruffled:0,lastBuzz:0,happy:meter.initialHappy,irr:meter.initialIrritation,petT:0,S:0,L:0,F:0,ang:0,flipped:false,biteT:0,cool:0,lunge:0,shake:0,flash:0,run:0,bites:0,best:0,lastChuff:0,zone:null,q:0,against:false,rough:false,tailPts:[],fq:.4,amp:.12,lift:.04,hd:{x:0,y:0,r:0},petting:false};
const ptr={x:-999,y:-999,px:-999,py:-999,in:false,down:false,vx:0,vy:0,ang:0,marks:0,rx:0,ry:0,kb:false};
const parts=[],trail=[];const keys={space:false,c:false};
// 故事模式顯示對話或結算時，舞台不接受撫摸輸入。
const gate={block:false};
// 封面標題：畫在場景與動物之間，讓動物躺在字的前面。on 由 worldmap 開關，a 是目前的透明度。
const coverArt={on:false,a:0};
// 片尾動畫播放中：不畫玩家的手、不出撫摸音效，動物由片尾控制。
const film={on:false,hand:false,handA:0};

export { clamp, lerp, hyp, st, ptr, parts, trail, keys, gate, coverArt, film };
