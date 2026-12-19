// 故事模式：章節地圖、對話、關卡目標、結算與存檔。
// 每個畫格由 main 呼叫 storyTick 讀取模擬狀態；對話與結算顯示時暫停撫摸輸入。

import { CHAPTERS, LEVELS, PEOPLE, catFace } from './storydata.js';
import { AN, ZN } from './animals.js';
import { A, select } from './assets.js';
import { sceneThumb, SCENE_NAMES } from './scenes.js';
import { clamp, coverArt, gate, hyp, keys, ptr, st } from './state.js';
import { meter } from './tuning.js';
import { chime } from './audio.js';
import { setNightOverride, store } from './ui.js';
import { $, stage } from './view.js';
import { isLand, setDrawer } from './layout.js';
import { initWorldMap, mapApi } from './worldmap.js';
import { audioInit } from './audio.js';
import { dark } from './ui.js';
import { filmState, playFilm, stopFilm } from './ending.js';
import { HAND } from './assets.js';
import { headCenter } from './heads.js';
import { toScreen } from './view.js';
import { createIris } from './transition.js';
import { mapTravel } from './tuning.js';

const SAVE_KEY='pet-story-v1',MODE_KEY='pet-story-mode';
let save=loadSave();
let mode='free',phase='map',L=null,S=null,startTok=0;
let hudAt=0,hintAt=0,hintIdx=0,lastBites=0,hintText='';
// 最近一次過關：回地圖時用來決定要不要播移動轉場、哪些星星是新的。
let lastWin=null,iris=null;
// 動物頭部在舞台上的位置（圓形轉場的圓心）。
function headScreen(){try{const h=headCenter();return toScreen(h.x,h.y)}catch(e){return{}}}

function loadSave(){try{const v=JSON.parse(store(SAVE_KEY)||'null');if(v&&typeof v==='object')return{stars:v.stars||{},chapters:v.chapters||{},ended:!!v.ended,intro:!!v.intro}}catch(e){}return{stars:{},chapters:{},ended:false,intro:false}}
function writeSave(){store(SAVE_KEY,JSON.stringify(save))}
const levelIndex=id=>LEVELS.findIndex(l=>l.id===id);
const unlocked=l=>{const i=levelIndex(l.id);return i===0||save.stars[LEVELS[i-1].id]>0};
const animalOf=l=>AN.find(a=>a.id===l.animal);
const nextLevel=()=>LEVELS.find(l=>!save.stars[l.id]&&unlocked(l))||LEVELS[LEVELS.length-1];
const totalStars=()=>LEVELS.reduce((n,l)=>n+(save.stars[l.id]||0),0);
// 自由撫摸要十關全部過關才開放。
const freeUnlocked=()=>LEVELS.every(l=>save.stars[l.id]>0);

/* ---------- 目標判定 ---------- */
// keep：預設達成，違反就失敗（不被咬、不碰某處、限時）。其餘是「做到一次就算」。
const GOALS={
 happy:{value:()=>S.maxHappy,fmt:v=>Math.floor(v)},
 squint:{value:()=>S.squint,unit:'秒'},
 zone:{value:g=>S.zone[g.zone]||0,unit:'秒'},
 butt:{value:()=>S.butt,unit:'秒'},
 rub:{value:()=>S.rub,unit:'秒'},
 flip:{value:()=>S.flips,unit:'次',fmt:v=>v},
 flipCalm:{value:()=>S.flipCalm,unit:'秒'},
 bellyPet:{value:()=>S.bellyPet,unit:'秒'},
 chuff:{value:()=>S.chuffs,unit:'次',fmt:v=>v},
 run:{value:()=>st.run,unit:'秒'},
 calm:{value:()=>S.calmed?2:S.calmArmed?1:0,target:()=>2,stage:()=>S.calmed?'完成':S.calmArmed?'煩躁超過了，現在放手讓牠冷靜':'先摸到牠有點煩'},
 noBite:{keep:true,ok:()=>S.bites===0},
 noRough:{keep:true,ok:()=>S.rough<.25},
 noZone:{keep:true,ok:g=>!(S.touch[g.zone]>0)},
 under:{keep:true,ok:g=>S.time<=g.n,stage:g=>`剩 ${Math.max(0,Math.ceil(g.n-S.time))} 秒`},
};
const target=g=>GOALS[g.type].target?GOALS[g.type].target(g):g.n;
function goalDone(g,i,kind){const d=GOALS[g.type];if(d.keep)return d.ok(g);
 const key=kind+i;if(S.latched[key])return true;if(d.value(g)>=target(g)){S.latched[key]=true;return true}return false}

