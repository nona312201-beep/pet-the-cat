// 片尾動畫：結局主題曲《慢慢摸》播放時，依歌詞段落切換動物與場景。
// 畫面用的是遊戲本身的動物與場景（會呼吸、眨眼、甩尾巴），上面再疊黑邊、淡入淡出、
// 逐字點亮的歌詞，以及從右側漂上去的演出與製作名單。
// 時間軸跟著音樂的實際播放秒數走；音樂關閉時用自己的時鐘，畫面照樣播完。
//
// 歌詞時間來自主題曲的人聲分離分析（見 docs/STORY.md）：每句兩小節、約 5.44 秒。
// 每句列出人聲實際唱的區段；兩段的句子以空格分成前後兩半，各自跟著那一段點亮。

import { A, preload, ready, select } from './assets.js';
import { AN } from './animals.js';
import { clamp, film, gate, keys, parts, ptr, st } from './state.js';
import { bite, reaction } from './tuning.js';
import { HS, headCenter } from './heads.js';
import { C } from './assets.js';
import { toScreen, W as viewW, H as viewH } from './view.js';
import { LEVELS, PEOPLE, catFace } from './storydata.js';
import { setNightOverride } from './ui.js';
import { cv, stage } from './view.js';
import { musicPending, musicTime, restartMusic } from './music.js';

const SONG=179.3;
const LYRICS=[
 ['海風吹過 安靜的巷口',[10.98,12.9],[13.68,15.46]],
 ['雜貨店鐵門 拉開了白晝',[16.42,18.24],[19.12,21.12]],
 ['橘色的尾巴 在陽光裡晃悠',[21.76,23.7],[24.1,26.48]],
 ['牠在等一個 不趕時間的朋友',[27.3,31.9]],
 ['先別伸手 先接住牠的眼睛',[32.64,34.5],[34.76,37.42]],
 ['等牠慢慢瞇起 再放輕了呼吸',[38.22,43.0]],
 ['慢慢摸 從額頭到尾巴',[43.6,45.98],[46.3,48.64]],
 ['順著毛 把不安都融化',[48.98,54.0]],
 ['信任從來 不是一剎那',[54.44,57.0],[57.32,59.3]],
 ['是每天多停 一秒的步伐',[59.9,62.28],[62.78,64.9]],
 ['慢慢摸 你會聽見回答',[65.44,67.82],[68.18,70.44]],
 ['在掌心裡 小小的呼嚕呼嚕',[70.86,75.98]],
 ['山的那一邊 月光很溫柔',[76.28,78.3],[79.12,81.0]],
 ['大大的腳掌 藏著小小的顫抖',[81.84,83.56],[83.8,86.54]],
 ['牠們也怕黑 也渴望被聽懂',[87.3,89.1],[89.6,91.96]],
 ['少一點防備 多一點勇氣就足夠',[92.62,97.52]],
 ['就算不小心 被輕輕咬了一口',[98.16,99.88],[100.24,102.9]],
 ['也沒關係 先退後',[103.64,105.76],[106.24,108.56]],
 ['把溫柔留著 明天再來問候',[109.12,111.18],[111.38,116.72]],
 ['慢慢摸 從額頭到尾巴',[125.42,127.72],[128.1,130.48]],
 ['順著毛 把疲憊都放下',[130.8,133.1],[133.44,135.84]],
 ['回家的路上 不再怕天黑啦',[136.4,138.82],[139.1,141.38]],
 ['因為有牠們 在巷口等你啊',[141.84,146.82]],
 ['慢慢摸 你會聽見回答',[147.26,149.6],[150.0,152.26]],
 ['在掌心裡 小小的呼嚕呼嚕',[152.68,155.78],[155.98,157.9]],
].map(([text,...seg])=>({text,seg,start:seg[0][0],end:seg[seg.length-1][1]}));

// 鏡頭：[開始秒數, 動物, 夜晚, 舒服度]。同一隻動物、同一個日夜時不切黑，只改表情。
// 舒服度 55 以上會瞇眼；都低於翻肚門檻，動物不會在片尾翻身。
const SHOTS=[
 [0,'orange',0,22],[38.0,'orange',0,66],
 [43.2,'tabby',0,40],[48.7,'black',1,40],[54.2,'calico',0,40],[59.6,'tux',0,40],[65.1,'orange',0,70],
 [75.9,'puma',1,30],[81.5,'tiger',1,30],[87.0,'serval',1,30],[92.3,'leopard',1,30],
 [97.8,'tiger',0,55],[108.8,'orange',0,66],
 [124.9,'tabby',1,62],[130.4,'black',1,62],[136.0,'calico',1,62],[141.5,'orange',1,66],[146.9,'puma',1,66],[152.4,'orange',1,72],
].map(([t,id,night,happy])=>({t,id,night:!!night,happy}));

