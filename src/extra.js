// ===== extra: nutrition, body, social, coach, challenges, timer sound =====
// local stores
let days=ls.get('bk_days')||{},bodies=ls.get('bk_body')||[],pub=ls.get('bk_pub')||null;
const saveDays=()=>ls.set('bk_days',days),saveBodies=()=>ls.set('bk_body',bodies);
const pushLog=(k,id,d)=>{if(db)enqueue({t:'l',k,id,d:JSON.parse(JSON.stringify(d))})};
const dropLog=(k,id)=>{if(db)enqueue({t:'lx',k,id})};
const dayOfD=d=>days[d]||(days[d]={date:d,items:[],supps:[]});
const saveDay=d=>{const x=days[d];x.updated=Date.now();saveDays();pushLog('day',d,x)};
const r1=v=>Math.round((+v||0)*10)/10;
const sumItems=it=>it.reduce((a,x)=>({kcal:a.kcal+(+x.kcal||0),p:a.p+(+x.p||0),c:a.c+(+x.c||0),f:a.f+(+x.f||0)}),{kcal:0,p:0,c:0,f:0});
const addDays=(d,n)=>{const t=new Date(d+'T12:00:00');t.setDate(t.getDate()+n);return dstr(t)};
// 서버의 식단·인바디를 이 기기에 반영. 아직 못 올린 변경은 지킨다
const applyLogs=(all,first,pend)=>{const rd={},rb=[];for(const x of all){if(x.kind==='day')rd[x.id]=x.data;else rb.push(x.data)}
 const B=Base.get().d,nd={},base={};
 for(const k of new Set([...Object.keys(rd),...Object.keys(days)])){const l=days[k],r=rd[k],pn=pend('l:day:'+k),has=l&&(l.items.length||(l.supps||[]).length);
  if(r&&(pn||(first&&has))){nd[k]=m3(B[k],l,r);if(B[k])base[k]=B[k];if(!pn&&canon(nd[k])!==canon(r))pushLog('day',k,nd[k])}
  else if(r){nd[k]=cp(r);base[k]=r}
  else if(l&&(pn||first)){nd[k]=l;if(first&&has&&!pn)pushLog('day',k,l)}}
 const M=new Map(rb.map(b=>[b.id,b]));if(first)for(const b of bodies)if(!M.has(b.id))pushLog('body',b.id,b);
 for(const q of Q.get()){if(q.t==='l'&&q.k==='body')M.set(q.id,q.d);else if(q.t==='lx'&&q.k==='body')M.delete(q.id)}
 days=nd;bodies=[...M.values()];saveDays();saveBodies();Base.put(b=>{b.d=base})};
const loadBackupLogs=o=>{let n=0,m=0;for(const [k,d] of Object.entries(o.days||{})){if(!d||!Array.isArray(d.items))continue;days[k]=m3(undefined,days[k]||{date:k,items:[],supps:[]},d);saveDay(k);n++}
 for(const b of o.bodies||[]){if(!b||!b.id)continue;bodies=bodies.filter(x=>x.id!==b.id);bodies.push(b);pushLog('body',b.id,b);m++}saveBodies();return[n,m]};
const ensurePub=async()=>{const r=await SB.from('public_profiles').select('*').eq('user_id',uid).maybeSingle();if(r.error)throw r.error;
 if(r.data)pub=r.data;else{const nn=(acct||'').split('@')[0].slice(0,12);const ins=await SB.from('public_profiles').insert({user_id:uid,nickname:nn}).select().single();if(ins.error)throw ins.error;pub=ins.data}ls.set('bk_pub',pub)};
const afterSync=async()=>{if(!uid)return;try{await ensurePub()}catch(e){}loadInbox()};

// ---------- timer sound ----------
let actx=null;const unlockAudio=()=>{try{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume()}catch(e){}};
addEventListener('pointerdown',unlockAudio,{passive:true});
const beep=()=>{if(profile.sound===false)return;try{unlockAudio();const t0=actx.currentTime;for(let i=0;i<3;i++){const o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.value=i===2?1320:880;g.gain.setValueAtTime(0.0001,t0+i*.28);g.gain.exponentialRampToValueAtTime(.4,t0+i*.28+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+i*.28+.22);o.connect(g).connect(actx.destination);o.start(t0+i*.28);o.stop(t0+i*.28+.25)}}catch(e){}};

// ---------- nutrition ----------
let foodTab='today',foodDate=today(),FOOD=null,foodQ='',foodPick=null,foodMeal='아침',suppQ='',suppG='',suppOpen='',SUPPS=null,manual=false;
const MEALS=['아침','점심','저녁','간식'];
const loadFood=async()=>{if(!FOOD){const r=await fetch('data/food.json');FOOD=await r.json()}return FOOD};
const loadSupps=async()=>{if(!SUPPS){const r=await fetch('data/supps.json');SUPPS=await r.json()}return SUPPS};
const SRC=['음식','원재료','가공식품'];
const servOf=x=>{const m=String(x[10]||'').match(/([\d.]+)\s*(g|ml)/i);return m?+m[1]:100};
const ALIAS={'공기밥':'쌀밥','흰쌀밥':'쌀밥','흰밥':'쌀밥','계란':'달걀','계란후라이':'달걀후라이','계란찜':'달걀찜','계란말이':'달걀말이'};
const searchFood=q=>{const t=q.trim().toLowerCase().split(/\s+/).filter(Boolean);if(!t.length||!FOOD)return[];const out=[];
 for(let i=0;i<FOOD.length;i++){const x=FOOD[i];const h=(x[0]+' '+x[2]).toLowerCase();if(t.every(w=>h.includes(w)||ALIAS[w]&&h.includes(ALIAS[w]))){let n=x[0].toLowerCase();if(ALIAS[t[0]]&&n.startsWith(ALIAS[t[0]]))n=n.replace(ALIAS[t[0]],t[0]);out.push([i,(n===t.join(' ')||n.split('_')[0]===t.join(' ')?0:n.startsWith(t[0])?1:2)*10+(x[1]===2?3:x[1])+n.length/100])}}
 return out.sort((a,b)=>a[1]-b[1]).slice(0,40).map(a=>a[0])};
