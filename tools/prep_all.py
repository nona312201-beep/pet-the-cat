import numpy as np, json, sys, os
from PIL import Image, ImageDraw
R='/mnt/user-data/uploads/摸摸大貓/assets/'; OUT='/home/claude/v3/out/'
P=json.load(open('placements.json')); B=json.load(open('bodyparams.json'))
HN=['head_side','head_front_tilt','head_side_squint','head_side_angry','head_bite_back']
def load(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)
def save(A,path,size=None,q=82):
    im=Image.fromarray(np.clip(A,0,255).astype(np.uint8))
    if size: im=im.resize(size,Image.LANCZOS)
    im.save(path,'WEBP',quality=q,method=6)
def run(a):
    os.makedirs(OUT+a,exist_ok=True)
    body=load(f'{R}{a}/body_neck.png'); bp=B[a]
    bm=body[...,3]>250; bmean=body[bm][:,:3].mean(0); bstd=body[bm][:,:3].std(0)
    yy,xx=np.mgrid[0:1024,0:2048]
    T=bp['tail']
    ramp=np.clip((T['fade1']-xx)/(T['fade1']-T['fade0']),0,1); tm=yy>T['ymin']
    hb=body.copy(); hb[...,3]*=np.where(tm&(ramp<=0),0,1)
    tail=body.copy(); tail[...,3]*=np.where(tm,1-ramp,0); tail=tail[T['ymin']:T['ymax'],T['x0']:T['x1']]
    PW=bp['paws']; pm=np.clip((PW['x1']-xx)/PW['fx'],0,1)*np.clip((yy-PW['y0'])/PW['fy'],0,1)
    paws=hb.copy(); paws[...,3]*=pm; hb[...,3]*=np.where(pm>=.999,0,1)
    pc=paws[PW['y0']:PW['y1'],0:PW['x1']]
    r=1600/2048
    save(hb,f'{OUT}{a}/body.webp',(1600,800))
    save(tail,f'{OUT}{a}/tail.webp',(round(tail.shape[1]*r),round(tail.shape[0]*r)))
    save(pc,f'{OUT}{a}/paws.webp',(round(pc.shape[1]*r),round(pc.shape[0]*r)))
    save(load(f'{R}{a}/body_belly_up.png'),f'{OUT}{a}/belly.webp',(1600,800),q=80)
    for n in HN:
        H=load(f'{R}{a}/{n}.png')
        if a=='orange':
            m=H[...,3]>250; mu=H[m][:,:3].mean(0); sd=H[m][:,:3].std(0); H[...,:3]=np.clip((H[...,:3]-mu)/sd*bstd+bmean,0,255)
        H[...,3]=np.clip((H[...,3]-20)/235,0,1)*255
        save(H,f'{OUT}{a}/{n}.webp',(576,576))
    # preview of splits
    pv=Image.new('RGBA',(2048,1024),(150,165,185,255))
    pv.alpha_composite(Image.fromarray(hb.astype(np.uint8)))
    t=tail.copy(); t[...,0]=t[...,0]*.5+120; pv.alpha_composite(Image.fromarray(t.astype(np.uint8)),(T['x0'],T['ymin']))
    p2=pc.copy(); p2[...,2]=p2[...,2]*.5+120; pv.alpha_composite(Image.fromarray(p2.astype(np.uint8)),(0,PW['y0']))
    d=ImageDraw.Draw(pv); d.ellipse([bp['piv'][0]-12,bp['piv'][1]-12,bp['piv'][0]+12,bp['piv'][1]+12],fill=(255,0,0,255)); d.line([(0,bp['floor']),(2048,bp['floor'])],fill=(0,255,0,255),width=3)
    return pv.convert('RGB').resize((1024,512))
if __name__=='__main__':
    ims=[(a,run(a)) for a in (sys.argv[1:] or list(P.keys()))]
    S=Image.new('RGB',(2048,512*((len(ims)+1)//2)),'white')
    for i,(a,im) in enumerate(ims): S.paste(im,((i%2)*1024,(i//2)*512)); ImageDraw.Draw(S).text(((i%2)*1024+10,(i//2)*512+10),a,fill='black')
    S.save('review/splits.jpg',quality=82)
