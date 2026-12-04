// 將頭圖對齊到隨時間移動的輪廓後，以 lighter 混合兩張透明圖。
// 暫時使用小畫布和距離遮罩；每種表情在首次使用時才建立輪廓。

import { headTransition as tuning } from './tuning.js';
import { clamp } from './state.js';

const artSize = 1536;
const diagonal = Math.SQRT2;

function headRect(pose) {
 return {x:pose.mx-pose.ax*pose.k,y:pose.my-pose.ay*pose.k,size:artSize*pose.k};
}

function paintHead(context, image, pose) {
 const {x,y,size}=headRect(pose);
 context.drawImage(image,x,y,size,size);
}

function surface(width,height) {
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 return canvas.getContext('2d',{willReadFrequently:true});
}

function distanceTo(alpha,width,height,wantSolid) {
 const distance=new Float32Array(width*height);
 for(let i=0;i<distance.length;i++){
  distance[i]=(alpha[i*4+3]>tuning.alphaThreshold)===wantSolid?0:width+height;
 }
 for(let y=0;y<height;y++){
  for(let x=0;x<width;x++){
   const i=y*width+x;
   if(x>0)distance[i]=Math.min(distance[i],distance[i-1]+1);
   if(y===0)continue;
   distance[i]=Math.min(distance[i],distance[i-width]+1);
   if(x>0)distance[i]=Math.min(distance[i],distance[i-width-1]+diagonal);
   if(x+1<width)distance[i]=Math.min(distance[i],distance[i-width+1]+diagonal);
  }
 }
 for(let y=height-1;y>=0;y--){
  for(let x=width-1;x>=0;x--){
   const i=y*width+x;
   if(x+1<width)distance[i]=Math.min(distance[i],distance[i+1]+1);
   if(y+1===height)continue;
   distance[i]=Math.min(distance[i],distance[i+width]+1);
   if(x>0)distance[i]=Math.min(distance[i],distance[i+width-1]+diagonal);
   if(x+1<width)distance[i]=Math.min(distance[i],distance[i+width+1]+diagonal);
  }
 }
 return distance;
}

function silhouette(context,width,height) {
 const pixels=context.getImageData(0,0,width,height).data;
 const inside=distanceTo(pixels,width,height,true);
 const outside=distanceTo(pixels,width,height,false);
 let left=width,top=height,right=0,bottom=0;
 for(let i=0;i<inside.length;i++){
  if(outside[i]>0){
   const x=i%width,y=Math.floor(i/width);
   left=Math.min(left,x);top=Math.min(top,y);
   right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
   inside[i]=outside[i]-.5;
  }else inside[i]=.5-inside[i];
 }
 return {canvas:context.canvas,distance:inside,left,top,width:right-left,height:bottom-top};
}

