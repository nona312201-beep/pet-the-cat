// 建立動物按鈕、體型與透明度滑桿、主題和狀態文字。
// 保存設定時沿用既有 localStorage 鍵名，讀取模擬狀態更新畫面。

import { interfaceTiming, meter, roll } from './tuning.js';

import { AN, BAD, GOOD, ZN } from './animals.js';
import { A, CFGS, select } from './assets.js';
import { SHD, SHT } from './shape.js';
import { clamp, hyp, ptr, st } from './state.js';
import { $ } from './view.js';
import { SCENE_NAMES } from './scenes.js';
import { setDrawer } from './layout.js';

function store(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}

function initPicker(){
 for(const a of AN){const b=document.createElement('button');b.className='chip';b.dataset.id=a.id;b.setAttribute('aria-pressed',String(a===A));
  const [c1,c2]=a.sw.split(',');
  b.innerHTML=`<span class="sw" style="background:linear-gradient(135deg,${c1} 55%,${c2} 55%)"></span><span>${a.name}<small>${'★'.repeat(a.stars)}</small></span>`;
  b.addEventListener('click',()=>{select(a.id);setDrawer(false)});
  $(a.g===1?'g1':'g2').append(b)}
}

let handOpacity;
const fmt={size:v=>v.toFixed(2)+' 倍',fat:v=>Math.abs(v)<.005?'標準':(v<0?'瘦 ':'胖 ')+Math.round(Math.abs(v)*100)+'%',len:v=>Math.abs(v)<.005?'標準':(v<0?'短 ':'長 ')+Math.round(Math.abs(v)*100)+'%'};
function shapeDefault(){return Object.assign({},SHD,{size:CFGS[A.id].size})}
function loadShape(){let v=null;try{v=JSON.parse(store('pet-shape-'+A.id)||'null')}catch(e){}Object.assign(SHT,shapeDefault(),v||{});syncShapeUI()}
function syncShapeUI(){for(const k of ['size','fat','len']){$('s-'+k).value=SHT[k];$('o-'+k).textContent=fmt[k](+SHT[k])}}
function saveShape(){store('pet-shape-'+A.id,JSON.stringify(SHT))}
function initShapeUI(){
 const handOpacityKey='pet-hand-opacity';
 const defaultHandOpacity=interfaceTiming.defaultHandOpacity;
 const storedHandOpacity=Number(store(handOpacityKey)??defaultHandOpacity);
 handOpacity=Number.isFinite(storedHandOpacity)?clamp(storedHandOpacity,0,100):defaultHandOpacity;
 const handSlider=$('s-hand'),handOutput=$('o-hand');
 handSlider.value=handOpacity;
 handOpacity=handSlider.valueAsNumber;
 handOutput.value=handOpacity+'%';
 handSlider.addEventListener('input',()=>{
  handOpacity=handSlider.valueAsNumber;
  handOutput.value=handOpacity+'%';
  store(handOpacityKey,handOpacity);
 });
 for(const k of ['size','fat','len'])$('s-'+k).addEventListener('input',e=>{SHT[k]=+e.target.value;$('o-'+k).textContent=fmt[k](SHT[k]);saveShape()});
 $('s-reset').addEventListener('click',()=>{Object.assign(SHT,shapeDefault());syncShapeUI();saveShape()});
 $('s-rand').addEventListener('click',()=>{const r=(a,b)=>Math.round((a+Math.random()*(b-a))*100)/100;Object.assign(SHT,{size:r(.82,1.22),fat:r(-.12,.22),len:r(-.06,.1)});syncShapeUI();saveShape()});
 $('shp').addEventListener('click',e=>{e.stopPropagation();const p=$('shapeP'),open=p.hidden;p.hidden=!open;$('shp').setAttribute('aria-expanded',String(open))});
}

let night,nightOverride=null;
function applyTheme(){document.documentElement.dataset.theme=night?'dark':'light';const b=$('thm');b.setAttribute('aria-pressed',String(night));b.title=night?'現在是夜晚，按一下切成白天':'現在是白天，按一下切成夜晚'}
function initTheme(){
 night=(()=>{const v=store('pet-night');return v==null?matchMedia('(prefers-color-scheme: dark)').matches:v==='1'})();
 $('thm').addEventListener('click',e=>{e.stopPropagation();night=!night;store('pet-night',night?'1':'0');applyTheme()});applyTheme();
}
function dark(){return nightOverride??night}
// 故事關卡可固定白天或夜晚；傳 null 恢復玩家的設定。
function setNightOverride(v){nightOverride=v}