// 表情與動作（依歌詞）。a、b 是秒數；沒寫的項目交給模擬自己決定。
//  S 瞇眼、L 轉頭看你、ang 生氣臉、press 低頭、butt 抬屁股、paw 縮腳（'twitch' 為顫抖）、tail 甩尾倍數、
//  irr 煩躁（90 以上會變生氣臉、耳朵與尾巴也跟著動）、happy 舒服、flip 翻肚、hearts 每秒冒幾顆愛心、
//  hand 手：'back' 從脖子順毛到尾巴根、'chin' 搔下巴、'hold' 停在原處、'leave' 慢慢退開；
//  bite 這段交給模擬的咬人動作（開頭那一刻觸發）。
const CUES=[
 // 前段情緒較低：0–41 秒阿橘不轉頭（L 固定 0），只有瞇眼和甩尾。
 [0,41.0,{L:0}],
 [16.4,21.6,{S:.6}],
 [21.8,27.2,{tail:2.6}],
 [38.2,43.2,{S:1,L:0,happy:66}],
 [43.6,48.6,{hand:'back',happy:60}],
 [48.9,51.0,{hand:'back',irr:92}],[51.0,54.2,{hand:'back',irr:0,S:1}],
 [54.4,57.2,{L:1,irr:65}],[57.2,59.7,{S:.8,irr:0}],
 [59.9,62.6,{flip:true,happy:85}],[62.6,65.0,{irr:92}],
 [65.4,70.6,{hand:'chin',happy:72,hearts:1.2}],
 [70.8,76.0,{flip:true,happy:88,S:1,hearts:2}],
 [79.1,81.4,{L:1}],
 [83.8,86.6,{paw:'twitch'}],
 [87.3,89.4,{irr:92}],[89.6,92.2,{irr:0,L:1}],
 [92.6,95.0,{irr:92}],[95.0,97.6,{irr:0,S:1,happy:62}],
 [98.1,100.3,{hand:'back',happy:55}],
 [100.3,100.9,{hand:'back',bite:true}],[100.9,103.5,{hand:'hold',bite:true}],
 [103.6,106.2,{hand:'leave',L:1,ang:0}],[106.2,108.6,{L:1,ang:0,S:.5}],
 [109.1,116.8,{hand:'chin',happy:70,hearts:.8}],
 [118.0,124.0,{flip:true,happy:85,S:1}],
 [125.4,130.5,{hand:'back',happy:62}],
 [130.8,135.9,{hand:'back',S:1,press:1}],
 [136.4,139.0,{L:1}],[139.1,141.4,{S:1}],
 [141.8,146.9,{L:1,tail:2.2}],
 [147.3,152.3,{hand:'chin',happy:72,hearts:1}],
 [152.7,168.0,{flip:true,happy:88,S:1,hearts:1.4}],[168.0,180,{flip:true,happy:88,S:1}],
].map(([a,b,p])=>({a,b,...p}));
function cueAt(time){const out={};for(const c of CUES)if(time>=c.a&&time<c.b)Object.assign(out,c);return out}

// 副歌之間的人物：保育員、獸醫、阿嬤，各陪一句。
const PEOPLE_AT=[[98.0,'keeper'],[103.5,'vet'],[109.0,'granny']];

const nickOf=id=>(LEVELS.find(l=>l.animal===id)||{}).nick;
const svgImg=svg=>{const i=new Image();if(!/xmlns=/.test(svg))svg=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);return i};
const okImg=i=>i&&i.complete&&i.naturalWidth>0;
let FACES=null;
function faces(){if(FACES)return FACES;FACES={};for(const a of AN){const [c1,c2]=a.sw.split(',');FACES[a.id]=svgImg(catFace(c1,c2))}
 for(const k of ['granny','vet','keeper'])FACES[k]=svgImg(PEOPLE[k].svg);return FACES}

