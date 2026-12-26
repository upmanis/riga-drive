# Step 10: sorts them, and adds lines of the map where the picture shows none. See ../trace-airfield.py.
import json,numpy as np,shapely
from shapely.geometry import LineString,Polygon,Point,box,shape
from shapely.ops import unary_union,linemerge
from shapely import STRtree
from common import *
from clean import conn,B,runway
P=json.load(open('polys.json'));mk=lambda k:unary_union([Polygon(p[0],p[1:]) for p in P[k]])
zone,pav,con=mk('zone'),mk('paved'),mk('concrete')
L=lambda n:[LineString(l) for l in json.load(open(n+'_c.json'))]
def near(l,g):
  if isinstance(g,T):return (l.length-sum(x.length for x in g.minus(l)))/l.length
  return l.intersection(g).length/l.length
class T:
  def __init__(s,gs):s.g=[x for x in gs if not x.is_empty];s.t=STRtree(s.g)
  def minus(s,l):
    i=s.t.query(l,predicate='intersects')
    return [x for x in shapely.get_parts(l.difference(unary_union([s.g[j] for j in i])) if len(i) else l) if x.length>0]
  def __or__(s,o):return T(s.g+o.g)
def cells(g,pad=0):
  g=g.buffer(pad);b=g.bounds;out=[]
  for x in np.arange(b[0],b[2],120):
    for z in np.arange(b[1],b[3],120):
      c=shapely.clip_by_rect(g,x-.01,z-.01,x+120,z+120)
      if not c.is_empty:out.append(c.buffer(0))
  return T(out)
def solid(ls):  # aircraft, cars and lorries: much line in little room
  out=[]
  for g in conn(ls):
    C=[ls[i] for i in g];tot=sum(l.length for l in C);u=unary_union(C);b=u.bounds;d=np.hypot(b[2]-b[0],b[3]-b[1])
    if d<60 and len(C)>3 and tot/len(C)<6 and tot>2.2*d:continue
    out+=C
  return out
# places where aircraft and lorries stood when the picture was taken
STOOD=unary_union([Point(p).buffer(r) for p,r in [((-8276,2551),14),((-8162,2560),13),((-8168,2605),22),((-8283,2682),18),((-8282,2726),17),((-8288,2768),17),((-8180,2735),22),((-8308,3003),24),((-8297,3027),9),((-8208,3290),27),((-8190,3610),18),((-8187,3650),18),((-8355,4015),17),((-8358,4059),14),((-8365,4104),13),((-8286,4190),14),((-8181,2870),14),((-8299,2615),9),((-8307,2690),9),((-8309,2745),9),((-8180,2805),0.1)]]+[box(-8235,3960,-8120,4300),box(-8240,3780,-8120,3860),box(-8125,2440,-8030,2990),box(-8145,2500,-8060,2640)])
PAV=cells(pav,1)
yel=[l for l in solid(L('yel')) if near(l,PAV)>.8]
west=LineString([(-8512.14,1825.02),(-8799,5007)]).buffer(24)
def keep(ls,minl):return [g for l in ls for g in shapely.get_parts(l.difference(STOOD)) if g.length>minl]
yel=keep([l for l in yel if not(l.centroid.x<-8512-(l.centroid.y-1825)*.09-20 and not 3740<l.centroid.y<3860)],1.5)
yb=T([l.buffer(1.1) for l in yel])
aproN=box(-8445,2470,-8130,3870).intersection(zone);apron=cells(aproN)
red=[l for l in solid(L('red')) if near(l,yb)<.4 and near(l,apron)>.9]
red=keep([g for l in red for g in yb.minus(l)],4)
rb=T([l.buffer(1.1) for l in red])
edge=cells(unary_union([con.boundary.buffer(1.6),pav.boundary.buffer(1.6),B.buffer(.1).boundary.buffer(4)]))
ALL=yb|rb|edge
whi=[l for l in solid(L('whi')) if near(l,apron)>.9]
whi=keep([g for l in whi for g in ALL.minus(l)],14)
# stray marks: a white line belongs to something longer than 25 m
whi=[whi[i] for g in conn(whi) if sum(whi[i].length for i in g)>28 for i in g]
allb=T([l.buffer(.9) for l in yel+red+whi]+[b.buffer(1) for b in B.geoms])
ap2=aproN.intersection(pav)
# the middle of the service roads on the aprons, dashed, by the map
mid=[]
for i,w in W.items():
  t=w.get('tags')or{}
  if t.get('highway')=='service' and t.get('service')!='parking_aisle':
    l=pts(i)
    if len(l)<2:continue
    q=LineString(l)
    if not q.intersects(ap2):continue
    for g in [y for x in shapely.get_parts(q.intersection(ap2)) if x.length>0 for y in allb.minus(x)]:
      if g.length>20:mid.append(g)
# taxiway centre lines of the map where the picture shows none
gap=[]
cov=T([l.buffer(2.2) for l in yel]+[runway]+[b.buffer(2) for b in B.geoms])
for i,w in W.items():
  t=w.get('tags')or{}
  if t.get('aeroway')=='taxiway':
    l=pts(i);q=LineString(l) if len(l)>1 else None
    if q is None or not q.intersects(zone):continue
    m=q.interpolate(.5,normalized=True)
    if m.x<-8512-(m.y-1825)*.09-20 and not 3740<m.y<3860:continue
    for g in [y for x in shapely.get_parts(q.intersection(zone)) if x.length>0 for y in cov.minus(x)]:
      if g.length>6:gap.append(g)
R=lambda ls:[[[round(v,2) for v in c] for c in l.simplify(.12).coords] for l in ls]
out=dict(yellow=R(yel),red=R(red),white=R(whi),dashed=R(mid),centre=R(gap))
json.dump(out,open('lines.json','w'))
for n,v in out.items():print(n,len(v),round(sum(LineString(l).length for l in v)))
import sys
for (a,f) in [((-8420,2430,-8100,3400,1.8),'j1.png'),((-8500,3340,-8130,4260,1.8),'j2.png'),((-8560,1780,-8220,2500,1.8),'j3.png'),((-8820,4150,-8420,5060,1.7),'j4.png')]:
  im,D,PP=base(*a)
  for n,c in dict(yellow='#ff0',red='#f00',white='#0ff',dashed='#00f',centre='#f0f').items():
    for l in out[n]:D.line([PP(p) for p in l],fill=c,width=1)
  im.save(f)
