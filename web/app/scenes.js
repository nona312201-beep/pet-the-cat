// 九隻動物各自的場景：巷口、廟口、夜市騎樓、便利商店、三合院、山岩、草原、溪邊叢林、月夜岩丘。
// 靜態部分依尺寸、動物與日夜快取成離屏畫布；會動的細節每格疊加，數量少以免拖慢撫摸。
// 地面與牆面的交界固定在畫面高度 58%，動物落地線固定在 86%（與 view.fitView 一致）。

const cache=new Map();
const HORIZON=.58,FLOOR=.86;

function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const lin=(g,x0,y0,x1,y1,stops)=>{const gr=g.createLinearGradient(x0,y0,x1,y1);for(const [o,c] of stops)gr.addColorStop(o,c);return gr};
const rad=(g,x,y,r0,r,stops)=>{const gr=g.createRadialGradient(x,y,r0,x,y,r);for(const [o,c] of stops)gr.addColorStop(o,c);return gr};
function rr(g,x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r)}
function ell(g,x,y,rx,ry,rot=0){g.beginPath();g.ellipse(x,y,rx,ry,rot,0,Math.PI*2)}
function speckle(g,x,y,w,h,n,colors,size,R){for(let i=0;i<n;i++){g.fillStyle=colors[i%colors.length];const s=size*(.4+R()*.8);g.fillRect(x+R()*w,y+R()*h,s,s*(.5+R()*.6))}}
function glow(g,x,y,r,color){g.fillStyle=rad(g,x,y,0,r,[[0,color],[1,'rgba(0,0,0,0)']]);g.fillRect(x-r,y-r,r*2,r*2)}

