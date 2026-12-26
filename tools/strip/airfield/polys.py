# Step 7: outlines of these surfaces. See ../trace-airfield.py.
import json,numpy as np,shapely
from PIL import Image,ImageDraw
from shapely.geometry import Polygon,LineString,box,MultiPolygon
from shapely.ops import unary_union
from skimage.measure import find_contours
from scipy.ndimage import gaussian_filter
from common import *
from outline import ring
k=np.load('k.npy')
RA,RB=np.array((-8512.14,1825.02)),np.array((-8799,5007));u=(RB-RA)/np.linalg.norm(RB-RA)
def parts(g):return [p for p in shapely.get_parts(g) if p.geom_type=='Polygon']
def poly(m,s=.8):
  a=np.pad(gaussian_filter(m.astype('f4'),s),1);R=[Polygon([(x-1+.5-9200,y-1+.5+1740) for y,x in c]).buffer(0) for c in find_contours(a,.5) if len(c)>8]
  R.sort(key=lambda p:-p.area);g=Polygon()
  for r in R:g=g.symmetric_difference(r)
  return g
def tidy(g,small,hole,simp=.45):
  out=[]
  for p in parts(g):
    if p.area<small:continue
    out.append(Polygon(p.exterior,[h for h in p.interiors if Polygon(h).area>hole]))
  return unary_union(out).simplify(simp)
R=ring()
service=Polygon([(-8000,3440),(-8180,3440),(-8184,3500),(-8172,3590),(-8172,3722),(-8180,3725),(-8180,3790),(-8240,3796),(-8250,3850),(-8203,3856),(-8203,3895),(-8213,3988),(-8276,3988),(-8280,4046),(-8252,4050),(-8262,4226),(-8268,4240),(-8000,4300)])
dirt=Polygon([(-7980,2600),(-8060,2604),(-8122,2640),(-8128,2700),(-8142,2750),(-8142,2800),(-8135,2815),(-8135,2905),(-8112,2950),(-7980,2990)])
zone=unary_union([p for p in parts(R.difference(service).difference(dirt).intersection(box(-9176,1732,-7384,5316))) if p.area>5000])
pav=tidy(poly(k<2),60,120)
# the map is newer than the photograph: aprons, runway and helipads of the map belong to the pavement
ap=[];con=[]
for i,w in W.items():
  t=w.get('tags')or{};l=[N[n] for n in w['nodes'] if n in N]
  if t.get('aeroway') in('apron','helipad') and len(l)>3:
    p=Polygon(l).buffer(0);ap.append(p)
    if not p.intersects(zone):continue
    c=k[int(p.centroid.y-1740)] if 1740<p.centroid.y<5330 else None
    # share seen as grass
    q=p.intersection(zone);im=Image.new('L',(1420,3590));D=ImageDraw.Draw(im)
    for s in parts(q):D.polygon([(x+9200,y-1740) for x,y in s.exterior.coords],fill=1)
    m=np.array(im)>0;sh=(k[m]==2).mean() if m.any() else 0
    print(i,t.get('aeroway'),t.get('ref'),t.get('surface'),[round(v) for v in p.centroid.coords[0]],'grass',round(sh,2),round(p.area))
    if t.get('surface')=='concrete' or sh>.3 and t['aeroway']=='apron' and p.area>3000:con.append(q)
run=LineString([RA-u*52,RB+u*52]).buffer(30,cap_style=2)
runC=LineString([RA,RB]).buffer(26,cap_style=2)
pav=unary_union([pav,LineString([RA,RB]).buffer(26,cap_style=2)]+[a.intersection(zone) for a in ap])
conc=tidy(poly(k==1,1.2).difference(run),150,60,.6)
# old concrete seen as asphalt in patches is one surface west of the runway
west=LineString([RA,RB]).parallel_offset(300,'right')
conc=unary_union([conc]+con)
conc=unary_union([p for p in parts(conc) if p.area>300])
pav=tidy(unary_union([pav,conc]).intersection(zone).buffer(.6).buffer(-.6),500,150,.35)
pav=unary_union([pav]+[a.intersection(zone) for a in ap])
conc=tidy(conc.buffer(2.5).buffer(-2.5).intersection(pav),250,160,.5).difference(run)
def J(g):return [[[[round(a,2),round(b,2)] for a,b in r.coords[:-1]] for r in [p.exterior,*p.interiors]] for p in parts(g)]
if __name__=='__main__':
  json.dump(dict(zone=J(zone),paved=J(pav),concrete=J(conc)),open('polys.json','w'))
  print({n:(len(J(g)),sum(len(r) for p in J(g) for r in p),round(g.area)) for n,g in dict(zone=zone,pav=pav,conc=conc).items()})
  im,D,P=base(-9200,1740,-7780,5316,.55);ov=Image.new('RGB',im.size,(0,0,0));E=ImageDraw.Draw(ov)
  for g,c in((zone,(80,140,60)),(pav,(60,60,90)),(conc,(230,230,220))):
    for p in parts(g):
      E.polygon([P(q) for q in p.exterior.coords],fill=c)
      for h in p.interiors:E.polygon([P(q) for q in h.coords],fill=(80,140,60) if g is not conc else (60,60,90))
  ov.save('p.png')
