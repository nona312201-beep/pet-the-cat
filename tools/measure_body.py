import numpy as np, json
from PIL import Image
R='/mnt/user-data/uploads/摸摸大貓/assets/'
P=json.load(open('placements.json'))
out={}
for a in P:
    N=np.array(Image.open(f'{R}{a}/body_neck.png').convert('RGBA'))[...,3]>128
    S=np.array(Image.open(f'{R}{a}/body_side.png').convert('RGBA'))[...,3]>128
    ys,xs=np.nonzero(S); bx0,by0,bx1,by1=xs.min(),ys.min(),xs.max(),ys.max()
    h=N.sum(0); xe=np.nonzero(h)[0].max()
    t=np.median(h[xe-300:xe-60])
    x=xe-60
    while x>1000 and h[x]<1.8*t: x-=1
    root=x
    cols=range(root+20,root+90); cyl=[np.nonzero(N[:,c])[0] for c in cols]
    cy=float(np.mean([c.mean() for c in cyl])); top=min(c.min() for c in cyl)
    tb=max(np.nonzero(N[:,c])[0].max() for c in range(root,xe))
    tt=min(np.nonzero(N[:,c])[0].min() for c in range(root+40,xe))
    ymin=int(min(top,tt)-30); ymax=int(min(1023,tb+30))
    x0=root-30; x1=min(2047,xe+20)
    tail=dict(x0=int(x0),x1=int(x1),fade0=int(root),fade1=int(root+35),ymin=ymin,ymax=ymax,cy=round(cy,1))
    floor=int(by1-8)
    top_y=np.array([np.nonzero(N[:,c])[0].min() if N[:,c].any() else 9999 for c in range(2048)])
    left=int(np.nonzero(N.any(0))[0].min())
    y0=int(np.median(top_y[left+20:left+200])-20)
    paws=dict(x1=int(left+270),y0=y0,y1=int(min(1023,by1+30)),fx=45,fy=14)
    hs=P[a]['head_side']; ratio=hs['k']/0.39
    cx=hs['mx']; cyh=hs['my']   # center (ax=768)
    piv=[round(cx+104*ratio),round(cyh+88*ratio)]
    hc=[round(cx+24*ratio),round(cyh-22*ratio)]
    B=np.array(Image.open(f'{R}{a}/body_belly_up.png').convert('RGBA'))[...,3]>128
    ys2,xs2=np.nonzero(B); qx0,qy0,qx1,qy1=map(int,(xs2.min(),ys2.min(),xs2.max(),ys2.max()));bw,bh=qx1-qx0,qy1-qy0
    rel=[(0.315,0.217),(0.306,0.568),(0.69,0.10),(0.69,0.732)]
    belly=dict(cy=round((qy0+qy1)/2),head=[qx0+238,round((qy0+qy1)/2-33)],headR=210,paws=[[round(qx0+u*bw),round(qy0+v*bh)] for u,v in rel],tailX=round(qx0+0.77*bw))
    backY=int(top_y[(piv[0]+root)//2]+60)
    out[a]=dict(bbox=[int(bx0),int(by0),int(bx1),int(by1)],floor=floor,tail=tail,paws=paws,piv=piv,hc=hc,ratio=round(ratio,3),belly=belly,backY=backY,root=int(root))
    print(a,out[a]['bbox'],'floor',floor,'root',root,'tail',tail,'paws',paws,'piv',piv,'hc',hc,'backY',backY)
json.dump(out,open('bodyparams.json','w'),indent=1)
