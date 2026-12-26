# Step 5: the outline of the airfield along its fences, and colour and brightness per square metre. See ../trace-airfield.py.
import numpy as np
from PIL import Image,ImageDraw
from shapely.geometry import Polygon,LineString
from shapely.ops import unary_union
import shapely
from scipy.ndimage import median_filter,uniform_filter,label
from common import *
x0,z0,x1,z1=-9200,1740,-7780,5330
def ring():
  r=lambda i,rev=False:pts(i)[::-1] if rev else pts(i)
  L=r(202805547)+r(1113279607,True)+r(1113279609)[:3]+[(-8020,2321),(-7991,2330),(-7963,2311),(-7933,2310),(-7941,2204),(-7941,2192)]+r(948249539)[1:]+[(-7840,2530),(-7845,2523.3),(-7849,2560),(-7914,2618)]+r(1037151197,True)+r(1037151198,True)+r(1037151196,True)[1:]+r(235634247,True)[1:4]+[(-8092.9,2969)]+r(203363095)[:4][::-1][1:]+[(-8112,3060),(-8118,3150),(-8140,3160),(-8143,3300),(-8139,3384)]+[(-8155.7,3391.3),(-8173.8,3390)]+r(782996534)[1:4][::-1]+r(1493665022,True)+r(782996536,True)[1:]+r(348340539)[1:]+r(348340544)+r(1120502042)+r(1120502041)+r(161050735)[:7]+[(-8969,3152)]+[(-8973,3046),(-8975,3024),(-8962,2928)]+[(-8949,2845)]+[(-8939.8,2780.5)]+r(1120502004)[5:]+r(1120502003)+r(1120502001,True)+r(1120502002)
  return Polygon(L)
if __name__=='__main__':
  g=ring();print(g.is_valid,shapely.is_valid_reason(g),g.area)
  o=np.load('o.npy',mmap_mode='r');H,W=(z1-z0),(x1-x0)
  c=np.zeros((H,W,3),'f4')
  for a in range(0,H,100):c[a:a+100]=np.array(o[a*4:(a+100)*4]).reshape(-1,4,W,4,3).mean((1,3))
  d=np.load('int.npz');S,C=d['S'],d['C']
  S=S[80:80+H*2,:W*2];C=C[80:80+H*2,:W*2]
  I=S.reshape(H,2,W,2).sum((1,3))/np.maximum(C.reshape(H,2,W,2).sum((1,3)),.01)
  np.savez('cls_in.npz',c=c,I=I)
  im=Image.fromarray(c.astype('u1'));D=ImageDraw.Draw(im)
  D.line([(p[0]-x0,p[1]-z0) for p in g.exterior.coords],fill='red',width=3);im.resize((W//2,H//2)).save('ring.png')
  for n,(x,z) in dict(rwy=(-8580,2500),shoulder=(-8612,2500),twyF=(-8345,2700),conc=(-8250,2600),oldconc=(-8300,3950),grass=(-8450,2600),grassW=(-8800,2900),oldW=(-8740,1800),westtw=(-8890,2700),apS=(-8400,4500)).items():
    j,i=int(z-z0),int(x-x0);print(n,c[j-3:j+4,i-3:i+4].mean((0,1)).round(),I[j-3:j+4,i-3:i+4].mean().round())
