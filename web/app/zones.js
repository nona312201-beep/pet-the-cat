// 用模型座標及遮罩判定滑鼠在頭、下巴、背、臀、腹、腳或尾。
// 提供逆毛方向的判定，供模擬計算動物反應。

import { roll, touch } from './tuning.js';

import { BELLY, BPAWS, C, FLOOR, bellyM, bodyM } from './assets.js';
import { headCenter } from './heads.js';
import { M2B } from './shape.js';
import { hyp, st } from './state.js';
import { MW, MH } from './view.js';

function mask(draw,sc){const c=document.createElement('canvas');c.width=MW*sc;c.height=MH*sc;const g=c.getContext('2d');g.scale(sc,sc);draw(g);let d=null;try{d=g.getImageData(0,0,c.width,c.height).data}catch(e){}return{d,w:c.width,h:c.height,sc}}
function px(m,x,y){const X=Math.round(x*m.sc),Y=Math.round(y*m.sc);if(!m.d||X<0||Y<0||X>=m.w||Y>=m.h)return null;const i=(Y*m.w+X)*4;return m.d.subarray(i,i+4)}
const alphaAt=(m,x,y)=>{const p=px(m,x,y);return p?p[3]:(m.d?0:255)};

function zoneAt(mw){
 if(st.F>roll.sideThreshold){const m=M2B(mw.x,mw.y,BELLY.cy);if(alphaAt(bellyM,m.x,m.y)<40)return null;
  if(hyp(m.x-BELLY.head[0],m.y-BELLY.head[1])<BELLY.headR)return m.y>BELLY.head[1]+50?'chin':'head';
  for(const p of BPAWS)if(hyp(m.x-p[0],m.y-p[1])<100)return'paw';
  return m.x>BELLY.tailX?'tail':'belly'}
 const hc=headCenter();if(hyp(mw.x-hc.x,mw.y-hc.y)<200*C.ratio)return(mw.y-hc.y>70*C.ratio)?'chin':'head';
 for(const p of st.tailPts)if(hyp(mw.x-p.x,mw.y-p.y)<70)return'tail';
 const m=M2B(mw.x,mw.y);
 if(alphaAt(bodyM,m.x,m.y)<60)return null;
 if(m.x<C.paws.x1+180&&m.y>C.paws.y0)return'paw';
 if(m.x>C.root-250&&m.y<FLOOR-130)return'rump';
 if(m.y>FLOOR-80)return'belly';
 return'back'}

function againstGrain(zone,flip,vx,vy){
 return ['back','head','rump'].includes(zone)&&flip<roll.sideThreshold&&vx<touch.reverseSpeed&&Math.abs(vx)>Math.abs(vy)*touch.reverseSlope;
}

export { mask, px, zoneAt, againstGrain };