const nutTarget=()=>{const n=profile.nut;if(!n||!n.kcal)return null;return n};
const calcTarget=n=>{const w=+n.w,h=+n.h,a=+n.age;if(!(w&&h&&a))return null;const bmr=10*w+6.25*h-5*a+(n.sex==='f'?-161:5);const tdee=bmr*(+n.act||1.55);const kcal=Math.round(tdee*({cut:.8,keep:1,bulk:1.1}[n.goal]||1));const p=Math.round((+n.pkg||2)*w);const f=Math.round(kcal*.25/9);const c=Math.max(0,Math.round((kcal-p*4-f*9)/4));return{bmr:Math.round(bmr),tdee:Math.round(tdee),kcal,p,c,f}};
const bar=(lab,v,t,u)=>{const pc=t?Math.min(100,v/t*100):0;return`<div class="nbar"><div class="nbl"><span>${lab}</span><span class="num">${Math.round(v).toLocaleString()}${t?' / '+t.toLocaleString():''}${u}</span></div><div class="nbt"><i style="width:${pc}%;background:${v>t*1.05&&t?'var(--yel)':'var(--s2)'}"></i></div></div>`};
const recentFoods=()=>{const seen=new Map();for(const d of Object.keys(days).sort().reverse())for(const x of days[d].items){if(!seen.has(x.n))seen.set(x.n,x);if(seen.size>=12)break}return[...seen.values()]};
const GRADE={A:['A','근거 강함','var(--grn)'],B:['B','근거 보통','var(--s2)'],C:['C','근거 약함','var(--steel)'],D:['D','근거 없음·위험','var(--red)']};
const gBadge=g=>`<span class="gb" style="border-color:${GRADE[g][2]}"><i style="background:${GRADE[g][2]}"></i>${GRADE[g][0]} · ${GRADE[g][1]}</span>`;
views.food=()=>{
 const sub=`<div class="seg" role="group" aria-label="영양 메뉴" style="margin:6px 0 14px">${[['today','식단'],['target','목표'],['supps','보충제 백과']].map(([k,l])=>`<button data-ft="${k}" aria-pressed="${foodTab===k}">${l}</button>`).join('')}</div>`;
 if(foodTab==='target')return`<h2>영양</h2>${sub}${targetView()}`;
 if(foodTab==='supps')return`<h2>영양</h2>${sub}${suppView()}`;
 const d=dayOfD(foodDate),T=sumItems(d.items),tg=nutTarget();
 const my=(profile.mysupps||[]);
 return`<h2>영양</h2>${sub}
 <div class="row" style="align-items:center;gap:6px"><button class="btn" data-fd="-1" aria-label="전날">←</button><b class="num" style="flex:1;text-align:center">${foodDate===today()?'오늘 · ':''}${esc(foodDate)}</b><button class="btn" data-fd="1" aria-label="다음날">→</button></div>
 <div class="card">${tg?'':`<p class="sm mute">목표를 정하면 남은 양을 보여 드려요. <button class="btn sm" data-ft="target" style="min-height:34px">목표 정하기</button></p>`}
 ${bar('칼로리',T.kcal,tg&&tg.kcal,'kcal')}${bar('단백질',T.p,tg&&tg.p,'g')}${bar('탄수화물',T.c,tg&&tg.c,'g')}${bar('지방',T.f,tg&&tg.f,'g')}
 ${tg?`<p class="sm" style="margin-top:8px">남은 칼로리 <b class="num">${Math.round(tg.kcal-T.kcal).toLocaleString()}kcal</b> · 남은 단백질 <b class="num">${Math.max(0,Math.round(tg.p-T.p))}g</b></p>`:''}</div>
 ${MEALS.map(m=>{const it=d.items.filter(x=>x.meal===m);const s=sumItems(it);return`<h3>${m} <span class="sm mute num">${Math.round(s.kcal)}kcal · 단 ${r1(s.p)}g</span></h3>${it.map(x=>`<div class="fi"><div><b>${esc(x.n)}</b><p class="sm mute num">${r1(x.amt)}${esc(x.unit)} · ${Math.round(x.kcal)}kcal · 탄 ${r1(x.c)} 단 ${r1(x.p)} 지 ${r1(x.f)}</p></div><button class="x" data-fdel="${esc(x.id)}" aria-label="삭제">×</button></div>`).join('')}<button class="btn sm addf" data-fadd="${m}">+ ${m} 추가</button>`}).join('')}
 ${my.length?`<h3>오늘 먹은 보충제</h3><div class="seg wrap">${my.map(id=>{const s=(SUPPS||[]).find(x=>x.id===id);return`<button data-stake="${esc(id)}" aria-pressed="${(d.supps||[]).includes(id)}">${esc(s?s.ko:id)}</button>`}).join('')}</div>`:''}
 <p class="note" style="margin-top:14px">음식 영양성분: 식품의약품안전처 식품영양성분 데이터베이스(공공데이터포털). 외식·가공식품은 업체 제공 값이에요.</p>
 ${foodPick!==null||manual?'':''}`};
const foodPanel=()=>{const box=document.getElementById('fpanel')||Object.assign(document.createElement('div'),{id:'fpanel',className:'rawbox'});box.setAttribute('role','dialog');document.body.appendChild(box);
 const close=()=>{box.style.display='none';document.body.style.overflow='';foodPick=null;manual=false;fcState=null};
 const draw=()=>{let h=`<button class="btn" id="fp-x">← 닫기</button><h2 style="margin:14px 0 6px">${esc(foodMeal)}에 추가</h2>`;
  if(manual){h+=`<div class="grid2"><label class="f" style="grid-column:1/-1">음식 이름<input id="m-n"></label><label class="f">칼로리 (kcal)<input id="m-k" type="number" inputmode="decimal"></label><label class="f">단백질 (g)<input id="m-p" type="number" inputmode="decimal"></label><label class="f">탄수화물 (g)<input id="m-c" type="number" inputmode="decimal"></label><label class="f">지방 (g)<input id="m-f" type="number" inputmode="decimal"></label></div><p></p><button class="btn pri blk" id="m-add">추가</button>`}
  else if(foodPick!==null){const x=FOOD[foodPick];const u=x[3];const sv=servOf(x);h+=`<div class="card"><b>${esc(x[0])}</b><p class="sm mute">${esc(SRC[x[1]])}${x[2]?' · '+esc(x[2]):''}${x[12]?' · '+esc(x[12]):''}</p><p class="sm num">100${u}당 ${x[4]}kcal · 탄 ${x[7]??'–'}g · 단 ${x[5]??'–'}g · 지 ${x[6]??'–'}g${x[10]?' · 1회 '+esc(x[10]):''}</p>
   <label class="f">먹은 양 (${u})<input id="fp-a" type="number" inputmode="decimal" value="${sv}"></label><div class="seg" style="margin-top:8px">${[.5,1,1.5,2].map(m=>`<button data-fpm="${m*sv}">${m===1?'1회':m+'배'} (${Math.round(m*sv)}${u})</button>`).join('')}</div><p></p><button class="btn pri blk" id="fp-add">추가</button><p></p><button class="btn blk" id="fp-back">다른 음식 찾기</button></div>`}
  else{const res=FOOD?searchFood(foodQ):[];const rec=recentFoods();h+=`<button class="btn blk" id="fc-go">사진으로 음식 찾기</button><input type="file" id="fc-file" accept="image/*" hidden>${fcState?(fcState.busy?'<p class="sm mute">사진을 보는 중이에요… 처음 한 번은 인식 모델(약 34MB)을 받느라 시간이 걸려요.</p>':fcState.err?`<p class="sm">${esc(fcState.err)}</p>`:`<p class="sm mute" style="margin-top:10px">사진으로 추정한 후보예요. 맞는 음식을 누르면 칼로리를 찾아 드려요. 양은 다음 화면에서 조절하세요.</p><div class="row" style="flex-wrap:wrap;gap:6px">${fcState.res.map((r,j)=>`<button class="btn sm${j?'':' pri'}" data-fcq="${j}">${esc(r.n)}</button>`).join('')}</div>`):''}<p></p><label class="f">음식 검색<input id="fp-q" value="${esc(foodQ)}" placeholder="예: 닭가슴살, 김치찌개, 편의점 도시락" autocomplete="off"></label>
   ${FOOD?'':'<p class="mute sm">음식 데이터를 불러오는 중… (처음 한 번만 몇 초 걸려요)</p>'}
   <div id="fp-res">${foodQ?res.map(i=>{const x=FOOD[i];return`<button class="fr" data-fpi="${i}"><b>${esc(x[0])}</b><span class="sm mute">${esc(SRC[x[1]])}${x[2]?' · '+esc(x[2]):''} · 100${x[3]} ${x[4]}kcal · 단 ${x[5]??'–'}g</span></button>`}).join('')||'<p class="mute sm">찾는 음식이 없어요. 띄어쓰기를 바꾸거나 직접 입력하세요.</p>':(rec.length?`<p class="sm mute">최근 먹은 음식</p>${rec.map((x,j)=>`<button class="fr" data-frec="${j}"><b>${esc(x.n)}</b><span class="sm mute num">${r1(x.amt)}${esc(x.unit)} · ${Math.round(x.kcal)}kcal</span></button>`).join('')}`:'')}</div>
   <p></p><button class="btn blk" id="fp-manual">직접 입력</button>`}
  box.innerHTML=h;box.style.display='block';document.body.style.overflow='hidden';
  box.querySelector('#fp-x').onclick=close;
  const ff=box.querySelector('#fc-file');if(ff)ff.onchange=async()=>{const f=ff.files[0];if(!f)return;fcState={busy:true};draw();try{fcState={res:await fcRun(f)}}catch(e){fcState={err:'사진을 읽지 못했어요. 검색으로 찾아 주세요. ('+String(e&&e.message||e).slice(0,80)+')'}}draw()};
  const q=box.querySelector('#fp-q');if(q){if(!fcState){q.focus();q.setSelectionRange(q.value.length,q.value.length)}let tm;q.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>{foodQ=q.value;fcState=fcState&&fcState.busy?fcState:null;draw()},200)}}
  box.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;const ds=b.dataset;
   if(ds.fpi!==undefined){foodPick=+ds.fpi;return draw()}
   if(b.id==='fc-go')return box.querySelector('#fc-file').click();
   if(ds.fcq!==undefined){foodQ=fcState.res[+ds.fcq].q;fcState=null;return draw()}
   if(ds.frec!==undefined){const x=recentFoods()[+ds.frec];const d=dayOfD(foodDate);d.items.push({...x,id:'f'+Date.now(),meal:foodMeal});saveDay(foodDate);close();return render()}
   if(ds.fpm){box.querySelector('#fp-a').value=Math.round(+ds.fpm);return}
   if(b.id==='fp-back'){foodPick=null;return draw()}
   if(b.id==='fp-manual'){manual=true;return draw()}
   if(b.id==='fp-add'){const x=FOOD[foodPick],a=+box.querySelector('#fp-a').value||0,k=a/100;const d=dayOfD(foodDate);d.items.push({id:'f'+Date.now(),meal:foodMeal,n:x[0]+(x[2]?' ('+x[2]+')':''),amt:a,unit:x[3],kcal:r1(x[4]*k),p:r1((x[5]||0)*k),c:r1((x[7]||0)*k),f:r1((x[6]||0)*k)});saveDay(foodDate);close();return render()}
   if(b.id==='m-add'){const g=id=>+box.querySelector(id).value||0;const n=box.querySelector('#m-n').value.trim()||'직접 입력';const d=dayOfD(foodDate);d.items.push({id:'f'+Date.now(),meal:foodMeal,n,amt:1,unit:'회',kcal:g('#m-k'),p:g('#m-p'),c:g('#m-c'),f:g('#m-f')});saveDay(foodDate);close();return render()}};
 };
 draw();if(!FOOD)loadFood().then(()=>{if(!manual)draw()}).catch(()=>{})};