// 名單：演出（九隻動物與三位人物），再來是製作。每項從下方漂到上方約 9 秒。
function creditList(){const out=[{t:125.0,text:'演出',kind:'head'}];let t=126.2;
 for(const id of ['orange','tabby','black','tux','calico','puma','serval','tiger','leopard']){out.push({t,text:nickOf(id),sub:AN.find(a=>a.id===id).name,face:id});t+=1.4}
 for(const k of ['granny','vet','keeper']){out.push({t,text:PEOPLE[k].name,face:k});t+=1.4}
 out.push({t:144.0,text:'製作',kind:'head'});
 [['NONA',145.4],['Claude',147.4],['ChatGPT',149.4],['Gemini',151.4]].forEach(([text,t])=>out.push({t,text,kind:'name'}));
 out.push({t:153.6,text:'合力完成',kind:'note'});return out}
const RISE=9;

let el=null,fx=null,g=null,skipBtn=null,t=0,shotI=-1,want=-1,fade=1,loading=false,waited=0,onDone=null,done=false,lastLine=-1,credits=[],motes=[];
const FONT='"Noto Sans TC",system-ui,sans-serif';

function build(){el=document.createElement('div');el.className='film';el.hidden=true;
 fx=document.createElement('canvas');fx.className='filmfx';fx.setAttribute('aria-hidden','true');
 const live=document.createElement('p');live.className='sr-only';live.id='filmLine';live.setAttribute('aria-live','polite');
 skipBtn=document.createElement('button');skipBtn.type='button';skipBtn.className='fskip';skipBtn.textContent='略過片尾 ▸▸';
 skipBtn.addEventListener('click',e=>{e.stopPropagation();finish()});
 el.append(fx,live,skipBtn);stage.append(el);g=fx.getContext('2d');
 addEventListener('keydown',e=>{if(film.on&&e.key==='Escape'){e.preventDefault();finish()}})}

function playFilm(done_,from=0){if(!el)build();onDone=done_;done=false;film.on=true;gate.block=true;
 document.documentElement.classList.add('filming');el.hidden=false;el.classList.remove('out');
 faces();credits=creditList();motes=[];for(const s of SHOTS)preload(s.id);
 t=from;waited=0;P={};film.handA=0;heartAcc=0;biteDone=false;leaveFrom=null;shotI=-1;want=-1;fade=1;loading=false;lastLine=-1;
 restartMusic('ending',from);apply(shotAt(t+.5));tick(0)}

function stopFilm(){if(!film.on)return;film.on=false;film.hand=false;film.handA=0;keys.space=keys.c=false;ptr.in=false;ptr.down=false;st.flipped=false;el.hidden=true;document.documentElement.classList.remove('filming');
 cv.style.transform='';setNightOverride(null);gate.block=false}
function finish(){if(done)return;done=true;const cb=onDone;stopFilm();if(cb)cb()}

function shotAt(time){let i=0;for(let k=0;k<SHOTS.length;k++)if(SHOTS[k].t<=time)i=k;return i}
function apply(i){const s=SHOTS[i],prev=SHOTS[shotI];shotI=i;setNightOverride(s.night);
 if(!prev||prev.id!==s.id||A.id!==s.id){loading=true;select(s.id,false)}}

// 每格由主迴圈呼叫：推進時間、切換鏡頭、讓動物維持片尾需要的表情，再畫覆蓋層。
function tick(dt){if(!film.on)return;
 const mt=musicTime('ending');
 if(mt!==null)t=mt;else if(musicPending('ending')&&waited<2.5)waited+=dt;else t+=dt;
 // 下一個鏡頭前 0.45 秒開始變黑；同一隻動物、同樣日夜就直接接過去。
 const target=shotAt(t+.45);
 if(target!==shotI){const a=SHOTS[shotI],b=SHOTS[target];
  if(a&&a.id===b.id&&a.night===b.night)apply(target);
  else{fade=Math.min(1,fade+dt/.45);if(fade>=1)apply(target)}}
 else if(loading){fade=1;if(ready&&A.id===SHOTS[shotI].id)loading=false}
 else fade=Math.max(0,fade-dt/.6);
 camera(SHOTS[shotI]);draw();
 if(t>=SONG)finish()}

