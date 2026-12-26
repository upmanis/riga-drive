# Step 2: how strongly the ground throws the laser back, half a metre at a time. See ../trace-airfield.py.
import numpy as np,laspy,glob,math,os
from pyproj import Transformer
KX=111320*math.cos(math.radians(56.9515));KZ=111132
T=Transformer.from_crs(3059,4326,always_xy=True)
x0,z0,x1,z1,r=-9200,1700,-7760,5400,2 # cells per m
W=int((x1-x0)*r);H=int((z1-z0)*r)
S=np.zeros(W*H);C=np.zeros(W*H);HS=np.zeros(W*H)
for f in sorted(glob.glob(os.environ['LIDAR']+'/*.las')):
  with laspy.open(f) as g:
    h=g.header;lon,lat=T.transform([h.mins[0],h.maxs[0]],[h.mins[1],h.maxs[1]])
    X=[(a-24.1133)*KX for a in lon];Z=[-(a-56.9515)*KZ for a in lat]
    if max(X)<x0 or min(X)>x1 or max(Z)<z0 or min(Z)>z1:continue
    for p in g.chunk_iterator(3_000_000):
      m=np.asarray(p.classification)==2
      e=np.asarray(p.x)[m];n=np.asarray(p.y)[m]
      if not len(e):continue
      lon,lat=T.transform(e,n);x=(lon-24.1133)*KX;z=-(lat-56.9515)*KZ
      k=(x>x0)&(x<x1)&(z>z0)&(z<z1)
      q=((z[k]-z0)*r).astype(int)*W+((x[k]-x0)*r).astype(int)
      np.add.at(C,q,1);np.add.at(S,q,np.asarray(p.intensity)[m][k].astype(float));np.add.at(HS,q,np.asarray(p.z)[m][k])
  print(f,flush=True)
np.savez_compressed('int.npz',S=S.reshape(H,W).astype('f4'),C=C.reshape(H,W).astype('f4'),H=HS.reshape(H,W).astype('f4'))
c=C>0;v=S[c]/C[c];print(np.percentile(v,[1,5,25,50,75,95,99]),c.mean(),C.sum())
