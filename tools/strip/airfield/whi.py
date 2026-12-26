# Step 4: how much whiter a point is than what surrounds it. See ../trace-airfield.py.
import numpy as np
from scipy.ndimage import uniform_filter
o=np.load('o.npy',mmap_mode='r');H,W,_=o.shape
Y=np.lib.format.open_memmap('whi.npy','w+',np.int8,(H,W))
for a in range(0,H,1000):
  p=max(0,a-40);q=min(H,a+1040);c=np.array(o[p:q]).astype('f4');g=c.min(-1);d=g-uniform_filter(g,15)
  Y[a:a+1000]=np.clip(d,-60,120)[a-p:a-p+min(1000,H-a)]
