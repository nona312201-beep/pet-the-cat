// 背景音樂：四首用 Web Audio 即時合成的曲子，另可由建置腳本放入錄好的曲子取代。
//   title   封面與大地圖：F 大調，音樂盒＋柔和和弦，港邊小鎮的主題
//   town    巷弄篇：C 大調，烏克麗麗刷奏＋口哨旋律＋沙鈴
//   reserve 收容中心篇：D 小調，卡林巴琴＋低音鼓＋笛聲
//   night   夜晚關卡：A 小調，慢速音樂盒＋蟲鳴
//   ending  結局主題曲：只有放了錄好的檔案才有，否則播 title
// 動物煩躁時音樂會壓低，讓警告聲聽得清楚。

import { audioNodes, onAudioReady } from './audio.js';
import { store } from './ui.js';

const FILES=__MUSIC__;
const KEY='pet-music';
const LOOKAHEAD=.35,TICK=50;
const mtof=m=>440*Math.pow(2,(m-69)/12);
// 和弦：根音 MIDI 與組成音（半音）。
const CH={maj:[0,4,7],min:[0,3,7],m7:[0,3,7,10],sus:[0,5,7],dom:[0,4,7,10]};
const ch=(root,q='maj')=>({root,q:CH[q]});

/* ---------- 曲目 ---------- */
// 旋律：[MIDI, 拍數]，0 為休止。每首 8 小節一循環，A、B 兩段交替（B 段換配器）。
const TRACKS={
 title:{bpm:84,chords:[ch(53),ch(50,'min'),ch(46),ch(48),ch(53),ch(45,'min'),ch(46),ch(53)],
  melody:[[69,1],[72,1],[74,2],[72,1],[69,1],[65,2],[74,1.5],[72,.5],[69,1],[67,1],[69,2],[67,2],[69,1],[72,1],[77,2],[76,1],[72,1],[69,2],[74,1],[72,1],[69,.5],[67,.5],[72,1],[65,4]],
  parts:{pad:.5,arp:'box',bass:'half',lead:'bell',leadB:null,counterB:'box'}},
 town:{bpm:100,chords:[ch(48),ch(45,'min'),ch(41),ch(43),ch(48),ch(45,'min'),ch(50,'min'),ch(43)],
  melody:[[76,.5],[79,.5],[81,1],[79,1],[76,1],[72,1],[74,.5],[76,.5],[74,2],[72,.5],[69,.5],[72,1],[77,1],[76,1],[74,3],[0,1],[76,.5],[79,.5],[81,1],[84,1],[81,1],[79,1],[76,1],[72,2],[74,1],[77,1],[81,1],[79,1],[79,2],[0,2]],
  parts:{strum:true,bass:'walk',lead:'whistle',leadB:'bell',shaker:true,kick:true}},
 reserve:{bpm:76,chords:[ch(50,'min'),ch(48),ch(43),ch(50,'min'),ch(50,'min'),ch(46),ch(48),ch(50,'min')],
  melody:[[69,2],[65,1],[67,1],[64,4],[62,1],[65,1],[67,1],[69,1],[69,4],[72,2],[69,1],[67,1],[65,2],[62,2],[64,1],[67,1],[65,1],[64,1],[62,4]],
  parts:{pad:.6,arp:'kalimba',bass:'root',lead:'flute',leadB:null,counterB:'kalimba',kick:'tribal',shaker:'off'}},
 night:{bpm:64,chords:[ch(45,'min'),ch(41),ch(48),ch(43),ch(45,'min'),ch(41),ch(50,'min'),ch(40,'dom')],
  melody:[[76,2],[72,2],[69,4],[67,1],[69,1],[72,2],[71,4],[76,2],[74,1],[72,1],[69,4],[65,1],[69,1],[74,2],[71,2],[68,2]],
  parts:{pad:.55,arp:'boxSlow',bass:'whole',lead:'bell',leadB:null,crickets:true}},
};

