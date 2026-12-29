import numpy as np
from PIL import Image,ImageDraw,ImageFilter
rng=np.random.default_rng(3);T=str(__import__('pathlib').Path(__file__).resolve().parents[3]/'archive/draft18-three/tex')+'/' if '__file__' in globals() and __file__.endswith('tex.py') else ''
def tile_noise(n,cells,seed,oct=5):
    r=np.random.default_rng(seed);out=np.zeros((n,n));a=1;tot=0
    for o in range(oct):
        c=cells*2**o
        if c>n: break
        g=r.random((c,c));g=np.pad(g,((0,1),(0,1)),mode='wrap');u=np.linspace(0,c,n,endpoint=False);i=u.astype(int);f=u-i;f=f*f*(3-2*f)
        a0=g[np.ix_(i,i)]*(1-f)[None]+g[np.ix_(i,i+1)]*f[None];a1=g[np.ix_(i+1,i)]*(1-f)[None]+g[np.ix_(i+1,i+1)]*f[None]
        out+=a*(a0*(1-f)[:,None]+a1*f[:,None]);tot+=a;a*=.55
    return out/tot
def normal(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s;n=np.stack([-dx,dy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return Image.fromarray(((n*.5+.5)*255).astype('uint8'))
N=1024;SS=2;M=N*SS
im=Image.new('RGB',(M,M),(38,44,20));ht=Image.new('L',(M,M),20);d=ImageDraw.Draw(im);dh=ImageDraw.Draw(ht)
patch=tile_noise(256,4,5)
K=62000
for k in range(K):
    x,y=rng.random(2)*M;l=rng.uniform(26,74);a=rng.random()*6.283;c=rng.normal(0,.35);z=k/K
    p=patch[int(y/M*256),int(x/M*256)]
    g=.32+.68*z;v=rng.random()
    if v<.07: col=np.array([150,138,84])          # dry straw
    elif v<.14: col=np.array([92,104,40])
    else: col=np.array([72+36*p+rng.normal(0,9),108+28*p+rng.normal(0,11),34+rng.normal(0,7)])
    col=tuple(int(max(0,min(255,q*g*1.08))) for q in col)
    pts=[(x,y),(x+np.cos(a)*l*.55,y+np.sin(a)*l*.55),(x+np.cos(a+c)*l,y+np.sin(a+c)*l)];w=int(rng.integers(3,7))
    for ox in (-M,0,M):
        for oy in (-M,0,M):
            q=[(X+ox,Y+oy) for X,Y in pts]
            if max(t[0] for t in q)<-5 or min(t[0] for t in q)>M+5 or max(t[1] for t in q)<-5 or min(t[1] for t in q)>M+5: continue
            d.line(q,fill=col,width=w);dh.line(q,fill=int(40+215*z),width=w)
im=im.resize((N,N),Image.LANCZOS);im.save(T+'grass.jpg',quality=84)
normal(np.asarray(ht.resize((N,N),Image.LANCZOS)).astype(float)/255,1.6).resize((512,512),Image.LANCZOS).save(T+'grass_n.jpg',quality=84)
# gravel: thousands of small stones
def stones(n,count,rmin,rmax,base,cols,seed):
    r=np.random.default_rng(seed);im=Image.new('RGB',(n*2,n*2),base);d=ImageDraw.Draw(im);h=Image.new('L',(n*2,n*2),20);dh=ImageDraw.Draw(h);m=n*2
    for k in range(count):
        x,y=r.random(2)*m;s=r.uniform(rmin,rmax)*2;c=np.array(cols[r.integers(len(cols))])*r.uniform(.72,1.14);a=r.random(7)*.45+.75;t=np.linspace(0,6.283,7,endpoint=False)+r.random()
        for ox in(-m,0,m):
            for oy in(-m,0,m):
                if not(-s<x+ox<m+s and -s<y+oy<m+s):continue
                P=[(x+ox+np.cos(q)*s*b,y+oy+np.sin(q)*s*b) for q,b in zip(t,a)]
                d.polygon([(X+s*.18,Y+s*.22) for X,Y in P],fill=tuple(int(v*.42) for v in base));d.polygon(P,fill=tuple(int(min(255,v)) for v in c));dh.polygon(P,fill=int(110+140*k/count))
    return im.resize((n,n),Image.LANCZOS),np.asarray(h.resize((n,n),Image.LANCZOS).filter(ImageFilter.GaussianBlur(.7))).astype(float)/255
g,h=stones(512,9000,2,6,(128,112,86),[(176,160,130),(150,134,106),(196,184,158),(122,108,88),(164,146,112)],1);g.save(T+'gravel.jpg',quality=82)
a,h=stones(512,15000,1.2,3.4,(70,70,70),[(98,97,95),(82,82,82),(112,111,108),(66,66,68),(126,124,120)],2);a.save(T+'asphalt.jpg',quality=80)
# leaf litter / bare soil under trees
r=np.random.default_rng(8);im=Image.new('RGB',(1024,1024),(52,41,28));d=ImageDraw.Draw(im)
for k in range(15000):
    x,y=r.random(2)*1024;s=r.uniform(5,15);t=r.random()*6.283;c=np.array([(104,76,44),(82,60,36),(126,98,58),(66,52,34),(74,84,40),(58,72,32)][r.integers(6)])*r.uniform(.6,1.1)*(.5+.5*k/15000)
    for ox in(-1024,0,1024):
        for oy in(-1024,0,1024):
            if not(-16<x+ox<1040 and -16<y+oy<1040):continue
            P=[(x+ox+np.cos(t)*s,y+oy+np.sin(t)*s),(x+ox+np.cos(t+1.5)*s*.42,y+oy+np.sin(t+1.5)*s*.42),(x+ox-np.cos(t)*s,y+oy-np.sin(t)*s),(x+ox+np.cos(t-1.5)*s*.42,y+oy+np.sin(t-1.5)*s*.42)]
            d.polygon(P,fill=tuple(int(v) for v in c))
im.resize((512,512),Image.LANCZOS).save(T+'litter.jpg',quality=80)
# water ripples: band-limited waves that tile
n=512;u=np.linspace(0,2*np.pi,n,endpoint=False);X,Y=np.meshgrid(u,u);h=np.zeros((n,n));r=np.random.default_rng(4)
for k in range(90):
    a,b=r.integers(-26,27,2);q=np.hypot(a,b)
    if q<3: continue
    h+=np.sin(a*X+b*Y+r.random()*6.28)/q**1.05
normal(h/h.std(),1.5).save(T+'water_n.jpg',quality=88)
