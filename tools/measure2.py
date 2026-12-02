import numpy as np, json, sys
from PIL import Image, ImageFilter
R='/mnt/user-data/uploads/摸摸大貓/assets/'
OTH=['head_front_tilt','head_side_squint','head_side_angry','head_bite_back']
Q=4
def alpha(path,size=None):
    im=Image.open(path).convert('RGBA').getchannel('A')
    if size: im=im.resize(size,Image.BILINEAR)
    return np.array(im)>128
def dil(m,n): return np.array(Image.fromarray(m.astype(np.uint8)*255).filter(ImageFilter.MaxFilter(n)))>0
def place(Hm,ox,oy,shape):
    P=np.zeros(shape,bool);sz=Hm.shape[0]
    ys0=max(0,oy);xs0=max(0,ox);ys1=min(shape[0],oy+sz);xs1=min(shape[1],ox+sz)
    if ys1>ys0 and xs1>xs0: P[ys0:ys1,xs0:xs1]=Hm[ys0-oy:ys1-oy,xs0-ox:xs1-ox]
    return P
def scaled(Hfull,k,up=1.0):
    sz=max(8,int(round(384*k)));Hm=np.array(Image.fromarray(Hfull.astype(np.uint8)*255).resize((sz,sz),Image.BILINEAR))>128
    if up<1: Hm=Hm.copy();Hm[int(sz*up):]=False
    return Hm
def fit(Hfull,T,up,krange,shape,init=None):
    best=None; cyT,cxT=np.argwhere(T).mean(0)
    for k in krange:
        Hm=scaled(Hfull,k,up); cy,cx=np.argwhere(Hm).mean(0)
        for dy in range(-10,11,2):
            for dx in range(-10,11,2):
                ox=int(round(cxT-cx))+dx;oy=int(round(cyT-cy))+dy
                P=place(Hm,ox,oy,shape); u=(P|T).sum(); iou=(P&T).sum()/u if u else 0
                if best is None or iou>best[0]: best=(iou,k,ox,oy)
    return best
def measure(a):
    S=alpha(R+a+'/body_side.png',(512,256)); N=alpha(R+a+'/body_neck.png',(512,256))
    ho=S&~dil(N,5); ho[:,300:]=False
    iou,k,ox,oy=fit(alpha(R+a+'/head_side.png',(384,384)),ho,.65,np.arange(.22,.6,.01),S.shape)
    side_full=place(scaled(alpha(R+a+'/head_side.png',(384,384)),k),ox,oy,S.shape)
    res={'head_side':dict(k=float(k),cx=(ox+384*k/2)*Q,cy=(oy+384*k/2)*Q,iou=float(iou))}
    for h in OTH:
        i2,k2,ox2,oy2=fit(alpha(R+a+f'/{h}.png',(384,384)),side_full,1.0,np.arange(k*.75,k*1.35,.01),S.shape)
        res[h]=dict(k=float(k2),cx=(ox2+384*k2/2)*Q,cy=(oy2+384*k2/2)*Q,iou=float(i2))
    ys,xs=np.nonzero(ho); res['_headbox']=[int(xs.min())*Q,int(ys.min())*Q,int(xs.max())*Q,int(ys.max())*Q]
    return res
if __name__=='__main__':
    out={a:measure(a) for a in sys.argv[1:]}
    for a,r in out.items(): print(a,{n:(round(v['k'],3),round(v['cx']),round(v['cy']),round(v['iou'],2)) for n,v in r.items() if not n.startswith('_')})
    json.dump(out,open('/home/claude/v3/auto2.json','w'),indent=1)
