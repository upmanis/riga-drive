# one queue for Wikimedia: list each building's own category, then download the best photos
import json,os,io,re,subprocess,time
from PIL import Image
from cats import call
Image.MAX_IMAGE_PIXELS=None
strip=lambda s:re.sub('<[^>]+>','',s or '').strip()
OPEN=re.compile(r'^(CC0|CC BY(-SA)? \d|Public domain|PD)',re.I)
def fetch(u):
    u=u.split('?')[0]
    for i in range(30):
        subprocess.run(['curl','-sS','-m','90','-D','h.txt','-o','dl.bin','-A','riga-photo-research/1.0','--',u],capture_output=True)
        h=open('h.txt').read().lower(); code=re.findall(r'http/[\d.]+ (\d+)',h)
        if code and code[-1]=='200': time.sleep(.5); return open('dl.bin','rb').read()
        if code and code[-1]=='404': return None
        m=re.search(r'retry-after: (\d+)',h); time.sleep(int(m[1])+1 if m else 4)
C=json.load(open('cands.json'))
for k,c in C.items():
    os.makedirs('photos/'+k,exist_ok=True); idx=f'photos/{k}/index.json'
    if os.path.exists(idx): continue
    q=call(generator='categorymembers',gcmtitle='Category:'+c['category'],gcmtype='file',gcmlimit=120,prop='imageinfo',iiprop='url|size|extmetadata',iiextmetadatafilter='LicenseShortName|Artist|DateTimeOriginal|ImageDescription')
    L=[]
    for p in q.get('pages',{}).values():
        ii=(p.get('imageinfo') or [None])[0]
        if not ii or not re.search(r'\.jpe?g$',ii['url'].split('?')[0],re.I): continue
        g=lambda n:strip(ii.get('extmetadata',{}).get(n,{}).get('value',''))
        if OPEN.match(g('LicenseShortName')) and ii['width']*ii['height']>3e5: L.append(dict(title=p['title'],page=ii['descriptionurl'],url=ii['url'],author=g('Artist')[:80],licence=g('LicenseShortName'),date=g('DateTimeOriginal')[:20],desc=g('ImageDescription')[:200],w=ii['width'],h=ii['height']))
    known=' '.join(c['record'].get('refs',[])); bad=re.compile('interior|inside|interjer|plaque|detail|zāle|hall',re.I)
    # whole views first (known references, landscape, big), then details; not many by one author
    def s(f): return (f['page'] in known)*4+min(f['w']*f['h'],16e6)/8e6-2*bool(bad.search(f['title']+f['desc']))
    L.sort(key=s,reverse=True); by={}; pick=[]; rest=[]
    for f in L:
        by[f['author']]=by.get(f['author'],0)+1; (pick if by[f['author']]<=5 else rest).append(f)
    I=[]
    for f in (pick+rest)[:12]:
        b=fetch(f['url'])
        try:
            im=Image.open(io.BytesIO(b)); ex=im.getexif(); f35=ex.get_ifd(0x8769).get(41989); from PIL import ImageOps; im=ImageOps.exif_transpose(im).convert('RGB'); im.thumbnail((2000,2000))
        except Exception as e: print('bad',f['title'],repr(e)[:80],flush=True); continue
        n=f'{len(I)+1:02d}.jpg'; im.save(f'photos/{k}/{n}',quality=88); f.pop('url'); f['file']=n; f['focal35']=float(f35) if f35 else None; I.append(f)
    json.dump(I,open(idx,'w'),ensure_ascii=False,indent=1); print(k,len(I),'saved of',len(L),'open',flush=True)
print('DONE')
