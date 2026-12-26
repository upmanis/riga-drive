# The map in metres, and pictures of the orthophoto to draw on. See ../trace-airfield.py.
import json,math,os,sys,numpy as np
from PIL import Image,ImageDraw
d=json.load(open(os.environ['OSM']))['elements']
KX=111320*math.cos(math.radians(56.9515));KZ=111132
N={};W={}
for e in d:
  if e['type']=='node':N[e['id']]=((e['lon']-24.1133)*KX,-(e['lat']-56.9515)*KZ)
  if e['type']=='way':
    o=W.get(e['id'])
    if not o or e.get('tags'):W[e['id']]=e
def pts(i):return [N[n] for n in W[i]['nodes'] if n in N]
def base(x0,z0,x1,z1,s):
  o=np.load('o.npy',mmap_mode='r')
  c=np.array(o[int((z0-1740)*4):int((z1-1740)*4),int((x0+9200)*4):int((x1+9200)*4)])
  im=Image.fromarray(c);im=im.resize((int((x1-x0)*s),int((z1-z0)*s)),Image.LANCZOS)
  return im,ImageDraw.Draw(im),(lambda p:((p[0]-x0)*s,(p[1]-z0)*s))
def grid(D,x0,z0,x1,z1,s,g):
  for x in range(int(x0//g*g+g),int(x1),g):D.line([((x-x0)*s,0),((x-x0)*s,(z1-z0)*s)],fill='#ffffff60');D.text(((x-x0)*s+2,2),str(x),fill='yellow')
  for z in range(int(z0//g*g+g),int(z1),g):D.line([(0,(z-z0)*s),((x1-x0)*s,(z-z0)*s)],fill='#ffffff60');D.text((2,(z-z0)*s),str(z),fill='yellow')
if __name__=='__main__':
  a=[float(v) for v in sys.argv[1:6]];im,D,P=base(*a)
  for w in W.values():
    t=w.get('tags')or{};l=[P(N[n]) for n in w['nodes'] if n in N]
    if len(l)<2:continue
    if t.get('barrier') in('fence','wall'):D.line(l,fill='red',width=2)
    elif t.get('building'):D.line(l,fill='magenta')
    elif t.get('aeroway')=='apron':D.line(l,fill='cyan',width=2)
    elif t.get('aeroway')=='taxiway':D.line(l,fill='yellow')
    elif t.get('landuse')=='grass':D.line(l,fill='#40ff40')
    elif t.get('highway')=='service':D.line(l,fill='#5080ff')
  grid(D,*a,50);im.save(sys.argv[6])
