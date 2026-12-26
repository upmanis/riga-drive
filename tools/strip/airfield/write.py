# Step 11: panels, holding positions, signs, lights, masts, fences and gates, and data/airfield.json. See ../trace-airfield.py.
import json,numpy as np,shapely,math
from shapely.geometry import LineString,Polygon,Point,box,MultiPoint
from shapely.ops import unary_union,substring
from shapely import STRtree
from scipy.ndimage import label,binary_opening,find_objects
from common import *
P=json.load(open('polys.json'));A=json.load(open('lines.json'));mk=lambda k:unary_union([Polygon(p[0],p[1:]) for p in P[k]])
zone,pav,con=mk('zone'),mk('paved'),mk('concrete')
# the southern apron was being built when the picture was taken: bare earth there is concrete now, as the map has it
new=box(-8403,4125,-8262,4245).intersection(zone);con=con.union(new.buffer(0)).buffer(.02,join_style=2);pav=pav.union(new).buffer(.02,join_style=2);con=con.intersection(pav)
con,pav=con.simplify(.12),pav.simplify(.12)
J2=lambda g:[[[r2(c) for c in r.coords[:-1]] for r in [p.exterior,*p.interiors]] for p in shapely.get_parts(g) if p.geom_type=='Polygon' and p.area>20]
RA,RB=np.array((-8512.14,1825.02)),np.array((-8799,5007));U=(RB-RA)/np.linalg.norm(RB-RA);LEN=np.linalg.norm(RB-RA)
def st(p):q=np.array(p)-RA;return q@U,q[0]*-U[1]+q[1]*U[0]-.6
def gl(s,t):return RA+U*s+np.array((-U[1],U[0]))*(t+.6)
r2=lambda p:[round(float(p[0]),2),round(float(p[1]),2)]
# painted panels
o=np.load('o.npy',mmap_mode='r');H,W_,_=o.shape;yellow=np.zeros((H,W_),bool);red=np.zeros((H,W_),bool)
for a in range(0,H,1000):
  c=np.array(o[a:a+1000]).astype('f4');yellow[a:a+1000]=np.minimum(c[...,0],c[...,1])-c[...,2]>27;red[a:a+1000]=c[...,0]-(c[...,1]+c[...,2])/2>22
panels={}
taxi=pav.buffer(-1).difference(box(-8330,1700,-7000,1800))
for n,m,lo,hi in(('yellow',yellow,5,40),('red',red,22,90)):
  m=binary_opening(m,np.ones((3,3)));lb,k=label(m,np.ones((3,3)));ob=find_objects(lb);out=[]
  for i,sl in enumerate(ob):
    ar=(lb[sl]==i+1).sum()/16
    if ar<lo or ar>hi:continue
    y,x=np.nonzero(lb[sl]==i+1);q=MultiPoint(np.c_[(x+sl[1].start)/4+.125-9200,(y+sl[0].start)/4+.125+1740]).minimum_rotated_rectangle
    if q.geom_type!='Polygon' or not taxi.contains(q.centroid) or ar/q.area<.6 or q.centroid.x>-8240 or any(math.hypot(q.centroid.x-a,q.centroid.y-b)<6 for a,b in((-8309,4184),(-8342,2824))):continue
    e=[LineString(q.exterior.coords[j:j+2]).length for j in(0,1)]
    if max(e)>14 or min(e)<1.6:continue
    if abs(st((q.centroid.x,q.centroid.y))[1])<40 or n=='red' and any(Polygon(p).intersects(q) for p in panels['yellow']):continue
    out.append([r2(p) for p in q.exterior.coords[:-1]])
  panels[n]=out;print('panels',n,len(out),[tuple(map(round,Polygon(p).centroid.coords[0])) for p in out][:60])