function newStats(){return{time:0,maxHappy:st.happy,squint:0,flips:0,flipCalm:0,bellyPet:0,chuffs:0,zone:{},touch:{},rub:0,butt:0,rough:0,
 calmArmed:false,calmed:false,armBites:0,prevFlip:st.flipped,prevChuff:st.lastChuff,bites:0,latched:{}}}
function track(dt){S.time+=dt;S.bites=st.bites;S.maxHappy=Math.max(S.maxHappy,st.happy);
 if(st.S>.6)S.squint+=dt;
 if(st.flipped&&!S.prevFlip)S.flips++;S.prevFlip=st.flipped;
 if(st.lastChuff!==S.prevChuff){S.chuffs++;S.prevChuff=st.lastChuff}
 const z=st.zone,touching=ptr.down&&z;
 if(touching)S.touch[z]=(S.touch[z]||0)+dt;
 if(st.petting&&z&&st.q>0)S.zone[z]=(S.zone[z]||0)+dt;
 if(st.petting&&hyp(st.rub.x,st.rub.y)>8)S.rub+=dt;
 if(st.butt>.5)S.butt+=dt;
 if(st.petting&&st.rough)S.rough+=dt;
 if(st.F>.6&&!(touching&&z==='belly'))S.flipCalm+=dt;
 if(st.F>.6&&st.petting&&z==='belly'&&st.q>0)S.bellyPet+=dt;
 const calm=L.goals.concat(L.bonus).find(g=>g.type==='calm');
 if(calm&&!S.calmed){if(!S.calmArmed&&st.irr>=calm.hi){S.calmArmed=true;S.armBites=st.bites}
  else if(S.calmArmed&&st.bites>S.armBites)S.calmArmed=false;
  else if(S.calmArmed&&st.irr<=calm.lo)S.calmed=true}}

/* ---------- 畫面元件 ---------- */
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const starRow=(n,max=3)=>`<span class="stars" aria-label="${n} 顆星">${'★'.repeat(n)}<span class="off">${'★'.repeat(max-n)}</span></span>`;
function speaker(code){if(code==='cat'){const a=animalOf(L);const [c1,c2]=a.sw.split(',');return{name:L.nick,color:'#b5601b',svg:catFace(c1,c2)}}return PEOPLE[code]}

let ov,card,dlg;
function buildOverlay(){
 ov=el('div','sov');ov.id='sov';ov.hidden=true;
 card=el('div','sov-card');card.id='sovCard';card.hidden=true;
 dlg=el('div','dlg');dlg.id='dlg';dlg.hidden=true;dlg.setAttribute('role','dialog');dlg.setAttribute('aria-live','polite');
 dlg.innerHTML='<div class="pt" id="dlgPt"></div><div class="dbody"><b id="dlgName"></b><p id="dlgText"></p></div><span class="next" aria-hidden="true">▼</span><button type="button" class="dskip" id="dlgSkip">略過對話</button>';
 ov.append(card,dlg);stage.append(ov);
 ov.addEventListener('pointerdown',e=>{e.stopPropagation()});
 dlg.addEventListener('click',e=>{if(e.target.closest('#dlgSkip')){e.stopPropagation();endDialogue();return}advance()});
 $('dlgSkip').addEventListener('pointerdown',e=>e.stopPropagation());
 document.addEventListener('keydown',e=>{if(dlg.hidden||e.target.closest('input,textarea'))return;
  if(e.code==='Space'||e.key==='Enter'){e.preventDefault();advance()}else if(e.key==='Escape'){e.preventDefault();endDialogue()}},true);
}