function createHeadMixer(images,poses) {
 const boxes=Object.values(poses).filter(pose=>Number.isFinite(pose.k)).map(headRect);
 const left=Math.floor(Math.min(...boxes.map(box=>box.x)))-8;
 const top=Math.floor(Math.min(...boxes.map(box=>box.y)))-8;
 const right=Math.ceil(Math.max(...boxes.map(box=>box.x+box.size)))+8;
 const bottom=Math.ceil(Math.max(...boxes.map(box=>box.y+box.size)))+8;
 const density=tuning.rasterScale;
 const width=Math.ceil((right-left)*density),height=Math.ceil((bottom-top)*density);
 const mixed=surface(width,height);
 const saved=surface(width,height);
 const textures=new Map();
 const visited=new Uint8Array(width*height);
 const connected=new Uint32Array(width*height);

 function texture(name) {
  if(!textures.has(name)){
   const context=surface(width,height);
   context.setTransform(density,0,0,density,-left*density,-top*density);
   paintHead(context,images[name],poses[name]);
   textures.set(name,silhouette(context,width,height));
  }
  return textures.get(name);
 }

 function registration(source,box) {
  const xScale=box.width/source.width,yScale=box.height/source.height;
  return {xScale,yScale,x:box.left-source.left*xScale,y:box.top-source.top*yScale};
 }

 function sample(raster,transform,x,y) {
  const u=(x+.5-transform.x)/transform.xScale-.5;
  const v=(y+.5-transform.y)/transform.yScale-.5;
  if(u<0||v<0||u>=width-1||v>=height-1)return -width;
  const ix=Math.floor(u),iy=Math.floor(v),i=iy*width+ix;
  const a=raster[i]*(ix+1-u)+raster[i+1]*(u-ix);
  const b=raster[i+width]*(ix+1-u)+raster[i+width+1]*(u-ix);
  return (a*(iy+1-v)+b*(v-iy))*Math.min(transform.xScale,transform.yScale);
 }

 function keepConnected(pixels,box){
  const center=Math.floor(box.left+box.width/2)+Math.floor(box.top+box.height/2)*width;
  let start=center;
  if(!pixels[start*4+3]){
   for(let i=0;i<visited.length;i++)if(pixels[i*4+3]>tuning.alphaThreshold){start=i;break}
  }
  if(!pixels[start*4+3])return;
  visited.fill(0);
  visited[start]=1;connected[0]=start;
  let end=1;
  function visit(i){
   if(!visited[i]&&pixels[i*4+3]){visited[i]=1;connected[end++]=i}
  }
  for(let head=0;head<end;head++){
   const i=connected[head],x=i%width;
   if(x)visit(i-1);
   if(x+1<width)visit(i+1);
   if(i>=width)visit(i-width);
   if(i+width<visited.length)visit(i+width);
  }
  for(let i=0;i<visited.length;i++)if(!visited[i])pixels[i*4+3]=0;
 }

 function compose(from,name,weight,shapeWeight) {
  const first=typeof from==='string'?texture(from):from;
  const second=texture(name);
  const box=Object.fromEntries(['left','top','width','height'].map(
   key=>[key,first[key]*(1-shapeWeight)+second[key]*shapeWeight]));
  const aPose=registration(first,box),bPose=registration(second,box);
  mixed.clearRect(0,0,width,height);
  mixed.globalCompositeOperation='lighter';
  mixed.globalAlpha=1-weight;
  mixed.drawImage(first.canvas,aPose.x,aPose.y,width*aPose.xScale,height*aPose.yScale);
  mixed.globalAlpha=weight;
  mixed.drawImage(second.canvas,bPose.x,bPose.y,width*bPose.xScale,height*bPose.yScale);
  mixed.globalAlpha=1;
  mixed.globalCompositeOperation='source-over';

  // 兩個耳形各自殘留會產生疊影。把有號距離內插成一條連續輪廓，
  // 保留 lighter 的顏色加權，並用這條輪廓重建覆蓋率。
  const result=mixed.getImageData(0,0,width,height);
  const pixels=result.data;
  const fineEdges=Math.max(0,1-Math.min(shapeWeight,1-shapeWeight)*tuning.fringeFade);
  for(let i=0;i<first.distance.length;i++){
   const a=i*4+3;
   if(pixels[a]===0)continue;
   const x=i%width,y=Math.floor(i/width);
   const contour=sample(first.distance,aPose,x,y)*(1-shapeWeight)+sample(second.distance,bPose,x,y)*shapeWeight;
   pixels[a]=Math.max(clamp(.5+contour)*255,pixels[a]*fineEdges);
  }
  // 過渡中段去掉脫離主輪廓的耳尖或像素碎片。
  if(fineEdges===0)keepConnected(pixels,box);
  mixed.putImageData(result,0,0);
  return mixed.canvas;
 }

 return {
  compose,
  paint(context,canvas){context.drawImage(canvas,left,top,width/density,height/density)},
  capture(){
   saved.clearRect(0,0,width,height);
   saved.drawImage(mixed.canvas,0,0);
   return silhouette(saved,width,height);
  },
 };
}

export { createHeadMixer, paintHead };
