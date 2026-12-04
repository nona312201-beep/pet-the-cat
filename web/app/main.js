// 依原有順序初始化介面、輸入、音效和主題，再載入選定動物。
// 以 requestAnimationFrame 驅動每個畫格的模擬、渲染與介面更新。

import { frame as frameTiming } from './tuning.js';

import { ready, select } from './assets.js';
import { initSound } from './audio.js';
import { initInput } from './input.js';
import { draw } from './render.js';
import { update } from './sim.js';
import { installTestHook } from './testhook.js';
import { initPicker, initShapeUI, initTheme, store, updateUI } from './ui.js';
import { resize, stage } from './view.js';

initPicker();
initShapeUI();
initInput();
initSound();
initTheme();

let updateFrame=update;
if(new URLSearchParams(location.search).get('test')==='1'){
 let frozen=false;
 installTestHook(value=>{
  frozen=Boolean(value);
  updateFrame=frozen?()=>{}:update;
 },(n=1,dt=1/60)=>{
  if(!frozen||!ready)throw new Error('逐格推進需要先載入動物並凍結畫面。');
  if(!Number.isSafeInteger(n)||n<1||!Number.isFinite(dt)||dt<=0)
   throw new RangeError('畫格數和每格秒數須為正數，畫格數須為整數。');
  for(let i=0;i<n;i++){update(dt);draw();updateUI(false)}
 });
}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();
let last=performance.now();
function frame(now){const dt=Math.min(frameTiming.maxSeconds,Math.max(frameTiming.minSeconds,(now-last)/1000));last=now;
 if(ready){try{updateFrame(dt);draw();updateUI(false)}catch(e){console.error(e)}}
 requestAnimationFrame(frame)}
select(store('pet2-animal')||'orange');
requestAnimationFrame(frame);