/* ---------- 對話 ---------- */
let D=null,typeTimer=0;
function dialogue(lines,done){D={lines,i:0,done,shown:0,full:''};ov.hidden=false;card.hidden=true;dlg.hidden=false;gate.block=true;releaseInput();showLine()}
function showLine(){const [who,text]=D.lines[D.i],p=speaker(who)||PEOPLE.narr;
 $('dlgPt').innerHTML=p.svg||'';$('dlgPt').hidden=!p.svg;$('dlgName').textContent=p.name;$('dlgName').style.color=p.color;
 dlg.classList.toggle('narr',who==='narr');dlg.classList.toggle('me',who==='me');
 D.full=text;D.shown=0;$('dlgText').textContent='';clearInterval(typeTimer);
 typeTimer=setInterval(()=>{D.shown+=2;$('dlgText').textContent=D.full.slice(0,D.shown);if(D.shown>=D.full.length){clearInterval(typeTimer);dlg.classList.add('ready')}},33);dlg.classList.remove('ready')}
function advance(){if(!D)return;if(D.shown<D.full.length){D.shown=D.full.length;$('dlgText').textContent=D.full;clearInterval(typeTimer);dlg.classList.add('ready');return}
 D.i++;if(D.i>=D.lines.length)endDialogue();else showLine()}
function endDialogue(){if(!D)return;clearInterval(typeTimer);const done=D.done;D=null;dlg.hidden=true;ov.hidden=true;done&&done()}

/* ---------- 中央卡片（章節標題、結算、結局） ---------- */
function showCard(html,buttons,cls=''){ov.hidden=false;dlg.hidden=true;card.hidden=false;card.className='sov-card '+cls;card.innerHTML=html;gate.block=true;releaseInput();
 const row=el('div','cbtns');for(const [label,fn,primary] of buttons){const b=el('button',primary?'primary':'',esc(label));b.type='button';b.addEventListener('click',e=>{e.stopPropagation();fn()});row.append(b)}
 card.append(row);setTimeout(()=>row.querySelector('button')?.focus({preventScroll:true}),30)}
function hideOverlay(){ov.hidden=true;card.hidden=true;dlg.hidden=true}
function releaseInput(){ptr.down=false;keys.space=keys.c=false}

/* ---------- 關卡流程 ---------- */
function startLevel(id,opts={}){stopFilm();
 const lv=LEVELS.find(l=>l.id===id);if(!lv||!unlocked(lv))return;
 if(mapApi.isVisible()){const tok=++startTok;phase='loading';gate.block=true;
  mapApi.zoomInto(id,()=>{if(tok!==startTok)return;const go=()=>{if(tok===startTok){mapApi.hide();loadLevel(lv,{...opts,iris:true})}};
   if(iris)iris.close({ms:mapTravel.enterIrisMs,done:go});else go()});return}
 iris&&iris.clear();loadLevel(lv,opts)}
function loadLevel(lv,{skipIntro=false,iris:fromMap=false}={}){const id=lv.id;mapApi.hideCover();
 const tok=++startTok;L=lv;S=null;phase='loading';gate.block=true;releaseInput();hideOverlay();setDrawer(false);
 setNightOverride(lv.night?true:null);renderPanel();
 select(lv.animal,false).then(()=>{if(tok!==startTok)return;nameCard();
  if(iris&&iris.covered()){const p=headScreen();iris.open({x:p.x,y:p.y,ms:mapTravel.irisMs})}
  const ch=CHAPTERS.find(c=>c.id===lv.ch),first=LEVELS.find(l=>l.ch===lv.ch)===lv;
  const intro=()=>skipIntro?beginPlay():dialogue(lv.intro,beginPlay);
  if(first&&!save.chapters[lv.ch]&&!skipIntro){save.chapters[lv.ch]=1;writeSave();phase='chapter';
   showCard(`<p class="kicker">${esc(ch.title)}</p><h2>${esc(ch.sub)}</h2><p>${esc(ch.blurb)}</p>`,[['開始',()=>{hideOverlay();phase='intro';intro()},true]],'chapter')}
  else{phase='intro';intro()}})}
function beginPlay(){
 Object.assign(st,{happy:meter.initialHappy,irr:meter.initialIrritation,petT:0,run:0,bites:0,cool:0,biteT:0,lunge:0,flipped:false});
 S=newStats();phase='play';gate.block=false;hideOverlay();hintIdx=0;lastBites=0;renderPanel();setHint(L.tips[0]);stage.focus({preventScroll:true})}
