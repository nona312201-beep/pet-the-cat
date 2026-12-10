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
import { initStory, storyTick, storyTest } from './story.js';
import { initLayout } from './layout.js';
import { mapApi } from './worldmap.js';
import { initMusic, musicState, musicTension, playMusic, renderOffline } from './music.js';
import { audioInit } from './audio.js';
import { currentTrack } from './story.js';
import { st } from './state.js';
import { resize, stage } from './view.js';

initPicker();
initShapeUI();
initInput();
initSound();
initTheme();
const firstAnimal=initStory();
initLayout();
initMusic();
// 瀏覽器規定音訊要在玩家互動後啟用：任何點擊或按鍵都算。
for(const ev of ['pointerdown','keydown'])addEventListener(ev,()=>audioInit(),{capture:true,passive:true});

let updateFrame=dt=>{update(dt);storyTick(dt)};
if(new URLSearchParams(location.search).get('test')==='1'){
 let frozen=false;
 installTestHook(value=>{
  frozen=Boolean(value);
  updateFrame=frozen?()=>{}:dt=>{update(dt);storyTick(dt)};
 },(n=1,dt=1/60,render=true)=>{
  if(!frozen||!ready)throw new Error('逐格推進需要先載入動物並凍結畫面。');
  if(!Number.isSafeInteger(n)||n<1||!Number.isFinite(dt)||dt<=0)
   throw new RangeError('畫格數和每格秒數須為正數，畫格數須為整數。');
  for(let i=0;i<n;i++){update(dt);storyTick(dt);if(render){draw();updateUI(false)}}
 },storyTest,{state:musicState,render:renderOffline});
}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();
let last=performance.now();
function frame(now){const dt=Math.min(frameTiming.maxSeconds,Math.max(frameTiming.minSeconds,(now-last)/1000));last=now;
 // 封面與大地圖蓋住舞台時不必畫動物。
 if(ready){try{updateFrame(dt);if(!mapApi.isVisible())draw();updateUI(false)}catch(e){console.error(e)}}
 try{playMusic(currentTrack());musicTension(mapApi.isVisible()?0:st.irr,!mapApi.isVisible()&&(st.biteT>0||st.cool>0))}catch(e){console.error(e)}
 requestAnimationFrame(frame)}
select(firstAnimal,firstAnimal===(store('pet2-animal')||'orange'));
requestAnimationFrame(frame);