/* ---------- 音色 ---------- */
let AC=null,out=null,duck=null,noise=null;
function env(g,t,a,peak,d,floor=.0001){g.gain.setValueAtTime(floor,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(floor,t+a+d)}
function osc(type,f,t,stop,dest,detune=0){const o=AC.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=detune;o.connect(dest);o.start(t);o.stop(stop);return o}
function voice(dest,gain=1){const g=AC.createGain();g.gain.value=gain;g.connect(dest);return g}
const INST={
 // 音樂盒：基音加兩個泛音，快速衰減。
 bell(t,f,d,v,dest){const g=voice(dest);env(g.gain?g:g,t,.004,.22*v,Math.max(.8,d*1.4));for(const [r,a] of [[1,1],[2,.32],[3.01,.12]]){const h=voice(g,a);osc('sine',f*r,t,t+d*1.4+1,h)}},
 box(t,f,d,v,dest){INST.bell(t,f,Math.min(d,.6),v*.55,dest)},
 boxSlow(t,f,d,v,dest){INST.bell(t,f,1.4,v*.5,dest)},
 // 卡林巴：正弦加 4 倍泛音，短促。
 kalimba(t,f,d,v,dest){const g=voice(dest);env(g,t,.003,.2*v,.7);osc('sine',f,t,t+1,g);const h=voice(g,.18);osc('sine',f*4.02,t,t+.25,h)},
 // 撥弦：三角波＋鋸齒波，低通濾波由亮轉暗。
 pluck(t,f,d,v,dest){const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(3200,t);lp.frequency.exponentialRampToValueAtTime(700,t+.3);lp.connect(dest);
  const g=voice(lp);env(g,t,.004,.11*v,.45);osc('triangle',f,t,t+.6,g);const s=voice(g,.35);osc('sawtooth',f,t,t+.6,s,4)},
 // 口哨與笛：正弦＋顫音，起音較慢。
 whistle(t,f,d,v,dest){const g=voice(dest);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.1*v,t+.05);g.gain.setValueAtTime(.1*v,t+Math.max(.06,d-.08));g.gain.exponentialRampToValueAtTime(.0001,t+d+.12);
  const o=osc('sine',f,t,t+d+.2,g);const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=5.6;lg.gain.value=f*.006;lfo.connect(lg);lg.connect(o.frequency);lfo.start(t+.12);lfo.stop(t+d+.2)},
 flute(t,f,d,v,dest){const g=voice(dest);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.085*v,t+.12);g.gain.setValueAtTime(.085*v,t+Math.max(.13,d-.15));g.gain.exponentialRampToValueAtTime(.0001,t+d+.25);
  const o=osc('triangle',f,t,t+d+.3,g);const b=voice(g,.25);osc('sine',f*2,t,t+d+.3,b);
  const lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=4.8;lg.gain.value=f*.005;lfo.connect(lg);lg.connect(o.frequency);lfo.start(t+.25);lfo.stop(t+d+.3)},
 // 和弦墊：兩個微失諧的鋸齒波，經低通慢慢浮出。
 pad(t,fs,d,v,dest){const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=820;lp.Q.value=.3;lp.connect(dest);
  const g=voice(lp);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.028*v,t+.9);g.gain.setValueAtTime(.028*v,t+d-.3);g.gain.exponentialRampToValueAtTime(.0001,t+d+1.1);
  for(const f of fs){osc('sawtooth',f,t,t+d+1.2,g,-7);osc('sawtooth',f,t,t+d+1.2,g,7)}},
 bass(t,f,d,v,dest){const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=380;lp.connect(dest);const g=voice(lp);env(g,t,.01,.2*v,Math.min(d,1.2));osc('triangle',f,t,t+d+.2,g)},
 shaker(t,v,dest){const s=AC.createBufferSource();s.buffer=noise;const hp=AC.createBiquadFilter();hp.type='highpass';hp.frequency.value=6500;const g=voice(dest);env(g,t,.004,.05*v,.06);s.connect(hp);hp.connect(g);s.start(t,Math.random());s.stop(t+.1)},
 kick(t,v,dest){const g=voice(dest);env(g,t,.003,.35*v,.22);const o=osc('sine',110,t,t+.3,g);o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(45,t+.16)},
 cricket(t,dest){const s=AC.createBufferSource();s.buffer=noise;const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=4600;bp.Q.value=12;const g=voice(dest,0);s.connect(bp);bp.connect(g);
  for(let i=0;i<5;i++){const a=t+i*.06;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.16,a+.01);g.gain.linearRampToValueAtTime(0,a+.04)}s.start(t,Math.random());s.stop(t+.35)},
};

