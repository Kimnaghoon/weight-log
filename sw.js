const C='wl-v4';
const SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','supabase.js','config.js?v=2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const put=(r,res)=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res};
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 const same=u.origin===location.origin,font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
 if(!same&&!font)return; // never touch Supabase or other API calls
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>put('index.html',res)).catch(()=>caches.match('index.html')));return}
 if(same&&/(index\.html|config\.js)$/.test(u.pathname)){e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>put(r,res)).catch(()=>caches.match(r)));return}
 e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>put(r,res))))});
