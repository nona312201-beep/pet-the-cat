// 初始化 Web Audio，管理音量、呼嚕、摩擦聲、哈氣與震動。
// 模擬傳入目前的互動與動物狀態，用於更新持續音效。

import { clamp } from './state.js';
import { $ } from './view.js';

let AC=null,muted=false;const nodes={};
function initSound(){
 $('snd').addEventListener('click',e=>{e.stopPropagation();muted=!muted;$('snd').setAttribute('aria-pressed',String(!muted));audioInit();if(nodes.master)nodes.master.gain.value=muted?0:.9});
}

function audioInit(){if(AC){if(AC.state==='suspended')AC.resume();return}
 try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 const master=AC.createGain();master.gain.value=muted?0:.9;master.connect(AC.destination);
 const buf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const n=AC.createBufferSource();n.buffer=buf;n.loop=true;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=200;
 const am=AC.createGain();am.gain.value=.5;const lfo=AC.createOscillator();lfo.frequency.value=26;const lg=AC.createGain();lg.gain.value=.5;lfo.connect(lg);lg.connect(am.gain);
 const pg=AC.createGain();pg.gain.value=0;n.connect(lp);lp.connect(am);am.connect(pg);pg.connect(master);
 const go=AC.createOscillator();go.type='sawtooth';go.frequency.value=70;const gl=AC.createBiquadFilter();gl.type='lowpass';gl.frequency.value=360;
 const gg=AC.createGain();gg.gain.value=0;const gf=AC.createOscillator();gf.frequency.value=9;const gfg=AC.createGain();gfg.gain.value=14;gf.connect(gfg);gfg.connect(go.frequency);
 go.connect(gl);gl.connect(gg);gg.connect(master);n.start();lfo.start();go.start();gf.start();
 const rn=AC.createBufferSource();rn.buffer=buf;rn.loop=true;rn.playbackRate.value=.9;const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=3200;bp.Q.value=.6;
 const rg=AC.createGain();rg.gain.value=0;rn.connect(bp);bp.connect(rg);rg.connect(master);rn.start();
 Object.assign(nodes,{master,pg,gg,buf,rg})}
function buzz(p){try{if(!muted&&navigator.vibrate)navigator.vibrate(p)}catch(e){}}
function burst(type,delay=0){if(!AC||muted)return;const src=AC.createBufferSource();src.buffer=nodes.buf;const f=AC.createBiquadFilter(),g=AC.createGain(),t0=AC.currentTime+delay;
 if(type==='hiss'){f.type='highpass';f.frequency.value=2500;g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.5,t0+.03);g.gain.exponentialRampToValueAtTime(.0001,t0+.6)}
 else if(type==='flinch'){f.type='bandpass';f.frequency.value=1400;f.Q.value=1;g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.25,t0+.01);g.gain.exponentialRampToValueAtTime(.0001,t0+.12)}
 else{f.type='bandpass';f.frequency.value=480;f.Q.value=.8;g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.7,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+.2)}
 src.connect(f);f.connect(g);g.connect(nodes.master);src.start(t0);src.stop(t0+.7)}

function updateAudio(A,st,petting,sp,vis){
 if(AC&&nodes.pg){const now=AC.currentTime;
  nodes.pg.gain.setTargetAtTime(A.sound==='purr'&&st.biteT===0&&st.irr<60?clamp((st.happy-30)/60)*.6:0,now,.15);
  nodes.rg.gain.setTargetAtTime(petting&&st.zone!=='paw'?clamp(sp/4500)*.16+.02:0,now,.05);
  nodes.gg.gain.setTargetAtTime(st.irr>70?(st.irr-70)/30*.22*vis:0,now,.12)}
}

export { audioInit, initSound, buzz, burst, updateAudio };