/* ---------- 編曲：把一小節展開成音符 ---------- */
function scheduleBar(T,bar,loop,t,spb,dest){const c=T.chords[bar],p=T.parts,B=loop%2===1,tones=c.q.map(x=>c.root+x);
 const barLen=spb*4;
 if(p.pad)INST.pad(t,tones.map(m=>mtof(m+12)),barLen,p.pad,dest);
 if(p.arp){const kind=p.arp,steps=kind==='boxSlow'?[0,1.5,3]:[0,.5,1,1.5,2,2.5,3,3.5],seq=[0,1,2,1,2,3,2,1];
  steps.forEach((b,i)=>{const deg=seq[i%seq.length],m=tones[deg%tones.length]+12*(1+Math.floor(deg/tones.length))+(kind==='kalimba'?12:0);
   INST[kind==='box'||kind==='boxSlow'?kind:'kalimba'](t+b*spb,mtof(m+(kind==='boxSlow'?12:0)),spb*.9,(i%4===0?1:.7)*(B&&p.counterB?.6:1),dest)})}
 if(p.strum){for(const [b,down,v] of [[0,1,1],[1,1,.8],[1.5,0,.6],[2.5,0,.7],[3,1,.8],[3.5,0,.6]]){const ns=[...tones,tones[0]+12].map(m=>m+12);(down?ns:ns.slice().reverse()).forEach((m,i)=>INST.pluck(t+b*spb+i*.014,mtof(m),spb,v,dest))}}
 if(p.bass){const r=c.root-12;const pat={half:[[0,2],[2,2]],root:[[0,2.5],[2.5,1.5]],whole:[[0,4]],walk:[[0,1],[1,1],[2,1],[3,1]]}[p.bass];
  pat.forEach(([b,d],i)=>INST.bass(t+b*spb,mtof(p.bass==='walk'?r+[0,7,12,7][i]:r+(i?7:0)),d*spb,1,dest))}
 if(p.shaker){for(let i=0;i<8;i++){if(p.shaker==='off'&&i%2===0)continue;INST.shaker(t+i*.5*spb,i%2?1:.6,dest)}}
 if(p.kick){const beats=p.kick==='tribal'?[0,2.5]:[0,2];for(const b of beats)INST.kick(t+b*spb,p.kick==='tribal'?.9:.45,dest)}
 if(p.crickets&&Math.random()<.5)INST.cricket(t+Math.random()*barLen,dest);
 // 旋律：依小節位置找出這一小節要彈的音。
 const lead=B?p.leadB:p.lead;if(lead){let pos=0;for(const [m,d] of T.melody){const start=pos;pos+=d;if(start>=bar*4+4)break;if(start<bar*4||!m)continue;
  INST[lead](t+(start-bar*4)*spb,mtof(m+(lead==='bell'&&T===TRACKS.title?0:0)),d*spb,1,dest)}}
}

/* ---------- 播放控制 ---------- */
let on=true,want=null,cur=null,timer=0,decoded={};
function ensure(){const n=audioNodes();if(!n)return false;if(AC===n.AC)return true;AC=n.AC;
 duck=AC.createGain();duck.gain.value=1;duck.connect(n.master);out=AC.createGain();out.gain.value=on?.55:0;out.connect(duck);
 noise=n.buf;return true}
function stopCur(fade=1.2){if(!cur)return;const c=cur;cur=null;const now=AC.currentTime;c.gain.gain.cancelScheduledValues(now);c.gain.gain.setValueAtTime(c.gain.gain.value,now);c.gain.gain.linearRampToValueAtTime(0,now+fade);
 if(c.src)try{c.src.stop(now+fade+.05)}catch(e){}setTimeout(()=>c.gain.disconnect(),(fade+.3)*1000)}
function startTrack(name,offset=0){if(!ensure())return;stopCur();if(!name)return;
 const g=AC.createGain();g.gain.value=0;g.connect(out);g.gain.linearRampToValueAtTime(1,AC.currentTime+1.2);
 const c={name,gain:g,bar:0,loop:0,next:AC.currentTime+.08,file:false,notes:0};cur=c;
 if(FILES[name]){c.file=true;decode(name).then(buf=>{if(cur!==c||!buf){if(!buf&&cur===c)c.file=false;return}const s=AC.createBufferSource();s.buffer=buf;
  // 有循環點就從頭播（含前奏），之後在循環點之間重複；結局主題曲只播一次。
  const lp=FILES[name].loop;s.loop=!!lp||name!=='ending';if(lp){s.loopStart=lp[0];s.loopEnd=lp[1]}s.connect(g);const at=AC.currentTime+.03;c.t0=at-offset;s.start(at,Math.max(0,offset));c.src=s})}
 if(!timer)timer=setInterval(pump,TICK);pump()}