// 每格在模擬之後、繪製之前呼叫：依 CUES 擺表情、動手、冒愛心。
let P={},heartAcc=0,biteDone=false,leaveFrom=null;
const lerpK=(dt,r)=>1-Math.exp(-dt*r);
function pose(dt){if(!film.on||!ready)return;const s=SHOTS[shotI];if(!s||A.id!==s.id)return;
 const c=cueAt(t);
 // 手
 film.hand=!!c.hand;film.handA+=((c.hand&&!(c.hand==='leave'&&!ptr.in)?1:0)-film.handA)*lerpK(dt,7);
 keys.space=c.hand==='back';keys.c=c.hand==='chin';
 if(c.hand==='hold'||c.hand==='leave'){ptr.in=true;ptr.down=false;
  if(c.hand==='leave'){if(!leaveFrom)leaveFrom={x:ptr.x,y:ptr.y};const p=clamp((t-c.a)/(c.b-c.a-.3)),e=p*p*(3-2*p);
   ptr.x=leaveFrom.x+(viewW+160-leaveFrom.x)*e;ptr.y=leaveFrom.y+(-120-leaveFrom.y)*e;if(p>=1){ptr.in=false;film.hand=false}}}
 else{leaveFrom=null;if(!c.hand){ptr.in=false;ptr.down=false}}
 // 咬：這段交給模擬（咬的動作、回頭、手上的齒痕），只拿掉閃光、震動和「咬！」字
 if(t<c.a||t<100)biteDone=false;
 if(c.bite){if(!biteDone&&st.biteT===0){st.biteT=bite.start;st.hit=false;biteDone=true}}
 else{st.biteT=0;st.cool=0;st.lunge=0;
  st.irr+=((c.irr??0)-st.irr)*lerpK(dt,2.5);st.irr=Math.min(95,st.irr)}
 st.flash=0;st.shake=0;for(let i=parts.length-1;i>=0;i--)if(parts[i].txt)parts.splice(i,1);
 st.happy+=((c.happy??s.happy)-st.happy)*lerpK(dt,1.2);
 st.flipped=!!c.flip;
 // 表情：有指定的項目平滑靠過去，沒指定的交還給模擬
 for(const [k,rate] of [['S',3],['L',3],['ang',5],['press',3],['butt',3],['paw',14]]){
  let v=c[k];if(v==='twitch')v=((Math.sin(t*5.5)+1)/2)**2;
  if(v===undefined||(k==='ang'&&c.bite)){delete P[k];continue}
  P[k]=(P[k]??st[k])+(v-(P[k]??st[k]))*lerpK(dt,rate);st[k]=P[k]}
 if(c.tail){st.amp+=(reaction.tailIdleAmplitude*c.tail-st.amp)*lerpK(dt,2);st.fq+=(reaction.tailIdleFrequency*(1+.35*(c.tail-1))-st.fq)*lerpK(dt,2)}
 // 愛心
 if(c.hearts){heartAcc+=c.hearts*dt;while(heartAcc>=1){heartAcc-=1;const hc=headCenter(),p=toScreen(hc.x+60*C.ratio,hc.y-170*C.ratio);
  parts.push({x:p.x+(Math.random()-.5)*30,y:p.y,vy:-35,life:1.6,heart:1,sx:(Math.random()-.5)*20})}}else heartAcc=0}

// 鏡頭緩慢推近，方向隔一個鏡頭換一次。
// 同一隻動物、同樣日夜的連續鏡頭算同一段推鏡，不從頭推起（避免畫面跳一下）。
const same=(a,b)=>a&&b&&a.id===b.id&&a.night===b.night;
function camera(s){if(!s)return;let i=shotI,j=shotI;while(i>0&&same(SHOTS[i-1],SHOTS[i]))i--;while(same(SHOTS[j],SHOTS[j+1]))j++;
 const a=SHOTS[i],next=SHOTS[j+1],len=(next?next.t:SONG)-a.t,p=clamp((t-a.t)/len);
 const e=p*p*(3-2*p),sc=1.015+.06*e,dx=(i%2?1:-1)*1.4*(e-.5),dy=-.8*e;
 // 固定小數位：數值接近 0 時不會變成 1e-7 這種寫法（解析失敗那一格畫面會跳）
 cv.style.transform=`translate(${dx.toFixed(4)}%,${dy.toFixed(4)}%) scale(${sc.toFixed(5)})`}

