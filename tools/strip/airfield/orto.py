# Step 1: the orthophoto, resampled to four points per metre of the map. See ../trace-airfield.py.
import numpy as np,math
from PIL import Image
from pyproj import Transformer
Image.MAX_IMAGE_PIXELS=None
T=Transformer.from_crs(4326,3059,always_xy=True)
KX=111320*math.cos(math.radians(56.9515));KZ=111132
x0,z0,x1,z1,r=-9200,1740,-7780,5330,4
W=(x1-x0)*r;H=(z1-z0)*r
out=np.lib.format.open_memmap('o.npy','w+',np.uint8,(H,W,3))
for s in ['25_2','25_4','35_2']:
  t=[float(l) for l in open(f'orto/4222-{s}.tfw')]
  im=np.asarray(Image.open(f'orto/4222-{s}.tif'));print(s,im.shape,t)
  for a in range(0,H,200):
    zz,xx=np.mgrid[a:min(H,a+200),0:W]
    E,N=T.transform(24.1133+(x0+(xx+.5)/r)/KX,56.9515-(z0+(zz+.5)/r)/KZ)
    u=((E-t[4])/t[0]+.5).astype(int);v=((N-t[5])/t[3]+.5).astype(int)
    ok=(u>=0)&(v>=0)&(u<im.shape[1])&(v<im.shape[0])
    o=out[a:a+200];o[ok]=im[v[ok],u[ok],:3]
  del im