// 地板透視：從交界線往下，線距越來越寬。
function floorLines(g,W,H,color,n=8,vertical=0,vp=.5){
 const y0=H*HORIZON;g.strokeStyle=color;g.lineWidth=Math.max(1,H*.003);
 for(let i=1;i<=n;i++){const y=y0+(i/n)**1.8*(H-y0);g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
 for(let i=-vertical;i<=vertical*2;i++){if(!vertical)break;const x=W*vp+(i-vertical/2)*W/vertical*.55;g.beginPath();g.moveTo(W*vp+(x-W*vp)*.35,y0);g.lineTo(W*vp+(x-W*vp)*2.4,H);g.stroke()}
}
// 動物身下的墊子（紙板、草蓆、腳踏墊等），壓扁的圓角矩形模擬透視。
function mat(g,W,H,fill,edge,opts={}){const cx=W*(opts.x??.5),cy=H*FLOOR+H*.02,w=W*(opts.w??.78),h=H*(opts.h??.16);
 g.save();g.translate(cx,cy);g.fillStyle='rgba(0,0,0,.18)';rr(g,-w/2+6,-h/2+8,w,h,h*.25);g.fill();
 g.fillStyle=fill;rr(g,-w/2,-h/2,w,h,h*.25);g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=Math.max(2,H*.006);rr(g,-w/2+H*.012,-h/2+H*.012,w-H*.024,h-H*.024,h*.2);g.stroke()}
 if(opts.weave){g.strokeStyle=opts.weave;g.lineWidth=1;for(let x=-w/2+8;x<w/2;x+=Math.max(4,W*.006)){g.beginPath();g.moveTo(x,-h/2+3);g.lineTo(x+h*.15,h/2-3);g.stroke()}}
 if(opts.text){g.fillStyle=opts.textColor;g.font=`700 ${Math.round(h*.32)}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(opts.text,0,h*.18)}
 g.restore()}
// 野外場景用：動物躺過的地面，一圈較深、邊緣柔和的橢圓。
function patch(g,W,H,color){const cx=W*.5,cy=H*FLOOR+H*.015;g.save();g.translate(cx,cy);g.scale(1,.16);
 g.fillStyle=rad(g,0,0,0,W*.46,[[0,color],[.7,color.replace(/[\d.]+\)$/,m=>(parseFloat(m)*.6)+')')],[1,'rgba(0,0,0,0)']]);ell(g,0,0,W*.46,W*.46);g.fill();g.restore()}
function vignette(g,W,H,a){g.fillStyle=rad(g,W/2,H*.55,Math.min(W,H)*.35,Math.max(W,H)*.75,[[0,'rgba(0,0,0,0)'],[1,`rgba(0,0,0,${a})`]]);g.fillRect(0,0,W,H)}
function lightShaft(g,W,H,x0,x1,x2,x3,color){g.fillStyle=color;g.beginPath();g.moveTo(W*x0,0);g.lineTo(W*x1,0);g.lineTo(W*x2,H);g.lineTo(W*x3,H);g.closePath();g.fill()}
function bricks(g,x,y,w,h,bw,bh,c1,c2,mortar,R){g.fillStyle=mortar;g.fillRect(x,y,w,h);
 for(let r=0,yy=y;yy<y+h;r++,yy+=bh){const off=r%2?bw/2:0;for(let xx=x-off;xx<x+w;xx+=bw){g.fillStyle=R()<.5?c1:c2;g.globalAlpha=.85+R()*.15;g.fillRect(xx+1,yy+1,bw-2,bh-2)}}g.globalAlpha=1}
function lantern(g,x,y,r,dk,text){g.strokeStyle='#3a2414';g.lineWidth=2;g.beginPath();g.moveTo(x,y-r*2.2);g.lineTo(x,y-r*1.05);g.stroke();
 if(dk)glow(g,x,y,r*3.4,'rgba(255,120,60,.45)');
 g.fillStyle=lin(g,x-r,y,x+r,y,[[0,'#8e1a12'],[.45,dk?'#ff5a36':'#d8341f'],[1,'#7a140d']]);ell(g,x,y,r,r*1.15);g.fill();
 g.strokeStyle='rgba(60,10,5,.35)';g.lineWidth=1.2;for(const k of [-.55,0,.55]){g.beginPath();g.ellipse(x,y,r*Math.abs(k)||1,r*1.15,0,-Math.PI/2,Math.PI/2,k<0);g.stroke()}
 g.fillStyle='#2e1c0e';g.fillRect(x-r*.55,y-r*1.25,r*1.1,r*.22);g.fillRect(x-r*.55,y+r*1.03,r*1.1,r*.22);
 g.strokeStyle='#e0b040';g.lineWidth=1.5;for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(x+i*r*.12,y+r*1.25);g.lineTo(x+i*r*.14,y+r*1.75);g.stroke()}
 if(text){g.fillStyle='#ffd76a';g.font=`900 ${Math.round(r*.62)}px "Noto Sans TC",serif`;g.textAlign='center';g.textBaseline='middle';[...text].forEach((ch,i,a)=>g.fillText(ch,x,y+(i-(a.length-1)/2)*r*.68))}}
function sky(g,W,H,top,bottom,y1=HORIZON){g.fillStyle=lin(g,0,0,0,H*y1,[[0,top],[1,bottom]]);g.fillRect(0,0,W,H*y1+2)}
function stars(g,W,H,n,R,ymax=.5){for(let i=0;i<n;i++){const x=R()*W,y=R()*H*ymax,s=R()*1.6+.4;g.fillStyle=`rgba(255,255,240,${.35+R()*.6})`;g.fillRect(x,y,s,s)}}
function mountains(g,W,H,base,amp,color,R,step=.08){g.fillStyle=color;g.beginPath();g.moveTo(0,H*HORIZON+2);let y=base;for(let x=0;x<=1.0001;x+=step){y=base-amp*(.4+R()*.6);g.lineTo(W*x,H*y)}g.lineTo(W,H*HORIZON+2);g.closePath();g.fill()}
function grassBlades(g,x0,x1,yBase,hgt,n,colors,R,lean=0){g.lineCap='round';for(let i=0;i<n;i++){const x=x0+R()*(x1-x0),h=hgt*(.5+R()*.7),l=(R()-.5)*h*.5+lean*h;g.strokeStyle=colors[i%colors.length];g.lineWidth=1+R()*2;g.beginPath();g.moveTo(x,yBase);g.quadraticCurveTo(x+l*.3,yBase-h*.6,x+l,yBase-h);g.stroke()}}
function leaf(g,x,y,len,wid,rot,color,vein){g.save();g.translate(x,y);g.rotate(rot);g.fillStyle=color;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(len*.5,-wid,len,0);g.quadraticCurveTo(len*.5,wid,0,0);g.fill();if(vein){g.strokeStyle=vein;g.lineWidth=1;g.beginPath();g.moveTo(0,0);g.lineTo(len*.92,0);g.stroke()}g.restore()}
function treeSilhouette(g,x,y,h,color,R){g.fillStyle=color;g.strokeStyle=color;g.lineCap='round';
 const branch=(bx,by,a,len,w,d)=>{const ex=bx+Math.cos(a)*len,ey=by+Math.sin(a)*len;g.lineWidth=w;g.beginPath();g.moveTo(bx,by);g.lineTo(ex,ey);g.stroke();
  if(d>0){branch(ex,ey,a-.45-R()*.25,len*.72,w*.65,d-1);branch(ex,ey,a+.4+R()*.25,len*.7,w*.65,d-1)}else{ell(g,ex,ey,len*1.6,len*.55);g.fill()}};
 branch(x,y,-Math.PI/2,h*.42,h*.07,4)}

/* ---------- 1. 橘貓：巷口雜貨店 ---------- */
function alley(g,W,H,dk,R){
 const hy=H*HORIZON;
 // 紅磚牆
 bricks(g,0,0,W*.62,hy,Math.max(24,W*.045),Math.max(10,H*.034),dk?'#6b3a2c':'#b5583e',dk?'#5a3024':'#a04a33',dk?'#3d2a22':'#d9c2a8',R);
 g.fillStyle=lin(g,0,0,0,hy,[[0,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,.18)']]);g.fillRect(0,0,W*.62,hy);
 // 水管與電錶
 g.fillStyle=dk?'#4b4f55':'#8c939b';g.fillRect(W*.08,0,W*.012,hy);g.fillRect(W*.08,hy*.55,W*.07,H*.012);
 rr(g,W*.15,hy*.42,W*.06,H*.12,4);g.fillStyle=dk?'#5c6066':'#c5cbd1';g.fill();g.fillStyle=dk?'#2a2d31':'#4c5157';ell(g,W*.18,hy*.42+H*.05,W*.014,W*.014);g.fill();
 // 鐵捲門
 const sx=W*.62,sw=W*.38;g.fillStyle=dk?'#4a4e52':'#a9aeb2';g.fillRect(sx,0,sw,hy);
 for(let y=H*.02;y<hy;y+=Math.max(5,H*.016)){g.fillStyle=dk?'rgba(0,0,0,.28)':'rgba(60,64,70,.28)';g.fillRect(sx,y,sw,2);g.fillStyle=dk?'rgba(255,255,255,.05)':'rgba(255,255,255,.25)';g.fillRect(sx,y+2,sw,1)}
 g.fillStyle=dk?'#2f3236':'#6f7478';g.fillRect(sx-4,0,8,hy);
 // 招牌
 rr(g,sx+sw*.12,H*.05,sw*.76,H*.1,6);g.fillStyle=dk?'#7c2a1f':'#c9442f';g.fill();g.strokeStyle='#f4e3c4';g.lineWidth=3;g.stroke();
 g.fillStyle='#fff3da';g.font=`900 ${Math.round(H*.06)}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('秀英雜貨',sx+sw*.5,H*.102);
 if(dk){g.fillStyle='rgba(255,200,120,.55)';g.fillRect(sx,hy-H*.03,sw,H*.03);glow(g,sx+sw*.5,hy,H*.25,'rgba(255,190,110,.28)')}
 // 紅色塑膠椅與盆栽
 const st=(x,y,s)=>{g.fillStyle=dk?'#8a2620':'#d8382c';rr(g,x-s,y-s*1.5,s*2,s*.35,s*.12);g.fill();g.fillRect(x-s*.9,y-s*1.2,s*.25,s*1.2);g.fillRect(x+s*.65,y-s*1.2,s*.25,s*1.2);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x-s*.7,y-s*.6,s*1.4,s*.14)};
 st(W*.92,hy+H*.04,H*.07);
 g.fillStyle=dk?'#1f1f1f':'#2c2c2c';g.beginPath();g.moveTo(W*.02,hy+H*.06);g.lineTo(W*.1,hy+H*.06);g.lineTo(W*.09,hy-H*.03);g.lineTo(W*.03,hy-H*.03);g.closePath();g.fill();
 for(let i=0;i<14;i++)leaf(g,W*.06,hy-H*.03,H*(.08+R()*.06),H*.025,-Math.PI/2+(R()-.5)*2.2,dk?(i%2?'#2c4a2c':'#24402a'):(i%2?'#4d8a3c':'#3f7a34'),dk?null:'rgba(255,255,255,.25)');
 // 水泥地
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#4a4640':'#b9b1a4'],[1,dk?'#35322d':'#9e9587']]);g.fillRect(0,hy,W,H-hy);
 speckle(g,0,hy,W,H-hy,500,dk?['rgba(0,0,0,.2)','rgba(255,255,255,.05)']:['rgba(80,70,60,.18)','rgba(255,255,255,.25)'],3,R);
 g.strokeStyle=dk?'rgba(0,0,0,.35)':'rgba(70,60,50,.3)';g.lineWidth=1.5;g.beginPath();g.moveTo(W*.7,hy);g.lineTo(W*.74,hy+H*.08);g.lineTo(W*.71,hy+H*.14);g.lineTo(W*.79,H);g.stroke();
 g.fillStyle=dk?'#2f2c28':'#8e8578';g.fillRect(0,hy-3,W,6);
 // 午後斜光
 if(!dk)lightShaft(g,W,H,.18,.4,.66,.3,'rgba(255,236,190,.32)');else glow(g,W*.36,-H*.05,H*.5,'rgba(255,220,150,.22)');
 mat(g,W,H,dk?'#6d5236':'#c49a63',dk?'rgba(0,0,0,.25)':'rgba(120,80,40,.35)',{text:'易碎品 ↑',textColor:dk?'rgba(40,20,10,.35)':'rgba(120,60,20,.35)'});
}

