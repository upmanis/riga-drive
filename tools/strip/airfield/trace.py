# Step 8: painted lines, as thin lines. See ../trace-airfield.py.
import numpy as np,sys,json
from skimage.filters import apply_hysteresis_threshold,sato
from skimage.morphology import skeletonize,remove_small_objects
from scipy.ndimage import label
from PIL import Image,ImageDraw
from shapely.geometry import Polygon,LineString,box
import shapely
from outline import ring
def run(name,lo,hi,minpx):
  Y=np.load(name+'.npy',mmap_mode='r');H,W=Y.shape;P=[]
  R=shapely.prepared.prep(ring().buffer(2))
  im=Image.new('L',(W,H));ImageDraw.Draw(im).polygon([((p[0]+9200)*4,(p[1]-1740)*4) for p in ring().buffer(2).exterior.coords],fill=1);M=np.array(im)>0
  k=np.load('k.npy');
  pav=np.kron((k<2).astype('u1'),np.ones((4,4),'u1'))>0
  from scipy.ndimage import binary_dilation
  S=np.zeros((H,W),bool)
  for a in range(0,H,1500):
    p=max(0,a-60);q=min(H,a+1560);f=np.array(Y[p:q]).astype('f4')
    r=sato(f,sigmas=[1.0,1.6],black_ridges=False)
    b=apply_hysteresis_threshold(r,lo,hi)&M[p:q]&binary_dilation(pav[p:q],iterations=6)
    S[a:a+1500]=b[a-p:a-p+min(1500,H-a)]
  S=remove_small_objects(S,max_size=minpx,connectivity=2);S=skeletonize(S)
  # walk the skeleton
  pts=set(zip(*[v.tolist() for v in np.nonzero(S)]))
  D=[(-1,0),(0,-1),(0,1),(1,0),(-1,-1),(-1,1),(1,-1),(1,1)]
  def nb(p):
    n=[(p[0]+d[0],p[1]+d[1]) for d in D];n=[q for q in n if q in pts]
    s=set(n);return [q for q in n if abs(q[0]-p[0])+abs(q[1]-p[1])==1 or not((p[0],q[1]) in s or (q[0],p[1]) in s)]
  N={p:nb(p) for p in pts};node={p for p in pts if len(N[p])!=2};seen=set();L=[]
  def walk(p,q):
    l=[p,q];seen.add((p,q))
    while q not in node and q!=l[0]:
      n=[r for r in N[q] if r!=l[-2]]
      if not n:break
      q=n[0];l.append(q)
    seen.add((l[-1],l[-2]));return l
  for p in sorted(node):
    for q in N[p]:
      if (p,q) not in seen:L.append(walk(p,q))
  done={p for l in L for p in l}
  for p in sorted(pts-done):
    if p in done or not N[p]:continue
    l=walk(p,N[p][0]);done.update(l);L.append(l)
  out=[[(x/4+.125-9200,z/4+.125+1740) for z,x in l] for l in L if len(l)>1]
  print(name,len(out),sum(LineString(l).length for l in out))
  json.dump(out,open(name+'_raw.json','w'))
if __name__=='__main__':run(sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]))