function draw(){const W=fx.clientWidth,H=fx.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);if(!W||!H)return;
 if(fx.width!==Math.round(W*dpr)||fx.height!==Math.round(H*dpr)){fx.width=Math.round(W*dpr);fx.height=Math.round(H*dpr)}
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,fx.width,fx.height);g.setTransform(dpr,0,0,dpr,0,0);
 const u=Math.min(W,H*1.7),bar=H*.085*clamp(t/1.8)*clamp((SONG-t)/1.2+.001);
 // 尾段的暖色光點
 if(t>120)motesDraw(W,H);
 // 黑：開頭淡入、鏡頭之間、最後淡出
 const black=Math.max(clamp(1-t/2.6),fade,clamp((t-175.5)/3));
 if(black>0){g.fillStyle=`rgba(8,5,3,${black})`;g.fillRect(0,0,W,H)}
 g.fillStyle='#080503';g.fillRect(0,0,W,bar);g.fillRect(0,H-bar,W,bar);
 const fs=clamp(u*.033,15,40);
 // 開頭：曲名
 card(W,H,fs,2.4,9.6,'主題曲','慢慢摸',null);
 // 間奏：遊戲名稱
 card(W,H,fs,117.6,124.4,'港邊小鎮的貓','摸摸看',null);
 peopleDraw(W,H,fs,bar);
 creditsDraw(W,H,fs,bar);
 // 結尾：感謝遊玩
 const oa=clamp((t-161.8)/1.4)*clamp((178.6-t)/2);
 if(oa>0){g.save();g.globalAlpha=oa;g.fillStyle='rgba(12,7,4,.45)';g.fillRect(0,bar,W,H-bar*2);
  const f=FACES.orange,r=fs*1.4;if(okImg(f))g.drawImage(f,W/2-r,H*.3-r,r*2,r*2);
  text('感謝遊玩',W/2,H*.52,fs*2.3,900,'#fff4e2');
  text('NONA・Claude・ChatGPT・Gemini　合力完成',W/2,H*.52+fs*2.1,fs*.62,500,'rgba(255,240,220,.85)');g.restore()}
 lyric(W,H,fs,bar)}

function text(s,x,y,size,weight,color,align='center'){g.font=`${weight} ${size}px ${FONT}`;g.textAlign=align;g.textBaseline='alphabetic';
 g.lineJoin='round';g.strokeStyle='rgba(20,10,4,.55)';g.lineWidth=Math.max(2,size*.12);g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y)}
function card(W,H,fs,a,b,small,big){const k=clamp((t-a)/1.2)*clamp((b-t)/1.2);if(k<=0)return;
 g.save();g.globalAlpha=k;const y=H*.34+(1-k)*fs*.4,x=W*.64;
 text(small,x,y-fs*1.9,fs*.72,700,'#ffd9a0');text(big,x,y+fs*.6,fs*2.6,900,'#fff4e2');g.restore()}

function lyric(W,H,fs,bar){let i=-1;for(let k=0;k<LYRICS.length;k++){const l=LYRICS[k],nx=LYRICS[k+1];
  const until=Math.min(nx?nx.start-.15:1e9,l.end+1.6);if(t>=l.start-.45&&t<until){i=k;break}}
 if(i!==lastLine){lastLine=i;const live=document.getElementById('filmLine');if(live)live.textContent=i>=0?LYRICS[i].text:''}
 if(i<0)return;const l=LYRICS[i],nx=LYRICS[i+1],until=Math.min(nx?nx.start-.15:1e9,l.end+1.6);
 const a=clamp((t-(l.start-.45))/.35)*clamp((until-t)/.3);
 g.save();g.globalAlpha=a;g.font=`700 ${fs}px ${FONT}`;g.textBaseline='alphabetic';g.textAlign='left';
 const parts=l.seg.length>1?l.text.split(' '):[l.text],gap=g.measureText('　').width*.7;
 const ws=parts.map(p=>g.measureText(p).width),total=ws.reduce((x,y)=>x+y,0)+gap*(parts.length-1);
 let x=(W-total)/2;const y=H-bar-fs*.95;
 g.lineJoin='round';g.lineWidth=Math.max(3,fs*.16);g.strokeStyle='rgba(20,10,4,.65)';
 parts.forEach((p,k)=>{const sg=l.seg[k],pr=clamp((t-sg[0])/(sg[1]-sg[0]));
  g.strokeText(p,x,y);g.fillStyle='rgba(255,246,232,.9)';g.fillText(p,x,y);
  if(pr>0){g.save();g.beginPath();g.rect(x-2,y-fs*1.2,ws[k]*pr+2,fs*1.6);g.clip();g.fillStyle='#ffc66b';g.fillText(p,x,y);g.restore()}
  x+=ws[k]+gap});g.restore()}