/* ---------- 2. 虎斑：廟口 ---------- */
function temple(g,W,H,dk,R){const hy=H*HORIZON;
 g.fillStyle=lin(g,0,0,0,hy,[[0,dk?'#3d1712':'#c8402c'],[1,dk?'#2e110d':'#a8301f']]);g.fillRect(0,0,W,hy);
 // 木門板與門釘
 const dx=W*.3,dw=W*.4;g.fillStyle=dk?'#4a1d10':'#9a2d1a';g.fillRect(dx,H*.06,dw,hy-H*.06);
 g.strokeStyle=dk?'#2a0f08':'#5c1a0e';g.lineWidth=3;g.strokeRect(dx,H*.06,dw,hy-H*.06);g.beginPath();g.moveTo(dx+dw/2,H*.06);g.lineTo(dx+dw/2,hy);g.stroke();
 g.fillStyle=dk?'#a07a2a':'#f0c050';for(let r=0;r<5;r++)for(let c=0;c<4;c++)for(const side of [0,1]){ell(g,dx+dw*(.08+c*.11)+side*dw*.5,H*.12+r*(hy-H*.14)/5,W*.008,W*.008);g.fill()}
 // 紅柱與石柱礎
 for(const x of [W*.12,W*.88]){g.fillStyle=lin(g,x-W*.035,0,x+W*.035,0,[[0,dk?'#4b120c':'#8e1c10'],[.5,dk?'#7a2116':'#d8402a'],[1,dk?'#3a0e09':'#7a170d']]);g.fillRect(x-W*.035,0,W*.07,hy);
  g.fillStyle=dk?'#4c4844':'#9e978d';rr(g,x-W*.05,hy-H*.06,W*.1,H*.06,4);g.fill();
  g.fillStyle=dk?'#8a6a20':'#e6b448';g.font=`700 ${Math.round(W*.026)}px "Noto Sans TC",serif`;g.textAlign='center';g.textBaseline='middle';[...(x<W/2?'風調雨順':'國泰民安')].forEach((ch,i)=>g.fillText(ch,x,H*.1+i*W*.034))}
 // 屋簷
 g.fillStyle=dk?'#1d2a22':'#2f6a4e';g.beginPath();g.moveTo(-W*.05,H*.07);g.quadraticCurveTo(W*.5,H*.02,W*1.05,H*.07);g.lineTo(W*1.05,0);g.lineTo(-W*.05,0);g.closePath();g.fill();
 g.fillStyle=dk?'#8a6a20':'#e6b448';g.fillRect(0,H*.055,W,H*.012);
 lantern(g,W*.22,H*.2,H*.06,dk,'平安');lantern(g,W*.78,H*.2,H*.06,dk,'平安');
 // 石階與石板地
 g.fillStyle=dk?'#56524c':'#bdb5a8';g.fillRect(0,hy-H*.04,W,H*.04);g.fillStyle=dk?'#3e3b36':'#9c9488';g.fillRect(0,hy-H*.005,W,H*.01);
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#4d4a45':'#c8c0b2'],[1,dk?'#3a3733':'#a99f90']]);g.fillRect(0,hy,W,H-hy);
 floorLines(g,W,H,dk?'rgba(0,0,0,.35)':'rgba(90,80,65,.35)',6,10);
 speckle(g,0,hy,W,H-hy,350,dk?['rgba(0,0,0,.18)']:['rgba(90,80,65,.15)','rgba(255,255,255,.2)'],3,R);
 // 香爐
 const bx=W*.93,by=hy+H*.03;g.fillStyle=dk?'#4a3a1c':'#8a6a2a';ell(g,bx,by-H*.06,W*.045,H*.05);g.fill();g.fillRect(bx-W*.05,by-H*.11,W*.1,H*.02);
 g.fillStyle=dk?'#2e2410':'#5e4618';g.fillRect(bx-W*.03,by-H*.02,W*.008,H*.04);g.fillRect(bx+W*.022,by-H*.02,W*.008,H*.04);
 for(let i=0;i<3;i++){g.strokeStyle='#c03020';g.lineWidth=2;g.beginPath();g.moveTo(bx-W*.012+i*W*.012,by-H*.11);g.lineTo(bx-W*.014+i*W*.012,by-H*.16);g.stroke()}
 if(!dk)lightShaft(g,W,H,.55,.75,.9,.55,'rgba(255,240,200,.2)');
 mat(g,W,H,dk?'#4f4a43':'#d4ccbd',null,{w:.82,h:.14});
}