function decode(name){if(decoded[name])return decoded[name];const b64=FILES[name].data.split(',')[1],bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
 return decoded[name]=AC.decodeAudioData(u.buffer).catch(()=>null)}
function pump(){if(!cur||cur.file||!AC)return;const T=TRACKS[cur.name],spb=60/T.bpm;
 while(cur.next<AC.currentTime+LOOKAHEAD){scheduleBar(T,cur.bar,cur.loop,cur.next,spb,cur.gain);cur.notes++;cur.next+=spb*4;cur.bar++;if(cur.bar>=T.chords.length){cur.bar=0;cur.loop++}}}

// 想播哪一首：音訊尚未啟用時先記著，第一次互動後再開始。
// name 為 null 表示安靜（片尾結束後的結算卡）。
function playMusic(name){if(name===null){want=null;if(cur&&AC)stopCur(1.5);return}if(!FILES[name]&&!TRACKS[name])name='title';want=name;if(!on||!audioNodes())return;if(cur&&cur.name===name)return;startTrack(name)}
// 從頭（或指定秒數）重新播放，片尾動畫重看與測試用。
function restartMusic(name,offset=0){want=name;if(!on||!audioNodes())return;startTrack(name,offset)}
function musicReady(){if(want&&on&&(!cur||cur.name!==want))startTrack(want)}
function setMusicOn(v){on=!!v;store(KEY,on?'1':'0');syncBtn();if(!ensure())return;out.gain.setTargetAtTime(on?.55:0,AC.currentTime,.2);if(on)musicReady();else stopCur(.4)}
// 煩躁越高音樂越小聲，被咬或生氣時壓到三成。
function musicTension(irr,angry){if(!duck)return;const v=angry?.3:irr>60?.3+.7*(1-(irr-60)/40):1;duck.gain.setTargetAtTime(Math.max(.3,v),AC.currentTime,.4)}
function syncBtn(){const b=document.getElementById('musicBtn');if(b){b.setAttribute('aria-pressed',String(on));b.textContent=on?'開':'關'}}
function initMusic(){on=store(KEY)!=='0';syncBtn();onAudioReady(musicReady);const b=document.getElementById('musicBtn');if(b)b.addEventListener('click',()=>setMusicOn(!on))}
// 離線算出一段音樂（測試與試聽用），回傳左右聲道。
async function renderOffline(name,seconds=24,rate=32000){const T=TRACKS[name],off=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate);
 const saved={AC,noise};AC=off;const b=off.createBuffer(1,off.sampleRate*2,off.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;noise=b;
 const g=off.createGain();g.gain.value=.55*.9;g.connect(off.destination);const spb=60/T.bpm;let t=.05,bar=0,loop=0;
 try{while(t<seconds){scheduleBar(T,bar,loop,t,spb,g);t+=spb*4;bar++;if(bar>=T.chords.length){bar=0;loop++}}}finally{AC=saved.AC;noise=saved.noise}
 const buf=await off.startRendering();return[Array.from(buf.getChannelData(0)),Array.from(buf.getChannelData(1))]}
// 錄音曲目從開頭算起播了幾秒（片尾動畫對歌詞用）；還沒開始或沒有錄音時回傳 null。
function musicTime(name){if(!cur||cur.name!==name||!cur.src||!AC)return null;return Math.max(0,AC.currentTime-cur.t0)}
// 錄音還在解碼：片尾先停在第 0 秒等它。
const musicPending=name=>!!(on&&cur&&cur.name===name&&cur.file&&!cur.src);
const musicState=()=>({on,want,track:cur&&cur.name,source:cur?(cur.file?'file':'synth'):null,bars:cur?cur.notes:0,files:Object.keys(FILES)});

export { initMusic, playMusic, musicReady, setMusicOn, musicTension, musicState, musicTime, musicPending, restartMusic, renderOffline, TRACKS };
