/* 🔥 पढ़ाई-मीटर (window.SRD) — 177 MH से (13-12-2026), सब्ज़ी एक्सप्रेस में 15-12-2026 (🟠11, विक्रम जी)।
   सब्ज़ी में: मालिक → रिपोर्ट → "🔥 Firebase पढ़ाई (आज)"; पीली पट्टी के 🔥 देखें से वही खुलता है। मालिक के फ़ोन पर कोई आवाज़/झटका नहीं।
   • हर फ़ोन अपनी Firebase पढ़ाई/लिखाई गिनता है — Query/DocumentReference के get/onSnapshot पर परत (सिर्फ़ सर्वर से आया, फ़ोन की याद नहीं;
     सुनने में docChanges = जितने सच में आए), set/update/delete/add/batch/transaction पर लिखाई। हिस्सा = रास्ता (days-तारीख-bills, photos, presence…)।
   • दिन = Firebase का दिन (अमेरिका के प्रशांत समय की आधी रात = भारत में दोपहर 1:30), फ़ोन की याद `srd_c` में।
   • हर फ़ोन अपना सार हाज़िरी (presence.rd) में भेजता है → मालिक ☰ → 🔥 में सब फ़ोन मिलाकर: हिस्सा-वार, फ़ोन-वार, 50,000/20,000 की पट्टी।
   • आधी सीमा (25 हज़ार पढ़ाई / 10 हज़ार लिखाई) और 80% पर मालिक को एक बार ऊपर पीली पट्टी — सिर्फ़ बताना, कभी कुछ रोकना नहीं (नियम 16)।
   • APK की घंटी-सेवा (OrderRingService) की पूछताछ JS से नहीं गिनती — उसका अंदाज़ा अलग लाइन में (SRD.ringEst)।
   जाँच: tests/reads.py */
