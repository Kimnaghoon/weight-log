import json,urllib.request,time,sys,re
sys.path.insert(0,'/tmp/supp');from list import S
pm=json.load(open('pm.json'))
OV={'citrulline':['30895562','31977835'],'glutamine':['18806122'],'arginine':['32370176'],'ketone':['32045881'],'yohimbine':['40960841'],'tongkat':['36013514'],'sarms':['38059982'],'omega3':['31387370_PH','42124047'],'vitd':['29497569_OW','41475020'],'vitc':['24391103_HE','24492839'],'vite':['24492839'],'multi':['24217421'],'iron':['_STOFFEL'],'iodine':['18676011'],'zma':['17882141'],'nac':['37299425'],'ginseng':['39857366'],'ironfree':['37831308']}
drop={'mct','glycine'}
B='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'
import functools
@functools.lru_cache(None)
def _s(i):
    for k in range(6):
        try:
            return json.load(urllib.request.urlopen(B+"esummary.fcgi?db=pubmed&retmode=json&id="+i))
        except Exception: time.sleep(3)
def summ(ids):
    time.sleep(1);d0=_s(ids[0]);sm=d0
    pass
    out=[]
    for i in ids:
        d=sm['result'][i];doi=[a['value'] for a in d.get('articleids',[]) if a['idtype']=='doi']
        out.append(dict(pmid=i,t=d['title'],au=d.get('sortfirstauthor'),yr=d.get('pubdate','')[:4],jn=d.get('source'),doi=doi[0] if doi else ''))
    return out
def pick(q):
    res=pm.get(q) or []
    if not res: return None
    sur=q.split()[0].lower().replace('jager','jäger').replace('hemila','hemilä')
    for r in res:
        if (r['au'] or '').lower().startswith(sur): return r
    return res[0]
items=[]
for s in S:
    if s['id'] in drop: continue
    refs=[]
    for q in s['q']:
        r=pick(q)
        if r: refs.append(dict(pmid=r['pmid'],t=r['title'],au=r['au'],yr=r['yr'],jn=r['jn'],doi=r['doi']))
    if s['id'] in OV:
        keep=[]
        for x in OV[s['id']]:
            if x.endswith('_PH'): keep+= [r for r in refs if r['au'].startswith('Philpott')]
            elif x.endswith('_OW'): keep+= [r for r in refs if r['au'].startswith('Owens')]
            elif x.endswith('_HE'): keep+= [r for r in refs if r['au'].startswith('Hemil')]
            elif x=='_STOFFEL': keep+= [r for r in refs if r['au'].startswith('Stoffel')]
            else: keep+=summ([x])
        refs=keep
    # dedupe
    seen=set();refs=[r for r in refs if not (r['pmid'] in seen or seen.add(r['pmid']))]
    assert refs, s['id']
    e={k:s[k] for k in ['id','ko','en','cat','g','what','size','dose','timing','caution']};e['refs']=refs;items.append(e)
json.dump(items,open('/home/user/weight-log/data/supps.json','w'),ensure_ascii=False,separators=(',',':'))
for e in items: print(e['id'],e['g'],[(r['au'],r['yr'],r['t'][:60]) for r in e['refs']])
print(len(items))