function peopleDraw(W,H,fs,bar){for(const [at,k] of PEOPLE_AT){const a=clamp((t-at-.3)/.8)*clamp((at+5.2-t)/.7);if(a<=0)continue;
  // 動物都面向左邊，人物卡放右上角，不擋臉。
  g.font=`800 ${fs*.78}px ${FONT}`;const nw=g.measureText(PEOPLE[k].name).width;
  const r=fs*1.25,x=W-fs*1.4-nw-fs*.9-r+(1-a)*fs*2,y=bar+fs*1.6+r;g.save();g.globalAlpha=a;
  g.fillStyle='rgba(255,250,243,.9)';g.beginPath();g.roundRect(x-r-fs*.3,y-r-fs*.3,r*2+fs*1.2+nw,r*2+fs*.6,r+fs*.3);g.fill();
  const f=FACES[k];if(okImg(f)){g.save();g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.clip();g.drawImage(f,x-r,y-r,r*2,r*2);g.restore()}
  g.font=`800 ${fs*.78}px ${FONT}`;g.textAlign='left';g.textBaseline='middle';g.fillStyle=PEOPLE[k].color;g.fillText(PEOPLE[k].name,x+r+fs*.4,y);g.restore()}}

function creditsDraw(W,H,fs,bar){const narrow=W<H*1.2,x0=narrow?W/2:W*.8,top=bar+fs*.6,bottom=H*(narrow?.6:.72);
 for(const c of credits){const p=(t-c.t)/RISE;if(p<0||p>1)continue;
  const y=bottom-(bottom-top)*p,a=clamp(p/.15)*clamp((1-p)/.18),x=x0+Math.sin((t+c.t)*.7)*W*.008;
  g.save();g.globalAlpha=a;
  if(c.kind==='head')text(c.text,x,y,fs*.6,700,'#ffd9a0');
  else if(c.kind==='name')text(c.text,x,y,fs*1.15,900,'#fff4e2');
  else if(c.kind==='note')text(c.text,x,y,fs*.72,600,'#ffe6c4');
  else{const r=fs*.62,f=FACES[c.face];g.font=`800 ${fs*.8}px ${FONT}`;const w=g.measureText(c.text).width,sw=c.sub?(g.font=`500 ${fs*.55}px ${FONT}`,g.measureText(c.sub).width):0,tot=r*2+fs*.35+w+(c.sub?fs*.35+sw:0);
   let xx=x-tot/2;if(okImg(f)){g.save();g.beginPath();g.arc(xx+r,y-fs*.28,r,0,Math.PI*2);g.clip();g.drawImage(f,xx,y-fs*.28-r,r*2,r*2);g.restore()}
   xx+=r*2+fs*.35;text(c.text,xx,y,fs*.8,800,'#fff4e2','left');if(c.sub)text(c.sub,xx+w+fs*.35,y,fs*.55,500,'rgba(255,230,200,.85)','left')}
  g.restore()}}

function motesDraw(W,H){const want=Math.round(26*clamp((t-120)/4));while(motes.length<want)motes.push({x:Math.random(),y:1+Math.random()*.2,v:.025+Math.random()*.03,r:1.5+Math.random()*3.5,ph:Math.random()*6});
 const k=clamp((178-t)/3);for(const m of motes){const y=((m.y-(t-120)*m.v)%1.2+1.2)%1.2-.1,x=m.x+Math.sin(t*.4+m.ph)*.01;
  const r=m.r*Math.min(W,H)/400;const gr=g.createRadialGradient(x*W,y*H,0,x*W,y*H,r*4);gr.addColorStop(0,`rgba(255,200,120,${.55*k})`);gr.addColorStop(1,'rgba(255,170,80,0)');
  g.fillStyle=gr;g.fillRect(x*W-r*4,y*H-r*4,r*8,r*8)}}

const filmState=()=>({on:film.on,t,shot:SHOTS[shotI]?.id??null,night:SHOTS[shotI]?.night??null,line:lastLine>=0?LYRICS[lastLine].text:null,fade,happy:st.happy,head:HS.cur,F:st.F,paw:st.paw,butt:st.butt,hand:film.hand&&ptr.in,marks:ptr.marks,hearts:parts.filter(p=>p.heart).length});
export { playFilm, stopFilm, tick as filmTick, pose as filmPose, CUES, filmState, LYRICS, SHOTS, SONG };
