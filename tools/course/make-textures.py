# Makes the course textures from the pictures in source/. Needs numpy, pillow and scipy.
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
W=str(ROOT/'tools/course/source')+'/';T=str(ROOT/'site/course/tex')+'/';OLD=str(ROOT/'archive/draft18-three/tex')+'/';rng=np.random.default_rng(12)
exec(open(W+'tex.py').read().split("N=1024;SS=2")[0])
T=str(ROOT/'site/course/tex')+'/'
for i,n in ((5,'oak_bark'),(13,'ash_bark'),(1,'smooth_bark')): Image.open(W+f'tx_{i}.jpeg').convert('RGB').save(T+n+'.jpg',quality=86)
for i,n in ((6,'oak_bark_n'),(14,'ash_bark_n'),(2,'smooth_bark_n')): Image.open(W+f'tx_{i}.jpeg').convert('RGB').save(T+n+'.jpg',quality=88)
import shutil
for n in ('ash_leaf','oak_leaf','birch_leaf'): shutil.copy(OLD+n+'.png',T+(n if n!='birch_leaf' else 'maple_leaf')+'.png')
for n in ('grass','gravel','asphalt'): shutil.copy(OLD+n+'.jpg',T+n+'.jpg')
# single leaves cut from the sprays: find compact blobs after eroding stems
def singles(i,k,smin,smax):
    im=np.asarray(Image.open(W+f'tx_{i}.png').convert('RGBA')).astype(float)/255;a=im[...,3]>.5;e=nd.binary_erosion(a,iterations=3);lab,n=nd.label(e);out=[]
    for s in nd.find_objects(lab):
        h,w=s[0].stop-s[0].start,s[1].stop-s[1].start
        if smin<max(h,w)<smax: out.append((h*w,s,lab[s][h//2,w//2]))
    out.sort(key=lambda q:-q[0]);res=[]
    for _,s,l in out[:k]:
        y0,y1,x0,x1=max(0,s[0].start-6),s[0].stop+6,max(0,s[1].start-6),s[1].stop+6;c=im[y0:y1,x0:x1].copy();m=nd.binary_dilation(lab[y0:y1,x0:x1]==np.bincount(lab[s].ravel())[1:].argmax()+1,iterations=5);c[...,3]*=m[:c.shape[0],:c.shape[1]];res.append(c)
    return res
L=singles(18,10,60,420),singles(16,14,40,300),singles(17,12,60,300);print([len(l) for l in L],[max(c.shape) for l in L for c in l][:30])
# leaf atlas 4x4 of single leaves, grey-normalised so the shader can colour them by season
A=np.zeros((512,512,4));cells=(L[0][:6]+L[2][:6]+L[1][:4]);cells=(cells*3)[:16]
for i,c in enumerate(cells):
    im=Image.fromarray((np.clip(c,0,1)*255).astype('uint8'));im.thumbnail((118,118),Image.LANCZOS);a=np.asarray(im).astype(float)/255;l=a[...,:3]@[.3,.6,.1];l=l/np.maximum(np.mean(l[a[...,3]>.5]) if (a[...,3]>.5).any() else 1,.05)*.5;a=np.dstack([l,l,l,a[...,3]]);y=(i//4)*128+(128-a.shape[0])//2;x=(i%4)*128+(128-a.shape[1])//2;A[y:y+a.shape[0],x:x+a.shape[1]]=a
rgb=A[...,:3].copy();rgb[A[...,3]<.3]=.5;Image.fromarray((np.dstack([np.clip(rgb,0,1),A[...,3]])*255).astype('uint8')).save(T+'leaves.png',optimize=True)
cells=[A[(i//4)*128:(i//4)*128+128,(i%4)*128:(i%4)*128+128] for i in range(16)]
def soil(n,seed,c0,c1,stones):
    a=tile_noise(n,6,seed,7);b=tile_noise(n,28,seed+1,5);h=a*.6+b*.4;h=(h-h.min())/(h.max()-h.min());c=np.array(c0)[None,None]*(1-h[...,None])+np.array(c1)[None,None]*h[...,None];c*=(.82+.36*tile_noise(n,90,seed+2,3))[...,None]
    im=Image.fromarray(np.clip(c,0,255).astype('uint8'));d=ImageDraw.Draw(im);H=Image.fromarray((h*150+30).astype('uint8'));dh=ImageDraw.Draw(H);r=np.random.default_rng(seed)
    for k in range(stones):
        x,y=r.random(2)*n;s=r.uniform(1,5.5)*(1 if r.random()<.93 else 2.2);v=r.uniform(.75,1.25);col=[(118,104,86),(96,88,78),(140,126,104),(78,66,52)][r.integers(4)];t=np.linspace(0,6.283,8,endpoint=False);q=r.random(8)*.4+.7
        for ox in(-n,0,n):
            for oy in(-n,0,n):
                if -9<x+ox<n+9 and -9<y+oy<n+9:
                    P=[(x+ox+np.cos(a_)*s*b_,y+oy+np.sin(a_)*s*b_*.8) for a_,b_ in zip(t,q)];d.polygon([(X+1,Y+1.4) for X,Y in P],fill=tuple(int(z*.45) for z in c0));d.polygon(P,fill=tuple(int(min(255,z*v)) for z in col));dh.polygon(P,fill=int(200+50*r.random()))
    return im,H
def rgba(im,H,name,q=86): im.save(T+name+'.jpg',quality=q);H.filter(ImageFilter.GaussianBlur(.6)).save(T+name+'_h.jpg',quality=86)
im,H=soil(1024,31,(58,44,31),(98,77,54),2600)
# compacted soil keeps crumbs of leaf and twig
def scatter(im,H,count,size,cols,seed,dark=.5,twigs=0):
    n=im.size[0];im=np.asarray(im).astype(float)/255;H=np.asarray(H).astype(float)/255;r=np.random.default_rng(seed)
    def put(p,x,y,hh):
        k=p.shape[0]
        ys=(np.arange(k)+y)%n;xs=(np.arange(p.shape[1])+x)%n;ix=np.ix_(ys,xs);a=p[...,3:4]
        sh=np.roll(a,(2,2),(0,1));im[ix]*=1-sh*.45*(1-a);im[ix]=im[ix]*(1-a)+p[...,:3]*a;H[ix]=H[ix]*(1-a[...,0])+hh*a[...,0]
    for k in range(count):
        z=k/count
        if r.random()<twigs:
            q=Image.new('RGBA',(90,90));ImageDraw.Draw(q).line([(8,45+r.integers(-6,6)),(40,45),(82,45+r.integers(-9,9))],fill=(255,255,255,255),width=int(r.integers(2,5)));p=np.asarray(q.rotate(r.uniform(0,360),Image.BICUBIC)).astype(float)/255;col=np.array([78,62,47])/255*r.uniform(.6,1.2);p=np.dstack([np.ones(p.shape[:2]+(3,))*col,p[...,3]])
        else:
            c=cells[r.integers(16)];s=int(r.uniform(*size));q=Image.fromarray((c*255).astype('uint8')).resize((s,max(6,int(s*r.uniform(.45,1)))),Image.LANCZOS).rotate(r.uniform(0,360),Image.BICUBIC,expand=True);p=np.asarray(q).astype(float)/255;col=np.array(cols[r.integers(len(cols))])/255*r.uniform(.7,1.15)*(dark+(1-dark)*z);p=np.dstack([np.clip(p[...,:3]*2*col,0,1),p[...,3]])
        put(p,r.integers(n),r.integers(n),.35+.6*z)
    return Image.fromarray((np.clip(im,0,1)*255).astype('uint8')),Image.fromarray((np.clip(H,0,1)*255).astype('uint8'))
B=[(112,84,54),(92,67,42),(134,104,68),(76,56,38),(120,88,48),(98,82,62),(148,122,86)]
i2,H2=scatter(im,H,420,(18,44),B,5,.55,.35);rgba(i2,H2,'dirt')
i3,H3=soil(1024,77,(42,32,23),(66,50,35),500);i3,H3=scatter(i3,H3,3600,(38,92),B,6,.32,.09);rgba(i3,H3,'litter',84)
g=Image.open(T+'grass.jpg').convert('L');lo,hi=np.percentile(np.asarray(g),(2,98));Image.fromarray(np.clip((np.asarray(g).astype(float)-lo)/(hi-lo)*255,0,255).astype('uint8')).save(T+'grass_h.jpg',quality=80)
prev=Image.new('RGB',(1536,1024))
for i,f in enumerate(('dirt','litter')): prev.paste(Image.open(T+f+'.jpg').resize((768,768)),(i*768,0))
prev.paste(Image.open(T+'leaves.png').resize((256,256)),(0,768));prev.save(W+'t3.png')
