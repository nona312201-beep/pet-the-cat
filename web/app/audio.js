// 初始化 Web Audio，管理音量、呼嚕、摩擦聲、哈氣與震動。
// 模擬傳入目前的互動與動物狀態，用於更新持續音效。

import { audio, meter } from './tuning.js';

import { clamp, film } from './state.js';
import { $ } from './view.js';

let AC=null,muted=false;const nodes={};const readyHooks=[];
// 音訊環境要等玩家第一次互動才能建立；背景音樂在這之後才開始。
function onAudioReady(fn){readyHooks.push(fn);if(AC&&nodes.master)fn()}
function audioNodes(){return AC&&nodes.master?{AC,master:nodes.master,buf:nodes.buf}:null}
function initSound(){
 $('snd').addEventListener('click',e=>{e.stopPropagation();muted=!muted;$('snd').setAttribute('aria-pressed',String(!muted));audioInit();if(nodes.master)nodes.master.gain.value=muted?0:audio.masterVolume});
}

function audioInit(){if(AC){if(AC.state==='suspended')AC.resume();return}
 try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 const master=AC.createGain();master.gain.value=muted?0:audio.masterVolume;master.connect(AC.destination);
 const buf=AC.createBuffer(1,AC.sampleRate*audio.noiseSeconds,AC.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const n=AC.createBufferSource();n.buffer=buf;n.loop=true;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=audio.purrFilterHz;
 const am=AC.createGain();am.gain.value=.5;const lfo=AC.createOscillator();lfo.frequency.value=audio.purrPulseHz;const lg=AC.createGain();lg.gain.value=.5;lfo.connect(lg);lg.connect(am.gain);
 const pg=AC.createGain();pg.gain.value=0;n.connect(lp);lp.connect(am);am.connect(pg);pg.connect(master);
 const go=AC.createOscillator();go.type='sawtooth';go.frequency.value=audio.growlHz;const gl=AC.createBiquadFilter();gl.type='lowpass';gl.frequency.value=audio.growlFilterHz;
 const gg=AC.createGain();gg.gain.value=0;const gf=AC.createOscillator();gf.frequency.value=audio.growlPulseHz;const gfg=AC.createGain();gfg.gain.value=audio.growlPulseDepth;gf.connect(gfg);gfg.connect(go.frequency);
 go.connect(gl);gl.connect(gg);gg.connect(master);n.start();lfo.start();go.start();gf.start();
 const rn=AC.createBufferSource();rn.buffer=buf;rn.loop=true;rn.playbackRate.value=audio.rubPlaybackRate;const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=audio.rubBandHz;bp.Q.value=audio.rubBandQ;
 const rg=AC.createGain();rg.gain.value=0;rn.connect(bp);bp.connect(rg);rg.connect(master);rn.start();
 Object.assign(nodes,{master,pg,gg,buf,rg});for(const fn of readyHooks)try{fn()}catch(e){console.error(e)}}
function buzz(p){try{if(!muted&&!film.on&&navigator.vibrate)navigator.vibrate(p)}catch(e){}}
function burst(type,delay=0){if(!AC||muted||film.on)return;const src=AC.createBufferSource();src.buffer=nodes.buf;const f=AC.createBiquadFilter(),g=AC.createGain(),t0=AC.currentTime+delay;
 if(type==='hiss'){f.type='highpass';f.frequency.value=audio.hissHz;g.gain.setValueAtTime(audio.envelopeFloor,t0);g.gain.exponentialRampToValueAtTime(audio.hissVolume,t0+audio.hissAttack);g.gain.exponentialRampToValueAtTime(audio.envelopeFloor,t0+audio.hissDecay)}
 else if(type==='flinch'){f.type='bandpass';f.frequency.value=audio.flinchHz;f.Q.value=1;g.gain.setValueAtTime(audio.envelopeFloor,t0);g.gain.exponentialRampToValueAtTime(audio.flinchVolume,t0+audio.flinchAttack);g.gain.exponentialRampToValueAtTime(audio.envelopeFloor,t0+audio.flinchDecay)}
 else{f.type='bandpass';f.frequency.value=audio.chuffHz;f.Q.value=.8;g.gain.setValueAtTime(audio.envelopeFloor,t0);g.gain.exponentialRampToValueAtTime(audio.chuffVolume,t0+audio.chuffAttack);g.gain.exponentialRampToValueAtTime(audio.envelopeFloor,t0+audio.chuffDecay)}
 src.connect(f);f.connect(g);g.connect(nodes.master);src.start(t0);src.stop(t0+audio.burstSeconds)}

// 故事模式的過關與失敗提示音：短短幾個正弦音，不使用錄音檔。
function chime(kind){if(!AC||muted||!nodes.master)return;const t0=AC.currentTime+.02;
 const notes=kind==='win'?[523.25,659.25,783.99,1046.5]:kind==='star'?[1318.5]:[392,311.1];
 notes.forEach((f,i)=>{const o=AC.createOscillator(),g=AC.createGain(),t=t0+i*(kind==='win'?.11:.18);o.type='triangle';o.frequency.value=f;
  g.gain.setValueAtTime(audio.envelopeFloor,t);g.gain.exponentialRampToValueAtTime(.18,t+.02);g.gain.exponentialRampToValueAtTime(audio.envelopeFloor,t+.5);
  o.connect(g);g.connect(nodes.master);o.start(t);o.stop(t+.55)})}

function updateAudio(A,st,petting,sp,vis){
 if(AC&&nodes.pg){const now=AC.currentTime;
  // 片尾動畫時動物也會瞇眼，但不讓呼嚕聲蓋過主題曲。
  if(film.on){for(const n of [nodes.pg,nodes.rg,nodes.gg])n.gain.setTargetAtTime(0,now,.2);return}
  nodes.pg.gain.setTargetAtTime(A.sound==='purr'&&st.biteT===0&&st.irr<meter.look?clamp((st.happy-audio.purrMinHappy)/audio.purrRange)*audio.purrVolume:0,now,audio.purrSmoothing);
  nodes.rg.gain.setTargetAtTime(petting&&st.zone!=='paw'?clamp(sp/audio.rubMaxSpeed)*audio.rubVolume+audio.rubFloor:0,now,audio.rubSmoothing);
  nodes.gg.gain.setTargetAtTime(st.irr>audio.growlThreshold?(st.irr-audio.growlThreshold)/audio.growlRange*audio.growlVolume*vis:0,now,audio.growlSmoothing)}
}

export { audioInit, audioNodes, onAudioReady, initSound, buzz, burst, chime, updateAudio };