/* ---------- 3. 黑貓：夜市騎樓 ---------- */
function nightMarket(g,W,H,dk,R){const hy=H*HORIZON;
 g.fillStyle=dk?'#1a1620':'#d9cfc4';g.fillRect(0,0,W,hy);
 // 攤位招牌
 const signs=[['豆花','#e85a3c','#ffe9a8'],['鹽酥雞','#2c7fb8','#fff6d8'],['珍珠奶茶','#3a9a5c','#fff8e0'],['蚵仔煎','#c8402c','#fff0c8']];
 signs.forEach(([t,bg,fg],i)=>{const x=W*(.03+i*.245),w=W*.22,y=H*.06,h=H*.12;
  if(dk)glow(g,x+w/2,y+h/2,w*.75,bg+'55');
  rr(g,x,y,w,h,8);g.fillStyle=dk?bg:bg;g.globalAlpha=dk?1:.9;g.fill();g.globalAlpha=1;g.strokeStyle=dk?fg:'rgba(255,255,255,.8)';g.lineWidth=dk?3:2;g.stroke();
  g.fillStyle=fg;g.font=`900 ${Math.round(Math.min(h*.55,w/(t.length*1.05)))}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x+w/2,y+h*.54)});
 // 燈泡串
 g.strokeStyle=dk?'#555':'#6b5f55';g.lineWidth=1.5;g.beginPath();g.moveTo(0,H*.24);for(let x=0;x<=W;x+=W/8)g.quadraticCurveTo(x+W/16,H*.29,x+W/8,H*.24);g.stroke();
 for(let i=0;i<=24;i++){const x=i*W/24,y=H*.24+Math.sin((i%3)/3*Math.PI)*H*.035;if(dk)glow(g,x,y+6,H*.04,'rgba(255,210,120,.5)');g.fillStyle=dk?'#ffe2a0':'#f5ecd8';ell(g,x,y+6,4,6);g.fill()}
 // 騎樓柱（白色磁磚）
 for(const x of [W*.0,W*.85]){g.fillStyle=dk?'#5a5660':'#efeae4';g.fillRect(x,H*.3,W*.15,hy-H*.3);
  g.strokeStyle=dk?'rgba(0,0,0,.3)':'rgba(120,110,100,.25)';g.lineWidth=1;for(let y=H*.3;y<hy;y+=H*.03){g.beginPath();g.moveTo(x,y);g.lineTo(x+W*.15,y);g.stroke()}for(let xx=x;xx<x+W*.15;xx+=W*.025){g.beginPath();g.moveTo(xx,H*.3);g.lineTo(xx,hy);g.stroke()}}
 // 攤車剪影
 g.fillStyle=dk?'#2a2430':'#b8aca0';rr(g,W*.2,H*.34,W*.6,hy-H*.34,10);g.fill();
 g.fillStyle=dk?'#3a3242':'#cfc4b8';for(let i=0;i<5;i++){rr(g,W*(.24+i*.11),H*.38,W*.08,H*.08,6);g.fill()}
 if(dk)glow(g,W*.5,H*.42,W*.35,'rgba(255,170,90,.22)');
 // 磨石子地
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#3c3840':'#cfc7bc'],[1,dk?'#2a272e':'#b6ada0']]);g.fillRect(0,hy,W,H-hy);
 speckle(g,0,hy,W,H-hy,1400,dk?['#5a5462','#2a262e','#6a4a40','#3a4a50']:['#9a8f82','#e8e2da','#b08070','#7a8a90','#5a5048'],2.6,R);
 g.fillStyle=dk?'rgba(255,180,100,.08)':'rgba(255,255,255,.12)';g.fillRect(0,hy,W,H-hy);
 g.fillStyle=dk?'#1a171e':'#8c8276';g.fillRect(0,hy-3,W,6);
 mat(g,W,H,dk?'#3a3040':'#a08a70',null,{w:.7,h:.12,weave:dk?'rgba(0,0,0,.25)':'rgba(60,40,20,.2)'});
}

/* ---------- 4. 賓士：便利商店門口 ---------- */
function store(g,W,H,dk,R){const hy=H*HORIZON;
 g.fillStyle=dk?'#20252c':'#e9eef2';g.fillRect(0,0,W,hy);
 // 招牌條紋（無品牌）
 g.fillStyle=dk?'#16324e':'#1f5f9a';g.fillRect(0,0,W,H*.08);g.fillStyle='#f2f6f9';g.fillRect(0,H*.08,W,H*.014);g.fillStyle=dk?'#1c6a6a':'#2a9a8a';g.fillRect(0,H*.094,W,H*.016);
 g.fillStyle='#fff';g.font=`900 ${Math.round(H*.05)}px "Noto Sans TC",sans-serif`;g.textAlign='right';g.textBaseline='middle';g.fillText('港邊便利店　24H',W*.96,H*.042);
 // 玻璃落地窗：亮著的店內
 const gx=W*.04,gy=H*.13,gw=W*.92,gh=hy-H*.13;
 g.fillStyle=dk?'#fdf8e6':'#f4f7f6';g.fillRect(gx,gy,gw,gh);
 for(let r=0;r<3;r++){const y=gy+gh*(.16+r*.27);g.fillStyle=dk?'#c8c2b0':'#cfd5d6';g.fillRect(gx,y+gh*.17,gw,gh*.025);
  for(let x=gx+6;x<gx+gw-10;x+=W*.018+R()*W*.01){const h=gh*(.08+R()*.08);g.fillStyle=['#e84c3d','#f1c40f','#3498db','#2ecc71','#e67e22','#9b59b6','#ecf0f1'][Math.floor(R()*7)];g.globalAlpha=.75;g.fillRect(x,y+gh*.17-h,W*.012,h)}g.globalAlpha=1}
 g.fillStyle=dk?'rgba(255,250,220,.25)':'rgba(255,255,255,.35)';for(let i=0;i<4;i++){g.beginPath();g.moveTo(gx+gw*(.1+i*.25),gy);g.lineTo(gx+gw*(.18+i*.25),gy);g.lineTo(gx+gw*(.08+i*.25),gy+gh);g.lineTo(gx+gw*(0+i*.25),gy+gh);g.closePath();g.fill()}
 g.strokeStyle=dk?'#3c434c':'#8e979e';g.lineWidth=Math.max(4,W*.008);for(const x of [gx,gx+gw*.33,gx+gw*.5,gx+gw*.67,gx+gw]){g.beginPath();g.moveTo(x,gy);g.lineTo(x,hy);g.stroke()}g.strokeRect(gx,gy,gw,gh);
 g.fillStyle=dk?'#e65a3a':'#d8432f';rr(g,gx+gw*.36,gy+gh*.08,gw*.11,gh*.11,4);g.fill();g.fillStyle='#fff';g.font=`700 ${Math.round(gh*.06)}px "Noto Sans TC",sans-serif`;g.textAlign='center';g.fillText('自動門',gx+gw*.415,gy+gh*.14);
 if(dk)glow(g,W*.5,hy,W*.6,'rgba(255,250,220,.35)');
 // 傘架
 g.fillStyle=dk?'#4a5058':'#7d868e';rr(g,W*.88,hy-H*.1,W*.06,H*.14,4);g.fill();
 [['#d8432f',-.2],['#2c7fb8',.05],['#f1c40f',.25]].forEach(([c,a])=>{g.strokeStyle=c;g.lineWidth=W*.008;g.beginPath();g.moveTo(W*.91,hy-H*.08);g.lineTo(W*.91+Math.sin(a)*H*.2,hy-H*.25);g.stroke()});
 // 地磚
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#525860':'#c9cdd0'],[1,dk?'#3a3f45':'#a9aeb2']]);g.fillRect(0,hy,W,H-hy);
 floorLines(g,W,H,dk?'rgba(0,0,0,.3)':'rgba(90,95,100,.3)',7,12);
 if(dk){g.fillStyle=lin(g,0,hy,0,H,[[0,'rgba(255,250,210,.35)'],[1,'rgba(255,250,210,0)']]);g.fillRect(gx,hy,gw,H-hy)}
 g.fillStyle=dk?'#2c3036':'#8a9096';g.fillRect(0,hy-3,W,6);
 mat(g,W,H,dk?'#4a2a2a':'#8a2e2a',dk?'rgba(255,200,150,.25)':'rgba(255,220,180,.6)',{w:.8,h:.15,text:'歡迎光臨',textColor:dk?'rgba(255,220,180,.35)':'rgba(255,230,200,.55)'});
}

/* ---------- 5. 三花：三合院 ---------- */
function courtyard(g,W,H,dk,R){const hy=H*HORIZON;
 bricks(g,0,H*.09,W,hy-H*.09,Math.max(26,W*.05),Math.max(11,H*.036),dk?'#6a2e22':'#c0583c',dk?'#5a281e':'#ab4a32',dk?'#3a2820':'#e0cbb0',R);
 // 燕尾屋簷與瓦片
 g.fillStyle=dk?'#3a2420':'#7a3a2a';g.beginPath();g.moveTo(-W*.05,H*.11);g.lineTo(W*1.05,H*.11);g.lineTo(W*1.05,0);g.lineTo(-W*.05,0);g.fill();
 for(let x=0;x<W;x+=W*.025){g.fillStyle=dk?'#4a2c26':'#9a4a34';rr(g,x,H*.03,W*.022,H*.08,W*.01);g.fill()}
 g.fillStyle=dk?'#2a1814':'#5a2a1e';g.fillRect(0,H*.1,W,H*.015);
 // 木格窗
 const wx=W*.6,wy=H*.18,ww=W*.26,wh=H*.24;g.fillStyle=dk?'#ffd890':'#2a1e14';g.fillRect(wx,wy,ww,wh);if(dk)glow(g,wx+ww/2,wy+wh/2,ww*.9,'rgba(255,200,110,.3)');
 g.strokeStyle=dk?'#3a2414':'#6b4423';g.lineWidth=Math.max(3,W*.006);g.strokeRect(wx,wy,ww,wh);for(let i=1;i<6;i++){g.beginPath();g.moveTo(wx+ww*i/6,wy);g.lineTo(wx+ww*i/6,wy+wh);g.stroke()}for(let i=1;i<4;i++){g.beginPath();g.moveTo(wx,wy+wh*i/4);g.lineTo(wx+ww,wy+wh*i/4);g.stroke()}
 g.fillStyle=dk?'#4a3020':'#8a5a33';g.fillRect(wx-W*.012,wy+wh,ww+W*.024,H*.02);
 // 春聯
 g.fillStyle=dk?'#8a1e14':'#d8341f';g.fillRect(W*.2,H*.16,W*.06,H*.32);g.fillStyle=dk?'#a08030':'#1a1008';g.font=`700 ${Math.round(W*.034)}px "Noto Sans TC",serif`;g.textAlign='center';g.textBaseline='middle';[...'春到福來'].forEach((c,i)=>g.fillText(c,W*.23,H*.2+i*H*.075));
 // 曬衣竹竿與毛巾
 g.strokeStyle=dk?'#6a6040':'#b9a060';g.lineWidth=W*.006;g.beginPath();g.moveTo(-10,H*.15);g.lineTo(W*.5,H*.13);g.stroke();
 g.fillStyle=dk?'#4a6a7a':'#7fb2c8';g.beginPath();g.moveTo(W*.31,H*.139);g.lineTo(W*.39,H*.134);g.lineTo(W*.385,H*.26);g.lineTo(W*.315,H*.265);g.closePath();g.fill();
 g.fillStyle=dk?'#7a5a3a':'#f2d6a0';g.beginPath();g.moveTo(W*.06,H*.147);g.lineTo(W*.13,H*.144);g.lineTo(W*.128,H*.23);g.lineTo(W*.062,H*.232);g.closePath();g.fill();
 // 竹籬與盆栽（左下）
 for(let i=0;i<7;i++){g.fillStyle=dk?(i%2?'#4a5a2a':'#3e4e24'):(i%2?'#a8b860':'#94a850');rr(g,W*(.005+i*.018),hy-H*.2,W*.014,H*.2,W*.006);g.fill()}
 // 紅磚埕
 g.fillStyle=dk?'#5a3026':'#b9624a';g.fillRect(0,hy,W,H-hy);
 {const y0=hy;g.strokeStyle=dk?'rgba(0,0,0,.35)':'rgba(240,220,200,.55)';g.lineWidth=1.5;for(let i=1;i<=9;i++){const y=y0+(i/9)**1.7*(H-y0);g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();
  const rowH=(i/9)**1.7*(H-y0)-((i-1)/9)**1.7*(H-y0),bw=rowH*3.2;for(let x=(i%2)*bw/2;x<W;x+=bw){g.beginPath();g.moveTo(x,y-rowH);g.lineTo(x,y);g.stroke()}}}
 speckle(g,0,hy,W,H-hy,400,dk?['rgba(0,0,0,.2)']:['rgba(90,40,20,.15)','rgba(255,230,200,.15)'],3,R);
 g.fillStyle=dk?'#3a2018':'#8a4632';g.fillRect(0,hy-3,W,6);
 if(!dk)lightShaft(g,W,H,.0,.25,.55,.2,'rgba(255,240,200,.25)');
 mat(g,W,H,dk?'#6a5a3a':'#d8bf80',dk?'rgba(0,0,0,.3)':'rgba(140,100,40,.45)',{w:.84,h:.15,weave:dk?'rgba(0,0,0,.2)':'rgba(140,100,40,.3)'});
}

/* ---------- 6. 美洲獅：山岩 ---------- */
function mountain(g,W,H,dk,R){const hy=H*HORIZON;
 sky(g,W,H,dk?'#0f1830':'#8fc0e6',dk?'#2c3a5a':'#e6f0f2',HORIZON);
 if(dk){stars(g,W,H,140,R,.45);glow(g,W*.82,H*.12,H*.12,'rgba(230,235,255,.6)');g.fillStyle='#eef0ff';ell(g,W*.82,H*.12,H*.035,H*.035);g.fill()}
 else{glow(g,W*.2,H*.1,H*.3,'rgba(255,250,220,.6)')}
 mountains(g,W,H,.34,.16,dk?'#24304a':'#9fb6c8',R,.06);
 mountains(g,W,H,.44,.12,dk?'#1c263a':'#7c98ac',R,.05);
 // 針葉樹
 const pine=(x,y,h,c)=>{g.fillStyle=c;for(let k=0;k<4;k++){const w=h*(.42-k*.08),yy=y-h*k*.22;g.beginPath();g.moveTo(x,yy-h*.38);g.lineTo(x-w,yy);g.lineTo(x+w,yy);g.closePath();g.fill()}g.fillRect(x-h*.03,y,h*.06,h*.1)};
 for(let i=0;i<22;i++){const x=R()*W,h=H*(.1+R()*.08);pine(x,hy-H*.02+R()*H*.02,h,dk?'#16202c':(R()<.5?'#3d6a52':'#335c46'))}
 // 岩台
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#4a4a52':'#a89a88'],[1,dk?'#33333a':'#857664']]);g.beginPath();g.moveTo(0,hy+H*.02);g.lineTo(W*.2,hy-H*.015);g.lineTo(W*.55,hy+H*.005);g.lineTo(W*.8,hy-H*.02);g.lineTo(W,hy+H*.01);g.lineTo(W,H);g.lineTo(0,H);g.closePath();g.fill();
 g.strokeStyle=dk?'rgba(0,0,0,.35)':'rgba(70,55,40,.35)';g.lineWidth=2;for(let i=0;i<14;i++){const x=R()*W,y=hy+R()*(H-hy);g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*W*.12,y+R()*H*.06);g.lineTo(x+(R()-.5)*W*.16,y+R()*H*.1);g.stroke()}
 speckle(g,0,hy,W,H-hy,300,dk?['rgba(255,255,255,.05)']:['rgba(255,255,255,.18)','rgba(60,50,40,.15)'],4,R);
 // 蕨類
 for(const [x,f] of [[W*.04,1],[W*.96,-1]])for(let i=0;i<9;i++)leaf(g,x,hy+H*.05,H*(.1+R()*.05),H*.022,-Math.PI/2+f*(i-4)*.22,dk?'#24382a':'#4f7a3c');
 patch(g,W,H,dk?'rgba(0,0,0,.35)':'rgba(70,58,44,.35)');
}

/* ---------- 7. 藪貓：草原夕陽 ---------- */
function savanna(g,W,H,dk,R){const hy=H*HORIZON;
 sky(g,W,H,dk?'#2a1c40':'#f6b26b',dk?'#d06a4a':'#ffe2a8',HORIZON);
 const sx=W*.68,sy=hy-H*.06;glow(g,sx,sy,H*.45,dk?'rgba(255,140,90,.45)':'rgba(255,240,180,.8)');g.fillStyle=dk?'#ff9a6a':'#fff1c4';ell(g,sx,sy,H*.09,H*.09);g.fill();
 if(dk)stars(g,W,H,60,R,.25);
 g.fillStyle=dk?'#3a2238':'#d08a50';g.fillRect(0,hy-H*.03,W,H*.04);
 // 金合歡樹
 const acacia=(x,y,s)=>{g.fillStyle=g.strokeStyle=dk?'#1c1220':'#3a2416';g.lineCap='round';g.lineWidth=s*.05;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+s*.05,y-s*.3,x-s*.1,y-s*.55);g.moveTo(x+s*.02,y-s*.3);g.quadraticCurveTo(x+s*.2,y-s*.45,x+s*.3,y-s*.55);g.stroke();
  ell(g,x+s*.08,y-s*.6,s*.55,s*.1);g.fill();ell(g,x-s*.18,y-s*.66,s*.3,s*.07);g.fill();ell(g,x+s*.35,y-s*.63,s*.28,s*.07);g.fill()};
 acacia(W*.2,hy-H*.01,H*.45);acacia(W*.9,hy-H*.02,H*.25);
 // 遠處草線
 grassBlades(g,0,W,hy+2,H*.05,260,dk?['#5a3040','#4a2838']:['#c8964a','#b07c38','#d8a85a'],R);
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#6a3c40':'#d9a75c'],[1,dk?'#3e2430':'#a8783a']]);g.fillRect(0,hy+1,W,H-hy);
 for(let row=0;row<6;row++){const y=hy+(row+1)/6*(H-hy)*.95;grassBlades(g,0,W,y,H*(.04+row*.02),90+row*20,dk?['#7a4848','#5a3438','#8a5650']:['#e8b868','#c89448','#f0c878','#b07c38'],R,.1)}
 if(dk)vignette(g,W,H,.25);
 patch(g,W,H,dk?'rgba(30,10,20,.4)':'rgba(120,80,30,.4)');
}

/* ---------- 8. 老虎：溪邊叢林 ---------- */
function jungle(g,W,H,dk,R){const hy=H*HORIZON;
 g.fillStyle=lin(g,0,0,0,hy,[[0,dk?'#0c1a14':'#4a8a5a'],[1,dk?'#132a20':'#8cc08a']]);g.fillRect(0,0,W,hy);
 // 遠層葉叢
 for(let layer=0;layer<3;layer++){const c=dk?['#0f2219','#14301f','#1a3b26'][layer]:['#5d9a62','#467e4c','#2f6638'][layer];
  for(let i=0;i<40;i++){const x=R()*W,y=hy*(.1+R()*.85);leaf(g,x,y,H*(.08+layer*.03+R()*.05),H*(.03+layer*.01),R()*Math.PI*2,c,dk?null:'rgba(255,255,255,.12)')}}
 // 光束
 if(!dk){lightShaft(g,W,H,.3,.36,.5,.4,'rgba(255,255,210,.18)');lightShaft(g,W,H,.62,.66,.78,.7,'rgba(255,255,210,.14)')}
 // 藤蔓
 g.strokeStyle=dk?'#1a2e1a':'#3c5a2a';g.lineWidth=3;for(const x of [W*.1,W*.27,W*.74,W*.9]){g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+W*.03,H*.15,x-W*.03,H*.3,x+W*.01,H*.42);g.stroke();for(let k=0;k<6;k++)leaf(g,x+(k%2?6:-6),H*(.05+k*.065),H*.04,H*.014,k%2?.4:Math.PI-.4,dk?'#1c3a22':'#5a9a4a')}
 // 溪流
 g.fillStyle=lin(g,0,hy-H*.07,0,hy,[[0,dk?'#1a3a48':'#7ec4d0'],[1,dk?'#0f2a36':'#4a9ab0']]);g.beginPath();g.moveTo(0,hy-H*.05);g.bezierCurveTo(W*.3,hy-H*.09,W*.6,hy-H*.03,W,hy-H*.07);g.lineTo(W,hy);g.lineTo(0,hy);g.closePath();g.fill();
 for(let i=0;i<8;i++){g.fillStyle=dk?'#3a3a3a':'#8a8a80';ell(g,R()*W,hy-H*(.005+R()*.03),W*(.02+R()*.03),H*(.012+R()*.012));g.fill()}
 // 苔蘚地
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#24341e':'#6a7a44'],[1,dk?'#18241a':'#4a5a30']]);g.fillRect(0,hy,W,H-hy);
 speckle(g,0,hy,W,H-hy,600,dk?['rgba(80,120,60,.25)','rgba(0,0,0,.2)']:['rgba(140,170,80,.35)','rgba(40,50,20,.25)','rgba(120,90,50,.25)'],4,R);
 grassBlades(g,0,W*.12,H,H*.16,40,dk?['#1f3a20']:['#4a8a3a','#5a9a44'],R);grassBlades(g,W*.88,W,H,H*.16,40,dk?['#1f3a20']:['#4a8a3a','#5a9a44'],R);
 for(const x of [W*.02,W*.98])for(let i=0;i<7;i++)leaf(g,x,hy+H*.1,H*.16,H*.05,-Math.PI/2+(i-3)*.32,dk?'#15301c':'#2f7a3c','rgba(255,255,255,.15)');
 patch(g,W,H,dk?'rgba(0,0,0,.4)':'rgba(40,50,20,.4)');
}

/* ---------- 9. 花豹：月夜岩丘 ---------- */
function moonlit(g,W,H,dk,R){const hy=H*HORIZON;
 sky(g,W,H,dk?'#05081a':'#6a7fb0',dk?'#1a2448':'#e8c9a0',HORIZON);
 if(dk){stars(g,W,H,220,R,.55)}
 const mx=W*.2,my=H*.16;glow(g,mx,my,H*.35,dk?'rgba(200,215,255,.35)':'rgba(255,230,190,.5)');g.fillStyle=dk?'#f2f2ff':'#fff4dc';ell(g,mx,my,H*.075,H*.075);g.fill();
 if(dk){g.fillStyle='rgba(180,190,220,.35)';for(const [a,b,r] of [[-.2,-.1,.018],[.25,.2,.012],[.1,-.3,.01]]){ell(g,mx+a*H*.075*2,my+b*H*.075*2,H*r,H*r);g.fill()}}
 mountains(g,W,H,.48,.06,dk?'#0c1124':'#8a7a8a',R,.1);
 treeSilhouette(g,W*.86,hy+H*.01,H*.62,dk?'#04060e':'#3a2c28',R);
 // 岩丘
 g.fillStyle=lin(g,0,hy,0,H,[[0,dk?'#1e2236':'#9a8670'],[1,dk?'#121524':'#6e5c48']]);g.beginPath();g.moveTo(0,hy-H*.02);g.quadraticCurveTo(W*.3,hy-H*.06,W*.55,hy);g.quadraticCurveTo(W*.8,hy+H*.03,W,hy-H*.01);g.lineTo(W,H);g.lineTo(0,H);g.closePath();g.fill();
 g.strokeStyle=dk?'rgba(140,160,220,.12)':'rgba(255,240,210,.25)';g.lineWidth=2;for(let i=0;i<10;i++){const x=R()*W,y=hy+R()*(H-hy)*.8;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+W*.04,y-H*.01,x+W*.09,y+H*.005);g.stroke()}
 speckle(g,0,hy,W,H-hy,300,dk?['rgba(150,170,230,.06)']:['rgba(255,240,210,.15)','rgba(40,30,20,.15)'],4,R);
 grassBlades(g,0,W,hy+H*.03,H*.05,120,dk?['#1a2030','#222a3e']:['#b89a60','#9a7c48'],R);
 if(dk)vignette(g,W,H,.35);
 patch(g,W,H,dk?'rgba(0,0,0,.45)':'rgba(60,45,30,.35)');
}

const SCENES={orange:alley,tabby:temple,black:nightMarket,tux:store,calico:courtyard,puma:mountain,serval:savanna,tiger:jungle,leopard:moonlit};
const SEEDS={orange:11,tabby:23,black:37,tux:41,calico:53,puma:67,serval:71,tiger:83,leopard:97};
const NAMES={orange:'巷口雜貨店',tabby:'廟口',black:'夜市騎樓',tux:'便利商店門口',calico:'三合院',puma:'山岩區',serval:'草原區',tiger:'溪邊叢林',leopard:'月夜岩丘'};

// 依實際像素尺寸繪製靜態場景，回傳離屏畫布。
function paint(id,W,H,dpr,dk,soft=true){const mk=()=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*dpr));c.height=Math.max(1,Math.round(H*dpr));return c};
 const raw=mk(),g=raw.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);(SCENES[id]||alley)(g,W,H,dk,rng(SEEDS[id]||1));
 if(!soft)return raw;
 // 景深：牆面與遠景模糊較多，地面由遠到近逐漸清楚，讓寫實的動物浮出來。
 const out=mk(),o=out.getContext('2d'),blur=Math.max(.6,Math.min(W,H)/420)*dpr;
 o.filter=`blur(${blur*1.6}px)`;o.drawImage(raw,0,0);o.filter='none';
 const near=mk(),n=near.getContext('2d');n.filter=`blur(${blur*.5}px)`;n.drawImage(raw,0,0);n.filter='none';
 n.globalCompositeOperation='destination-in';n.fillStyle=lin(n,0,raw.height*HORIZON,0,raw.height,[[0,'rgba(0,0,0,0)'],[.45,'rgba(0,0,0,1)'],[1,'rgba(0,0,0,1)']]);n.fillRect(0,0,raw.width,raw.height);
 o.drawImage(near,0,0);
 // 細顆粒，讓平塗的色塊接近照片質感。
 const R=rng(7),step=Math.max(2,Math.round(2*dpr));o.globalAlpha=dk?.022:.028;
 for(let y=0;y<out.height;y+=step)for(let x=(y/step%2)*step;x<out.width;x+=step*2){const v=R();if(v<.5)continue;o.fillStyle=v>.75?'#fff':'#000';o.fillRect(x,y,step,step)}
 o.globalAlpha=1;
 o.setTransform(dpr,0,0,dpr,0,0);vignette(o,W,H,dk?.3:.16);
 return out}
function sceneCanvas(id,W,H,dpr,dk){const key=`${id}|${Math.round(W)}|${Math.round(H)}|${dpr}|${dk?1:0}`;let c=cache.get(key);
 if(!c){if(cache.size>24)cache.clear();c=paint(id,W,H,dpr,dk);cache.set(key,c)}return c}

// 會動的小細節：香煙、霓虹閃爍、螢火蟲、溪水反光、草浪、星光、浮塵。
const motes=Array.from({length:26},(_,i)=>{const R=rng(500+i);return{x:R(),y:R(),p:R()*6.28,s:.4+R()*.8}});
function animate(g,id,W,H,dk,t){const hy=H*HORIZON;g.save();
 if(id==='tabby'){const bx=W*.93,by=hy+H*.03-H*.16;for(let i=0;i<3;i++){g.strokeStyle=`rgba(230,230,230,${dk?.18:.35})`;g.lineWidth=2;g.beginPath();for(let k=0;k<=20;k++){const y=by-k*H*.012,x=bx-W*.012+i*W*.012+Math.sin(t*1.3+k*.35+i)*k*.9;k?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}}
 if(id==='black'&&dk){const f=.5+.5*Math.sin(t*9)*Math.sin(t*2.3);g.fillStyle=`rgba(255,120,80,${.08*f})`;g.fillRect(W*.03,H*.06,W*.22,H*.12)}
 if(id==='tiger'){for(let i=0;i<6;i++){const x=(W*(i/6+.03)+t*W*.03*(1+i%3))%W,y=hy-H*(.02+.02*Math.sin(i*1.7));g.strokeStyle=`rgba(255,255,255,${dk?.12:.45})`;g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(x+W*.03,y);g.stroke()}
  if(dk)for(const m of motes){const x=m.x*W+Math.sin(t*.5+m.p)*W*.03,y=H*.15+m.y*H*.5+Math.cos(t*.7+m.p)*H*.03,a=.5+.5*Math.sin(t*2*m.s+m.p);glow(g,x,y,H*.025,`rgba(200,255,120,${.5*a})`)}}
 if(id==='serval'||id==='leopard'&&!dk){g.strokeStyle=dk?'rgba(120,70,70,.5)':'rgba(240,200,120,.55)';g.lineWidth=1.5;g.lineCap='round';for(let i=0;i<40;i++){const x=(i*W/40+W*.012)%W,b=H*(.93+.05*((i*7)%5)/5),h=H*.06,sw=Math.sin(t*1.6+i*.7)*h*.25;g.beginPath();g.moveTo(x,b);g.quadraticCurveTo(x+sw*.4,b-h*.6,x+sw,b-h);g.stroke()}}
 if((id==='leopard'||id==='puma')&&dk)for(const m of motes.slice(0,14)){const a=.5+.5*Math.sin(t*1.5*m.s+m.p);g.fillStyle=`rgba(255,255,240,${.7*a})`;g.fillRect(m.x*W,m.y*H*.45,2,2)}
 if(['orange','calico','tux'].includes(id)&&!dk)for(const m of motes.slice(0,16)){const x=(m.x*W+t*8*m.s)%W,y=H*(.1+m.y*.6)+Math.sin(t*.8+m.p)*8;g.fillStyle=`rgba(255,250,225,${.35+.25*Math.sin(t+m.p)})`;ell(g,x,y,1.6,1.6);g.fill()}
 g.restore()}

function drawScene(g,id,W,H,dpr,dk,t){g.setTransform(1,0,0,1,0,0);g.drawImage(sceneCanvas(id,W,H,dpr,dk),0,0);g.setTransform(dpr,0,0,dpr,0,0);animate(g,id,W,H,dk,t)}
// 選單縮圖：小尺寸重新繪製，不放進主畫面快取。
function sceneThumb(id,w,h,dk){return paint(id,w,h,Math.min(2,window.devicePixelRatio||1),dk,false)}

export { drawScene, sceneThumb, NAMES as SCENE_NAMES };
