// 根據動物遮罩建立毛流，更新撫摸筆觸、亂毛與皮膚漣漪。
// 模擬和渲染傳入同一份毛流資料，撫摸痕跡保存在 trail。

import { furMotion, visuals } from './tuning.js';

import { SH, W2M } from './shape.js';
import { clamp, hyp, lerp, st, trail } from './state.js';
import { px } from './zones.js';

function prepareFur(FUR,bodyM,C,FLOOR,PIV){
 let seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let y=C.bbox[1]+20;y<FLOOR+30;y+=8)for(let x=C.bbox[0]+20;x<C.root;x+=8){const X=x+(r()-.5)*8,Y=y+(r()-.5)*8;
  if(X<PIV.x+80&&Y<PIV.y+40)continue;const p=px(bodyM,X,Y);if(!p||p[3]<235)continue;
  const sh=(f)=>`rgb(${Math.min(255,p[0]*f)|0},${Math.min(255,p[1]*f)|0},${Math.min(255,p[2]*f)|0})`;
  const a=X<PIV.x+80?1.35:.12+clamp((Y-PIV.y+10)/430)*1.05;
  FUR.push({x:X,y:Y,sx:0,sy:0,a,l:9+r()*12,o:.55+r()*.45,j:(r()-.5)*.5,c:sh(.82),cl:sh(1.18),dx:0,dy:0})}}

function strokeFur(FUR,mb,ux,uy,dt){
   for(const f of FUR){const d=hyp(f.x-mb.x,f.y-mb.y);if(d<furMotion.strokeRadius){const k=(1-d/furMotion.strokeRadius)*furMotion.responseGain,dot=ux*Math.cos(f.a)+uy*Math.sin(f.a);
    if(dot>furMotion.withGrainDot){f.dx=lerp(f.dx,0,k*furMotion.flattenGain);f.dy=lerp(f.dy,0,k*furMotion.flattenGain);f.sx=lerp(f.sx,ux*furMotion.withGrainPush,k);f.sy=lerp(f.sy,uy*furMotion.withGrainPush,k)}
    else{f.dx=lerp(f.dx,ux*furMotion.againstGrainPush,k);f.dy=lerp(f.dy,uy*furMotion.againstGrainPush,k)}}}
   if(Math.random()<dt*furMotion.trailRate)trail.push({x:mb.x,y:mb.y,life:1,bad:st.against})
}

function recoverFur(FUR,dt,t,twk){
 let rf=0;for(const f of FUR){f.dx*=Math.exp(-dt*furMotion.roughDecay);f.dy*=Math.exp(-dt*furMotion.roughDecay);f.sx*=Math.exp(-dt*furMotion.shineDecay);f.sy*=Math.exp(-dt*furMotion.shineDecay);if(f.dx*f.dx+f.dy*f.dy>furMotion.roughLengthSquared)rf++;if(twk>furMotion.skinThreshold&&f.y<640){f.ry=Math.sin(f.x*.02-t*furMotion.skinSpeed)*furMotion.skinAmplitude*twk}else f.ry=0}
 st.ruffled=rf/FUR.length;
 for(let i=trail.length-1;i>=0;i--){trail[i].life-=dt*(trail[i].bad?furMotion.reverseTrailDecay:furMotion.regularTrailDecay);if(trail[i].life<=0)trail.splice(i,1)}
}

function drawFur(g,FUR){
 g.lineCap='round';
 const warped=Math.abs(SH.fat)>visuals.warpEpsilon||Math.abs(SH.len)>visuals.warpEpsilon;
 for(const f0 of FUR){const fdx=f0.dx+f0.sx,dy=f0.dy+f0.sy+(f0.ry||0),mag=hyp(fdx,dy);if(mag<.8)continue;const f=warped?{...f0,...W2M(f0.x,f0.y)}:f0;
  const al=clamp(mag/9)*f.o,bx=Math.cos(f.a),by=Math.sin(f.a),dot=(fdx*bx+dy*by)/mag;
  const L=f.l/14,ex=f.x+(bx*14+fdx*1.2)*L+(dot<0?f.j*12:0),ey=f.y+(by*14+dy*1.2)*L+(dot<0?-Math.abs(f.j)*10:0);
  g.globalAlpha=al;g.strokeStyle=f.c;g.lineWidth=2.3;g.beginPath();g.moveTo(f.x-bx*6,f.y-by*6);g.lineTo(ex,ey);g.stroke();
  g.strokeStyle=f.cl;g.lineWidth=1.1;g.beginPath();g.moveTo((f.x+ex)/2,(f.y+ey)/2);g.lineTo(ex,ey);g.stroke()}
 g.globalAlpha=1;
}

export { prepareFur, strokeFur, recoverFur, drawFur };