pan=unary_union([Polygon(p).buffer(.5) for v in panels.values() for p in v])
# holding positions 101 m from the middle of the runway
holds=[]
for i,w in W.items():
  t=w.get('tags')or{}
  if t.get('aeroway')!='taxiway' or t.get('ref')=='Y':continue
  l=pts(i)
  for a,b in zip(l,l[1:]):
    (s0,t0),(s1,t1)=st(a),st(b)
    for lim in(-101,101):
      if (t0-lim)*(t1-lim)<0 and -20<s0<LEN+20:
        k=(lim-t0)/(t1-t0);p=np.array(a)+(np.array(b)-a)*k
        if lim>0 and not 3700<p[1]<3900:continue
        v=(np.array(b)-a)/np.linalg.norm(np.array(b)-a);v=v if (v[0]*-U[1]+v[1]*U[0])*(-lim)>0 else -v  # points to the runway
        if any(np.hypot(*(np.array(h[0])-p))<25 for h in holds):continue
        n=np.array((-v[1],v[0]));e=[]
        for sg in(1,-1):
          q=LineString([p,p+n*sg*30]);x=q.intersection(pav.buffer(-7));x=[g for g in shapely.get_parts(x) if g.distance(Point(p))<.1];e.append(p+n*sg*min(13.5,max(7.5,x[0].length if x else 9)))
        holds.append([r2(p),r2(e[0]),r2(e[1]),r2(v),t.get('ref')])
print('holds',holds)
hz=unary_union([LineString([h[1],h[2]]).buffer(3,cap_style=2) for h in holds])
def cut(ls,g,m=.6):return [x for l in ls for x in shapely.get_parts(LineString(l).difference(g)) if x.length>m]
# red lines on asphalt look a little yellow too: the picture decides, dot by dot
def hue(l):
  q=[l.interpolate(k,normalized=True) for k in np.linspace(.02,.98,max(5,int(l.length*3)))];c=np.array([np.array(o[int((p.y-1740)*4)-1:int((p.y-1740)*4)+2,int((p.x+9200)*4)-1:int((p.x+9200)*4)+2]).reshape(-1,3).astype('f4') for p in q])
  k=(c[...,0]-c[...,2]).argmax(1);c=c[np.arange(len(c)),k];return np.median(c[:,0]-c[:,1]),np.median(c[:,1]-c[:,2])
keep=[]
for l in A['yellow']:
  h=hue(LineString(l)) if LineString(l).length>4 else (0,9)
  (A['red'] if h[0]>3 and h[0]>h[1]+3 else A['white'] if h[1]<0 else keep).append(l)
print('stays yellow',len(keep),'of',len(A['yellow']));A['yellow']=keep
yel=cut(A['yellow'],unary_union([hz,pan]));cen=cut(A['centre'],unary_union([hz,pan]))
E=[Point(l.coords[j]) for l in yel for j in(0,-1)];tr=STRtree(yel);tick=[];rest=[]
for l in yel:
  a,b=Point(l.coords[0]),Point(l.coords[-1])
  loose=[len(tr.query(q,predicate='dwithin',distance=.5))<2 for q in(a,b)]
  (tick if 4<l.length<9.5 and a.distance(b)>.97*l.length and sum(loose)==1 and not Point(l.centroid).within(box(-8380,2470,-8100,4200)) else rest).append(l)
# short yellow strokes on the asphalt beside the piers are boxes and vehicles, not paint
B=unary_union([Polygon(pts(i)).buffer(0) for i,w in W.items() if (w.get('tags')or{}).get('building') and len(pts(i))>3 and -8420<pts(i)[0][0]<-8100 and 2700<pts(i)[0][1]<4300]).buffer(22)
rest=[l for l in rest if not(l.length<14 and l.centroid.within(B) and not l.centroid.within(con))]
J=lambda ls:[[r2(c) for c in l.simplify(.08).coords] for l in ls]
# fences
fences=[];ids=[];gates=[]
G={}
for e in d:
  t=e.get('tags')or{}
  if e['type']=='node' and t.get('barrier') in('gate','lift_gate','swing_gate'):G[e['id']]=t
