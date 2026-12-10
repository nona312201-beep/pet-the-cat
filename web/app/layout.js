// 手機版面：偵測觸控手機，改用全螢幕的橫向遊戲版面；電腦與平板維持原樣。
// 手機橫拿時直接套用；直拿時把整個畫面轉 90 度（玩家把手機轉橫來玩，旋轉鎖定開著也可以），
// 玩家可在「調整」改回直向版面。輸入座標的換算見 input.js 的 setPtr。

import { store } from './ui.js';
import { $ } from './view.js';

const PREF_KEY='pet-orient';
const root=document.documentElement;
let pref='auto',drawer=false,onChange=()=>{};

// 觸控為主、短邊不超過 500px 才算手機；平板和電腦不受影響。
const isPhone=()=>matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<=500;
const isLand=()=>root.classList.contains('land');
const isRot=()=>root.classList.contains('rot');

function apply(){
 const phone=isPhone(),wide=innerWidth>innerHeight;
 const land=phone&&(wide||pref==='auto'),rot=land&&!wide;
 const was=isLand();
 root.classList.toggle('land',land);root.classList.toggle('rot',rot);root.classList.toggle('phone',phone);
 // 版面寬高：轉 90 度時對調。
 root.style.setProperty('--aw',(rot?innerHeight:innerWidth)+'px');
 root.style.setProperty('--ah',(rot?innerWidth:innerHeight)+'px');
 // 模式切換在橫向版面放進選單；回到一般版面再放回標題列。
 const modes=document.querySelector('.modes'),home=document.querySelector('header'),panel=document.querySelector('.panel');
 if(modes&&land&&modes.parentElement!==panel)panel.prepend(modes);
 if(modes&&!land&&modes.parentElement!==home)home.insertBefore(modes,home.querySelector('.controls'));
 if(!land)setDrawer(false);
 syncPref();
 if(was!==land)onChange(land);
}
function setDrawer(open){drawer=!!open&&isLand();root.classList.toggle('drawer',drawer);
 const b=$('menuBtn');if(b)b.setAttribute('aria-expanded',String(drawer));
 const p=document.querySelector('.panel');if(p){if(isLand()&&!drawer)p.setAttribute('inert','');else p.removeAttribute('inert')}}
function syncPref(){for(const b of document.querySelectorAll('.orientbtn'))b.setAttribute('aria-pressed',String(b.dataset.orient===pref))}

function initLayout(changed){
 if(changed)onChange=changed;
 const v=store(PREF_KEY);pref=v==='portrait'?'portrait':'auto';
 $('menuBtn').addEventListener('click',e=>{e.stopPropagation();setDrawer(!drawer)});
 $('scrim').addEventListener('click',()=>setDrawer(false));
 $('drawerClose').addEventListener('click',()=>setDrawer(false));
 for(const b of document.querySelectorAll('.orientbtn'))b.addEventListener('click',()=>{pref=b.dataset.orient;store(PREF_KEY,pref);apply()});
 const fs=$('fsBtn');
 if(!document.fullscreenEnabled)fs.hidden=true;
 fs.addEventListener('click',async e=>{e.stopPropagation();
  try{if(document.fullscreenElement)await document.exitFullscreen();else{await root.requestFullscreen({navigationUI:'hide'});
   // Android 可在全螢幕時鎖定橫向；鎖成功就不必再轉畫面。iPhone 不支援，維持轉 90 度的版面。
   try{await screen.orientation.lock('landscape')}catch(_){}}}catch(_){fs.hidden=true}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawer)setDrawer(false)});
 addEventListener('resize',apply);addEventListener('orientationchange',()=>setTimeout(apply,120));
 apply();
}

export { initLayout, isLand, isRot, setDrawer };