(function(){
"use strict";
if(window.SRD)return;
const SRD=window.SRD={LIM:{r:50000,w:20000}};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fmt=n=>{try{return Math.round(+n||0).toLocaleString("en-IN")}catch(e){return String(Math.round(+n||0))}};
/* Firebase का दिन: प्रशांत समय (PST/PDT) की तारीख */
SRD.qday=function(now){const t=now||Date.now();try{const s=new Date(t).toLocaleDateString("en-CA",{timeZone:"America/Los_Angeles"});if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s}catch(e){}
  return new Date(t-8*36e5).toISOString().slice(0,10)};
/* रास्ते से हिस्सा: तारीख → *, लंबी id → * (meta/settings/pub जैसे नाम वाले खाने रहते हैं) */
const NAMED=/^(meta|settings|pub|ownerCfg|rulesv|days)$/;
SRD.norm=function(path){const g=String(path||"").split("/").filter(Boolean).map(x=>x.replace(/\d{4}-\d{2}-\d{2}/g,"*"));if(!g.length)return "?";
  const out=[];for(let i=0;i<g.length;i++){let s=g[i];if(i%2===1){const par=g[i-1];if(NAMED.test(par)){s=s.replace(/_[A-Za-z0-9-]{4,}$/,"_*");if(s.length>18)s="*"}else s="*"}else if(s.length>24)s="*";out.push(s)}
  return out.join("/")};
/* दिखाने के नाम (बाकी रास्ता जैसा का तैसा) */
SRD.NAMES=[[/^days\/\*\/bills/,"🧾 दिन के बिल"],[/^photos/,"📸 फोटो"],[/^items/,"📦 सामान"],[/^pstock/,"📊 स्टॉक"],[/^presence/,"👥 हाज़िरी (साथी लाइव)"],[/^orders/,"🛵 ऑनलाइन ऑर्डर"],
  [/^customers/,"👤 ग्राहक"],[/^ledger/,"📒 उधार"],[/^parties/,"🏢 पार्टी"],[/^batches/,"📦 खेप/बैच"],[/^purchases/,"🛒 खरीद"],[/^suppliers|^supPay/,"🚚 सप्लायर"],[/^settings/,"⚙️ सेटिंग"],
  [/^days\/\*\/meta\/stock/,"📊 दिन का स्टॉक"],[/^days\/\*\/meta/,"🗂️ दिन के खाने (गल्ला/टोकन…)"],[/^days\/\*\/kharch/,"💸 ख़र्च"],[/^days\/\*\/galla|^days\/\*\/gh/,"💵 गल्ला"],
  [/^returns/,"↩️ वापसी"],[/^pay|^payees|^accounts|^unmatched/,"💳 भुगतान"],[/^pub/,"🌐 ग्राहक-पेज (pub)"],[/^priceLog/,"✏️ भाव-बदलाव"],[/^stockLog/,"📜 स्टॉक-लॉग"],[/^staff/,"🧑‍🤝‍🧑 साथी-खाते"],
  [/^mbuys/,"🛍️ बाज़ार खरीद"],[/^counts/,"🔢 गिनती"],[/^transfers/,"📦 चालान"],[/^cancelReq/,"❌ बिल रद्द अर्ज़ी"]];
SRD.name=function(l){for(const [re,n] of SRD.NAMES)if(re.test(l))return n;return l};
/* गिनती की याद */
let C=null,tm=0;const KEY="srd_c";
const fresh=d=>({d,r:0,w:0,p:{},q:{},t0:Date.now()});
function cur(){const d=SRD.qday();if(C&&C.d===d)return C;try{const o=JSON.parse(localStorage.getItem(KEY)||"null");if(o&&o.d===d&&o.p&&o.q){C=o;return C}}catch(e){}C=fresh(d);return C}
SRD.flush=function(){if(tm){clearTimeout(tm);tm=0}try{if(C)localStorage.setItem(KEY,JSON.stringify(C))}catch(e){}};
const save=()=>{if(!tm)tm=setTimeout(SRD.flush,8000)};
const trim=m=>{const k=Object.keys(m);if(k.length<=70)return;k.sort((a,b)=>m[a]-m[b]);let s=0;k.slice(0,k.length-60).forEach(x=>{if(x==="बाकी")return;s+=m[x];delete m[x]});m["बाकी"]=(m["बाकी"]||0)+s};
SRD.add=function(kind,path,n){n=Math.round(+n||0);if(n<=0)return;const c=cur(),l=SRD.norm(path);if(kind==="w"){c.w+=n;c.q[l]=(c.q[l]||0)+n;trim(c.q)}else{c.r+=n;c.p[l]=(c.p[l]||0)+n;trim(c.p)}
  save();if(!SRD._ck){SRD._ck=setTimeout(()=>{SRD._ck=0;try{SRD.check()}catch(e){}},4000)}};
SRD.mine=()=>cur();
SRD.reset=function(){C=fresh(SRD.qday());SRD.flush()};
/* हाज़िरी में भेजने का सार (index.html beat) */
const top=(m,k)=>Object.entries(m||{}).sort((a,b)=>b[1]-a[1]).slice(0,k).map(([l,v])=>[l,v]);
SRD.beat=function(){try{const c=cur();return {rd:{d:c.d,r:c.r,w:c.w,top:top(c.p,8),tw:top(c.q,5),ts:Date.now()}}}catch(e){return {}}};

/* ================= परत: Firestore की पढ़ाई/लिखाई ================= */
const qPath=q=>{try{if(q&&typeof q.path==="string")return q.path}catch(e){}
  try{const p=q._delegate._query.path;if(p.canonicalString)return p.canonicalString();if(p.toArray)return p.toArray().join("/")}catch(e){}
  try{const cg=q._delegate._query.collectionGroup;if(cg)return cg}catch(e){}return ""};
const snapPath=(s,q)=>{const p=qPath(q);if(p)return p;try{const d=(s.docs||[])[0];if(d&&d.ref&&d.ref.parent)return d.ref.parent.path}catch(e){}return "query"};
/* सुनना: पहली सर्वर-खबर = जितने आए (खाली नतीजा भी 1), फिर हर बार docChanges */
function wrapNext(fn,isQ,self){let first=true;return function(s){try{const m=s&&s.metadata||{};if(!m.fromCache&&!m.hasPendingWrites){
      if(isQ){let n=0;try{n=s.docChanges().length}catch(e){n=s.size||0}if(first&&n===0)n=1;if(n)SRD.add("r",snapPath(s,self),n)}else SRD.add("r",self.path,1);first=false}}catch(e){}
    return fn.apply(this,arguments)}}
function wrapSnap(P,isQ){if(!P||!P.onSnapshot||P.onSnapshot._srd)return;const o=P.onSnapshot;
  P.onSnapshot=function(...a){try{const i=a.findIndex(x=>typeof x==="function"||(x&&typeof x==="object"&&typeof x.next==="function"));
      if(i>=0){if(typeof a[i]==="function")a[i]=wrapNext(a[i],isQ,this);else{const ob=a[i];a[i]=Object.assign({},ob,{next:wrapNext(ob.next.bind(ob),isQ,this)})}}}catch(e){}
    return o.apply(this,a)};P.onSnapshot._srd=1}
function wrapGet(P,isQ){if(!P||!P.get||P.get._srd)return;const o=P.get;
  P.get=function(...a){const self=this;const r=o.apply(this,a);try{if(r&&r.then)r.then(s=>{try{const m=s&&s.metadata||{};if(m.fromCache)return;if(isQ)SRD.add("r",snapPath(s,self),Math.max(1,s.size||0));else SRD.add("r",self.path,1)}catch(e){}},()=>{})}catch(e){}return r};P.get._srd=1}
function wrapW(P,names,refIdx){if(!P)return;names.forEach(nm=>{const o=P[nm];if(typeof o!=="function"||o._srdw)return;
  P[nm]=function(...a){try{const ref=refIdx<0?this:a[refIdx];const p=refIdx<0&&nm==="add"?(this.path||"")+"/*":ref&&ref.path;SRD.add("w",p||"?",1)}catch(e){}return o.apply(this,a)};P[nm]._srdw=1})}
function wrapTxGet(P){if(!P||!P.get||P.get._srd)return;const o=P.get;P.get=function(ref){const r=o.apply(this,arguments);try{if(r&&r.then)r.then(()=>{try{SRD.add("r",ref&&ref.path||"tx",1)}catch(e){}},()=>{})}catch(e){}return r};P.get._srd=1}
SRD.hook=function(){try{const F=window.firebase&&firebase.firestore;if(!F)return false;
    if(F.Query){wrapSnap(F.Query.prototype,true);wrapGet(F.Query.prototype,true)}
    if(F.CollectionReference){const P=F.CollectionReference.prototype;if(Object.prototype.hasOwnProperty.call(P,"onSnapshot"))wrapSnap(P,true);if(Object.prototype.hasOwnProperty.call(P,"get"))wrapGet(P,true);wrapW(P,["add"],-1)}
    if(F.DocumentReference){const P=F.DocumentReference.prototype;wrapSnap(P,false);wrapGet(P,false);wrapW(P,["set","update","delete"],-1)}
    if(F.WriteBatch)wrapW(F.WriteBatch.prototype,["set","update","delete"],0);
    if(F.Transaction){wrapW(F.Transaction.prototype,["set","update","delete"],0);wrapTxGet(F.Transaction.prototype)}
    SRD.hooked=true;return true}catch(e){return false}};
SRD.hook();setTimeout(SRD.hook,1500);
document.addEventListener("visibilitychange",()=>{if(document.hidden)SRD.flush()});
window.addEventListener("pagehide",()=>SRD.flush());

/* ================= सब फ़ोन मिलाकर (मालिक) ================= */
const own=()=>{try{return typeof S!=="undefined"&&!!S.isOwner}catch(e){return false}};
const me=()=>{try{return typeof biller==="function"?String(biller()||""):""}catch(e){return ""}};
SRD.phones=function(){const d=SRD.qday(),out=[],mine=cur(),nm=me();out.push({name:nm||"यह फ़ोन",me:1,r:mine.r,w:mine.w,top:top(mine.p,8),tw:top(mine.q,5),ts:Date.now()});
  try{(typeof S!=="undefined"&&S.presence||[]).forEach(p=>{const x=p&&p.rd;if(!x||x.d!==d||p.name===nm)return;out.push({name:p.name||"?",r:+x.r||0,w:+x.w||0,top:x.top||[],tw:x.tw||[],ts:+x.ts||+p.ts||0})})}catch(e){}
  return out.sort((a,b)=>b.r-a.r)};
/* 🔔 घंटी-सेवा (APK) की पूछताछ — JS में नहीं गिनती; अंदाज़ा: खुले समय में हर `every` से. 1 + गल्ला हर 3 मिनट 1, बंद समय हर 2 मिनट 1 */
/* 14-12: जिन फ़ोन ने आज ऐप चलाया पर गिनती नहीं भेजी (पुराना ऐप) — उनकी पढ़ाई ऊपर के जोड़ में नहीं, Firebase कंसोल में ज़्यादा दिखेगी */
SRD.silent=function(){const d=SRD.qday(),nm=me(),t0=new Date(d+"T00:00:00-08:00").getTime()-36e5,out=[];
  try{(typeof S!=="undefined"&&S.presence||[]).forEach(p=>{if(!p||p.name===nm||+p.ts<t0)return;const x=p.rd;if(x&&x.d===d)return;out.push({name:p.name||"?",ts:+p.ts||0,v:p.app||p.ver||p.v||""})})}catch(e){}
  return out};
/* सब्ज़ी में ऑर्डर-घंटी सेवा नहीं (ऑनलाइन ऑर्डर 177 में आते हैं) — अंदाज़ा 0 */
SRD.ringEst=function(n){try{if(!window.SRG||!SRG.native||!SRG.native())return 0;const ev=SRG.every?SRG.every():20;return Math.round((15*3600/ev+15*20+9*30)*(n||1))}catch(e){return 0}};
SRD.total=function(){const P=SRD.phones();let se=0;try{const L=SRD.silent();if(L.length){const o=P.filter(p=>!p.me);const av=o.length?o.reduce((a,p)=>a+p.r,0)/o.length:0;se=Math.round(L.length*Math.max(3000,av))}}catch(e){}
  return {r:P.reduce((s,p)=>s+p.r,0),w:P.reduce((s,p)=>s+p.w,0),n:P.length,P,se}};
SRD.parts=function(P,key){const m={};(P||SRD.phones()).forEach(p=>(p[key||"top"]||[]).forEach(([l,v])=>{const k=SRD.name(l);m[k]=(m[k]||0)+(+v||0)}));return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const bar=(v,lim)=>{const f=Math.min(1,v/lim),c=f>=.8?"var(--chili)":f>=.5?"var(--haldi)":"var(--leaf)";return `<div style="height:10px;border-radius:6px;background:var(--line);overflow:hidden;margin:4px 0 8px"><div style="height:100%;width:${Math.round(f*100)}%;background:${c}"></div></div>`};
const ago=ts=>{const m=Math.round((Date.now()-ts)/60000);return m<1?"अभी":m<60?m+" मिनट पहले":Math.round(m/60)+" घंटे पहले"};
SRD.html=function(){try{const T=SRD.total(),re=SRD.ringEst(Math.max(1,T.n));const est=T.r+re;
    const pr=SRD.parts(T.P,"top").slice(0,12).map(([l,v])=>`<tr><td>${esc(l)}</td><td style="text-align:right">${fmt(v)}</td></tr>`).join("");
    const pw=SRD.parts(T.P,"tw").slice(0,6).map(([l,v])=>`<tr><td>${esc(l)}</td><td style="text-align:right">${fmt(v)}</td></tr>`).join("");
    const ph=T.P.map(p=>`<tr><td>${esc(p.name)}${p.me?" (यह)":""}<div class="note">${p.me?"अभी":ago(p.ts)}</div></td><td style="text-align:right">${fmt(p.r)}</td><td style="text-align:right">${fmt(p.w)}</td></tr>`).join("");
    return `<div class="srd" style="margin-top:12px">
    <b>📈 आज की पढ़ाई (Firebase का दिन दोपहर 1:30 से)</b><div class="note">ऐप के अंदर की गिनती, ${T.n} फ़ोन मिलाकर${own()?"":" — दूसरे फ़ोन सिर्फ़ मालिक को दिखते हैं"}</div>
    <div style="margin-top:6px">📖 पढ़ाई <b>${fmt(T.r)}</b> / 50,000${re?` <span class="note">+ 🔔 घंटी-सेवा ≈${fmt(re)} (अंदाज़ा)</span>`:""}</div>${bar(est,SRD.LIM.r)}
    <div>✍️ लिखाई <b>${fmt(T.w)}</b> / 20,000</div>${bar(T.w,SRD.LIM.w)}
    <table style="width:100%;border-collapse:collapse;font-size:14px"><tr><th style="text-align:left">किस हिस्से ने पढ़ा</th><th style="text-align:right">पढ़ाई</th></tr>${pr||`<tr><td colspan="2" class="note">अभी कुछ नहीं</td></tr>`}</table>
    ${pw?`<table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:8px"><tr><th style="text-align:left">किसने लिखा</th><th style="text-align:right">लिखाई</th></tr>${pw}</table>`:""}
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:8px"><tr><th style="text-align:left">फ़ोन</th><th style="text-align:right">पढ़ाई</th><th style="text-align:right">लिखाई</th></tr>${ph}</table>${(()=>{const L=SRD.silent();return L.length?`<div class="note" style="margin-top:6px;color:var(--chili)">⚠ इन फ़ोन में पुराना ऐप — इनकी पढ़ाई ऊपर नहीं गिनी, Firebase कंसोल में ज़्यादा दिखेगी: <b>${L.map(p=>esc(p.name)+" ("+ago(p.ts)+")").join(", ")}</b>। इन पर "ऐप अपडेट करें" दबवाएँ।</div>`:""})()}${window.SBD&&SBD.html?SBD.html():""}
    <div class="note" style="margin-top:6px">आधी सीमा (25,000 पढ़ाई या 10,000 लिखाई) पर ऊपर पीली पट्टी आएगी। बिलिंग कभी नहीं रुकती — सीमा भरे तो बिल फ़ोन में रुककर दोपहर 1:30 के बाद अपने-आप चढ़ते हैं (⏳ पट्टी)।</div></div>`}catch(e){return ""}};
/* ⚠ चेतावनी — सिर्फ़ मालिक, हर स्तर दिन में एक बार, कभी रोक नहीं */
SRD.level=function(t){const fr=Math.max((t.r+(+t.se||0)+SRD.ringEst(Math.max(1,t.n)))/SRD.LIM.r,t.w/SRD.LIM.w);return fr>=.8?80:fr>=.7?70:fr>=.5?50:0}; /* 13-12 (विक्रम जी): 70% पर पहले से पीली चेतावनी — भरने से पहले पता चले */
SRD.check=function(){if(!own())return 0;const t=SRD.total(),lv=SRD.level(t);if(!lv)return 0;const k="srd_warn_"+SRD.qday();let done=0;try{done=+localStorage.getItem(k)||0}catch(e){}
  if(done>=lv||document.getElementById("srdNag"))return lv;try{localStorage.setItem(k,String(lv))}catch(e){}
  const el=document.createElement("div");el.id="srdNag";el.className="buynag";el.setAttribute("role","status");
  el.innerHTML=`<b>🔥 Firebase की आज की ${lv===80?"80%":lv===70?"70%":"आधी"} सीमा पूरी (पढ़ाई ${fmt(t.r)} · लिखाई ${fmt(t.w)}) — बिलिंग चालू है, देखें कौन ज़्यादा पढ़ रहा है${lv>=70&&window.SBK&&SBK.quotaOpen?" · भरी तो "+SBK.quotaOpen().txt+" खुलेगी":""}</b><div><button class="nag-go" data-srd="open">🔥 देखें</button><button data-srd="x">ठीक</button></div>`;
  const m=document.getElementById("main");if(m)m.prepend(el);return lv};
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-srd]");if(!b)return;const g=document.getElementById("srdNag");if(g)g.remove();if(b.dataset.srd==="open")SRD.open()});
/* सब्ज़ी: रिपोर्ट की 🔥 पंक्ति खोलो */
SRD.open=function(){try{if(typeof S==="undefined")return;S.repSel="fire";S.tab="report";if(typeof showTab==="function")showTab()}catch(e){}};
setInterval(()=>{try{if(!document.hidden)SRD.check()}catch(e){}},5*60000);
})();
