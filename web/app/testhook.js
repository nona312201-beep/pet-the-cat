// 只由帶有 test=1 的頁面安裝測試掛鉤。
// 提供場景快照、強制翻肚、頭部畫面和凍結狀態給 Playwright；
// 故事模式另有開關卡、跳過對話，以及在指定部位來回順毛撫摸的自動玩家。

import { HS, headWeights, clearHeadOverride, setHeadOverride } from './heads.js';
import { C, FLOOR } from './assets.js';
import { ptr, st } from './state.js';
import { catC, headC, ox, oy, s, toModel, toScreen } from './view.js';
import { zoneAt } from './zones.js';

// 在模型座標掃一遍，找出判定為指定部位的點，取最靠中間的那個。
function zonePoint(zone){
 const pts=[];
 for(let y=C.bbox[1]-220;y<FLOOR+60;y+=16)for(let x=C.bbox[0]-120;x<C.bbox[2]+160;x+=16){
  if(zoneAt({x,y})===zone)pts.push({x,y});
 }
 if(!pts.length)return null;
 const cx=pts.reduce((a,p)=>a+p.x,0)/pts.length,cy=pts.reduce((a,p)=>a+p.y,0)/pts.length;
 pts.sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));
 return pts[0];
}

function installTestHook(setFrozen,step,story,music){
 // 從頭往尾巴（模型 x 增加）順毛，每 8 格抬手一次再回到起點。
 const pet=(zone,frames,{reach=60,stride=8}={})=>{
  let done=0,p=zonePoint(zone);
  while(done<frames){
   if(!p){ptr.down=false;step(1,1/60,true);done++;p=zonePoint(zone);continue}
   for(let k=0;k<stride&&done<frames;k++,done++){
    const m={x:p.x-reach+2*reach*k/(stride-1),y:p.y},q=toScreen(m.x,m.y);
    if(k===0){ptr.x=ptr.px=q.x;ptr.y=ptr.py=q.y;ptr.vx=ptr.vy=0}else{ptr.x=q.x;ptr.y=q.y}
    ptr.in=true;ptr.down=true;step(1,1/60,done%6===0);
   }
   ptr.down=false;step(1,1/60,true);done++;
   if(done%(stride*6)===0)p=zonePoint(zone)||p;
  }
  ptr.down=false;
 };
 const rest=frames=>{ptr.down=false;ptr.in=false;for(let i=0;i<frames;i++)step(1,1/60,i%6===0||i===frames-1)};
 window.__test={
  view:()=>({ox,oy,s}),
  flip:v=>{st.flipped=v;st.happy=v?90:10;st.irr=0},
  state:()=>({happy:st.happy,irr:st.irr,zone:st.zone,bites:st.bites,F:st.F,head:HS.cur,headFraction:HS.f,run:st.run,flipped:st.flipped,S:st.S,biteT:st.biteT,cool:st.cool}),
  outline:()=>catC.toDataURL(),
  headWeights,
  headLayer:()=>headC.toDataURL(),
  setHead:setHeadOverride,
  step,
  freeze:value=>{setFrozen(value);if(!value)clearHeadOverride()},
  zonePoint:z=>{const p=zonePoint(z);return p&&{model:p,screen:toScreen(p.x,p.y),check:zoneAt(toModel(toScreen(p.x,p.y).x,toScreen(p.x,p.y).y))}},
  pet,rest,
  story,
 music
 };
}

export { installTestHook };
