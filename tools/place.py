import json, numpy as np
from PIL import Image, ImageDraw, ImageFont
R='/mnt/user-data/uploads/摸摸大貓/assets/'
A=json.load(open('auto2.json')); M=json.load(open('/home/claude/v2/heads.json'))
HN=['head_side','head_front_tilt','head_side_squint','head_side_angry','head_bite_back']
def man(n):
    p=M[n]; return dict(k=p['k'],cx=p['mx']+(768-p['ax'])*p['k'],cy=p['my']+(768-p['ay'])*p['k'])
o=A['orange']; ks=o['head_side']['k']
corr={n:dict(r=man(n)['k']/o[n]['k'],dx=(man(n)['cx']-o[n]['cx'])/ks,dy=(man(n)['cy']-o[n]['cy'])/ks) for n in HN}
P={}
for a,r in A.items():
    k0=r['head_side']['k']; P[a]={}
    for n in HN:
        c=corr[n]; P[a][n]=dict(k=round(r[n]['k']*c['r'],4),ax=768,ay=768,mx=round(r[n]['cx']+c['dx']*k0,1),my=round(r[n]['cy']+c['dy']*k0,1))
    P[a]['_headbox']=r['_headbox']
json.dump(P,open('placements.json','w'),indent=1)
F=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',22)
def comp(a,n):
    b=Image.open(f'{R}{a}/body_neck.png').convert('RGBA')
    p=P[a][n];k=p['k'];h=Image.open(f'{R}{a}/{n}.png').convert('RGBA').resize((round(1536*k),round(1536*k)),Image.LANCZOS)
    c=Image.new('RGBA',(2048,1024),(150,165,185,255)); c.alpha_composite(b)
    c.alpha_composite(h,(round(p['mx']-p['ax']*k),round(p['my']-p['ay']*k))) if True else None
    return c
rows=list(P.keys())
for part,names in (('a',rows[:5]),('b',rows[5:])):
    S=Image.new('RGB',(90+5*300,len(names)*250),'white'); d=ImageDraw.Draw(S)
    for i,a in enumerate(names):
        d.text((4,i*250+110),a,fill='black',font=F)
        for j,n in enumerate(HN):
            c=comp(a,n).crop((0,0,1000,830)).resize((300,249)).convert('RGB'); S.paste(c,(90+j*300,i*250))
    S.save(f'review/place_{part}.jpg',quality=85)
print('ok')
