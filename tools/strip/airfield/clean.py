# Step 9: joins them and drops what is no paint. See ../trace-airfield.py.
import json,sys,numpy as np,shapely
from shapely.geometry import LineString,Polygon,Point,box
from shapely.ops import unary_union,linemerge
from shapely import STRtree
from common import *
o=np.load('o.npy',mmap_mode='r');k=np.load('k.npy')
RA,RB=np.array((-8512.14,1825.02)),np.array((-8799,5007));u=(RB-RA)/np.linalg.norm(RB-RA)
runway=LineString([RA-u*60,RB+u*60]).buffer(24.5,cap_style=2)
blds=[]
for w in W.values():
  t=w.get('tags')or{}
  if t.get('building') and t['building']!='no':
    l=[N[n] for n in w['nodes'] if n in N]
    if len(l)>3 and -9200<l[0][0]<-7780 and 1700<l[0][1]<5330:blds.append(Polygon(l).buffer(0))
B=unary_union(blds)
def rgb(l):
  n=max(3,int(l.length*2));p=[l.interpolate(i/n,normalized=True) for i in range(n+1)]
  return np.array([o[int((q.y-1740)*4),int((q.x+9200)*4)] for q in p]).astype(float)
def conn(L):
  par=list(range(len(L)))
  def f(i):
    while par[i]!=i:par[i]=par[par[i]];i=par[i]
    return i
  tr=STRtree(L);a,b=tr.query(L,predicate='dwithin',distance=.6)
  for i,j in zip(a,b):par[f(i)]=f(j)
  g={}
  for i in range(len(L)):g.setdefault(f(i),[]).append(i)
  return list(g.values())
def ends(l):return Point(l.coords[0]),Point(l.coords[-1])
def clean(name,bpad,minl,rw=True,spur=1.6):
  L=[LineString(l) for l in json.load(open(name+'_raw.json'))]
  for _ in range(3):  # loose ends, then joined again
    deg={}
    for l in L:
      for c in (l.coords[0],l.coords[-1]):deg[c]=deg.get(c,0)+1
    L=[l for l in L if not(l.length<spur and min(deg[l.coords[0]],deg[l.coords[-1]])==1 and max(deg[l.coords[0]],deg[l.coords[-1]])>1)]
    m=linemerge(L);L=list(m.geoms) if hasattr(m,'geoms') else [m]
  cut=B.buffer(bpad);cut=unary_union([cut]+([runway] if rw else []))
  L=[g for l in L for g in shapely.get_parts(shapely.difference(l,cut)) if g.length>.8]
  out=[]
  for g in conn(L):
    C=[L[i] for i in g];tot=sum(l.length for l in C);b=unary_union(C).bounds;diag=np.hypot(b[2]-b[0],b[3]-b[1])
    if diag<minl:continue
    if tot/ max(1,len(C))<2.2 and len(C)>5:continue
    out+=C
  # straight-ish only: scribbles of aircraft and cars go
  R=[]
  for l in out:
    s=l.simplify(.3);n=len(s.coords)
    if l.length<9 and Point(s.coords[0]).distance(Point(s.coords[-1]))<.75*l.length:continue
    if n>3 and l.length/n<1.8:continue
    R.append(s)
  return R
if __name__=='__main__':
  for a in sys.argv[1:]:
    n,p,m=a.split(':');R=clean(n,float(p),float(m));print(n,len(R),round(sum(l.length for l in R)))
    json.dump([[[round(v,2) for v in c] for c in l.coords] for l in R],open(n+'_c.json','w'))