zb=zone.buffer(6);OPEN={63293807,10901078405}
for i,w in W.items():
  t=w.get('tags')or{}
  if t.get('barrier')!='fence':continue
  l=pts(i)
  if len(l)<2:continue
  q=LineString(l);x=q.intersection(zb).length
  if (x<25 and x<.9*q.length and i!=348340539) or q.length<12:continue
  ids.append(i);g=q.intersection(box(-9170,1740,-7000,5310));holes=[]
  for n in w['nodes']:
    if n in G:
      p=N[n];drv=[pts(v['id']) for v in W.values() if n in v['nodes'] and (v.get('tags')or{}).get('highway') in('service','track','unclassified','tertiary')]
      if drv:holes.append(Point(p).buffer(4));k=q.project(Point(p));a,b=q.interpolate(max(0,k-1)),q.interpolate(min(q.length,k+1));L=a.distance(b);gates.append([r2(p),round((b.x-a.x)/L,4),round((b.y-a.y)/L,4),int(n in OPEN)])
  for y in shapely.get_parts(g.difference(unary_union(holes)) if holes else g):
    if y.length>.5:fences.append(y)
print('fences',len(ids),round(sum(f.length for f in fences)),'gates',gates)
# floodlight masts of the map
masts=[]
for e in d:
  t=e.get('tags')or{}
  if e['type']=='node' and t.get('man_made') in('tower','mast') and t.get('tower:type')=='lighting':
    p=N[e['id']]
    if zone.buffer(12).contains(Point(p)):
      c=[(x,z) for x in np.arange(-60,61,8) for z in np.arange(-60,61,8) if con.contains(Point(p[0]+x,p[1]+z))] if zone.buffer(12).contains(Point(p)) else []
      m=np.mean(c,0) if c else np.array((RA+U*((np.array(p)-RA)@U))-p);masts.append(r2(p)+[round(float(math.atan2(m[0],m[1])),2)])
print('masts',len(masts))
# blue lights just outside the edge of taxiways
blue=[]
for g in shapely.get_parts(pav.simplify(1)):
  for r in [g.exterior,*g.interiors]:
    if r.length<150:continue
    q=LineString(r.coords)
    for k in np.arange(0,q.length,1.0):
      p=q.interpolate(k);s,t=st((p.x,p.y))
      if not(-420<t<-33) or not -30<s<LEN+20 or (t<-300) :continue
      if blue and min(math.hypot(p.x-b[0],p.y-b[1]) for b in blue[-400:])<28:continue
      a=q.interpolate(max(0,k-.5));b=q.interpolate(min(q.length,k+.5));v=np.array((b.x-a.x,b.y-a.y));v/=np.linalg.norm(v)+1e-9;n=np.array((-v[1],v[0]))
      for sg in(1,-1):
        z=Point(p.x+n[0]*sg*.8,p.y+n[1]*sg*.8)
        if not pav.contains(z) and zone.buffer(-4).contains(z):blue.append(r2((z.x,z.y)));break
near=unary_union([LineString(pts(i)) for i,w in W.items() if (w.get('tags')or{}).get('aeroway')=='taxiway' and len(pts(i))>1]).buffer(48)
blue=[b for b in blue if near.contains(Point(b))];print('blue',len(blue))
# stand numbers: the gates of the map, at the end of the nearest lead-in line
stands=[];used=set()
lines=[l for l in rest if l.length>10 and l.centroid.x>-8370 and Point(l.coords[0]).distance(Point(l.coords[-1]))>.9*l.length]
for e in d:
  t=e.get('tags')or{}
  if e['type']=='node' and t.get('aeroway')=='gate' and t.get('ref'):
    p=N[e['id']];best=None
    for l in lines:
      for a,b in((0,-1),(-1,0)):
        q=l.coords[a];D=math.hypot(q[0]-p[0],q[1]-p[1])
        c=l.interpolate(3 if a==0 else l.length-3);v=np.array((q[0]-c.x,q[1]-c.y));n=np.linalg.norm(v)
        if n<2 or D>48:continue
        v/=n
        if abs(v[0])>.35:continue   # the stands lie north and south of the piers
        if (np.array(p)-q)@v<0:continue
        if any(math.hypot(q[0]-u[0],q[1]-u[1])<14 for u in used):continue
        if best is None or D<best[0]:best=(D,q,v)
    if best:used.add(best[1]);stands.append([r2(best[1]),r2(best[2]),t['ref']])
