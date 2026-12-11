import json,sys,urllib.request,urllib.parse,time
pk=sys.argv[1];c=json.load(open(f'col_{pk}.json'));tv=c['tableVO'];tot=c['totalCount'];out=[]
pages=-(-tot//10000)
for p in range(1,pages+1):
    q=[('svcTableNm',tv['svcTableNm']),('perPage','10000'),('page',str(p)),('totalCount',str(tot))]+[('colNmList',x) for x in tv['colNmList']]
    url='https://www.data.go.kr/download/standard.json?publicDataPk='+pk+'&'+urllib.parse.urlencode(q)
    for t in range(3):
        try:
            r=json.load(urllib.request.urlopen(url,timeout=300));break
        except Exception as e: print('retry',p,e);time.sleep(5)
    out+=r;print(pk,p,len(r),flush=True)
json.dump(out,open(f'data_{pk}.json','w'),ensure_ascii=False)