const targetView=()=>{const n=profile.nut||{};const lb=bodies.length?[...bodies].sort((a,b)=>a.date<b.date?1:-1)[0]:null;const w=n.w||(lb&&lb.w)||'';const c=calcTarget({...n,w});
 return`<div class="card"><p class="sm mute">Mifflin-St Jeor 공식으로 기초대사량을 구하고 활동량과 목표를 곱해 계산해요. 2~3주 체중 변화를 보고 ±100~200kcal씩 조정하세요.</p>
 <div class="grid2"><label class="f">성별<select id="n-sex"><option value="m"${n.sex!=='f'?' selected':''}>남성</option><option value="f"${n.sex==='f'?' selected':''}>여성</option></select></label><label class="f">나이<input id="n-age" type="number" inputmode="numeric" value="${esc(n.age||'')}"></label>
 <label class="f">키 (cm)<input id="n-h" type="number" inputmode="decimal" value="${esc(n.h||'')}"></label><label class="f">체중 (kg)<input id="n-w" type="number" inputmode="decimal" value="${esc(w)}"></label>
 <label class="f" style="grid-column:1/-1">활동량<select id="n-act">${[[1.2,'거의 안 움직임'],[1.375,'주 1~3회 운동'],[1.55,'주 3~5회 운동'],[1.725,'주 6~7회 운동'],[1.9,'매일 고강도·육체노동']].map(([v,l])=>`<option value="${v}"${(+n.act||1.55)===v?' selected':''}>${l}</option>`).join('')}</select></label>
 <label class="f">목표<select id="n-goal">${[['cut','감량 (-20%)'],['keep','유지'],['bulk','증량 (+10%)']].map(([v,l])=>`<option value="${v}"${(n.goal||'keep')===v?' selected':''}>${l}</option>`).join('')}</select></label>
 <label class="f">단백질 (g/체중kg)<select id="n-pkg">${[1.6,1.8,2,2.2].map(v=>`<option${(+n.pkg||2)===v?' selected':''}>${v}</option>`).join('')}</select></label></div><p></p><button class="btn pri blk" id="n-save">저장</button></div>
 ${c?`<div class="tiles">${dTile('하루 목표',c.kcal.toLocaleString()+'kcal','유지 칼로리 '+c.tdee.toLocaleString())}${dTile('단백질',c.p+'g',(c.p*4)+'kcal')}${dTile('탄수화물',c.c+'g',(c.c*4)+'kcal')}${dTile('지방',c.f+'g','칼로리의 25%')}</div><p class="note">기초대사량 ${c.bmr.toLocaleString()}kcal. 단백질은 하루 3~5끼로 나눠 한 끼 0.3~0.4g/kg씩 먹으면 근합성에 유리해요.</p>`:''}`};
const suppView=()=>{if(!SUPPS){loadSupps().then(()=>{if(tab==='food')render()});return'<p class="mute">불러오는 중…</p>'}
 const q=suppQ.trim().toLowerCase();const cats=[...new Set(SUPPS.map(s=>s.cat))];
 const list=SUPPS.filter(s=>(!suppG||s.g===suppG||s.cat===suppG)&&(!q||(s.ko+' '+s.en+' '+s.cat).toLowerCase().includes(q))).sort((a,b)=>a.g.localeCompare(b.g)||a.ko.localeCompare(b.ko,'ko'));
 const my=profile.mysupps||[];
 return`<p class="sm mute">브랜드·제품이 아니라 성분 기준이에요. 근거 등급은 호주스포츠연구소(AIS) 분류 방식을 참고해 운동·건강 효과의 연구 근거를 정리한 거예요. 질환이 있거나 약을 먹고 있으면 의사·약사와 상의하세요.</p>
 <label class="f">검색<input id="sp-q" value="${esc(suppQ)}" placeholder="예: 크레아틴, 마그네슘, 수면"></label>
 <div class="lifts" style="margin:10px 0">${[['','전체'],['A','A 강함'],['B','B 보통'],['C','C 약함'],['D','D 없음·위험'],...cats.map(c=>[c,c])].map(([k,l])=>`<button data-sg="${esc(k)}" aria-pressed="${suppG===k}">${esc(l)}</button>`).join('')}</div>
 <p class="sm mute">${list.length}개</p>
 ${list.map(s=>{const open=suppOpen===s.id;return`<div class="sp${open?' open':''}"><button class="sph" data-so="${esc(s.id)}" aria-expanded="${open}"><span><b>${esc(s.ko)}</b> <span class="sm mute">${esc(s.en)}</span></span>${gBadge(s.g)}</button>
  ${open?`<div class="spb"><p class="sm mute">${esc(s.cat)}</p><p>${esc(s.what)}</p><dl><dt>효과 크기</dt><dd>${esc(s.size)}</dd><dt>권장량</dt><dd>${esc(s.dose)}</dd><dt>먹는 때</dt><dd>${esc(s.timing)}</dd><dt>주의</dt><dd>${esc(s.caution)}</dd></dl>
  <p class="sm"><b>근거 논문</b></p><ul class="refs">${s.refs.map(r=>`<li><a href="https://pubmed.ncbi.nlm.nih.gov/${esc(r.pmid)}/" target="_blank" rel="noopener">${esc(r.t)}</a><br><span class="sm mute">${esc(r.au)} 외, ${esc(r.jn)} ${esc(r.yr)}</span></li>`).join('')}</ul>
  <button class="btn sm" data-smy="${esc(s.id)}">${my.includes(s.id)?'내 보충제에서 빼기':'내 보충제에 추가 (식단에서 체크)'}</button></div>`:''}</div>`}).join('')}
 <p class="note">이 정보는 일반적인 연구 요약이며 의학적 조언이 아니에요. 운동선수는 도핑 검사 인증 제품을 쓰세요.</p>`};

// ---------- body (InBody) ----------
let bodyEdit=null;
const BF=[['w','체중','kg'],['smm','골격근량','kg'],['fat','체지방량','kg'],['pbf','체지방률','%'],['bmi','BMI',''],['bmr','기초대사량','kcal'],['vfl','내장지방레벨',''],['tbw','체수분','L'],['score','인바디 점수','점']];
const bodySection=()=>{const bs=[...bodies].sort((a,b)=>a.date<b.date?1:-1);const L=bs[0],P=bs[1];
 const dv=(k)=>L&&P&&L[k]!=null&&P[k]!=null&&L[k]!==''&&P[k]!==''?` <span class="sm ${(+L[k]-+P[k])>=0?'':''} mute">(${(+L[k]-+P[k]>=0?'+':'')}${r1(+L[k]-+P[k])})</span>`:'';
 return`<h3>인바디·체중</h3>${L?`<div class="tiles" style="margin-top:0">${['w','smm','pbf'].map(k=>{const f=BF.find(x=>x[0]===k);return dTile(f[1],L[k]!=null&&L[k]!==''?r1(L[k])+f[2]:'–',(L.date||'')+dv(k))}).join('')}</div>`:'<p class="mute sm">아직 기록이 없어요.</p>'}
 <div class="row"><button class="btn pri" id="bd-photo">결과지 사진으로 입력</button><button class="btn" id="bd-new">직접 입력</button><input type="file" id="bd-file" accept="image/*" hidden></div>
 ${bs.length?`<div class="scroll" style="margin-top:10px"><table><thead><tr><th>날짜</th><th class="r">체중</th><th class="r">골격근</th><th class="r">체지방률</th><th></th></tr></thead><tbody>${bs.slice(0,8).map(b=>`<tr><td class="num">${esc(b.date)}</td><td class="r num">${b.w??'–'}</td><td class="r num">${b.smm??'–'}</td><td class="r num">${b.pbf??'–'}</td><td class="r"><button class="x" data-bedit="${esc(b.id)}" aria-label="수정">✎</button></td></tr>`).join('')}</tbody></table></div>`:''}`};