function storyTick(dt){
 if(mode!=='story'||phase!=='play'||!S)return;
 track(dt);
 if(st.bites>lastBites){lastBites=st.bites;hintIdx=(hintIdx+1)%L.tips.length;setHint((L.maxBites&&st.bites<L.maxBites?`被咬了（${st.bites}/${L.maxBites}）。`:'')+L.tips[hintIdx])}
 else if(S.time-hintAt>25){hintIdx=(hintIdx+1)%L.tips.length;setHint(L.tips[hintIdx])}
 const mainDone=L.goals.every((g,i)=>goalDone(g,i,'m'));
 if(mainDone&&st.biteT===0)return finish(true);
 if(L.maxBites&&st.bites>=L.maxBites&&st.biteT===0)return finish(false);
 const now=performance.now();if(now-hudAt>120){hudAt=now;updateHud()}}
function setHint(t){hintAt=S?S.time:0;hintText=t;const h=$('lvHint');if(h)h.textContent='💡 '+t}
function finish(win){phase='result';gate.block=true;releaseInput();updateHud();chime(win?'win':'fail');
 const bonusOk=L.bonus.map((g,i)=>goalDone(g,i,'b'));
 if(!win){showCard(`<p class="kicker">${esc(L.id)}　${esc(L.title)}</p><h2>今天先到這裡</h2><p>${esc(L.nick)}被摸得有點煩了，讓牠休息一下吧。</p><p class="tipline">💡 ${esc(L.tips[hintIdx%L.tips.length])}</p>`,
  [['再試一次',()=>startLevel(L.id,{skipIntro:true}),true],['回到地圖',()=>toMap({iris:true})]],'fail');return}
 const stars=1+bonusOk.filter(Boolean).length,prev=save.stars[L.id]||0,nx=LEVELS[levelIndex(L.id)+1];
 lastWin={id:L.id,prev,fresh:!!nx&&!unlocked(nx),next:nx&&nx.id};
 save.stars[L.id]=Math.max(prev,stars);writeSave();
 const list=L.goals.map(g=>`<li class="ok">✓ ${esc(g.label)}</li>`).join('')+L.bonus.map((g,i)=>`<li class="${bonusOk[i]?'ok':'miss'}">${bonusOk[i]?'★':'☆'} ${esc(g.label)}</li>`).join('');
 showCard(`<p class="kicker">${esc(L.id)}　${esc(L.title)}</p><h2>完成！</h2><div class="bigstars">${starRow(stars)}</div><ul class="rlist">${list}</ul><p class="time">用時 ${fmtTime(S.time)}${stars>prev&&prev?'　新紀錄！':''}</p>`,
  [['繼續',()=>{hideOverlay();phase='outro';dialogue(L.outro,afterOutro)},true],['再玩一次',()=>startLevel(L.id,{skipIntro:true})]],'win')}
function afterOutro(){const i=levelIndex(L.id),nx=LEVELS[i+1];renderPanel();syncModes();
 if(!nx){const first=!save.ended;save.ended=true;writeSave();renderPanel();syncModes();watchFilm(0,()=>endingCard(first));return}
 // 過關後一律回地圖：新解鎖下一關時，地圖上會走過去並打開下一關。
 toMap({iris:true,travel:true})}
// 片尾播完（或略過）後的結算卡；音樂此時安靜。
function endingCard(first){phase='ending';
  showCard(`<p class="kicker">終</p><h2>謝謝你陪牠們走完這段路</h2><div class="bigstars">${starRow(Math.round(totalStars()/LEVELS.length),3)}</div><p>總共獲得 <b>${totalStars()}</b> / ${LEVELS.length*3} 顆星。</p>${freeUnlocked()?`<p class="unlock">🎉 ${first?'「自由撫摸」解鎖了！':'「自由撫摸」已開放。'}九隻動物都可以隨時去摸。</p>`:''}<p>關卡也能重玩拿滿星。</p>`,
   [['回到地圖',toMap,true],['自由撫摸',()=>setMode('free')],['再看一次片尾',()=>watchFilm(0)]],'ending')}