let curMsg='',msgAt=0,lastUI=0;
function message(){const z=st.zone,w=A.warn;
 if(st.biteT>0)return['咬！摸過頭了。','bad',9];
 if(st.cool>0)return['牠還在生氣，先放手讓牠冷靜。','bad',8];
 if(st.irr>meter.angry)return[w<interfaceTiming.lowWarningVisibility?'……牠安靜得有點不對勁。':'牠回頭哈氣了——快停手！','bad',7];
 if(st.irr>meter.look)return[w<interfaceTiming.lowWarningVisibility?'尾巴尖輕輕抽了一下。':w<interfaceTiming.growlVisibility?'牠轉頭盯著你，喉嚨裡低吼。':'牠轉頭盯著你，尾巴甩得很用力。','bad',6];
 if(st.irr>meter.twitch&&w>=interfaceTiming.lowWarningVisibility)return['背上的皮在抖，尾巴開始甩了。','bad',6];
 if(st.petting&&st.rough)return['太快太用力了，慢一點。','bad',5];
 if(st.petting&&st.against)return['逆毛摸，毛都翹起來了。','bad',5];
 if(st.paw>interfaceTiming.visiblePaw&&z==='paw')return['縮腳了！腳掌不給碰。','bad',5];
 if(st.petting&&st.q<0)return[BAD[z],'bad',5];
 if(st.F>roll.messageThreshold&&z==='belly'&&st.petting)return[A.pref.belly>0?'肚子也可以摸！軟綿綿的。':'翻肚是陷阱啊……','good',5];
 if(st.F>roll.messageThreshold)return['翻肚了！要不要摸肚子呢？','good',4];
 if(st.butt>interfaceTiming.visibleRump)return['屁股翹起來了～拍拍尾巴根最舒服。','good',4];
 if(hyp(st.rub.x,st.rub.y)>interfaceTiming.visibleRub&&st.petting)return['牠用頭蹭你的手～','good',4];
 if(st.S>interfaceTiming.visibleReaction)return[A.sound==='chuff'?'瞇眼了，鼻子噗噗噴氣～':'瞇眼了，呼嚕呼嚕～','good',3];
 if(st.L>interfaceTiming.visibleReaction&&st.petting)return['牠轉頭看著你。','good',3];
 if(st.petting&&GOOD[z])return[GOOD[z],'good',2];
  if(!st.petting&&st.ruffled>interfaceTiming.visibleRuffle)return['背上的毛被逆摸翹起來了，順著毛摸回去吧。','',2];
 if(ptr.in&&!ptr.down)return['按住拖曳來摸'+(z?ZN[z]:'牠'),'',1];
 return[`${A.name}在${SCENE_NAMES[A.id]||'這裡'}休息。按住拖曳來摸牠。`,'',0]}
function updateUI(force){const now=performance.now();const [mm,c,p]=message();
 if(mm!==curMsg&&(force||p>=interfaceTiming.messagePriority||now-msgAt>interfaceTiming.messageMilliseconds)){curMsg=mm;msgAt=now;const el=$('msg');el.textContent=mm;el.className='bubble '+c}
 if(!force&&now-lastUI<interfaceTiming.metersMilliseconds)return;lastUI=now;
 $('mh').style.width=st.happy+'%';$('vh').textContent=Math.round(st.happy);
 if(A.stars>=interfaceTiming.adultDifficulty){$('mi').style.width='0';$('vi').textContent='？'}else{$('mi').style.width=st.irr+'%';$('vi').textContent=Math.round(st.irr)}
 // 橫向版面舞台上的迷你量表。
 $('mmh').style.width=st.happy+'%';$('mmiRow').hidden=A.stars>=interfaceTiming.adultDifficulty;$('mmi').style.width=st.irr+'%';
 $('sc').textContent=st.run.toFixed(1);$('sb').textContent=st.best.toFixed(1);$('sx').textContent=st.bites}

export { store, initPicker, initShapeUI, loadShape, initTheme, dark, setNightOverride, handOpacity, updateUI };