const bodyForm=(b,msg)=>{const box=document.getElementById('bpanel')||Object.assign(document.createElement('div'),{id:'bpanel',className:'rawbox'});document.body.appendChild(box);
 box.innerHTML=`<button class="btn" id="bp-x">← 닫기</button><h2 style="margin:14px 0 6px">인바디 기록</h2>${msg?`<p class="sm">${msg}</p>`:''}
 <div class="grid2"><label class="f" style="grid-column:1/-1">측정일<input type="date" id="bp-date" value="${esc(b.date||today())}"></label>${BF.map(([k,l,u])=>`<label class="f">${l}${u?' ('+u+')':''}<input id="bp-${k}" type="number" inputmode="decimal" step="0.1" value="${esc(b[k]??'')}"></label>`).join('')}</div>
 <p></p><button class="btn pri blk" id="bp-save">저장</button>${bodies.some(x=>x.id===b.id)?'<p></p><button class="btn blk" id="bp-del">이 기록 삭제</button>':''}${b.raw?`<details style="margin-top:12px"><summary class="sm mute">사진에서 읽은 글자 보기</summary><pre class="sm" style="white-space:pre-wrap">${esc(b.raw)}</pre></details>`:''}`;
 box.style.display='block';document.body.style.overflow='hidden';
 const close=()=>{box.style.display='none';document.body.style.overflow=''};
 box.querySelector('#bp-x').onclick=close;
 box.querySelector('#bp-save').onclick=()=>{const o={id:b.id||'b'+Date.now(),date:box.querySelector('#bp-date').value||today()};for(const [k] of BF){const v=box.querySelector('#bp-'+k).value;if(v!=='')o[k]=+v}
  bodies=bodies.filter(x=>x.id!==o.id);bodies.push(o);saveBodies();pushLog('body',o.id,o);if(o.w){profile.nut=profile.nut||{};profile.nut.w=o.w;saveProfile()}close();render()};
 const del=box.querySelector('#bp-del');if(del)del.onclick=()=>{bodies=bodies.filter(x=>x.id!==b.id);saveBodies();dropLog('body',b.id);close();render()}};
const parseInbody=txt=>{const t=txt.replace(/[|｜]/g,' ').replace(/(\d),(\d{3})(?!\d)/g,'$1$2').replace(/,/g,'.');const lines=t.split(/\n/);const o={};
 const PAT={w:/체\s*중(?!\s*조절)/,smm:/골\s*격\s*근\s*량/,fat:/체\s*지\s*방\s*량/,pbf:/체\s*지\s*방\s*률|PBF/i,bmi:/BMI|신체\s*질량/i,bmr:/기\s*초\s*대\s*사\s*량/,vfl:/내\s*장\s*지\s*방\s*레\s*벨/,tbw:/체\s*수\s*분/,score:/인\s*바\s*디\s*점\s*수|InBody\s*Score/i};
 const RNG={w:[25,250],smm:[8,80],fat:[1,120],pbf:[2,70],bmi:[10,60],bmr:[700,3500],vfl:[1,20],tbw:[10,90],score:[20,120]};
 for(const [k,re] of Object.entries(PAT)){for(let i=0;i<lines.length&&o[k]==null;i++){const m=lines[i].match(re);if(!m)continue;const rest=(lines[i].slice(m.index+m[0].length)+' '+(lines[i+1]||'')).match(/\d+(?:\.\d+)?/g)||[];for(const n of rest){const v=+n;if(v>=RNG[k][0]&&v<=RNG[k][1]){o[k]=v;break}}}}
 const dm=t.match(/(20\d{2})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);if(dm)o.date=dm[1]+'-'+dm[2].padStart(2,'0')+'-'+dm[3].padStart(2,'0');
 return o};