// 播放片尾動畫（主題曲《慢慢摸》）。from 是從第幾秒開始（測試用）。
function watchFilm(from=0,done){iris&&iris.clear();startTok++;hideOverlay();mapApi.hide();mapApi.hideCover();setDrawer(false);releaseInput();phase='film';
 playFilm(done||(()=>endingCard(false)),from)}
function nameCard(){if(!L)return;const a=animalOf(L);$('aname').innerHTML=`${esc(L.nick)}<small class="species">${esc(a.name)}</small> <span>${'★'.repeat(a.stars)}${'☆'.repeat(5-a.stars)}</span>`}
// iris：先在動物頭上圓形收合，再從地圖上的關卡點張開；travel：剛過關且新解鎖下一關時，播放走到下一關的轉場。
function toMap(o={}){stopFilm();const from=L&&L.id,win=o.travel&&lastWin&&lastWin.id===from?lastWin:null;lastWin=null;
 const go=()=>{mapApi.hideCover();startTok++;phase='map';L=null;S=null;gate.block=true;releaseInput();hideOverlay();setNightOverride(null);setDrawer(false);renderPanel();syncModes();
  mapApi.show({from,noFade:!!o.iris,prev:win?win.prev:null,travel:win&&win.fresh?{to:win.next}:null})};
 if(o.iris&&from&&iris){const tok=++startTok;phase='leaving';gate.block=true;releaseInput();hideOverlay();setDrawer(false);const p=headScreen();
  iris.close({x:p.x,y:p.y,ms:mapTravel.irisMs,done:()=>{if(tok!==startTok)return;go();iris.open({ms:mapTravel.irisMs})}});return}
 iris&&iris.clear();go()}
function showCover(){stopFilm();iris&&iris.clear();startTok++;phase='cover';L=null;S=null;gate.block=false;releaseInput();hideOverlay();setNightOverride(null);renderPanel();mapApi.hide();mapApi.showCover();if(A.id!=='orange')select('orange',false)}
function coverStart(){audioInit();phase='map';gate.block=true;releaseInput();
 if(!save.intro){save.intro=true;writeSave();mapApi.leaveCover(true)}else mapApi.leaveCover(false)}
function mapData(){const nx=nextLevel();return{levels:LEVELS,stars:save.stars,total:totalStars(),next:nx.id,freeUnlocked:freeUnlocked(),
 unlocked:id=>unlocked(LEVELS.find(l=>l.id===id)),animal:id=>animalOf(LEVELS.find(l=>l.id===id))}}
const fmtTime=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

/* ---------- 左側面板：地圖或關卡目標 ---------- */
function renderPanel(){miniGoal();const box=$('storyPanel');if(!box)return;box.innerHTML='';
 if(!L){renderMap(box);return}
 const a=animalOf(L);
 box.append(el('div','lvhead',`<span class="lvno">${esc(L.id)}</span><div><h2>${esc(L.title)}</h2><p>${esc(L.nick)}・${esc(a.name)}・${esc(SCENE_NAMES[L.animal])}${L.night?'・夜晚':''}</p></div>`));
 const goals=el('div','goalbox');goals.innerHTML='<h3>目標</h3><ul class="goals" id="gMain"></ul><h3>加分（各一顆星）</h3><ul class="goals bonus" id="gBonus"></ul>';box.append(goals);
 box.append(el('div','lvstat','<span>時間 <b id="lvTime">0:00</b></span><span>被咬 <b id="lvBites">0</b>'+(L.maxBites?` / ${L.maxBites}`:'')+'</span><span>最佳 '+starRow(save.stars[L.id]||0)+'</span>'));
 box.append(el('p','hint',`<span id="lvHint">${hintText&&phase==='play'?'💡 '+esc(hintText):''}</span>`));
 const btns=el('div','lvbtns');const again=el('button','','重來');again.type='button';again.addEventListener('click',()=>startLevel(L.id,{skipIntro:true}));
 const back=el('button','','回到地圖');back.type='button';back.addEventListener('click',toMap);
 const replay=el('button','','重看對話');replay.type='button';replay.addEventListener('click',()=>{if(phase!=='play')return;phase='intro';dialogue(L.intro,()=>{phase='play';gate.block=false;stage.focus({preventScroll:true})})});
 btns.append(again,replay,back);box.append(btns);updateHud(true)}
