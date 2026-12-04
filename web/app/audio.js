// 初始化 Web Audio，管理音量、呼嚕、摩擦聲、哈氣與震動。
// 模擬傳入目前的互動與動物狀態，用於更新持續音效。

import { audio, meter } from './tuning.js';

import { clamp } from './state.js';
import { $ } from './view.js';

let AC=null,muted=false;const nodes={};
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
 Object.assign(nodes,{master,pg,gg,buf,rg})}
function buzz(p){try{if(!muted&&navigator.vibrate)navigator.vibrate(p)}catch(e){}}
function burst(type,delay=0){if(!AC||muted)return;const src=AC.createBufferSource();src.buffer=nodes.buf;const f=AC.createBiquadFilter(),g=AC.createGain(),t0=AC.currentTime+delay;
 if(type==='hiss'){f.type='highpass';f.frequency.value=audio.hissHz;g.gain.setValueAtTime(audio.envelopeFloor,t0);g.gain.exponentialRampToValueAtTime(audio.hissVolume,t0+audio.hissAttack);g.gain.exponentialRampToValueAtTime(audio.envelopeFloor,t0+audio.hissDecay)}
 else if(type==='flinch'){f.type='bandpass';f.frequency.value=audio.flinchHz;f.Q.value=1;g.gain.setValueAtTime(audio.envelopeFloor,t0);g.gain.exponentialRampToValueAtTime(audio.flinchVolume,t0+audio.flinchAttack);g.gain.exponentialRampToValueAtTime(audio.envelopeFloor,t0+audio.flinchDecay)}
 else{f.type='bandpass';f.frequency.value=audio.chuffHz;f.Q.value=.8;g.gain.setValueAtTime(audio.envelopeFloor,t0);g.gain.exponentialRampToValueAtTime(audio.chuffVolume,t0+audio.chuffAttack);g.gain.exponentialRampToValueAtTime(audio.envelopeFloor,t0+audio.chuffDecay)}
 src.connect(f);f.connect(g);g.connect(nodes.master);src.start(t0);src.stop(t0+audio.burstSeconds)}

function updateAudio(A,st,petting,sp,vis){
 if(AC&&nodes.pg){const now=AC.currentTime;
  nodes.pg.gain.setTargetAtTime(A.sound==='purr'&&st.biteT===0&&st.irr<meter.look?clamp((st.happy-audio.purrMinHappy)/audio.purrRange)*audio.purrVolume:0,now,audio.purrSmoothing);
  nodes.rg.gain.setTargetAtTime(petting&&st.zone!=='paw'?clamp(sp/audio.rubMaxSpeed)*audio.rubVolume+audio.rubFloor:0,now,audio.rubSmoothing);
  nodes.gg.gain.setTargetAtTime(st.irr>audio.growlThreshold?(st.irr-audio.growlThreshold)/audio.growlRange*audio.growlVolume*vis:0,now,audio.growlSmoothing)}
}

export { audioInit, initSound, buzz, burst, updateAudio };
