# src/extra.js 를 index.html 의 표시 사이에 넣는다
import re,sys
P='index.html';h=open(P).read();x=open('src/extra.js').read()
a,b='/*EXTRA-START*/','/*EXTRA-END*/'
if a not in h:
    m='// ---------- boot ----------'
    assert h.count(m)==1;h=h.replace(m,a+'\n'+b+'\n'+m)
i=h.index(a)+len(a);j=h.index(b)
h=h[:i]+'\n'+x+'\n'+h[j:]
open(P,'w').write(h);print('injected',len(x))
