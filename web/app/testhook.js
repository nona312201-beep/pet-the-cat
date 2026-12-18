// 只由帶有 test=1 的頁面安裝測試掛鉤。
// 提供場景快照、強制翻肚、頭部畫面和凍結狀態給 Playwright。

import { HS, headWeights, clearHeadOverride, setHeadOverride } from './heads.js';
import { st } from './state.js';
import { catC, headC, ox, oy, s } from './view.js';

function installTestHook(setFrozen,step){
 window.__test={
  view:()=>({ox,oy,s}),
  flip:v=>{st.flipped=v;st.happy=v?90:10;st.irr=0},
  state:()=>({happy:st.happy,irr:st.irr,zone:st.zone,bites:st.bites,F:st.F,head:HS.cur,headFraction:HS.f}),
  outline:()=>catC.toDataURL(),
  headWeights,
  headLayer:()=>headC.toDataURL(),
  setHead:setHeadOverride,
  step,
  freeze:value=>{setFrozen(value);if(!value)clearHeadOverride()}
 };
}

export { installTestHook };
