# Step 3: how much yellower and redder a point is than what surrounds it. See ../trace-airfield.py.
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter,gaussian_filter
o=np.load('o.npy',mmap_mode='r');H,W,_=o.shape
Y=np.lib.format.open_memmap('yel.npy','w+',np.int8,(H,W));Rr=np.lib.format.open_memmap('red.npy','w+',np.int8,(H,W))
for a in range(0,H,1000):
  p=max(0,a-40);q=min(H,a+1040)
  c=np.array(o[p:q]).astype('f4');r,g,b=c[...,0],c[...,1],c[...,2]
  y=(np.minimum(r,g)-b);y=y-uniform_filter(y,25);d=(r-(g+b)/2);d=d-uniform_filter(d,25)
  Y[a:a+1000]=np.clip(y,-60,120)[a-p:a-p+min(1000,H-a)];Rr[a:a+1000]=np.clip(d,-60,120)[a-p:a-p+min(1000,H-a)]
