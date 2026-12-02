import base64,json
AN=['orange','tabby','black','tux','calico','puma','tiger','serval','leopard']
N=['body','tail','paws','belly','head_side','head_front_tilt','head_side_squint','head_side_angry','head_bite_back']
u=lambda p:'data:image/webp;base64,'+base64.b64encode(open(p,'rb').read()).decode()
A={'common':{'hand':u('/home/claude/v2/assets/common/hand.webp')}}
for a in AN: A[a]={n:u(f'out/{a}/{n}.webp') for n in N}
C=json.load(open('cfg.json'))
h=open('template.html').read().replace('__ASSETS__',json.dumps(A)).replace('__CFG__',json.dumps(C))
open('index.html','w').write(h); print(round(len(h)/1048576,2),'MB')