function goalRow(g,i,kind){const d=GOALS[g.type],done=S?goalDone(g,i,kind):false;
 if(d.keep){const ok=S?d.ok(g):true;const extra=d.stage&&ok&&S?`<small>${esc(d.stage(g))}</small>`:'';return`<li class="${ok?'keep':'fail'}"><i>${ok?'○':'✗'}</i><span>${esc(g.label)}${extra}</span></li>`}
 const v=S?d.value(g):0,t=target(g),p=clamp(v/t);
 const txt=d.stage&&S?d.stage(g):`${d.fmt?d.fmt(Math.min(v,t)):Math.min(v,t).toFixed(1)} / ${t}${d.unit?' '+d.unit:''}`;
 return`<li class="${done?'done':''}"><i>${done?'✓':''}</i><span>${esc(g.label)}<small>${esc(done?'完成':txt)}</small><em class="pbar"><b style="width:${(done?1:p)*100}%"></b></em></span></li>`}
function miniGoal(){const g=$('mgoal');if(!g)return;if(!L||!S){g.textContent='';return}
 const i=L.goals.findIndex((x,k)=>!goalDone(x,k,'m'));if(i<0){g.textContent='';return}
 const x=L.goals[i],d=GOALS[x.type],v=d.value?d.value(x):0,t=target(x);
 g.textContent=`目標 ${i+1}/${L.goals.length}　${x.label}${d.stage?'':`　${d.fmt?d.fmt(Math.min(v,t)):Math.min(v,t).toFixed(1)}/${t}`}`+(L.maxBites?`　被咬 ${S.bites}/${L.maxBites}`:'')}
function updateHud(force){miniGoal();if(!L)return;const m=$('gMain'),b=$('gBonus');if(!m)return;
 m.innerHTML=L.goals.map((g,i)=>goalRow(g,i,'m')).join('');b.innerHTML=L.bonus.map((g,i)=>goalRow(g,i,'b')).join('');
 $('lvTime').textContent=fmtTime(S?S.time:0);$('lvBites').textContent=S?S.bites:0}
function renderMap(box){
 box.append(el('div','maphead',`<h2>故事模式</h2><p>總共 <b>${totalStars()}</b> / ${LEVELS.length*3} 顆星</p>`));
 for(const ch of CHAPTERS){const lv=LEVELS.filter(l=>l.ch===ch.id),open=unlocked(lv[0]);
  const sec=el('section','chap'+(open?'':' locked'));sec.innerHTML=`<h3>${esc(ch.title)}<span>${esc(ch.sub)}</span></h3><p>${open?esc(ch.blurb):'完成上一章後解鎖'}</p>`;
  const grid=el('div','lvgrid');
  for(const l of lv){const a=animalOf(l),ok=unlocked(l),stars=save.stars[l.id]||0,isNext=ok&&!stars&&l===nextLevel();
   const b=el('button','lvcard'+(ok?'':' locked')+(isNext?' next':''));b.type='button';b.disabled=!ok;b.dataset.level=l.id;
   b.setAttribute('aria-label',`${l.id} ${l.title}，${l.nick}（${a.name}）${ok?`，${stars} 顆星`:'，未解鎖'}`);
   const thumb=el('span','thumb');const c=sceneThumb(l.animal,168,94,!!l.night);thumb.append(c);
   const [c1,c2]=a.sw.split(',');thumb.append(el('span','cav',catFace(c1,c2)));
   b.append(thumb,el('span','lvtxt',`<small>${esc(l.id)}</small><b>${esc(l.title)}</b><span>${esc(l.nick)}・${esc(a.name)}</span>${ok?starRow(stars):'<span class="lock">🔒 未解鎖</span>'}`));
   b.addEventListener('click',()=>startLevel(l.id));grid.append(b)}
  sec.append(grid);box.append(sec)}
 const tools=el('div','maptools');const reset=el('button','','清除故事進度');reset.type='button';
 reset.addEventListener('click',()=>{if(reset.dataset.armed){save={stars:{},chapters:{},ended:false,intro:false};writeSave();renderPanel();syncModes();mapApi.refresh()}else{reset.dataset.armed='1';reset.textContent='再按一次確認清除';setTimeout(()=>{if(reset.isConnected){delete reset.dataset.armed;reset.textContent='清除故事進度'}},3000)}});
 if(save.ended){const fb=el('button','filmbtn','🎬 觀看片尾');fb.type='button';fb.addEventListener('click',()=>watchFilm(0));tools.prepend(fb)}
 tools.append(reset);box.append(tools)}

