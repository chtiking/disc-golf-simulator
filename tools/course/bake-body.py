"""Hand gripping a disc, sleeve, and a pair of trail shoes, modelled as signed distance fields and meshed once."""
import numpy as np, json, base64, zlib
from skimage.measure import marching_cubes
def cap(P,a,b,r0,r1=None):
    a=np.array(a,float);b=np.array(b,float);r1=r0 if r1 is None else r1;d=b-a;t=np.clip(((P-a)@d)/(d@d),0,1);return np.linalg.norm(P-a-t[...,None]*d,axis=-1)-(r0+(r1-r0)*t)
def ell(P,c,r): q=(P-np.array(c))/np.array(r);k=np.linalg.norm(q,axis=-1);return (k-1)*min(r)
def box(P,c,h,r): q=np.abs(P-np.array(c))-np.array(h)+r;return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
def grid(lo,hi,s): ax=[np.arange(l,h,s) for l,h in zip(lo,hi)];return np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(float)
def mesh(f,lo,hi,s,col,mat):
    P=grid(lo,hi,s);D=f(P);v,t,n,_=marching_cubes(D,0,spacing=(s,)*3);v=v+np.array(lo);t=t[:,::-1];c=col(v,n);return v,-n if ((v-v.mean(0))*n).sum()<0 else n,c,np.full(len(v),mat),t
# Disc frame: centre at origin, flight plate up (+y). The arm comes in from +z.
def hand(P):
    d=box(P,(0,-.004,.137),(.041,.0135,.046),.013);d=smin(d,ell(P,(-.018,-.002,.15),(.028,.017,.034)),.012);d=smin(d,cap(P,(0,-.004,.168),(.004,-.012,.225),.0265,.0275),.022)
    for i,(x,l) in enumerate(((-.031,.93),(-.0105,1.04),(.0105,1.0),(.0305,.86))):
        k=(x,-.005,.103);m=(x*.93,-.0195,.103-.030*l);e=(x*.88,-.0215,.103-.049*l);tip=(x*.86,-.0085,.103-.052*l);f=cap(P,k,m,.0098,.0088);f=smin(f,cap(P,m,e,.0088,.0082),.004);f=smin(f,cap(P,e,tip,.0082,.0072),.004);d=smin(d,f,.0075);d=smin(d,ell(P,(x,.0055,.112),(.0085,.0065,.0095)),.006)
    t=cap(P,(-.034,.002,.143),(-.026,.0165,.112),.0128,.0112);t=smin(t,cap(P,(-.026,.0165,.112),(-.013,.0285,.083),.0108,.0092),.006);t=smin(t,ell(P,(-.0115,.0292,.079),(.0088,.0062,.0125)),.004);d=smin(d,t,.009)
    crease=.0006*np.sin(P[...,2]*620+P[...,0]*90)*np.exp(-((P[...,1]-.012)/.01)**2);return d+crease
def hc(v,n):
    b=np.array([196,142,116.]);r=np.clip((np.abs(v[:,2]-.104)<.012).astype(float)*.35+(v[:,2]<.066)*.5+(v[:,1]<-.012)*.2,0,1)[:,None];c=b*(1-r)+np.array([206,122,104.])*r;c*=(1-.10*np.clip(np.sin(v[:,0]*310+v[:,2]*77),0,1)*np.clip(v[:,1]*60,0,1))[:,None];nail=(np.linalg.norm((v-np.array([-.0108,.0345,.0765]))/np.array([.0062,.0045,.0085]),axis=1)<1);c[nail]=[226,176,160];return c
def sleeve(P):
    ax=cap(P,(.004,-.014,.232),(.028,-.075,.62),.036,.062);w=.0026*np.sin(P[...,2]*118+np.sin(P[...,0]*40)*1.6)+.0016*np.sin(P[...,2]*260+P[...,1]*80);d=ax+w;cuff=cap(P,(.004,-.013,.214),(.006,-.016,.238),.0345);d=smin(d,cuff,.004);return np.maximum(d,-(cap(P,(.002,-.010,.19),(.012,-.03,.31),.0285)))
