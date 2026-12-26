# Step 6: asphalt, concrete or grass, learned from places where it is plain to see. See ../trace-airfield.py.
import numpy as np,shapely
from PIL import Image,ImageDraw
from scipy.ndimage import median_filter,gaussian_filter,label,binary_opening,binary_closing,generic_filter
from common import *
from outline import ring
d=np.load('cls_in.npz');c=d['c'];I=d['I'];H,W=I.shape
I=np.where(I==0,gaussian_filter(I,2),I)
f=np.stack([gaussian_filter(c.mean(-1),.8),gaussian_filter(c[...,2]-c[...,0],1.2),gaussian_filter(c[...,1]*2-c[...,2]-c[...,0],1.2),gaussian_filter(I,1)],-1)
A=lambda *r:np.concatenate([f[int(z0-1740):int(z1-1740),int(x0+9200):int(x1+9200)].reshape(-1,4) for x0,z0,x1,z1 in r])
tr=[('asph',[(-8590,2400,-8570,2700),(-8640,3000,-8620,3150),(-8690,3600,-8670,3760),(-8740,4150,-8725,4280),(-8765,4500,-8745,4720),(-8790,4850,-8775,4960),(-8370,2600,-8360,2780),(-8435,3200,-8425,3320),(-8540,4400,-8520,4550),(-8560,4650,-8540,4850),(-8200,2445,-8130,2480),(-8320,1960,-8310,2060),(-8420,1840,-8390,1845),(-8360,2200,-8345,2300),(-8700,4980,-8650,4985),(-8950,4550,-8947,4570)]),
('conc',[(-8330,2530,-8160,2850),(-8330,3000,-8200,3080),(-8360,3370,-8240,3500),(-8400,3600,-8270,3830),(-8340,3900,-8300,4100),(-7940,2220,-7860,2480),(-8905,3520,-8880,4000),(-8918,2700,-8912,2900),(-8700,1790,-8600,1820),(-8450,4120,-8420,4160),(-8650,4310,-8620,4318),(-8900,4338,-8800,4342)]),
('grass',[(-8480,1900,-8380,2360),(-8550,2520,-8430,2800),(-8580,3250,-8480,3650),(-8640,3900,-8520,4150),(-8850,2500,-8680,3300),(-8850,3500,-8720,3700),(-8860,3950,-8780,4250),(-8700,4400,-8580,4750),(-8900,4400,-8840,5000),(-8600,5080,-8560,5110),(-8800,5080,-8700,5200),(-8700,1900,-8620,2200),(-8240,2350,-8170,2420),(-8500,4300,-8470,4310),(-8480,4500,-8465,4560),(-8730,2100,-8725,2250)])]
sc=[]
for n,r in tr:
  X=A(*r);m=np.median(X,0);k=np.abs(X-m)/ (1.48*np.median(np.abs(X-m),0)+1);X=X[(k<4).all(1)];m=X.mean(0);S=np.cov(X.T)+np.diag([9,2,2,16]);iS=np.linalg.inv(S);q=f-m
  sc.append(-.5*np.einsum('...i,ij,...j',q,iS,q)-.5*np.log(np.linalg.det(S)));print(n,m.round(),np.sqrt(np.diag(S)).round(1))
sc=np.stack([gaussian_filter(np.maximum(s,-30),1.2) for s in sc],-1)
im=Image.new('L',(W,H));D=ImageDraw.Draw(im);D.polygon([(p[0]+9200,p[1]-1740) for p in ring().exterior.coords],fill=1);R=np.array(im)>0
k=sc.argmax(-1);k=median_filter(k,5);k[~R]=3
np.save('k.npy',k.astype('u1'))
col=np.array([[70,75,90],[215,215,210],[90,130,60],[0,0,0]],'u1');Image.fromarray(col[k]).resize((710,1795)).save('k.png')
