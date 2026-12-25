import json,re,subprocess,time,urllib.parse
def call(**p):
    p.update(format='json',action='query'); u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p)
    for i in range(30):
        r=subprocess.run(['curl','-sS','-i','-m','30','-A','riga-photo-research/1.0','--',u],capture_output=True,text=True).stdout
        m=re.search(r'(?im)^retry-after: (\d+)',r)
        if m: time.sleep(int(m[1])+1); continue
        try:
            j=json.loads(r[r.index('\n{"')+1:])
            if 'error' in j: time.sleep(10); continue
            time.sleep(.8); return j['query']
        except Exception: time.sleep(5)
    return {}
if __name__=='__main__':
    o=json.load(open('commons.json')); T={t:k for k in o if k not in('refs','done') for t,f in o[k].items() if 'ref' in f['why']}
    L=list(T); C={}
    for i in range(0,len(L),50):
        for p in call(titles='|'.join(L[i:i+50]),prop='categories',cllimit=500,clshow='!hidden')['pages'].values():
            for c in p.get('categories',[]): C.setdefault(T.get(p['title'],'?'),{}).setdefault(c['title'],0)
    A=sorted({c for v in C.values() for c in v}); n={}
    for i in range(0,len(A),50):
        for p in call(titles='|'.join(A[i:i+50]),prop='categoryinfo')['pages'].values(): n[p['title']]=p.get('categoryinfo',{}).get('files',0)
    json.dump({k:{c:n.get(c) for c in v} for k,v in C.items()},open('cats.json','w'),ensure_ascii=False)
    for k,v in C.items(): print(k,'|',' ; '.join(f'{c[9:]} ({n.get(c)})' for c in v))
