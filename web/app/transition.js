// 圓形轉場（iris）：畫面縮成一個圓圈後闔上，或從一個點張開。
// 與遊戲內容無關，可直接搬到其他專案：只需要一個 position 不是 static 的容器。
// 用法：const iris=createIris(容器,{color:'#1b1410'});
//       iris.close({x,y,ms:450,done}); iris.open({x,y,ms:450,done}); iris.finish();
// x、y 是容器內的 CSS 像素。關閉後會一直蓋著，直到呼叫 open 或 clear。
// 使用者設定「減少動態效果」時改成淡入淡出。時間以 performance.now 計算，切到背景分頁再回來也會正確收尾。

function createIris(host,{color='#1b1410',edge='rgba(255,236,200,.55)',z=60,onSkip=null}={}){
 const cv=document.createElement('canvas');cv.className='iris';
 Object.assign(cv.style,{position:'absolute',inset:'0',width:'100%',height:'100%',zIndex:String(z),display:'none',pointerEvents:'auto',cursor:'pointer'});
 host.append(cv);const g=cv.getContext('2d');
 const reduce=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 let run=null,raf=0,covered=false;
 const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
 function size(){const w=host.clientWidth||1,h=host.clientHeight||1,d=Math.min(2,window.devicePixelRatio||1);
  if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}return{w,h,d}}
 // f：0＝完全打開，1＝完全蓋住。
 function paint(f,x,y){const {w,h,d}=size();g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);if(f<=0)return;
  if(reduce()||run&&run.fade){g.globalAlpha=f;g.fillStyle=color;g.fillRect(0,0,w,h);g.globalAlpha=1;return}
  const R=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))+4,r=R*(1-f);
  g.fillStyle=color;g.beginPath();g.rect(0,0,w,h);g.arc(x,y,Math.max(0,r),0,Math.PI*2,true);g.fill('evenodd');
  if(r>1){g.strokeStyle=edge;g.lineWidth=3;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()}}
 function frame(now){raf=0;if(!run)return;const p=Math.min(1,(now-run.t0)/run.ms),e=ease(p);
  paint(run.dir==='close'?e:1-e,run.x,run.y);
  if(p>=1){end();return}raf=requestAnimationFrame(frame)}
 function end(){if(!run)return;const r=run;run=null;if(raf){cancelAnimationFrame(raf);raf=0}
  covered=r.dir==='close';paint(covered?1:0,r.x,r.y);if(!covered)cv.style.display='none';r.done&&r.done()}
 function start(dir,{x,y,ms=450,done}={}){if(run)end();const {w,h}=size();
  x=Math.max(0,Math.min(w,x??w/2));y=Math.max(0,Math.min(h,y??h/2));
  run={dir,x,y,ms:Math.max(1,ms),t0:performance.now(),done,fade:reduce()};cv.style.display='block';
  paint(dir==='close'?0:1,x,y);raf=requestAnimationFrame(frame)}
 cv.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault()});
 cv.addEventListener('click',e=>{e.stopPropagation();if(run)end();onSkip&&onSkip()});
 return{
  close:o=>start('close',o),open:o=>start('open',o),
  // 立刻做完目前的動作（會呼叫它的 done）。
  finish:end,
  // 不呼叫 done，直接拿掉遮罩。
  clear(){run=null;if(raf){cancelAnimationFrame(raf);raf=0}covered=false;paint(0,0,0);cv.style.display='none'},
  busy:()=>!!run,covered:()=>covered&&!run,el:cv};
}

export { createIris };
