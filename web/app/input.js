// 把舞台上的滑鼠、觸控與鍵盤事件寫入指標和按鍵狀態。
// 模擬逐畫格讀取狀態，使用者開始互動時同步喚醒音效。

import { audioInit } from './audio.js';
import { gate, ptr, keys } from './state.js';
import { stage } from './view.js';

// 手機直拿時整個版面順時針轉了 90 度：舞台的 x 軸朝螢幕下方、y 軸朝螢幕左方。
function setPtr(e){const rc=stage.getBoundingClientRect();
 if(document.documentElement.classList.contains('rot')){ptr.x=e.clientY-rc.top;ptr.y=rc.right-e.clientX}
 else{ptr.x=e.clientX-rc.left;ptr.y=e.clientY-rc.top}}
function initInput(){
 stage.addEventListener('pointerdown',e=>{if(gate.block||e.target.closest('.sound,.shape,.sov,.wmap,.cbtn'))return;setPtr(e);ptr.px=ptr.x;ptr.py=ptr.y;ptr.down=true;ptr.in=true;try{stage.setPointerCapture(e.pointerId)}catch(_){}audioInit();stage.focus({preventScroll:true})});
 stage.addEventListener('pointermove',e=>{if(gate.block||!ptr.down&&e.target.closest('.shape,.sound,.sov')){ptr.in=false;return}setPtr(e);ptr.in=true});
 stage.addEventListener('pointerup',()=>{ptr.down=false;if(matchMedia('(pointer:coarse)').matches)ptr.in=false});
 stage.addEventListener('pointercancel',()=>{ptr.down=false;ptr.in=false});
 stage.addEventListener('pointerleave',()=>{if(!ptr.down)ptr.in=false});
 stage.addEventListener('keydown',e=>{if(gate.block||e.target.closest('.shape,.sov'))return;if(e.code==='Space'||e.key===' '){keys.space=true;e.preventDefault();audioInit()}if(e.key==='c'||e.key==='C'){keys.c=true;audioInit()}});
 stage.addEventListener('keyup',e=>{if(e.code==='Space'||e.key===' ')keys.space=false;if(e.key==='c'||e.key==='C')keys.c=false});
 stage.addEventListener('blur',()=>{keys.space=keys.c=false});
}

export { initInput };