/* ---------- 模式切換 ---------- */
function syncModes(){const locked=!freeUnlocked();
 for(const b of document.querySelectorAll('.modebtn')){b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  if(b.dataset.mode==='free'){b.disabled=locked;b.textContent=locked?'🔒 自由撫摸':'自由撫摸';b.title=locked?'十關全部過關後解鎖':''}}}
function setMode(m){if(m==='free'&&!freeUnlocked())return;stopFilm();iris&&iris.clear();mode=m==='story'?'story':'free';store(MODE_KEY,mode);document.body.classList.toggle('story-mode',mode==='story');syncModes();
 if(mode==='story'){toMap()}
 else{startTok++;phase='map';L=null;S=null;gate.block=false;hideOverlay();mapApi.hide();mapApi.hideCover();setNightOverride(null);miniGoal();select(store('pet2-animal')||'orange')}}
function initStory(){buildOverlay();
 iris=createIris(stage,{onSkip:()=>mapApi.skipTravel()});
 initWorldMap(stage,{data:mapData,dark,animals:AN,pick:id=>startLevel(id),start:coverStart,free:()=>setMode('free'),hand:HAND,chime,
  introDone:()=>{const nx=nextLevel();if(!save.stars[nx.id])mapApi.openPop(nx.id)}});
 for(const b of document.querySelectorAll('.modebtn'))b.addEventListener('click',()=>{if(b.dataset.mode!==mode)setMode(b.dataset.mode)});
 // 自由撫摸要全破才開放；沒解鎖前一律從故事開始。
 const m=store(MODE_KEY);mode=m==='free'&&freeUnlocked()?'free':'story';
 document.body.classList.toggle('story-mode',mode==='story');syncModes();
 renderPanel();if(mode==='story')showCover();
 return mode==='story'?'orange':(store('pet2-animal')||'orange')}

// 測試掛鉤用：直接開關卡、跳過對話、讀取進度。
const storyTest={
 start:(id)=>startLevel(id),
 cover:()=>({visible:mapApi.isCover(),map:mapApi.isVisible(),intro:mapApi.introPlaying(),title:coverArt.a}),
 coverStart,skipPrologue:()=>mapApi.skipIntro(),toMap,
 skip:()=>{while(D)endDialogue();if(phase==='chapter'){card.querySelector('button.primary')?.click();while(D)endDialogue()}},
 state:()=>({mode,phase,level:L&&L.id,stars:{...save.stars},
  main:L&&S?L.goals.map((g,i)=>goalDone(g,i,'m')):null,bonus:L&&S?L.bonus.map((g,i)=>goalDone(g,i,'b')):null,stats:S&&{...S,latched:undefined}}),
 setMode,film:filmState,watchFilm:(from=0)=>watchFilm(from),
 travel:()=>({playing:mapApi.travelPlaying(),pop:mapApi.popLevel(),iris:!!iris&&(iris.busy()||iris.covered())}),skipTravel:()=>mapApi.skipTravel(),
 nodeScreen:id=>mapApi.nodeScreen(id),
 click:(label)=>{const b=[...card.querySelectorAll('button')].find(x=>x.textContent===label);if(!b)throw new Error('找不到按鈕：'+label);b.click()},
};

const storyAtMap=()=>mode==='story'&&(phase==='map'||phase==='cover');
// 目前該播哪一首背景音樂。
function currentTrack(){if(mode==='story'){if(phase==='film')return'ending';if(phase==='ending')return null;if(!L||mapApi.isVisible()||phase==='cover'||phase==='map')return'title';return L.night?'night':L.ch===2?'reserve':'town'}
 return dark()?'night':A.g===2?'reserve':'town'}

export { initStory, storyTick, storyTest, storyAtMap, currentTrack };