print('stands',[(s[2],[round(v) for v in s[0]]) for s in stands])
# signs where two taxiways meet: on the left of the one, before the junction
rf={}
for i,w in W.items():
  t=w.get('tags')or{}
  if t.get('aeroway')=='taxiway' and t.get('ref') and len(t['ref'])<=3:
    for n in w['nodes']:rf.setdefault(n,set()).add((t['ref'],i))
signs=[];have=set()
for n,v in sorted(rf.items()):
  R={a for a,_ in v}
  if len(R)<2 or n not in N:continue
  p=np.array(N[n]);s,t=st(p)
  if not zone.contains(Point(p)) or abs(t)<60 or t>0:continue
  for ref,i in sorted(v):
    o_=sorted(R-{ref})
    if (ref,*o_) in have:continue
    l=LineString(pts(i));k=l.project(Point(p));
    for sg in(-1,1):
      kk=k+sg*42
      if not 0<kk<l.length:continue
      a=l.interpolate(kk);b=l.interpolate(kk-sg*4);v_=np.array((b.x-a.x,b.y-a.y));v_/=np.linalg.norm(v_)+1e-9;left=np.array((v_[1],-v_[0]))
      for m in np.arange(10,46,1):
        q=Point(a.x+left[0]*m,a.y+left[1]*m)
        if not pav.contains(q):
          if zone.contains(q.buffer(3)) and not pav.intersects(q.buffer(2)) or True:
            q=Point(a.x+left[0]*(m+3),a.y+left[1]*(m+3))
            if not pav.contains(q) and zone.contains(q) and not any(math.hypot(q.x-z[0][0],q.y-z[0][1])<20 for z in signs):signs.append([r2((q.x,q.y)),r2(v_),ref,o_]);have.add((ref,*o_))
          break
      if (ref,*o_) in have:break
print('signs',signs)
seen=dict(papi=[[-8505.7,2160.2],[-8496.7,2160.7],[-8487.3,2161.2],[-8478.3,2161.8],[-8808.7,4692.3],[-8817.7,4691.5],[-8826.7,4690.8],[-8835.7,4690]],socks=[[-8623.7,2166],[-8849.3,4671.7]],glide=[[-8659.3,2135],[-8892,4698.3]],huts=[[-8677.7,2132.3],[-8909,4695.3]],crosses=[[-8602,2327.3],[-8576,1827],[-8701,3432],[-8716.7,2317]])
panels['yellow']=[p for p in panels['yellow'] if not any(Polygon(p).distance(Point(c))<6 for c in seen['crosses'])]
rwy=dict(a=[-8512.14,1825.02],u=[round(float(U[0]),6),round(float(U[1]),6)],length=round(float(LEN),2),mid=.6)
out=dict(source='Orthophoto LĢIA, 6th cycle, 25 cm (CC BY 4.0); laser scan LĢIA; OpenStreetMap contributors (ODbL 1.0)',runway=rwy,zone=P['zone'],paved=J2(pav),concrete=J2(con),yellow=J(rest),ticks=J(tick),centre=J(cen),red=[l for l in A['red']],white=A['white'],dashed=A['dashed'],panels=panels,holds=holds,fenceWays=sorted(ids),fences=J(fences),gates=gates,masts=masts,blue=blue,stands=stands,signs=signs,seen=seen,helipads=[[*r2(Polygon(pts(i)).centroid.coords[0]),round(math.sqrt(Polygon(pts(i)).area/math.pi)-1,1)] for i in(1222787424,1222787425,1222787426)])
json.dump(out,open('airfield.json','w'),ensure_ascii=False,separators=(',',':'));import os;print(os.path.getsize('airfield.json'),len(rest),len(tick))