def shoe(P):
    x,y,z=P[...,0],P[...,1],P[...,2];w=.041+.010*np.clip(-z/.1,-1,1)-.006*np.exp(-((z-.02)/.04)**2);sole=np.maximum(np.sqrt((x/w)**2+(np.clip(np.abs(z+.0)-.095,0,None)/.047)**2)-1,0)*.04+np.where((np.abs(x)<w)&(np.abs(z)<.095),-.01,0)
    e=np.maximum((np.sqrt((x/w)**2+(np.maximum(np.abs(z)-.092,0)/.048)**2)-1)*.035,np.abs(y-.015)-.015)-.003;lug=.0025*np.sign(np.sin(z*210))*(y<.007);e=e+lug
    up=smin(ell(P,(0,.030,-.080),(.043,.036,.062)),ell(P,(0,.040,-.005),(.037,.045,.075)),.03);up=smin(up,ell(P,(0,.046,.082),(.036,.056,.050)),.03);up=smin(up,cap(P,(0,.06,.062),(0,.098,.070),.037,.039),.02);up=np.maximum(up,-cap(P,(0,.085,.066),(0,.2,.076),.030));up=np.maximum(up,-(y-.012))
    d=smin(e,up,.006)
    for k in range(5):
        zz=-.052+k*.0185;yy=.0725+k*.0062;d=smin(d,cap(P,(-.020,yy-.006,zz),(.020,yy-.004,zz+.006),.0026),.0018);d=smin(d,cap(P,(.020,yy-.006,zz),(-.020,yy-.004,zz+.006),.0024),.0018)
    d=smin(d,cap(P,(-.004,.103,.035),(-.03,.092,.012),.0024),.002);d=smin(d,cap(P,(.004,.103,.035),(.03,.092,.014),.0024),.002);return d
def sc(v,n):
    c=np.tile(np.array([58,63,66.]),(len(v),1));c[v[:,1]<.031]=[34,34,35];c[(v[:,1]<.031)&(v[:,1]>.022)]=[176,172,160];toe=(v[:,2]<-.098)&(v[:,1]>.031);c[toe]=[40,42,44];lace=(np.abs(v[:,0])<.024)&(v[:,2]>-.058)&(v[:,2]<.045)&(v[:,1]>.071)&(np.abs(n[:,1])>.2);c[lace]=[112,108,98]
    s=(np.abs(np.abs(v[:,0])-.036)<.008)&(np.abs(v[:,2]+.01-(v[:,1]-.03)*.8)<.012)&(v[:,1]>.03)&(v[:,1]<.07);c[s]=[188,92,38];mud=np.clip((.034-v[:,1])/.03,0,1)*(.4+.6*(np.sin(v[:,2]*190+v[:,0]*240)>.1));c=c*(1-mud[:,None]*.55)+np.array([74,56,38])*mud[:,None]*.55;return c
def leg(P): x,y,z=P[...,0],P[...,1],P[...,2];w=(.004*np.sin(y*64+np.sin(x*36)*1.4)+.002*np.sin(y*150+z*40))*np.exp(-np.maximum(y-.2,0)*4);return smin(cap(P,(0,.098,.070),(0,.50,.050),.050,.066),cap(P,(0,.50,.050),(0,.93,.085),.068,.088),.03)+w
cl=lambda c:(lambda v,n:np.tile(np.array(c,float),(len(v),1)))
parts={'hand':[mesh(hand,(-.062,-.05,.03),(.062,.05,.245),.0024,hc,4),mesh(sleeve,(-.075,-.16,.19),(.115,.06,.64),.0062,cl([31,45,58]),5)],'shoe':[mesh(shoe,(-.064,-.006,-.152),(.064,.125,.142),.0033,sc,5),mesh(leg,(-.11,.075,-.06),(.11,1.03,.2),.011,cl([58,64,74]),5)]}
out={'idx':[],'meta':{}};raw=b''
def put(n,a,t):
    global raw
    b=a.tobytes();out['idx'].append([n,t,len(raw),a.size]);raw+=b+b'\0'*((4-len(b)%4)%4)
for k,ms in parts.items():
    o=0;V=[];I=[]
    for v,n,c,m,t in ms: V.append(np.hstack([v,n,c,m[:,None]]));I.append(t+o);o+=len(v)
    V=np.vstack(V);I=np.vstack(I);print(k,len(V),len(I),V[:,:3].min(0).round(3),V[:,:3].max(0).round(3));put(k+'p',V[:,:3].astype('<f4').ravel(),'Float32Array');put(k+'n',np.clip(np.round(V[:,3:6]*127),-127,127).astype('i1').ravel(),'Int8Array');put(k+'c',np.hstack([np.clip(V[:,6:9],0,255),V[:,9:10]]).astype('u1').ravel(),'Uint8Array');put(k+'i',I.astype('<u4').ravel(),'Uint32Array')
z=zlib.compressobj(9,zlib.DEFLATED,-15);d=z.compress(raw)+z.flush();out['data']=base64.b64encode(d).decode();json.dump(out,open(str(__import__('pathlib').Path(__file__).parents[2]/'site/course/data/body.json'),'w'));print(len(raw),len(out['data']))