let tessP=null;
const ocrImage=async file=>{if(!window.Tesseract){await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/tess/tesseract.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
 if(!tessP){const base=location.href.replace(/[#?].*$/,'').replace(/[^/]*$/,'');tessP=Tesseract.createWorker(['kor','eng'],1,{workerPath:base+'vendor/tess/worker.min.js',corePath:base+'vendor/tess/',langPath:base+'vendor/tess/lang',gzip:true})}
 const w=await tessP;await w.setParameters({tessedit_pageseg_mode:'4',preserve_interword_spaces:'1'});
 const cnt=t=>Object.keys(parseInbody(t)).filter(k=>k!=='date').length;const outs=[];
 // 글자 크기에 따라 인식률이 크게 달라서 크기를 바꿔 가며 읽고, 가장 많이 읽힌 결과를 앞에 둠
 for(const side of [1600,2200,1200]){const img=await prepImg(file,side);const t=(await w.recognize(img)).data.text;outs.push([cnt(t),t]);if(outs[outs.length-1][0]>=8)break}
 outs.sort((x,y)=>y[0]-x[0]);return outs.map(x=>x[1]).join('\n')};
// 긴 변을 side 픽셀로 맞추고 흑백으로 바꿈
const prepImg=async(file,side)=>{try{const bmp=await createImageBitmap(file);const k=side/Math.max(bmp.width,bmp.height);const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bmp,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height),a=d.data;for(let i=0;i<a.length;i+=4){a[i]=a[i+1]=a[i+2]=.299*a[i]+.587*a[i+1]+.114*a[i+2]}x.putImageData(d,0,0);return c}catch(e){return file}};

// ---------- food photo (on-device, free) ----------
let fcP=null,fcState=null;
const fcLoad=()=>fcP||(fcP=(async()=>{const base=location.href.replace(/[#?].*$/,'').replace(/[^/]*$/,'');
 if(!window.ort)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/ort/ort.wasm.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
 ort.env.wasm.wasmPaths=base+'vendor/ort/';ort.env.wasm.numThreads=1;
 const [sess,C]=await Promise.all([ort.InferenceSession.create(base+'vendor/foodclip/vision_fp16.onnx',{executionProviders:['wasm']}),fetch('data/foodclip.json').then(r=>r.json())]);
 const raw=atob(C.q);const Q=new Int8Array(raw.length);for(let i=0;i<raw.length;i++)Q[i]=(raw.charCodeAt(i)<<24)>>24;
 return{sess,C,Q}})().catch(e=>{fcP=null;throw e}));
// 사진을 짧은 변 256px로 줄이고 가운데를 잘라 모델에 넣은 뒤, 음식별 기준 벡터와 비교
const fcRun=async file=>{const{sess,C,Q}=await fcLoad();const bmp=await createImageBitmap(file);const S=256,k=S/Math.min(bmp.width,bmp.height),w=bmp.width*k,h=bmp.height*k;
 const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bmp,(S-w)/2,(S-h)/2,w,h);
 const d=x.getImageData(0,0,S,S).data,N=S*S,px=new Float32Array(3*N);for(let i=0;i<N;i++){px[i]=d[i*4]/255;px[N+i]=d[i*4+1]/255;px[2*N+i]=d[i*4+2]/255}
 const out=await sess.run({pixel_values:new ort.Tensor('float32',px,[1,3,S,S])});const e=out.image_embeds.data;let nn=0;for(const v of e)nn+=v*v;nn=Math.sqrt(nn);
 const D=C.dim;return C.names.map((n,j)=>{let s=0;for(let t=0;t<D;t++)s+=Q[j*D+t]*e[t];return{n,q:C.qs[j],s:s*C.scale[j]/nn*C.A[j]+C.B[j]}}).sort((a,b)=>b.s-a.s).slice(0,6)};

// ---------- social ----------
let socTab='friends',peer=null,peerData=null,inbox={req:[],friends:[],coachOf:[],members:[],assign:[],chs:[]},chBoard=null,chSort='att',myComments={};
const sbq=async p=>{const r=await p;if(r.error)throw r.error;return r.data};
const loadInbox=async()=>{if(!SB||!uid)return;lastInbox=Date.now();try{
 const fr=await sbq(SB.from('friendships').select('*'));const ids=[...new Set(fr.flatMap(f=>[f.a,f.b]).filter(x=>x!==uid))];
 const cl=await sbq(SB.from('coach_links').select('*'));const ids2=[...new Set(cl.flatMap(c=>[c.coach,c.member]).filter(x=>x!==uid))];
 const all=[...new Set([...ids,...ids2])];const pp=all.length?await sbq(SB.from('public_profiles').select('user_id,nickname,code,is_coach').in('user_id',all)):[];const P=Object.fromEntries(pp.map(p=>[p.user_id,p]));
 const nm=id=>(P[id]&&P[id].nickname)||'이름 없음';
 inbox.req=fr.filter(f=>f.status==='pending'&&f.b===uid).map(f=>({id:f.id,who:f.a,name:nm(f.a)}));
 inbox.sent=fr.filter(f=>f.status==='pending'&&f.a===uid).map(f=>({id:f.id,who:f.b,name:nm(f.b)}));
 inbox.friends=fr.filter(f=>f.status==='accepted').map(f=>{const w=f.a===uid?f.b:f.a;return{id:f.id,who:w,name:nm(w)}});
 inbox.coachOf=cl.filter(c=>c.member===uid).map(c=>({who:c.coach,name:nm(c.coach)}));
 inbox.members=cl.filter(c=>c.coach===uid).map(c=>({who:c.member,name:nm(c.member)}));
 inbox.assign=await sbq(SB.from('assignments').select('*').eq('member',uid).eq('done',false).order('created_at',{ascending:false}));
 const cm=await sbq(SB.from('challenge_members').select('challenge_id').eq('user_id',uid));inbox.chs=cm.length?await sbq(SB.from('challenges').select('*').in('id',cm.map(x=>x.challenge_id)).order('start_date',{ascending:false})):[];
 const cs=await sbq(SB.from('comments').select('*').eq('owner',uid).order('created_at',{ascending:true}).limit(500));myComments={};for(const c of cs)(myComments[c.session_id]=myComments[c.session_id]||[]).push({...c,name:c.author===uid?'나':nm(c.author)});
 if(['social','home','history'].includes(tab)&&!(tab==='home'&&active))render()}catch(e){}};
const shareLabels=[['log','운동 일지·PR'],['orm','1RM'],['fb','운동 후 피드백 (RPE·근육통·수면·메모)'],['nut','식단'],['body','인바디']];
const prOf=ss=>{const best={};for(const s of [...ss].sort((a,b)=>(a.date>b.date?1:-1)))for(const e of s.ex||[]){if(!LIFT_OF[e.n])continue;const v=Math.max(0,...e.sets.map(t=>e1(+t.w,+t.r)));if(v>(best[e.n]||{v:0}).v)best[e.n]={v,date:s.date}}return best};
const sessCard=(s,owner,canComment)=>{const f=s.fb;return`<div class="hist"><div class="exh"><b>${esc(s.title||'')}</b><span class="mute sm num">${esc(s.date)}</span></div><p class="sm mute num">${(s.ex||[]).map(e=>esc(e.n)+' '+e.sets.length+'세트 · 최고 '+fmt(Math.max(0,...e.sets.map(t=>+t.w||0)))+'kg').join(' / ')}</p><p class="sm num">볼륨 ${Math.round(vol(s)).toLocaleString()}kg${(s.prs||[]).length?' <span class="pr">· PR '+s.prs.length+'</span>':''}</p>${f?`<p class="sm mute">세션 RPE ${f.srpe||'–'} · 근육통 ${f.sore??'–'} · 컨디션 ${f.cond||'–'}${f.note?' · '+esc(f.note):''}</p>`:''}
 ${canComment?`<div class="cmts" data-cs="${esc(s.id)}"></div><div class="row" style="gap:6px"><input placeholder="응원·코멘트 남기기" id="cm-${esc(s.id)}" style="flex:1;min-height:38px"><button class="btn sm" data-cmt="${esc(s.id)}" data-owner="${esc(owner)}" style="min-height:38px">보내기</button></div>`:''}</div>`};
const peerView=()=>{const p=peer,d=peerData;if(!d)return`<button class="btn" data-peerx="1">← 돌아가기</button><p class="mute">불러오는 중…</p>`;if(d.err)return`<button class="btn" data-peerx="1">← 돌아가기</button><p>${esc(d.err)}</p>`;
 const ss=d.sessions||[];const wk=bucketKey(today(),'w');const tw=ss.filter(s=>bucketKey(s.date,'w')===wk);const pr=prOf(ss);
 const lastBody=(d.body||[]).slice(-1)[0];const days7=(d.days||[]).filter(x=>x.date>=addDays(today(),-6));const avg=days7.length?sumItems(days7.flatMap(x=>x.items)):null;
 return`<button class="btn" data-peerx="1">← 돌아가기</button><h2 style="margin-top:12px">${esc(p.name)}${d.coach?' <span class="sm mute">· 내 회원</span>':''}</h2>
 ${d.share.log?`<div class="tiles">${dTile('이번 주 세션',tw.length+'회')}${dTile('이번 주 볼륨',Math.round(tw.reduce((a,s)=>a+vol(s),0)).toLocaleString()+'kg')}${dTile('전체 세션',ss.length+'회')}</div>`:'<p class="mute sm">운동 일지는 비공개예요.</p>'}
 ${d.orm?`<p class="sm">1RM: ${Object.entries(LIFTS).map(([k,n])=>n+' '+(d.orm[k]??'–')+'kg').join(' · ')}</p>`:''}
 ${Object.keys(pr).length?`<h3>추정 1RM 최고 기록</h3><p class="sm num">${Object.entries(pr).map(([n,x])=>esc(n)+' '+fmt(Math.round(x.v*10)/10)+'kg ('+esc(x.date)+')').join('<br>')}</p>`:''}
 ${avg?`<h3>최근 7일 식단</h3><p class="sm num">하루 평균 ${Math.round(avg.kcal/days7.length).toLocaleString()}kcal · 단백질 ${Math.round(avg.p/days7.length)}g (${days7.length}일 기록)</p>`:''}
 ${lastBody?`<h3>최근 인바디 (${esc(lastBody.date)})</h3><p class="sm num">체중 ${lastBody.w??'–'}kg · 골격근 ${lastBody.smm??'–'}kg · 체지방률 ${lastBody.pbf??'–'}%</p>`:''}
 ${d.coach?`<h3>프로그램 배정</h3><div class="grid2"><label class="f" style="grid-column:1/-1">프로그램<input id="as-prog" list="proglist" placeholder="프로그램 이름 검색"></label><label class="f">시작 주차<input id="as-w" type="number" value="1"></label><label class="f">시작 일차<input id="as-d" type="number" value="1"></label><label class="f" style="grid-column:1/-1">메모<input id="as-note" placeholder="예: 스쿼트 1RM 120으로 다시 테스트 후 시작"></label></div><datalist id="proglist">${allProgs().slice(0,400).map(x=>`<option value="${esc(x.name)}">`).join('')}</datalist><p></p><button class="btn pri" data-assign="${esc(p.who)}">이 회원에게 배정</button><p id="as-msg" class="note"></p>`:''}
 ${ss.length?`<h3>운동 일지</h3>${ss.slice(0,20).map(s=>sessCard(s,p.who,true)).join('')}`:''}`};
const fillComments=async()=>{const els=document.querySelectorAll('.cmts');if(!els.length||!SB||!uid)return;const ids=[...els].map(e=>e.dataset.cs);const owner=peer?peer.who:uid;
 try{const cs=await sbq(SB.from('comments').select('*').eq('owner',owner).in('session_id',ids).order('created_at'));const names={[uid]:'나'};for(const f of [...inbox.friends,...inbox.members,...inbox.coachOf])names[f.who]=f.name;
  for(const e of els){const l=cs.filter(c=>c.session_id===e.dataset.cs);e.innerHTML=l.map(c=>`<p class="sm cmt"><b>${esc(names[c.author]||'친구')}</b> ${esc(c.body)}</p>`).join('')}}catch(e){}};
const chStats=(m,c)=>{const p=findProg(c.prog_id);const plan=c.weeks*((p&&p.per)||3);const ss=m.sessions;const v=ss.reduce((a,s)=>a+vol(s),0);
 const b0=prOf(m.base),b1=prOf([...m.base,...ss]);const gains=Object.keys(LIFTS).map(k=>LIFTS[k]).filter(n=>b0[n]&&b1[n]).map(n=>(b1[n].v/b0[n].v-1)*100);
 const wks=new Set(ss.map(s=>Math.floor((dayN(s.date)-dayN(c.start_date))/7)));let streak=0;const cur=Math.min(c.weeks-1,Math.floor((dayN(today())-dayN(c.start_date))/7));for(let w=cur;w>=0&&wks.has(w);w--)streak++;
 return{name:m.nickname||'이름 없음',me:m.user_id===uid,n:ss.length,att:plan?ss.length/plan*100:0,vol:v,gain:gains.length?gains.reduce((a,b)=>a+b,0)/gains.length:null,streak}};
const chView=c=>{const b=chBoard;if(!b)return`<button class="btn" data-chx="1">← 돌아가기</button><p class="mute">불러오는 중…</p>`;
 const st=b.map(m=>chStats(m,c));const key={att:'att',vol:'vol',gain:'gain',streak:'streak'}[chSort];st.sort((x,y)=>(y[key]??-1e9)-(x[key]??-1e9));
 const end=addDays(c.start_date,c.weeks*7-1);
 return`<button class="btn" data-chx="1">← 돌아가기</button><h2 style="margin-top:12px">${esc(c.name)}</h2><p class="sm mute">${esc(c.prog_name)} · ${esc(c.start_date)} ~ ${esc(end)} (${c.weeks}주) · 초대 코드 <b class="num">${esc(c.code)}</b></p>
 <div class="seg" style="margin:10px 0">${[['att','출석률'],['vol','총 볼륨'],['gain','1RM 상승률'],['streak','연속 출석 주']].map(([k,l])=>`<button data-chs="${k}" aria-pressed="${chSort===k}">${l}</button>`).join('')}</div>
 <div class="scroll"><table><thead><tr><th>순위</th><th>이름</th><th class="r">출석</th><th class="r">볼륨</th><th class="r">1RM 상승</th><th class="r">연속</th></tr></thead><tbody>${st.map((s,i)=>`<tr${s.me?' style="font-weight:700"':''}><td class="num">${i+1}</td><td>${esc(s.name)}${s.me?' (나)':''}</td><td class="r num">${Math.round(s.att)}% <span class="mute">(${s.n}회)</span></td><td class="r num">${Math.round(s.vol/100)/10}t</td><td class="r num">${s.gain==null?'–':(s.gain>=0?'+':'')+r1(s.gain)+'%'}</td><td class="r num">${s.streak}주</td></tr>`).join('')}</tbody></table></div>
 <p class="note">출석률은 계획된 세션(주 ${(findProg(c.prog_id)||{}).per||3}회 × ${c.weeks}주) 대비 완료 세션이에요. 1RM 상승률은 시작 전 6주 최고 추정 1RM 대비, 3대·OHP 평균이라 체급이 달라도 비교할 수 있어요. 챌린지에 참가하면 이 프로그램 기록이 참가자에게 보여요(피드백 제외).</p>
 <button class="btn" data-chleave="${esc(c.id)}">챌린지 나가기</button>`};
views.social=()=>{
 if(!SB)return'<h2>함께</h2><p class="mute">로그인 기능이 꺼져 있어요.</p>';
 if(!uid)return`<h2>함께</h2><div class="card"><b>로그인하면 친구, 챌린지, 코치 기능을 쓸 수 있어요.</b><p></p><button class="btn pri" data-go="me">로그인하기</button></div>`;
 if(peer)return peerView();
 if(socTab==='ch'&&chBoard&&chBoard.c)return chView(chBoard.c);
 const sub=`<div class="seg" style="margin:6px 0 14px">${[['friends','친구'],['ch','챌린지'],['coach','코치'],['me','내 공개 설정']].map(([k,l])=>`<button data-st="${k}" aria-pressed="${socTab===k}">${l}${k==='friends'&&inbox.req.length?' <span class="pr">'+inbox.req.length+'</span>':''}</button>`).join('')}</div>`;
 let h=`<h2>함께</h2>${sub}`;
 if(socTab==='friends'){h+=`<div class="card"><p class="sm mute">내 친구 코드</p><p class="big num" style="font-size:32px">${esc(pub?pub.code:'…')}</p><p class="sm mute">친구에게 이 코드를 알려 주거나, 친구 코드를 넣어 요청하세요. 서로 수락해야 기록이 보여요.</p>
  <div class="row" style="gap:6px"><input id="fr-code" placeholder="친구 코드 6자리" maxlength="6" style="flex:1;text-transform:uppercase"><button class="btn pri" id="fr-add">친구 요청</button></div><p id="fr-msg" class="note"></p></div>
  ${inbox.req.length?`<h3>받은 요청</h3>${inbox.req.map(r=>`<div class="fi"><b>${esc(r.name)}</b><span class="row" style="gap:6px"><button class="btn sm pri" data-facc="${r.id}">수락</button><button class="btn sm" data-fdel2="${r.id}">거절</button></span></div>`).join('')}`:''}
  ${(inbox.sent||[]).length?`<h3>보낸 요청</h3>${inbox.sent.map(r=>`<div class="fi"><span>${esc(r.name)} <span class="sm mute">수락 대기</span></span><button class="btn sm" data-fdel2="${r.id}">취소</button></div>`).join('')}`:''}
  <h3>친구 ${inbox.friends.length}명</h3>${inbox.friends.map(f=>`<div class="fi"><button class="lnk" data-peer="${esc(f.who)}" data-pn="${esc(f.name)}"><b>${esc(f.name)}</b> <span class="sm mute">기록 보기 →</span></button><button class="x" data-fdel2="${f.id}" aria-label="친구 끊기" title="친구 끊기">×</button></div>`).join('')||'<p class="mute sm">아직 친구가 없어요.</p>'}`}
 else if(socTab==='ch'){const cur=profile.prog&&findProg(profile.prog.id);h+=`<div class="card"><b>새 챌린지 만들기</b><div class="grid2" style="margin-top:8px"><label class="f" style="grid-column:1/-1">이름<input id="ch-name" placeholder="예: 1월 GZCLP 같이 하기"></label><label class="f" style="grid-column:1/-1">프로그램<input id="ch-prog" list="proglist2" value="${esc(cur?cur.name:'')}"></label><label class="f">시작일<input id="ch-start" type="date" value="${today()}"></label><label class="f">기간 (주)<input id="ch-weeks" type="number" value="${cur?cur.weeks:8}"></label></div><datalist id="proglist2">${allProgs().slice(0,400).map(x=>`<option value="${esc(x.name)}">`).join('')}</datalist><p></p><button class="btn pri" id="ch-make">만들기</button></div>
  <div class="card"><b>초대 코드로 참가</b><div class="row" style="gap:6px;margin-top:8px"><input id="ch-code" placeholder="챌린지 코드" maxlength="6" style="flex:1;text-transform:uppercase"><button class="btn" id="ch-join">참가</button></div><p id="ch-msg" class="note"></p></div>
  <h3>내 챌린지</h3>${inbox.chs.map(c=>`<div class="fi"><button class="lnk" data-ch="${esc(c.id)}"><b>${esc(c.name)}</b><br><span class="sm mute">${esc(c.prog_name)} · ${esc(c.start_date)}부터 ${c.weeks}주 · 코드 ${esc(c.code)}</span></button></div>`).join('')||'<p class="mute sm">참가한 챌린지가 없어요.</p>'}`}
 else if(socTab==='coach'){h+=`<div class="card"><b>내 코치</b>${inbox.coachOf.length?inbox.coachOf.map(c=>`<div class="fi"><span>${esc(c.name)}</span><button class="btn sm" data-unc="${esc(c.who)}">연결 끊기</button></div>`).join(''):'<p class="sm mute">코치에게 받은 코치 코드를 넣으면 연결돼요. 연결된 코치는 내 운동·피드백·식단·인바디를 모두 볼 수 있고, 프로그램을 배정하고 코멘트를 남길 수 있어요.</p>'}
  <div class="row" style="gap:6px;margin-top:8px"><input id="co-code" placeholder="코치 코드" maxlength="6" style="flex:1;text-transform:uppercase"><button class="btn" id="co-link">코치 연결</button></div><p id="co-msg" class="note"></p></div>
  <div class="card"><b>코치 모드</b><p class="sm mute">켜면 내 코드가 코치 코드로도 쓰여요. 회원이 내 코드를 넣으면 회원 목록에 나타나요.</p><button class="btn${pub&&pub.is_coach?'':' pri'}" id="co-toggle">${pub&&pub.is_coach?'코치 모드 끄기':'코치 모드 켜기'}</button>${pub&&pub.is_coach?`<p class="sm" style="margin-top:8px">코치 코드 <b class="num">${esc(pub.code)}</b></p>`:''}</div>
  ${pub&&pub.is_coach?`<h3>회원 ${inbox.members.length}명</h3>${inbox.members.map(m=>`<div class="fi"><button class="lnk" data-peer="${esc(m.who)}" data-pn="${esc(m.name)}"><b>${esc(m.name)}</b> <span class="sm mute">대시보드·일지 보기 →</span></button></div>`).join('')||'<p class="mute sm">아직 연결된 회원이 없어요.</p>'}`:''}`}
 else{const sh=(pub&&pub.share)||{};h+=`<div class="card"><label class="f">닉네임 (친구·챌린지에 보이는 이름)<input id="pb-nick" value="${esc(pub?pub.nickname:'')}" maxlength="20"></label><p></p>
  <p class="sm"><b>친구에게 공개할 항목</b></p>${shareLabels.map(([k,l])=>`<label class="chkrow"><input type="checkbox" data-sh="${k}"${sh[k]?' checked':''}> ${l}</label>`).join('')}
  <p class="note">코치에게는 연결한 순간부터 전부 보여요. 챌린지 참가자에게는 그 프로그램 운동 기록만 보여요.</p><button class="btn pri" id="pb-save">저장</button><p id="pb-msg" class="note"></p></div>`}
 return h};
const findByCode=async code=>{const c=code.trim().toUpperCase();if(c.length<4)return null;const r=await sbq(SB.from('public_profiles').select('user_id,nickname,is_coach').eq('code',c).maybeSingle());return r};
let flash=null,lastInbox=0;
const socialClick=async(t,ds)=>{const msg=(id,s)=>{flash={id,s};const e=document.getElementById(id);if(e)e.textContent=s};
 try{
 if(ds.st){socTab=ds.st;chBoard=null;lastInbox=0;return render()}
 if(ds.peer){peer={who:ds.peer,name:ds.pn};peerData=null;render();window.scrollTo(0,0);try{peerData=await sbq(SB.rpc('peer_view',{target:ds.peer}))}catch(e){peerData={err:'기록을 볼 수 없어요. 친구 수락이 끝났는지 확인해 주세요.'}}render();fillComments();return}
 if(ds.peerx){peer=null;peerData=null;return render()}
 if(t.id==='fr-add'){const p=await findByCode($('#fr-code').value);if(!p)return msg('fr-msg','그 코드의 사용자를 찾지 못했어요.');if(p.user_id===uid)return msg('fr-msg','내 코드예요.');
  if(inbox.friends.some(f=>f.who===p.user_id))return msg('fr-msg','이미 친구예요.');const rev=inbox.req.find(r=>r.who===p.user_id);if(rev){await sbq(SB.from('friendships').update({status:'accepted'}).eq('id',rev.id));await loadInbox();return}
  await sbq(SB.from('friendships').insert({a:uid,b:p.user_id}));msg('fr-msg',(p.nickname||'상대')+'님에게 요청을 보냈어요.');return loadInbox()}
 if(ds.facc){await sbq(SB.from('friendships').update({status:'accepted'}).eq('id',+ds.facc));return loadInbox()}
 if(ds.fdel2){if(!t.dataset.sure){t.dataset.sure='1';t.textContent='정말?';return}await sbq(SB.from('friendships').delete().eq('id',+ds.fdel2));return loadInbox()}
 if(t.id==='pb-save'){const share={};for(const c of document.querySelectorAll('[data-sh]'))share[c.dataset.sh]=c.checked;pub=await sbq(SB.from('public_profiles').update({nickname:$('#pb-nick').value.trim(),share,updated_at:new Date().toISOString()}).eq('user_id',uid).select().single());ls.set('bk_pub',pub);return msg('pb-msg','저장했어요.')}
 if(t.id==='co-toggle'){pub=await sbq(SB.from('public_profiles').update({is_coach:!(pub&&pub.is_coach)}).eq('user_id',uid).select().single());ls.set('bk_pub',pub);return render()}
 if(t.id==='co-link'){const p=await findByCode($('#co-code').value);if(!p||!p.is_coach)return msg('co-msg','코치 코드를 찾지 못했어요. 코치가 코치 모드를 켰는지 확인해 주세요.');if(p.user_id===uid)return msg('co-msg','내 코드예요.');await sbq(SB.from('coach_links').insert({coach:p.user_id,member:uid}));msg('co-msg',(p.nickname||'코치')+' 코치와 연결됐어요.');return loadInbox()}
 if(ds.unc){if(!t.dataset.sure){t.dataset.sure='1';t.textContent='끊을까요?';return}await sbq(SB.from('coach_links').delete().eq('coach',ds.unc).eq('member',uid));return loadInbox()}
 if(ds.assign){const nm=$('#as-prog').value.trim();const p=allProgs().find(x=>x.name===nm);if(!p)return msg('as-msg','목록에서 프로그램을 골라 주세요.');await sbq(SB.from('assignments').insert({coach:uid,member:ds.assign,data:{prog:p.id,name:p.name,w:Math.max(1,+$('#as-w').value||1),d:Math.max(1,+$('#as-d').value||1),note:$('#as-note').value.trim()}}));return msg('as-msg','배정했어요. 회원의 오늘 운동 화면에 표시돼요.')}
 if(ds.cmt){const inp=document.getElementById('cm-'+ds.cmt);const body=inp.value.trim();if(!body)return;await sbq(SB.from('comments').insert({owner:ds.owner,session_id:ds.cmt,author:uid,body}));inp.value='';if(ds.owner===uid){await loadInbox()}return fillComments()}
 if(t.id==='ch-make'){const nm=$('#ch-prog').value.trim();const p=allProgs().find(x=>x.name===nm);if(!p)return msg('ch-msg','목록에서 프로그램을 골라 주세요.');const c=await sbq(SB.from('challenges').insert({owner:uid,name:$('#ch-name').value.trim()||p.name+' 챌린지',prog_id:p.id,prog_name:p.name,start_date:$('#ch-start').value||today(),weeks:Math.max(1,Math.min(52,+$('#ch-weeks').value||8))}).select().single());await sbq(SB.from('challenge_members').insert({challenge_id:c.id,user_id:uid}));await loadInbox();return msg('ch-msg','만들었어요. 초대 코드: '+c.code)}
 if(t.id==='ch-join'){const code=$('#ch-code').value.trim().toUpperCase();const c=await sbq(SB.from('challenges').select('*').eq('code',code).maybeSingle());if(!c)return msg('ch-msg','챌린지를 찾지 못했어요.');if(!inbox.chs.some(x=>x.id===c.id))await sbq(SB.from('challenge_members').insert({challenge_id:c.id,user_id:uid}));await loadInbox();return msg('ch-msg',c.name+'에 참가했어요.')}
 if(ds.ch){const c=inbox.chs.find(x=>x.id===ds.ch);chBoard=null;render();const b=await sbq(SB.rpc('challenge_board',{cid:c.id}));chBoard=b;chBoard.c=c;return render()}
 if(ds.chs){chSort=ds.chs;return render()}
 if(ds.chx){chBoard=null;return render()}
 if(ds.chleave){if(!t.dataset.sure){t.dataset.sure='1';t.textContent='나갈까요?';return}await sbq(SB.from('challenge_members').delete().eq('challenge_id',ds.chleave).eq('user_id',uid));chBoard=null;return loadInbox()}
 if(ds.asgo){const a=inbox.assign.find(x=>String(x.id)===ds.asgo);if(!a)return;const p=findProg(a.data.prog);if(!p)return;profile.prog={id:p.id,w:a.data.w||1,d:a.data.d||1};saveProfile();await sbq(SB.from('assignments').update({done:true}).eq('id',a.id));await loadInbox();return render()}
 }catch(e){const m=String(e&&e.message||e);const el=document.querySelector('#fr-msg,#co-msg,#ch-msg,#pb-msg,#as-msg');if(el)el.textContent='문제가 생겼어요: '+(/duplicate|unique/i.test(m)?'이미 요청했거나 연결돼 있어요.':m)}};

// ---------- hooks into existing views ----------
{const _h=views.home;views.home=()=>{const h=_h();if(active)return h;const as=(inbox.assign||[]).map(a=>`<div class="card"><p class="mute sm">코치가 배정한 프로그램</p><b>${esc(a.data.name)}</b> <span class="sm mute">${a.data.w}주 ${a.data.d}일차부터</span>${a.data.note?`<p class="sm">${esc(a.data.note)}</p>`:''}<button class="btn pri" data-asgo="${a.id}">이 프로그램으로 시작</button></div>`).join('');return as+h}}
{const _h=views.history;views.history=()=>{let h=_h();h=h.replace('<h3>운동 일지</h3>',bodySection()+'<h3>운동 일지</h3>');return h}}
{const _d=views.dash;views.dash=()=>{let h=_d();const bs=[...bodies].sort((a,b)=>a.date>b.date?1:-1);const ds=Object.values(days).filter(d=>d.items.length).sort((a,b)=>a.date>b.date?1:-1).slice(-28);const tg=nutTarget();
 DCH.kcal={type:'line',series:[{name:'칼로리',col:'var(--red)',pts:ds.map(d=>Math.round(sumItems(d.items).kcal))},...(tg?[{name:'목표',col:'var(--steel)',pts:ds.map(()=>tg.kcal)}]:[])],labels:ds.map(d=>d.date.slice(5).replace('-','/')),unit:''};
 DCH.prot={type:'line',series:[{name:'단백질',col:'var(--s2)',pts:ds.map(d=>Math.round(sumItems(d.items).p))},...(tg?[{name:'목표',col:'var(--steel)',pts:ds.map(()=>tg.p)}]:[])],labels:ds.map(d=>d.date.slice(5).replace('-','/')),unit:'g'};
 DCH.bw={type:'line',series:[{name:'체중',col:'var(--red)',pts:bs.map(b=>b.w??null)}],labels:bs.map(b=>b.date.slice(5).replace('-','/')),unit:'kg'};
 DCH.bm={type:'line',series:[{name:'골격근량',col:'var(--s2)',pts:bs.map(b=>b.smm??null)},{name:'체지방량',col:'var(--red)',pts:bs.map(b=>b.fat??null)}],labels:bs.map(b=>b.date.slice(5).replace('-','/')),unit:'kg'};
 const add=`<section class="dcard"><h3>칼로리 <span class="mute sm">최근 28일 기록일</span></h3>${tg?'<div class="legend"><span><i style="background:var(--red)"></i>먹은 칼로리</span><span><i style="background:var(--steel)"></i>목표</span></div>':''}<div class="dfig" data-ch="kcal"></div></section>
 <section class="dcard"><h3>단백질</h3>${tg?'<div class="legend"><span><i style="background:var(--s2)"></i>먹은 단백질</span><span><i style="background:var(--steel)"></i>목표</span></div>':''}<div class="dfig" data-ch="prot"></div></section>
 <section class="dcard"><h3>체중</h3><div class="dfig" data-ch="bw"></div></section>
 <section class="dcard"><h3>골격근량 · 체지방량</h3><div class="legend"><span><i style="background:var(--s2)"></i>골격근량</span><span><i style="background:var(--red)"></i>체지방량</span></div><div class="dfig" data-ch="bm"></div></section>`;
 const i=h.lastIndexOf('<section class="dcard wide"><h3>최근 세션 피드백');return i>0?h.slice(0,i)+add+h.slice(i):h+add}}
{const _m=views.me;views.me=()=>_m().replace('<h3>데이터 백업</h3>',`<h3>소리</h3><label class="chkrow"><input type="checkbox" id="snd"${profile.sound===false?'':' checked'}> 휴식 타이머가 끝나면 소리 내기 (앱을 보고 있을 때만)</label><h3>데이터 백업</h3>`)}

// ---------- events ----------
V.addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;const ds=t.dataset;
 if(ds.ft){foodTab=ds.ft;if(foodTab==='supps'||foodTab==='today')loadSupps().then(()=>tab==='food'&&render());return render()}
 if(ds.fd){foodDate=addDays(foodDate,+ds.fd);return render()}
 if(ds.fadd){foodMeal=ds.fadd;foodQ='';foodPick=null;manual=false;return foodPanel()}
 if(ds.fdel){const d=dayOfD(foodDate);d.items=d.items.filter(x=>x.id!==ds.fdel);saveDay(foodDate);return render()}
 if(ds.stake){const d=dayOfD(foodDate);d.supps=d.supps||[];const i=d.supps.indexOf(ds.stake);if(i<0)d.supps.push(ds.stake);else d.supps.splice(i,1);saveDay(foodDate);return render()}
 if(ds.sg!==undefined){suppG=ds.sg;return render()}
 if(ds.so){suppOpen=suppOpen===ds.so?'':ds.so;return render()}
 if(ds.smy){const a=profile.mysupps=profile.mysupps||[];const i=a.indexOf(ds.smy);if(i<0)a.push(ds.smy);else a.splice(i,1);saveProfile();return render()}
 if(t.id==='n-save'){const g=id=>$(id).value;profile.nut={sex:g('#n-sex'),age:+g('#n-age'),h:+g('#n-h'),w:+g('#n-w'),act:+g('#n-act'),goal:g('#n-goal'),pkg:+g('#n-pkg')};const c=calcTarget(profile.nut);if(c)Object.assign(profile.nut,{kcal:c.kcal,p:c.p,c:c.c,f:c.f});saveProfile();return render()}
 if(t.id==='bd-new')return bodyForm({});
 if(t.id==='bd-photo'){unlockAudio();return $('#bd-file').click()}
 if(ds.bedit){const b=bodies.find(x=>x.id===ds.bedit);if(b)bodyForm(b);return}
 if(['st','peer','peerx','facc','fdel2','unc','assign','cmt','ch','chs','chx','chleave','asgo'].some(k=>ds[k]!==undefined)||['fr-add','pb-save','co-toggle','co-link','ch-make','ch-join'].includes(t.id))return socialClick(t,ds);
});
V.addEventListener('input',ev=>{const t=ev.target;if(t.id==='sp-q'){suppQ=t.value;clearTimeout(t._tm);t._tm=setTimeout(()=>{render();const e=$('#sp-q');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}},250)}});
V.addEventListener('change',async ev=>{const t=ev.target;
 if(t.id==='snd'){profile.sound=t.checked;saveProfile();if(t.checked)beep();return}
 if(t.id==='bd-file'&&t.files[0]){const f=t.files[0];t.value='';bodyForm({},'사진에서 숫자를 읽는 중이에요… 처음에는 글자 인식 데이터를 받느라 30초쯤 걸릴 수 있어요.');
  try{const txt=await ocrImage(f);const o=parseInbody(txt);const n=Object.keys(o).filter(k=>k!=='date').length;bodyForm({...o,raw:txt},n?`${n}개 항목을 읽었어요. <b>저장하기 전에 결과지와 숫자를 꼭 비교해 주세요.</b>`:'숫자를 읽지 못했어요. 결과지가 화면에 꽉 차게, 밝은 곳에서 반듯하게 다시 찍거나 직접 입력해 주세요.')}catch(e){bodyForm({},'사진을 읽지 못했어요: '+esc(String(e&&e.message||e)))}}});
function afterRender(){
 if(tab==='me')for(const e of document.querySelectorAll('#view [id^="m-"]'))if('value' in e&&e.tagName!=='BUTTON')e.dataset.v=e.value;
 if(flash){const e=document.getElementById(flash.id);if(e)e.textContent=flash.s;flash=null}
 if(['social','home'].includes(tab)&&uid&&Date.now()-lastInbox>15000)loadInbox();
 if(tab==='history'&&uid){for(const b of document.querySelectorAll('#view .hist [data-del]')){const id=b.dataset.del;const l=myComments[id];if(!l||!l.length)continue;const box=b.closest('.hist');if(box.querySelector('.cmts'))continue;const d=document.createElement('div');d.className='cmts';d.innerHTML=l.map(c=>`<p class="sm cmt"><b>${esc(c.name)}</b> ${esc(c.body)}</p>`).join('');box.appendChild(d)}}
 if(tab==='social'&&peer&&peerData)fillComments();
}

document.querySelector('nav.tabs').addEventListener('click',()=>{lastInbox=0},true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&uid){lastInbox=0;if(tab==='social'||tab==='home')loadInbox()}});
