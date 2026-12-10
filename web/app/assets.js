// 解碼內嵌圖層，依動物切換素材、座標與目前回合。
// 切換時建立或重用圖層遮罩與毛流資料，完成後更新遊戲畫面和介面。

import { frame, interfaceTiming, meter } from './tuning.js';

import { AN } from './animals.js';
import { resetHead } from './heads.js';
import { SH, SHT, WC } from './shape.js';
import { update } from './sim.js';
import { st, trail, parts } from './state.js';
import { loadShape, store, updateUI } from './ui.js';
import { $, stage, MW, MH } from './view.js';
import { mask } from './zones.js';
import { prepareFur } from './fur.js';

const ASSETS=__ASSETS__;
const CFGS=__CFG__;
let HD,C;
let TAIL,PIV,HC,BELLY,BPAWS;
let FLOOR=850;
const IMGS={},HAND=new Image();HAND.src=ASSETS.common.hand;let IMG={};let A=AN[0],bodyM,bellyM,FUR=[],ready=false;
// 同一隻動物只載入一次；預先載入還沒完成時，之後的呼叫等同一個 Promise，不會拿到一半的圖。
const LOADING={};
function loadAnimal(id){if(LOADING[id])return LOADING[id];const o={};IMGS[id]=o;
 return LOADING[id]=Promise.all(Object.entries(ASSETS[id]).map(([k,src])=>new Promise(res=>{const i=new Image();i.onload=()=>{o[k]=i;res()};i.onerror=()=>res();i.src=src})).concat(HAND.complete?[]:[new Promise(r=>{HAND.onload=r;HAND.onerror=r})])).then(()=>o)}
const PREP={};
let selTok=0;
function select(id,remember=true){const tok=++selTok,a=AN.find(x=>x.id===id)||AN[0];
 for(const b of document.querySelectorAll('.chip'))b.setAttribute('aria-pressed',String(b.dataset.id===a.id));
 let ld=$('loading');if(!ld){ld=document.createElement('div');ld.className='loading';ld.id='loading';stage.append(ld)}ld.textContent=a.name+'正在走過來…';
 ready=false;if(remember)store('pet2-animal',a.id);
 return loadAnimal(a.id).then(o=>{if(tok!==selTok)return;A=a;IMG=o;C=CFGS[a.id];HD=C.heads;HD.paws=C.paws;
  TAIL=C.tail;PIV=C.piv;HC=C.hc;FLOOR=C.floor;BELLY=C.belly;BPAWS=C.belly.paws;
  for(const k in WC)delete WC[k];
  if(!PREP[a.id]){FUR=[];prepare();PREP[a.id]={bodyM,bellyM,FUR}}else({bodyM,bellyM,FUR}=PREP[a.id]);
  for(const f of FUR){f.dx=f.dy=f.sx=f.sy=0}trail.length=0;parts.length=0;
  Object.assign(st,{happy:meter.initialHappy,irr:meter.initialIrritation,petT:0,S:0,L:0,F:0,ang:0,flipped:false,biteT:0,cool:0,lunge:0,run:0,bites:0,butt:0,paw:0,pawHold:0,press:0,rub:{x:0,y:0},hd:{x:0,y:0,r:0},best:+(store('pet2-best-'+a.id)||0)});
  resetHead();
  $('aname').innerHTML=`${a.name} <span>${'★'.repeat(a.stars)}${'☆'.repeat(5-a.stars)}</span>`;
  $('atip').textContent=a.tip+(a.stars>=interfaceTiming.adultDifficulty?' 這隻看不到煩躁值，只能靠觀察。':'');
  $('irrRow').classList.toggle('hidden',a.stars>=interfaceTiming.adultDifficulty);
  loadShape();Object.assign(SH,SHT);
  update(frame.initialSeconds);ready=true;ld.remove();updateUI(true)})}
function prepare(){
 bodyM=mask(g=>{g.drawImage(IMG.body,0,0,MW,MH);g.drawImage(IMG.paws,0,C.paws.y0,C.paws.x1,C.paws.y1-C.paws.y0);g.drawImage(IMG.tail,TAIL.x,TAIL.y-TAIL.oy,TAIL.w,TAIL.h)},.25);
 bellyM=mask(g=>g.drawImage(IMG.belly,0,0,MW,MH),.25);
 prepareFur(FUR,bodyM,C,FLOOR,PIV);
}

// 片尾動畫先把九隻動物的圖都解碼好，切換鏡頭時不必等。
const preload=id=>loadAnimal(id);
export { preload, CFGS, A, IMG, HAND, C, HD, TAIL, PIV, HC, FLOOR, BELLY, BPAWS, bodyM, bellyM, FUR, ready, select };
