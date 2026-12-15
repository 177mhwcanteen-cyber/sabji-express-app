/* सब्ज़ी एक्सप्रेस — खरीद, सप्लायर, बिल-फोटो (Drive), रात का स्टॉक, दिन का पूरा हिसाब, बारकोड लेबल
   मुख्य ऐप (index.html) के S, $, esc, rs, r2, fq, item, toast… इस्तेमाल करता है। */
(function(){
"use strict";
const SF=window.SF={};
const CFG=window.SE_CONFIG||{};
const LS={get:k=>{try{return localStorage.getItem(k)||""}catch(e){return ""}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const dayAdd=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return today(x)};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const PAY={vikram:"विक्रम जी ने दिया",galla:"गल्ले से नकद",upi:"मेरे UPI से",udhar:"बाकी (उधार)"};

/* =============== डेटा =============== */
S.purch=[];S.purchHist=[];S.suppliers=[];S.supPay=[];S.prevStock={};
let unsubP=null;
SF.onDb=function(db){
  SF.watchCancelReqs(db);
  db.collection("suppliers").onSnapshot(s=>{S.suppliers=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.lastTs||0)-(a.lastTs||0));if(S.tab==="kharid")SF.renderKharid()},()=>{});
  db.collection("supPay").onSnapshot(s=>{S.supPay=s.docs.map(d=>({id:d.id,...d.data()}))},()=>{});
  loadHist();
  setTimeout(SF.flushPhotos,6000);setInterval(SF.flushPhotos,60000);
  window.addEventListener("online",()=>setTimeout(SF.flushPhotos,2000));
  if(S.isOwner)ensurePLU();
};
/* पिछले 20 दिन की खरीद — भाव की तुलना और संस्था का खरीद भाव */
async function loadHist(){
  if(S.demo||!S.db)return;
  /* 🔐 15-12 (177 जैसा): साथी = सिर्फ़ अपनी खरीद (Firebase नियम by == खुद); तारीख फ़ोन में छनती है ताकि नया index न लगे */
  try{const f0=dayAdd(today(),-20),C=S.db.collection("purchases");const q=S.isOwner?await C.where("date",">=",f0).get():await C.where("by","==",S.uid||"-").get();S.purchHist=q.docs.map(d=>({id:d.id,...d.data()})).filter(p=>S.isOwner||String(p.date||"")>=f0)}catch(e){}
}
SF.onDate=function(d){
  if(S.demo||!S.db)return;
  if(unsubP)try{unsubP()}catch(e){}
  unsubP=(S.isOwner?S.db.collection("purchases"):S.db.collection("purchases").where("by","==",S.uid||"-")).where("date","==",d).onSnapshot(s=>{/* 🔐 15-12: साथी = सिर्फ़ अपनी खरीद */
    S.purch=s.docs.map(x=>({id:x.id,...x.data()})).sort((a,b)=>a.ts-b.ts);
    S.purch.forEach(p=>{const i=S.purchHist.findIndex(h=>h.id===p.id);if(i>-1)S.purchHist[i]=p;else S.purchHist.push(p)});
    if(S.tab==="kharid")SF.renderKharid();else if(S.tab==="day"&&!$("#p-day").contains(document.activeElement))renderDay();
  },()=>{});
  if(S.isOwner){SF._rev=null;if(SF._unRev)try{SF._unRev()}catch(e){}SF._unRev=S.db.doc("ownerCfg/rev_"+d).onSnapshot(x=>{SF._rev=x.exists?x.data():null;if(S.tab==="day")renderDay()},()=>{});
    if(SF._unN)try{SF._unN()}catch(e){}SF._nt=undefined;
    if(d===today())SF._unN=S.db.doc("days/"+d+"/meta/stock").onSnapshot(x=>{const v=x.exists?x.data():null;const nt=v&&v.nightTs;if(SF._nt!==undefined&&nt&&nt!==SF._nt&&v.by!==S.uid)setTimeout(()=>{const D=nightDiffs(),tot=r2(D.filter(y=>y.r.short>0).reduce((a,y)=>a+y.val,0));toast("🌙 "+(v.nightBy||"कर्मचारी")+" ने रात का स्टॉक लिखा"+(D.length?" · "+D.length+" में फर्क"+(tot>0?" · लगभग "+rs(tot):"")+" — दिन का हिसाब देखें":" · हिसाब मिल गया 👍"))},900);SF._nt=nt||null},()=>{})}
  S.prevStock={};SF.loadCopy(d);SF.loadGpay(d);SF.watchClose(d);SF.loadNobuy(d);
  SF._pvOk=false;S.db.doc("days/"+dayAdd(d,-1)+"/meta/stock").get().then(x=>{S.prevStock=(x.exists&&x.data().items)||{};SF._pvOk=true;if(S.tab==="day")renderDay()}).catch(()=>{});
};
const livePurch=()=>S.purch.filter(p=>!p.cancelled);
/* किसी सब्ज़ी का आज का खरीद (मात्रा, रकम) */
function buyOf(id,list){let q=0,a=0;(list||livePurch()).forEach(p=>(p.lines||[]).forEach(l=>{if(l.id===id){q+=num(l.qty);a+=num(l.amt)}}));return {q:r2(q*1000)/1000,a:r2(a)}}
/* पिछला खरीद भाव (इस खरीद से पहले का) */
function lastRate(id,beforeTs){
  let best=null;S.purchHist.forEach(p=>{if(p.cancelled||(beforeTs&&p.ts>=beforeTs))return;(p.lines||[]).forEach(l=>{if(l.id===id&&num(l.rate)>0&&(!best||p.ts>best.ts))best={rate:num(l.rate),ts:p.ts,date:p.date}})});
  const it=item(id);const lb=it&&it.lastBuy&&num(it.lastBuy.rate)>0?{rate:num(it.lastBuy.rate),date:it.lastBuy.date||"",ts:0}:null;
  if(best&&lb&&lb.date&&best.date&&lb.date>best.date)return lb;/* मालिक का ताज़ा खरीद भाव (पैक) पुरानी ऐप-खरीद से आगे */
  if(best)return best;
  if(lb)return lb;
  return it&&num(it.cost)>0?{rate:num(it.cost),date:"",ts:0}:null;
}
/* संस्था को किस भाव पर दें: आज की खरीद का औसत → पिछली खरीद → मालिक का खरीद भाव */
SF.costOf=function(it){if(!it)return 0;const b=buyOf(it.id,S.purchHist.filter(p=>!p.cancelled&&p.date===today()));if(b.q>0)return r2(b.a/b.q);const l=lastRate(it.id);return l?l.rate:(+it.cost||0)};
SF.gallaPaid=function(){return r2(livePurch().filter(p=>p.pay==="galla").reduce((a,p)=>a+num(p.paid),0))};

/* =============== बिल फोटो: फोन में कतार → Google Drive → फोन से मिटाओ =============== */
const IDB={db:null,
  open(){return this.db||(this.db=new Promise((res,rej)=>{const r=indexedDB.open("se-photos",1);r.onupgradeneeded=()=>r.result.createObjectStore("q",{keyPath:"k"});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))},
  async tx(mode,fn){const d=await this.open();return new Promise((res,rej)=>{const t=d.transaction("q",mode);const st=t.objectStore("q");const out=fn(st);t.oncomplete=()=>res(out&&out.result!==undefined?out.result:out);t.onerror=()=>rej(t.error)})},
  put(v){return this.tx("readwrite",s=>s.put(v))},del(k){return this.tx("readwrite",s=>s.delete(k))},all(){return this.tx("readonly",s=>s.getAll())}};
function shrinkPhoto(file,max=1600,q=.72){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const sc=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(new Error("photo")),"image/jpeg",q)};img.onerror=rej;img.src=u})}
const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(blob)});
let flushing=false;
SF.pendingPhotos=async()=>{try{return (await IDB.all()).length}catch(e){return 0}};
/* 28-11 (50 कमियाँ): config.js में photoUrl खाली था → खरीद/बिल की हर फोटो साथी के फोन में ही अटकी रहती थी, विक्रम जी तक कभी नहीं पहुँची।
   अब: Apps Script का URL (config या सेटिंग settings/main.scriptUrl) हो तो Drive; न हो तो फोटो छोटी करके सीधे Firestore (days/<तारीख>/meta/ph_*) — मालिक ऐप में ही देखें */
SF.scriptUrl=()=>CFG.photoUrl||(S.settings&&S.settings.scriptUrl)||"";
async function photoToFs(ph){let bl=await shrinkPhoto(ph.blob,1100,.55),d=await b64(bl);
  if(d.length>380000){bl=await shrinkPhoto(ph.blob,850,.45);d=await b64(bl)}
  const k=String(ph.k||Date.now()).replace(/[^A-Za-z0-9_-]/g,"_"),path="days/"+ph.date+"/meta/ph_"+k;
  await S.db.doc(path).set({img:"data:image/jpeg;base64,"+d,pid:ph.pid||"",kind:ph.kind||"buy",no:ph.no||"",name:ph.name||"",ts:Date.now(),by:ph.by||biller()||""});
  return {fs:path}}
SF.flushPhotos=async function(){
  if(flushing||S.demo||!S.db||navigator.onLine===false)return;
  flushing=true;
  try{
    const list=await IDB.all();
    for(const ph of list){
      try{
        const url=ph.kind==="waste"?"":SF.scriptUrl();let got;/* खराबी की फोटो हमेशा Firestore में (मालिक की मंज़ूरी-सूची में सीधे दिखे) */
        if(url){const tok=await firebase.auth().currentUser.getIdToken();
          const r=await fetch(url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},
            body:JSON.stringify({idToken:tok,apiKey:CFG.firebase.apiKey,pid:ph.pid,date:ph.date,name:ph.name,mime:"image/jpeg",b64:await b64(ph.blob)})});
          const j=await r.json();if(!j.ok)throw new Error(j.error||"upload");got={id:j.id,url:j.url}}
        else got=await photoToFs(ph);
        const F=firebase.firestore.FieldValue;
        if(ph.kind==="bill")await S.db.doc("days/"+ph.date+"/meta/billPhotos").set({[ph.no]:F.arrayUnion({...got,ts:Date.now(),by:ph.by||""})},{merge:true});
        else if(ph.kind==="waste"){/* रास्ता पक्का: days/<d>/meta/ph_w_<wid> */}
        else await S.db.doc("purchases/"+ph.pid).update({photos:F.arrayUnion({...got,ts:Date.now()}),photoPending:F.increment(-1)});
        await IDB.del(ph.k);
      }catch(e){break}
    }
  }catch(e){}
  flushing=false;
};

/* 📷 Firestore में रखी फोटो देखें (बड़ी, अलग परत — रसीद/खिड़की बंद नहीं होती) */
SF.showFsPhoto=async function(path){if(!path||S.demo||!S.db)return;let ov=document.getElementById("fsph");if(!ov){ov=document.createElement("div");ov.id="fsph";ov.className="fsph";document.body.appendChild(ov)}
  ov.innerHTML='<div class="fsph-in"><b>📷 फोटो आ रही है…</b></div>';ov.hidden=false;ov.onclick=()=>{ov.hidden=true;ov.innerHTML=""};
  try{const x=await S.db.doc(path).get();const v=x.exists?x.data():null;if(!v||!v.img)throw 0;ov.innerHTML=`<div class="fsph-in"><img src="${esc(v.img)}" alt="बिल की फोटो"><small>${esc(v.name||"")} · ${esc(v.by||"")} · ${ftime(v.ts||0)} — कहीं भी दबाएँ = बंद</small></div>`}
  catch(e){ov.innerHTML='<div class="fsph-in"><b>फोटो नहीं मिली</b></div>'}};
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-fsph]");if(!b)return;e.preventDefault();SF.showFsPhoto(b.dataset.fsph)});
/* 28-11: बिक्री-बिल के साथ ली फोटो (meta/billPhotos) पहले कहीं दिखती ही नहीं थी — अब रसीद में "📷 फोटो" बटन */
SF.billPhHTML=function(b){if(!b||!b.no||S.demo||!S.db)return "";const key=(b.date||today())+"|"+b.no;
  setTimeout(()=>{const el=document.querySelector(`[data-bph="${CSS.escape(key)}"]`);if(!el||el.dataset.done)return;el.dataset.done="1";
    S.db.doc("days/"+(b.date||today())+"/meta/billPhotos").get().then(x=>{const L=((x.exists&&x.data())||{})[b.no]||[];if(!L.length)return;
      el.innerHTML=L.map((f,i)=>f.url?`<a class="chip" target="_blank" rel="noopener" href="${esc(f.url)}">📷 फोटो ${i+1}</a>`:`<button class="chip" data-fsph="${esc(f.fs||"")}">📷 फोटो ${i+1}</button>`).join("")}).catch(()=>{})},60);
  return `<div class="seg" data-bph="${esc(key)}" style="margin:6px 0 0"></div>`};
/* =============== 🛒 खरीद स्क्रीन =============== */
let P=null;
/* पिछली बार इसी फोन से जिस दुकान से खरीदा — वही पहले से भरी मिले */
function shopKnown(nm,ph){ph=String(ph||"").replace(/\D/g,"").slice(-10);return (ph.length===10&&S.suppliers.find(s=>String(s.phone||"")===ph))||(nm&&S.suppliers.find(s=>String(s.name||"").trim()===String(nm).trim()))||null}
function blankP(){return {shop:"",phone:"",lines:[],pay:"vikram",paid:"",net:"",note:"",photos:0,q:""}}
function loadDraft(){try{P=JSON.parse(LS.get("se_pdraft")||"null")}catch(e){P=null}if(!P)P=blankP();if(!P.lines)P.lines=[]}
const saveDraft=()=>LS.set("se_pdraft",JSON.stringify({...P,photos:0}));
let draftPhotos=[];
const lAmt=l=>r2(num(l.qty)*num(l.rate));
const pTotal=()=>r2(P.lines.reduce((a,l)=>a+lAmt(l),0)); // बिल का जोड़
const pNet=()=>{const g=pTotal();const n=String(P.net??"").trim();return n===""?g:Math.max(0,Math.min(g,r2(num(n))))}; // असल में देने हैं
const pDisc=()=>r2(pTotal()-pNet());
const pNo=(p,idx)=>{const [y,m,d]=(p?p.date:today()).split("-");return `ख-${d}/${m}-${String(idx).padStart(2,"0")}`};
function supDue(id){const due=S.purchHist.concat(S.purch).filter((p,i,a)=>!p.cancelled&&p.supId===id&&a.findIndex(x=>x.id===p.id)===i).reduce((a,p)=>a+num(p.due),0);const paid=S.supPay.filter(x=>x.supId===id).reduce((a,x)=>a+num(x.amt),0);return r2(due-paid)}
function rateBadge(id,rate){
  const l=lastRate(id);if(!l||!(rate>0))return "";const d=r2(rate-l.rate);
  const when=l.date?" ("+fdate(l.date).slice(0,5)+")":"";
  if(Math.abs(d)<0.5)return `<span class="pill green">पिछली बार भी ${rs(l.rate)}${when}</span>`;
  const pct=Math.round(d/l.rate*100);
  return d>0?`<span class="pill red">🔺 पिछली बार ${rs(l.rate)}${when} → ${rs(rate)} (+${pct}%)</span>`:`<span class="pill blue">🔻 पिछली बार ${rs(l.rate)}${when} → ${rs(rate)} (${pct}%)</span>`;
}
const uOf=it=>it?(UNITS[it.unit]||it.unit):"नग";
/* 🏪 चुनी हुई दुकान — उसका आम माल ऊपर, उसी दुकान का पिछला भाव (14-11, WhatsApp चैट से बना दुकानदार-मास्टर) */
const curSup=()=>P?shopKnown(P.shop,P.phone):null;
function supRate(id,s){s=s||curSup();if(!s||!id)return null;let best=null;
  S.purchHist.concat(S.purch).forEach(p=>{if(p.cancelled||p.supId!==s.id)return;(p.lines||[]).forEach(l=>{if(l.id===id&&num(l.rate)>0&&(!best||p.ts>best.ts))best={rate:num(l.rate),date:p.date,ts:p.ts}})});
  if(best)return best;const r=s.rates?num(s.rates[id]):0;return r>0?{rate:r,date:s.rateDate||"",seed:1}:null}
function supItHTML(){const s=curSup();if(!s||!(s.items||[]).length)return "";
  const L=s.items.map(id=>item(id)).filter(Boolean);if(!L.length)return "";
  return `<span>🏪 <b>${esc(s.name)}</b>${s.kind?` · ${esc(s.kind)}`:""}</span><div>${L.map(it=>{const r=S.isOwner?supRate(it.id,s):null;/* 🔐 15-12: दुकान का भाव सिर्फ़ मालिक */return `<button type="button" data-pitem="${esc(it.id)}">${esc(it.name)}${r?` <i>₹${r.rate}</i>`:""}</button>`}).join("")}</div>`}
function supRefresh(){const b=$("#supIt");if(b){const h=supItHTML();b.innerHTML=h;b.hidden=!h}const g=$("#pgrid");if(g)g.innerHTML=pGridHTML()}
SF.supRate=supRate;SF.curSup=curSup;
SF.hiRateHTML=function(){if(!S.isOwner)return "";const from=dayAdd(today(),-7);const seen=new Set();
  const L=S.purchHist.concat(S.purch).filter(p=>{if(seen.has(p.id))return false;seen.add(p.id);return !p.cancelled&&!p.hiOk&&((p.hiRate||[]).length||p.dupOf)&&p.date>=from}).sort((a,b)=>b.ts-a.ts);
  if(!L.length)return "";
  return `<div class="card2" style="border:2px solid var(--chili);margin-bottom:10px"><h3 style="margin:0 0 6px;color:var(--chili)">🔺 दुकान के आम भाव से महँगी खरीद (15%+)</h3><div class="list">${L.map(p=>`<div class="li"><div class="mid"><b>${esc(p.supName||"दुकान")} · ${fdate(p.date).slice(0,5)} · ${esc(p.byName||"")}</b><span>${p.dupOf?"⚠ यही खरीद (दुकान + रकम) उसी दिन दोबारा चढ़ी — दोगुनी तो नहीं? ":""}${(p.hiRate||[]).map(h=>`${esc(h.name)} ₹${h.rate} (${h.mkt?"बाज़ार/दूसरी दुकान":"आम"} ₹${h.usual}, +${h.pct}%)`).join(" · ")}</span></div><button class="lnk" data-hiok="${esc(p.id)}">ठीक है</button></div>`).join("")}</div></div>`};
document.addEventListener("click",e=>{const b=e.target.closest("[data-hiok]");if(!b||!S.isOwner)return;const id=b.dataset.hiok;
  [S.purch,S.purchHist].forEach(A=>A.forEach(p=>{if(p.id===id)p.hiOk=true}));if(!S.demo&&S.db)S.db.collection("purchases").doc(id).update({hiOk:true}).catch(()=>{});if(typeof renderReport==="function")renderReport()});
function pPick(){const qq=(P.q||"").trim().toLowerCase().replace(/\s*\d+([.,]\d+)?\s*(kg|किलो)?$/i,"").trim();
  const L=S.items.filter(i=>i.active!==false&&!i.virtual&&(!qq||(i.name+" "+(i.alias||"")+" "+i.id+" "+(window.SN?SN.en(i):"")).toLowerCase().includes(qq)));
  const s=curSup(),pri=s&&(s.items||[]).length?s.items:null;if(!pri)return L;
  const rk=id=>{const k=pri.indexOf(id);return k<0?999:k};return L.map((it,i)=>({it,i})).sort((a,b)=>rk(a.it.id)-rk(b.it.id)||a.i-b.i).map(x=>x.it)}
function pGridHTML(){
  return pPick().map(it=>{const lr=lastRate(it.id);const inC=P.lines.filter(l=>l.id===it.id).reduce((a,l)=>a+num(l.qty),0);
    const sp=curSup(),mine=sp&&(sp.items||[]).includes(it.id);
    return `<button class="card${mine?" supmine":""}" data-pitem="${esc(it.id)}">${tileHTML(it)}${inC?`<span class="badge">${fq(inC,it.unit)}</span>`:""}<span class="nm">${esc(it.name)}${window.SN&&SN.en(it)?`<small class="en">${esc(SN.en(it))}</small>`:""}</span><span class="pr">${lr?`पिछली <b>${rs(lr.rate)}</b>/${uOf(it)}`:"पहली खरीद"}</span></button>`}).join("")
  +`<button class="card addnew" data-pitem=""><span class="tile"><span class="em">📦</span></span><span class="nm">दूसरा सामान<small class="en">पॉलीथीन, रस्सी…</small></span><span class="pr">लिस्ट में नहीं</span></button>`;
}
SF.renderKharid=function(force){
  if(!P)loadDraft();if(P.shop==null)P.shop="";if(P.phone==null)P.phone="";
  const el=$("#p-kharid");if(!el)return;
  if(!force&&el.contains(document.activeElement)&&document.activeElement.matches("input#pq,input#pShop,input#pPh"))return;
  const tot=pTotal();
  const list=livePurch(),nextNo=pNo(null,S.purch.length+1);
  const names=[...new Set(S.suppliers.map(x=>x.name).filter(Boolean))].slice(0,80);
  el.innerHTML=`<div class="daterow"><h2 class="sec" style="margin:0;flex:1">🛒 मंडी खरीद</h2><span class="pill blue" style="font-size:14px">नया: ${nextNo}</span></div>
  ${window.SR&&SR.quickStripHTML?SR.quickStripHTML():""}
  ${SF.morningHTML()}
  ${S.isOwner&&window.SP?SP.cardHTML():""}
  <div class="shoprow"><label class="fld">🏪 दुकान का नाम<input class="inp" id="pShop" value="${esc(P.shop)}" placeholder="कुछ भी — जैसे पवन, 12 नं दुकान" autocomplete="off"></label>
    <label class="fld">📞 मोबाइल<input class="inp" id="pPh" inputmode="tel" value="${esc(P.phone)}" placeholder="ज़रूरी नहीं" autocomplete="off"></label></div>
  <div class="shopsug" id="shopSug" hidden></div>
  ${(()=>{const h=supItHTML();return `<div class="supit" id="supIt"${h?"":" hidden"}>${h}</div>`})()}
  <datalist id="shopList">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
  <input class="inp" id="pq" type="search" placeholder="🔍 सब्ज़ी खोजें — जैसे टमाटर 25" value="${esc(P.q||"")}" autocomplete="off" aria-label="सब्ज़ी खोजें" style="margin:10px 0">
  <div class="grid" id="pgrid">${pGridHTML()}</div>
  ${list.length?`<h3 style="margin:16px 0 6px">आज की खरीद · ${list.length} बिल · ${rs(r2(list.reduce((a,p)=>a+num(p.total),0)))}</h3>
  <div class="list">${list.map((p,i)=>`<button class="li" data-pview="${esc(p.id)}"><div class="mid"><b>${pNo(p,i+1)} · ${esc(p.supName||"दुकान")}</b><span>${ftime(p.ts)} · ${esc(p.byName||"")} · ${PAY[p.pay]||""}${num(p.disc)>0?" · छूट "+rs(p.disc):""}${num(p.due)>0?" · बाकी "+rs(p.due):""} · ${(p.photos||[]).length?"📷 "+(p.photos||[]).length:num(p.photoPending)>0?"📷 भेजनी बाकी":"फोटो नहीं"}</span></div><div class="rt">${rs(p.total)}<small>${(p.lines||[]).length} सामान</small></div></button>`).join("")}</div>`:""}
  ${S.isOwner?supSummaryHTML():""}
  <div style="height:${P.lines.length?96:16}px"></div>
  ${P.lines.length?`<div class="cartbar px"><button class="cartbtn pbarbtn" data-pbill><span class="c">${P.lines.length} सामान<br>${esc(P.shop||"दुकान")}</span><span class="t">${rs(tot)}</span><span class="go">खरीद बिल ›</span></button></div>`:""}`;
};
function supSummaryHTML(){
  const rows=S.suppliers.map(s=>({s,due:supDue(s.id)})).filter(x=>Math.abs(x.due)>=1);
  if(!rows.length)return "";
  return `<h3 style="margin:14px 0 6px">दुकानों का बाकी (हमें देना है)</h3><div class="list">${rows.map(x=>`<div class="li"><div class="mid"><b>🏪 ${esc(x.s.name)}</b><span>${esc(x.s.phone||"")}</span></div><div class="rt" style="color:var(--chili)">${rs(x.due)}<small><button class="lnk" data-spay="${esc(x.s.id)}">भुगतान दर्ज करें</button></small></div></div>`).join("")}</div>`;
}
/* सामान दबाते ही बिक्री जैसा छोटा पॉपअप: वज़न → Enter → भाव → Enter = जुड़ गया, फिर सीधा खोज */
function pItemSheet(id,idx,qty0){
  const ln=idx!=null?P.lines[idx]:null;if(ln)id=ln.id;
  const it=id?item(id):null,lr=it?lastRate(it.id):null,sr=it&&S.isOwner?supRate(it.id):null/* 🔐 15-12: दुकान का भाव सिर्फ़ मालिक */,u=uOf(it),kg=!it||it.unit==="kg";
  const q0=ln?ln.qty:(qty0||""),r0=ln?ln.rate:"";
  const hd=$("header").getBoundingClientRect(),top=Math.max(8,Math.round(hd.bottom)+6);
  const chips=kg&&it?[[5,"5"],[10,"10"],[20,"20"],[50,"50"]]:[[1,"1"],[5,"5"],[10,"10"],[20,"20"]];
  $("#sheet").innerHTML=`<div class="qscrim" data-close></div><div class="qpop" style="top:${top}px" role="dialog" aria-label="खरीद: ${it?esc(it.name):"दूसरा सामान"}">
    <div class="qh">${it?tileHTML(it):'<span class="tile"><span class="em">📦</span></span>'}<div class="qn"><b>${it?esc(it.name):"दूसरा सामान"}</b><span>${lr?`पिछली खरीद ${rs(lr.rate)}/${u}${lr.date?" · "+fdate(lr.date).slice(0,5):""}`:"पहली बार खरीद"}</span>${sr?`<span class="supr">🏪 इस दुकान से ${sr.seed?"आम भाव":"पिछली"} ${rs(sr.rate)}/${u}${sr.date?" · "+fdate(sr.date).slice(0,5):""}</span>`:""}</div><button class="x" data-close aria-label="बंद करें">✕</button></div>
    ${it?"":`<label class="qf"><input id="piN" autocomplete="off" placeholder="क्या लिया — पॉलीथीन, रस्सी…" value="${esc(ln?ln.name:"")}" style="font-size:20px"></label>`}
    <div class="qrow"><label class="qf"><input id="piQ" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="0" value="${q0}" aria-label="वज़न"><span>${kg&&it?"कि.ग्रा":u}</span></label>
      <span class="or">×</span><label class="qf"><span>₹</span><input id="piR" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="${sr?sr.rate:lr?lr.rate:"भाव"}" value="${r0}" aria-label="भाव"><span>/${kg&&it?"kg":u}</span></label></div>
    <div class="qchips2">${chips.map(([v,l])=>`<button type="button" data-piq="${v}">${l}${kg&&it?" किलो":""}</button>`).join("")}</div>
    <div id="piB" class="pbadge" style="min-height:0"></div>
    <button class="big" data-pisave disabled>वज़न और भाव लिखें</button>
    <div style="display:flex;justify-content:space-between;align-items:center"><button class="lnk" data-pitot>सिर्फ़ कुल रकम पता है?</button>${ln?'<button class="lnk" data-pidel style="color:var(--chili)">हटाएँ</button>':""}</div>
  </div>`;
  const sh=$("#sheet"),Q=$("#piQ"),Rt=$("#piR"),btn=sh.querySelector("[data-pisave]");
  const rate=()=>num(Rt.value)>0?num(Rt.value):(String(Rt.value).trim()===""&&lr?lr.rate:0);
  const upd=()=>{const q=num(Q.value),r=rate();btn.disabled=!(q>0&&r>0);btn.textContent=q>0&&r>0?`${ln?"बदलें":"जोड़ें"} · ${fq(q,kg&&it?"kg":(it?it.unit:"pc"))} × ${rs(r)} = ${rs(r2(q*r))}`:"वज़न और भाव लिखें";
    if(it)$("#piB").innerHTML=r>0&&String(Rt.value).trim()!==""?rateBadge(it.id,r):""};
  const save=()=>{
    const q=r2(num(Q.value)*1000)/1000,r=r2(rate()),nm=it?it.name:String(($("#piN")||{}).value||"").trim();
    if(!it&&!nm){toast("क्या लिया — यह लिखें");$("#piN").focus();return}if(!(q>0)){Q.focus();return}if(!(r>0)){Rt.focus();return}
    const line={id:it?it.id:"",name:nm,unit:it?it.unit:"pc",qty:q,rate:r};
    if(ln)P.lines[idx]=line;else{const ex=it?P.lines.findIndex(l=>l.id===it.id&&num(l.rate)===r):-1;if(ex>-1)P.lines[ex]={...line,qty:r2((num(P.lines[ex].qty)+q)*1000)/1000};else P.lines.push(line)}
    P.q="";P.net="";saveDraft();closeSheet();SF.renderKharid(1);beep(true);toast("✓ "+nm+" "+fq(q,line.unit)+" × "+rs(r)+" = "+rs(r2(q*r)));
    if(ln){pBillSheet();return}
    setTimeout(()=>{const s2=$("#pq");if(s2){s2.focus();s2.scrollIntoView({block:"center"})}},60);
  };
  /* 27-11: तेज़ टाइप करने वाले का कर्सर वापस वज़न पर न कूदे — पहले से कोई खाना चुना हो तो छेड़ो मत */
  upd();setTimeout(()=>{const ae=document.activeElement;if(ae&&sh.contains(ae)&&ae.tagName==="INPUT")return;const f=it?(q0?Rt:Q):$("#piN");if(f){f.focus();try{f.select()}catch(e){}}},40);
  sh.oninput=upd;
  sh.onkeydown=e=>{if(e.key!=="Enter")return;e.preventDefault();if(e.target.id==="piN"){Q.focus();return}if(e.target===Q){if(num(Q.value)>0){Rt.focus();try{Rt.select()}catch(x){}}return}save()};
  sh.onclick=e=>{
    if(e.target.matches("[data-close]")){closeSheet();return}
    const c=e.target.closest("[data-piq]");if(c){Q.value=c.dataset.piq;upd();Rt.focus();return}
    if(e.target.closest("[data-pitot]")){const t=num(prompt("कुल कितने रुपये दिए? (भाव अपने-आप निकलेगा)")||"");const q=num(Q.value);if(t>0&&q>0){Rt.value=r2(t/q);upd()}else if(t>0)toast("पहले वज़न लिखें");return}
    if(e.target.closest("[data-pidel]")){P.lines.splice(idx,1);P.net="";saveDraft();closeSheet();SF.renderKharid(1);if(P.lines.length)pBillSheet();return}
    if(e.target.closest("[data-pisave]"))save();
  };
}
/* बिक्री जैसा कागज़ी खरीद बिल — छूट, भुगतान, फोटो, सेव */
function pBillSheet(){
  const sup=shopKnown(P.shop,P.phone),g=pTotal(),net=pNet(),disc=pDisc(),no=pNo(null,S.purch.length+1);
  const paidNow=P.pay==="udhar"?Math.min(num(P.paid),net):net;
  $("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="खरीद बिल"><div class="grab"></div>
  <div class="sh-head"><div><h3>🧾 खरीद बिल</h3><span class="note">पंक्ति पर दबाकर मात्रा/भाव बदलें</span></div><button class="x" data-close aria-label="बंद करें">✕</button></div>
  <div class="pp-slot"><div class="pp-printer"></div><div class="paper pp-anim">
    <div class="pp-head"><div class="pp-logo">🛒</div><b>खरीद बिल</b><small>सब्ज़ी एक्सप्रेस · जालीपा कैंट, बाड़मेर</small></div>
    <div class="pp-rule"></div>
    <div class="pp-tag ud" style="border-color:#7c3aed;color:#6d28d9">🏪 ${esc(P.shop||"दुकान का नाम नहीं लिखा")}${P.phone?" · "+esc(P.phone):""}</div>
    <div class="pp-meta"><span>खरीद नं <b>${no}</b></span><span>${fdate(P.day==="yday"?dayAdd(today(),-1):today())} · ${ftime(Date.now())}</span></div>
    <div class="pp-meta"><span>खरीदार: <b>${esc(biller())}</b></span><span>${P.lines.length} सामान</span></div>
    <div class="pp-dash"></div>
    <table class="pp-t"><thead><tr><th>क्र.</th><th>सामान</th><th class="r">मात्रा</th><th class="r">भाव</th><th class="r">रकम</th><th></th></tr></thead><tbody>
    ${P.lines.map((l,i)=>{const it=l.id?item(l.id):null;const lr=it?lastRate(it.id):null;const up=lr&&num(l.rate)>lr.rate*1.03;
      return `<tr data-pedit="${i}"><td>${i+1}</td><td>${esc(l.name||(it&&it.name)||"")}${up?` <span class="pp-chg">🔺 पहले ₹${lr.rate}</span>`:""}</td><td class="r">${fq(l.qty,l.unit||(it&&it.unit)||"pc").replace(" कि.ग्रा"," kg")}</td><td class="r">₹${l.rate}</td><td class="r"><b>₹${lAmt(l)}</b></td><td><button class="pp-x" data-pdel="${i}" aria-label="हटाएँ">✕</button></td></tr>`}).join("")}
    </tbody></table>
    <div class="pp-dash"></div>
    <div class="pp-row"><span>बिल का जोड़</span><span>₹${g}</span></div>
    ${disc>0?`<div class="pp-row" style="color:#1f8a4c;font-weight:700"><span>छूट (कम दिए)</span><span>−₹${disc}</span></div>`:""}
    <div class="pp-total"><span>देने हैं</span><b>₹${net}</b></div>
    ${P.pay==="udhar"?`<div class="pp-row"><span>अभी दिए</span><span>₹${r2(paidNow)}</span></div><div class="pp-row" style="color:var(--chili);font-weight:800"><span>दुकान का बाकी</span><span>₹${r2(net-paidNow)}</span></div>`:""}
    ${sup&&supDue(sup.id)>0?`<div class="pp-row note"><span>इस दुकान का पहले का बाकी</span><span>₹${supDue(sup.id)}</span></div>`:""}
  </div></div>
  <div class="card2" style="margin-top:6px"><h3>📅 किस दिन की खरीद?</h3><div class="paym" style="margin:0">${[["today","आज · "+fdate(today()).slice(0,5)],["yday","कल · "+fdate(dayAdd(today(),-1)).slice(0,5)]].map(([k,v])=>`<button data-pday="${k}" aria-pressed="${(P.day||"today")===k}">${v}</button>`).join("")}</div>
    <p class="note" style="margin:4px 0 0">सुबह न जुड़ पाई तो दोपहर/शाम/रात को भी जोड़ सकते हैं। आधी रात के बाद पिछले दिन की खरीद हो तो "कल" चुनें।</p></div>
  <div class="card2"><h3>🏷️ छूट — दुकान ने कम लिए?</h3>
    <div class="row2" style="margin:0"><label class="fld">असल में देने हैं ₹<input class="inp big-in" id="pNet" inputmode="decimal" value="${esc(P.net??"")}" placeholder="${g}"></label>
    <label class="fld">या छूट ₹<input class="inp big-in" id="pDisc" inputmode="decimal" value="${disc||""}" placeholder="0"></label></div>
    <p class="note" style="margin:4px 0 0">जैसे बिल ₹1620 का बना पर ₹1500 लिए — "देने हैं" में 1500 लिखें, छूट ₹120 अपने-आप।</p></div>
  <div class="card2"><h3>💳 भुगतान किसने किया?</h3>
    <div class="paym" style="margin:0">${Object.entries(PAY).map(([k,v])=>`<button data-ppay="${k}" aria-pressed="${P.pay===k}">${v}</button>`).join("")}</div>
    ${P.pay==="udhar"?`<label class="fld">अभी कितना दिया ₹ (कुछ नहीं दिया तो 0)<input class="inp" id="pPaid" inputmode="decimal" value="${esc(P.paid??"")}" placeholder="0"></label>`:""}
    <input class="inp" id="pNote" placeholder="कुछ लिखना हो (ज़रूरी नहीं)" value="${esc(P.note||"")}" aria-label="नोट" style="margin-top:8px"></div>
  <div class="card2"><h3>📷 दुकान के बिल की फोटो</h3><p class="note" style="margin:0">नेट मिलते ही Google Drive में चली जाएगी, फिर फोन से अपने-आप मिटेगी।</p>
    <button class="big ghost" data-pphoto>📷 फोटो लें ${draftPhotos.length?"("+draftPhotos.length+" ली गईं ✓)":""}</button></div>
  <button class="big" data-psave ${net>0?"":"disabled"}>✓ खरीद सेव करें · ${rs(net)}</button>
  <p class="note" style="text-align:center;margin:6px 0 0">सेव करते ही माल आज के स्टॉक में जुड़ जाएगा · खरीद नं अपने-आप</p>
  </div></div>`;
  const sh=$("#sheet");
  sh.oninput=e=>{const t=e.target;
    if(t.id==="pNet"){P.net=t.value;saveDraft();const d=$("#pDisc");if(d)d.value=pDisc()||"";return}
    if(t.id==="pDisc"){const d=Math.max(0,num(t.value));P.net=d>0?String(r2(pTotal()-d)):"";saveDraft();const n=$("#pNet");if(n)n.value=P.net;return}
    if(t.id==="pPaid"){P.paid=t.value;saveDraft();return}
    if(t.id==="pNote"){P.note=t.value;saveDraft();return}};
  sh.onchange=e=>{if(e.target.id==="pNet"||e.target.id==="pDisc"||e.target.id==="pPaid"){const y=sh.querySelector(".sheet").scrollTop;pBillSheet();const s2=sh.querySelector(".sheet");if(s2){s2.scrollTop=y;s2.querySelector(".pp-anim")&&s2.querySelector(".pp-anim").classList.remove("pp-anim")}}};
  sh.onclick=e=>{
    if(e.target.matches("[data-close]")){closeSheet();return}
    const del=e.target.closest("[data-pdel]");if(del){P.lines.splice(+del.dataset.pdel,1);P.net="";saveDraft();SF.renderKharid(1);if(P.lines.length)pBillSheet();else closeSheet();return}
    const ed=e.target.closest("[data-pedit]");if(ed){pItemSheet(null,+ed.dataset.pedit);return}
    const pd=e.target.closest("[data-pday]");if(pd){P.day=pd.dataset.pday;saveDraft();const y=sh.querySelector(".sheet").scrollTop;pBillSheet();const s2=sh.querySelector(".sheet");if(s2)s2.scrollTop=y;return}
    const pp=e.target.closest("[data-ppay]");if(pp){P.pay=pp.dataset.ppay;if(P.pay==="udhar"&&P.paid==="")P.paid="0";saveDraft();const y=sh.querySelector(".sheet").scrollTop;pBillSheet();const s2=sh.querySelector(".sheet");if(s2)s2.scrollTop=y;return}
    if(e.target.closest("[data-pphoto]")){pickPhoto(b=>{draftPhotos.push(b);toast("📷 फोटो ली गई ("+Math.round(b.size/1024)+" KB)");pBillSheet()});return}
    if(e.target.closest("[data-psave]")){savePurchase();return}
  };
}
SF.pBillSheet=pBillSheet;
async function savePurchase(){
  const gross=pTotal();if(!(gross>0)){toast("पहले सामान, मात्रा और भाव लिखें");return}
  const bad=P.lines.find(l=>!(num(l.qty)>0)||!(num(l.rate)>0)||(!l.id&&!String(l.name||"").trim()));if(bad){toast("हर लाइन में मात्रा और भाव दोनों लिखें");return}
  /* 27-11: बिना दुकान के नाम खरीद नहीं (NAKSHA चरण 4) — "मंडी" से किसी दुकान का भाव/हिसाब नहीं मिलता */
  if(!String(P.shop||"").trim()&&!S.isOwner){toast("🏪 पहले दुकान का नाम लिखें — किससे खरीदा?");const f=$("#pShop");if(f)f.focus();return}
  if(S.saving)return;S.saving=true;
  const shop=String(P.shop||"").trim()||"मंडी",ph=String(P.phone||"").replace(/\D/g,"").slice(-10);
  let sup=shopKnown(shop,ph);
  /* 28-11: वही खरीद दोबारा (उसी दुकान, उसी दिन, वही रकम) — पहले चुपचाप दोगुनी चढ़ जाती (माल + पैसा दोनों दोगुने) → अब पूछो */
  {const pd0=P.day==="yday"?dayAdd(today(),-1):today(),n0=pNet();const dup=sup&&S.purchHist.concat(S.purch).find(p=>!p.cancelled&&p.supId===sup.id&&p.date===pd0&&Math.abs(num(p.total)-n0)<1);
    if(dup&&P._dupOk!==dup.id){P._dupOk=dup.id;S.saving=false;toast("⚠ "+shop+" की "+rs(n0)+" की खरीद आज पहले भी चढ़ी है ("+ftime(dup.ts)+", "+(dup.byName||"")+") — सच में दूसरी है तो सेव फिर दबाएँ");return}
    if(dup)P._dupOf=dup.id}
  if(!sup){const sid="s"+uid(),d={name:shop,phone:ph.length===10?ph:"",ts:Date.now(),lastTs:Date.now(),by:S.uid||"",byName:biller()};
    if(!S.demo)S.db.collection("suppliers").doc(sid).set(d).catch(()=>{});sup={id:sid,...d};S.suppliers.unshift(sup)}
  const net=pNet(),disc=r2(gross-net),f=gross>0?net/gross:1;
  const ts=Date.now(),id="p"+uid(),paid=P.pay==="udhar"?Math.min(num(P.paid),net):net;
  // छूट हर सामान में बराबर हिस्से से — ताकि स्टॉक की लागत असली रहे
  const lines=P.lines.map(l=>{const it=l.id?item(l.id):null;const lr=it?lastRate(it.id):null;const amt=lAmt(l);
    return {id:l.id||"",name:it?it.name:String(l.name).trim(),unit:it?it.unit:(l.unit||"pc"),qty:r2(num(l.qty)*1000)/1000,rate:r2(num(l.rate)),amt:disc>0?r2(amt*f):amt,billAmt:amt,prev:lr?lr.rate:0}});
  const pdate=P.day==="yday"?dayAdd(today(),-1):today();
  /* दुकान के आम भाव से 15% से ज़्यादा महँगा — सिर्फ़ मालिक को सूचना (कर्मचारी को कुछ नहीं दिखता) */
  /* 28-11: नई/कभी-कभार वाली दुकान का पिछला भाव नहीं होता → पहले कभी पकड़ में नहीं आती थी; अब उस हालत में बाज़ार (किसी भी दुकान) के पिछले भाव से तुलना (mkt) */
  const hiRate=lines.map(l=>{if(!l.id)return null;const u=supRate(l.id,sup);if(u&&u.rate>0)return l.rate>u.rate*1.15?{name:l.name,rate:l.rate,usual:u.rate,pct:Math.round((l.rate/u.rate-1)*100)}:null;
    const m=lastRate(l.id);return m&&m.rate>0&&m.ts&&l.rate>m.rate*1.15?{name:l.name,rate:l.rate,usual:m.rate,pct:Math.round((l.rate/m.rate-1)*100),mkt:1}:null}).filter(Boolean);
  const doc={date:pdate,ts,...(P.day==="yday"?{late:true}:{}),...((window.SR&&SR.locNow&&SR.locNow())?{loc:SR.locNow()}:{}),by:S.uid||"",byName:biller(),supId:sup.id,supName:shop,supPhone:ph.length===10?ph:(ph||""),lines,gross,disc,total:net,pay:P.pay,paid:r2(paid),due:r2(net-paid),note:String(P.note||"").trim(),photos:[],photoPending:draftPhotos.length,cancelled:false,...(hiRate.length?{hiRate}:{}),...(P._dupOf?{dupOf:P._dupOf}:{})};
  try{
    if(S.demo){S.purch.push({id,...doc});}
    else{
      for(let i=0;i<draftPhotos.length;i++)await IDB.put({k:id+"_"+i,pid:id,date:doc.date,name:`${doc.date}_${shop}_${i+1}.jpg`,blob:draftPhotos[i],ts});
      S.db.collection("purchases").doc(id).set(doc).catch(e=>toast("खरीद सर्वर पर नहीं गई: "+(e.code||"")));
      S.db.collection("suppliers").doc(sup.id).update({lastTs:ts}).catch(()=>{});
    }
    S.purchHist.push({id,...doc});
    const n=pNo(doc,S.purch.filter(p=>p.date===doc.date).length+(S.purch.find(p=>p.id===id)?0:1));
    P=blankP();draftPhotos=[];saveDraft();S.saving=false;closeSheet();SF.renderKharid(1);beep(true);
    toast("✓ खरीद "+n+" सेव · "+rs(net)+(disc>0?" (छूट "+rs(disc)+")":"")+" · माल स्टॉक में जुड़ा");
    setTimeout(SF.flushPhotos,1500);if(window.SX&&SX.ratesSoon)SX.ratesSoon();
  }catch(e){S.saving=false;toast("सेव नहीं हुई: "+(e.message||e.code||""))}
}
function viewPurchase(p){
  const idx=S.purch.findIndex(x=>x.id===p.id)+1;const g=num(p.gross)||num(p.total);
  $("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="खरीद"><div class="grab"></div>
  <div class="sh-head"><div><h3>खरीद ${pNo(p,idx||1)}</h3><span class="note">${esc(p.supName)} · ${fdate(p.date)} ${ftime(p.ts)} · ${esc(p.byName||"")}</span></div><button class="x" data-close aria-label="बंद करें">✕</button></div>
  <div class="paper"><div class="pp-head"><div class="pp-logo">🛒</div><b>खरीद बिल</b><small>${esc(p.supName)}${p.supPhone?" · "+esc(p.supPhone):""}</small></div><div class="pp-rule"></div>
  <table class="pp-t"><thead><tr><th>क्र.</th><th>सामान</th><th class="r">मात्रा</th><th class="r">भाव</th><th class="r">रकम</th></tr></thead><tbody>
  ${(p.lines||[]).map((l,i)=>`<tr><td>${i+1}</td><td>${esc(l.name)}${l.prev&&l.rate>l.prev*1.03?` <span class="pp-chg">🔺 पहले ₹${l.prev}</span>`:""}</td><td class="r">${fq(l.qty,l.unit).replace(" कि.ग्रा"," kg")}</td><td class="r">₹${l.rate}</td><td class="r"><b>₹${num(l.billAmt)||l.amt}</b></td></tr>`).join("")}</tbody></table>
  <div class="pp-dash"></div><div class="pp-row"><span>बिल का जोड़</span><span>₹${g}</span></div>${num(p.disc)>0?`<div class="pp-row" style="color:#1f8a4c;font-weight:700"><span>छूट</span><span>−₹${p.disc}</span></div>`:""}
  <div class="pp-total"><span>दिए / देने</span><b>₹${p.total}</b></div>
  <div class="pp-stamp${p.pay==="udhar"&&num(p.due)>0?" red":""}">${PAY[p.pay]||""}${p.pay==="udhar"?" · दिया ₹"+p.paid+" · बाकी ₹"+p.due:""}</div>${p.note?`<p class="note">📝 ${esc(p.note)}</p>`:""}</div>
  ${window.SP?SP.purchaseInfoHTML(p):""}
  <h4 style="margin:10px 0 6px">बिल की फोटो</h4>
  ${(p.photos||[]).length?(p.photos||[]).map((f,i)=>f.url?`<a class="big ghost" style="margin-bottom:6px" target="_blank" rel="noopener" href="${esc(f.url)}">📷 फोटो ${i+1} देखें (Google Drive)</a>`:`<button class="big ghost" style="margin-bottom:6px" data-fsph="${esc(f.fs||"")}">📷 फोटो ${i+1} देखें</button>`).join(""):`<p class="note">${num(p.photoPending)>0?"📷 फोटो अभी उस फोन से सर्वर पर जानी बाकी है (उस फोन में ऐप खोलें, नेट चालू रखें)":"इस खरीद की फोटो नहीं ली गई"}</p>`}
  ${p.by===S.uid&&!p.cancelled&&!S.demo?`<button class="big ghost" data-paddphoto style="margin-top:8px">📷 और फोटो जोड़ें</button>`:""}
  </div></div>`;
  $("#sheet").onclick=e=>{if(e.target.matches("[data-close]")){closeSheet();return}
    if(e.target.closest("[data-paddphoto]")){pickPhoto(async blob=>{const k=p.id+"_x"+Date.now();await IDB.put({k,pid:p.id,date:p.date,name:`${p.date}_${p.supName}_x.jpg`,blob,ts:Date.now()});S.db.doc("purchases/"+p.id).update({photoPending:firebase.firestore.FieldValue.increment(1)}).catch(()=>{});toast("फोटो जुड़ी — नेट मिलते ही Drive पर जाएगी");closeSheet();SF.flushPhotos()})}};
}
/* 📷 कोई भी फोटो कतार में (खराबी आदि) — m = {kind,k,date,name}; फोटो ली तो cb(true) */
SF.takePhoto=function(m,cb){pickPhoto(async blob=>{try{await IDB.put({k:m.k,kind:m.kind||"x",pid:m.pid||"",no:m.no||"",date:m.date||today(),by:biller(),name:m.name||"",blob,ts:Date.now()});SF.flushPhotos();if(cb)cb(true)}catch(e){toast("फोटो सेव नहीं हुई")}})};
SF.addBillPhoto=function(b,done){pickPhoto(async blob=>{try{const k="b_"+b.no+"_"+Date.now();
  await IDB.put({k,kind:"bill",no:b.no,pid:b.no,date:b.date||today(),by:biller(),name:`${b.date||today()}_बिल_${b.no}_${(b.photoN||0)+1}.jpg`,blob,ts:Date.now()});
  b.photoN=(b.photoN||0)+1;toast("📷 फोटो बिल "+b.no+" के साथ जुड़ी");SF.flushPhotos();if(done)done()}catch(e){toast("फोटो सेव नहीं हुई")}})};
function pickPhoto(cb){const fi=document.createElement("input");fi.type="file";fi.accept="image/*";fi.capture="environment";
  fi.onchange=async()=>{const f=fi.files[0];if(!f)return;try{toast("फोटो छोटी कर रहे हैं…");cb(await shrinkPhoto(f))}catch(e){toast("फोटो नहीं ली जा सकी")}};fi.click()}
function supPaySheet(sid){
  const s=S.suppliers.find(x=>x.id===sid);if(!s)return;
  $("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="दुकान को भुगतान"><div class="grab"></div>
  <div class="sh-head"><h3>🏪 ${esc(s.name)} को भुगतान</h3><button class="x" data-close aria-label="बंद करें">✕</button></div>
  <p class="note">अभी बाकी: <b style="color:var(--chili)">${rs(supDue(sid))}</b></p>
  <label class="fld">कितना दिया ₹<input class="inp" id="spAmt" inputmode="decimal"></label>
  <div class="paym">${["vikram","galla","upi"].map((k,i)=>`<button data-spm="${k}" aria-pressed="${i===0}">${PAY[k]}</button>`).join("")}</div>
  <button class="big" data-spsave>सेव करें</button></div></div>`;
  let m="vikram";
  $("#sheet").onclick=async e=>{if(e.target.matches("[data-close]")){closeSheet();return}
    const b=e.target.closest("[data-spm]");if(b){m=b.dataset.spm;document.querySelectorAll("[data-spm]").forEach(x=>x.setAttribute("aria-pressed",x===b));return}
    if(e.target.closest("[data-spsave]")){const amt=num($("#spAmt").value);if(!(amt>0)){toast("रकम लिखें");return}
      const d={supId:sid,supName:s.name,amt:r2(amt),mode:m,date:today(),ts:Date.now(),by:S.uid||"",byName:biller()};
      if(S.demo)S.supPay.push({id:uid(),...d});else S.db.collection("supPay").doc("s"+uid()).set(d).catch(()=>toast("सेव नहीं हुआ"));
      S.supPay.push({id:"tmp",...d});closeSheet();toast(s.name+" को "+rs(amt)+" दर्ज");SF.renderKharid(1)}};
}
/* 🏪 दुकान का नाम टाइप करते ही पुराने सप्लायर (नाम/नंबर) — टैप करें तो नाम + नंबर भर जाए */
const latinHi=s=>String(s||"").toLowerCase().replace(/\s+/g," ").trim();
function shopSug(q){const box=$("#shopSug");if(!box)return;q=latinHi(q);const dq=q.replace(/\D/g,"");
  const L=S.suppliers.filter(s=>s.name&&(!q||latinHi(s.name).includes(q)||(dq.length>=3&&String(s.phone||"").includes(dq)))).filter(s=>latinHi(s.name)!==q).slice(0,6);
  if(!L.length){box.hidden=true;box.innerHTML="";return}
  box.hidden=false;box.innerHTML=L.map(s=>{const ago=s.lastTs?Math.floor((Date.now()-s.lastTs)/864e5):null;return `<button type="button" data-shopsug="${esc(s.id)}"><b>${esc(s.name)}</b><span>${s.phone?esc(s.phone)+" · ":""}${ago==null?"":ago<1?"आज":ago===1?"कल":ago+" दिन पहले"}</span></button>`}).join("")}
SF.shopSug=shopSug;
SF.bindKharid=function(){
  const el=$("#p-kharid");
  el.addEventListener("focusin",e=>{if(e.target.id==="pShop")shopSug(e.target.value)});
  el.addEventListener("focusout",e=>{if(e.target.id==="pShop")setTimeout(()=>{const b=$("#shopSug");if(b&&!b.contains(document.activeElement))b.hidden=true},250)});
  el.addEventListener("pointerdown",e=>{const b=e.target.closest("[data-shopsug]");if(!b)return;e.preventDefault();const s=S.suppliers.find(x=>x.id===b.dataset.shopsug);if(!s)return;
    P.shop=s.name;P.phone=s.phone||"";saveDraft();const a=$("#pShop"),p=$("#pPh");if(a)a.value=P.shop;if(p)p.value=P.phone;const box=$("#shopSug");if(box)box.hidden=true;supRefresh();const q=$("#pq");if(q)q.focus()});
  el.addEventListener("input",e=>{const t=e.target;
    if(t.id==="pq"){P.q=t.value;const g=$("#pgrid");if(g)g.innerHTML=pGridHTML();return}
    if(t.id==="pShop"){P.shop=t.value;saveDraft();shopSug(t.value);supRefresh();return}
    if(t.id==="pPh"){P.phone=t.value;saveDraft();supRefresh();return}
  });
  el.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="pq"){e.preventDefault();const L=pPick();const m=String(P.q||"").match(/(\d+(?:[.,]\d+)?)\s*(kg|किलो)?\s*$/i);if(L.length)pItemSheet(L[0].id,null,m?num(m[1]):"")}});
  el.addEventListener("click",async e=>{
    const a=e.target.closest("[data-pitem]");if(a){const m=String(P.q||"").match(/(\d+(?:[.,]\d+)?)\s*(kg|किलो)?\s*$/i);pItemSheet(a.dataset.pitem||null,null,m?num(m[1]):"");return}
    if(e.target.closest("[data-pbill]")){pBillSheet();return}
    const v=e.target.closest("[data-pview]");if(v){const p=S.purch.find(x=>x.id===v.dataset.pview);if(p)viewPurchase(p);return}
    const pay=e.target.closest("[data-spay]");if(pay){supPaySheet(pay.dataset.spay);return}
  });
};

/* =============== 🌙 रात का स्टॉक + 📊 दिन का पूरा हिसाब =============== */
function dayRows(){
  const st=S.stock.items||{},ps=S.prevStock||{},bills=liveBills();
  return S.items.filter(i=>!i.track&&!i.virtual).map(it=>{
    const o=st[it.id]||{},pv=ps[it.id]||{};
    const prev=pv.close!==undefined&&pv.close!==""?num(pv.close):0;
    const extra=num(o.open); // पुराने तरीके से हाथ से लिखा "सुबह आया"
    const b=buyOf(it.id);const buyQ=r2((b.q+extra)*1000)/1000,buyA=r2(b.a+num(o.amt));
    let instQ=0,saleQ=0;bills.forEach(x=>(x.lines||[]).forEach(l=>{if(l.id===it.id){if(x.mode==="inst")instQ+=num(l.qty);else saleQ+=num(l.qty)}}));
    instQ=r2(instQ*1000)/1000;saleQ=r2(saleQ*1000)/1000;
    const waste=num(o.waste),hasClose=o.close!==undefined&&o.close!=="",close=hasClose?num(o.close):null;
    const avail=r2((prev+buyQ)*1000)/1000,expect=r2((avail-instQ-saleQ-waste)*1000)/1000;
    const short=hasClose?r2((expect-close)*1000)/1000:null,tol=it.unit==="kg"?0.15:0.99;
    const rate=buyQ>0&&buyA>0?r2(buyA/buyQ):SF.costOf(it);
    return {it,prev,buyQ,buyA,instQ,saleQ,waste,close,expect,avail,short,rate,flag:short!=null&&short>tol,extra:short!=null&&short<-tol,active:avail>0||instQ>0||saleQ>0||hasClose};
  });
}
/* 🛒 खरीद बाकी? — जो सब्ज़ी (कल रात बचा + आज की खरीद) से ज़्यादा बिक गई, उसकी खरीद अभी नहीं जुड़ी */
SF.missingBuy=function(){if(!S.isOwner)return [];/* सिर्फ़ मालिक — कर्मचारी को बिक्री की मात्रा नहीं दिखती */return dayRows().filter(r=>r.active&&(r.saleQ+r.instQ)>0&&r.avail-(r.saleQ+r.instQ)<-(r.it.unit==="kg"?0.2:0.99)).map(r=>({it:r.it,need:r2((r.saleQ+r.instQ-r.avail)*1000)/1000,avail:r.avail}))};
SF.missingBuyHTML=function(){const M=SF.missingBuy();if(!M.length)return "";
  return `<div class="card2 mbuy"><h3>🛒 खरीद की एंट्री छूटी? (${M.length})</h3><p class="note" style="margin:0 0 6px">ये सब्ज़ियाँ (कल रात बचा + आज दर्ज खरीद) से ज़्यादा बिकीं — या तो खरीद की एंट्री छूटी है, या कल रात का स्टॉक कम लिखा गया। कर्मचारी को यह नहीं दिखता; पूछना हो तो सिर्फ़ "आज की खरीद पूरी डालें" कहें।</p>
  <div class="mbuy-l">${M.map(x=>`<span>${esc(x.it.name)} <b>+${fq(x.need,x.it.unit)}</b></span>`).join("")}</div></div>`};
/* 📊 विक्रम जी, आज का सार — खरीद कितनी दर्ज, बिक्री कितनी, रात का स्टॉक भरा या नहीं (सिर्फ़ मालिक) */
SF.ownerBriefHTML=function(){
  if(!S.isOwner)return "";const d=S.billsDate,B=S.dayBills.filter(b=>!b.cancelled),P=livePurch();
  const sale=B.filter(b=>b.mode!=="inst"),sum=(L,f)=>r2(L.reduce((a,b)=>a+num(f(b)),0));
  const tot=sum(sale,b=>b.total),upi=sum(sale,b=>b.pay&&b.pay.upi),cash=sum(sale,b=>b.pay&&b.pay.cash),ud=sum(sale,b=>b.pay&&b.pay.udhar),due=sum(sale.filter(b=>b.settled===false),b=>b.total),inst=sum(B.filter(b=>b.mode==="inst"),b=>b.total);
  const buy=sum(P,p=>p.total),lastP=P.reduce((a,p)=>Math.max(a,p.ts||0),0),M=SF.missingBuy(),late=P.filter(p=>p.late).length;
  return `<div class="card2 obrief"><h3>📊 विक्रम जी, ${d===today()?"आज":fdate(d)} का सार <small class="note">· ${ftime(Date.now())}</small></h3>
  <div class="ob-g"><div><span>🛒 खरीद दर्ज</span><b>${rs(buy)}</b><small>${P.length?P.length+" पर्ची · आख़िरी "+ftime(lastP)+(late?" · "+late+" बाद में जोड़ी":""):SF.nobuy?"आज खरीद नहीं हुई — "+esc(SF.nobuy.byName||"")+" ने बताया":"अभी कोई खरीद नहीं जुड़ी"}</small></div>
  <div><span>🧾 बिक्री</span><b>${rs(tot)}</b><small>${sale.length} बिल · UPI ${rs(upi)} · नकद ${rs(cash)}${ud?" · उधार "+rs(ud):""}${due?" · ⏳ बाकी "+rs(due):""}</small></div>
  <div><span>🏢 संस्था (खरीद भाव)</span><b>${rs(inst)}</b><small>${B.filter(b=>b.mode==="inst").length} चालान</small></div>
  <div><span>🌙 रात का स्टॉक</span><b>${S.stock&&S.stock.nightTs?"✓ भरा":"— अभी नहीं"}</b><small>${S.stock&&S.stock.nightTs?esc(S.stock.nightBy||"")+" · "+ftime(S.stock.nightTs):"दुकान बंद होने पर"}</small></div>${SF.gallaTileHTML()}</div>
  ${M.length?`<p class="ud-w" style="margin:6px 0 0">⚠ ${M.length} सब्ज़ी स्टॉक से ज़्यादा बिकीं (खरीद की एंट्री छूटी?): ${M.map(x=>esc(x.it.name)+" +"+fq(x.need,x.it.unit)).join(", ")}</p>`:""}</div>`;
};
document.addEventListener("click",e=>{if(e.target.closest("[data-gokharid]")){closeSheet&&closeSheet();if(typeof setTab==="function")setTab("kharid");else{const t=document.querySelector('[data-tab="kharid"]');if(t)t.click()}}});
SF.dayStockHTML=function(){
  const rows=dayRows().filter(r=>r.active);
  const flags=rows.filter(r=>r.flag);
  const P2=dayMoney(rows);
  if(!S.isOwner)return `${window.SR&&SR.quickStripHTML?SR.quickStripHTML():""}
  <div class="card2"><h3>🌙 रात का स्टॉक</h3><p class="note" style="margin:0">दुकान बंद करते समय गाड़ी में जो माल बचा है, तौलकर/गिनकर लिखें।</p>
    <button class="big" data-night>🌙 रात का स्टॉक डालें</button>${S.stock&&S.stock.nightTs?`<p class="note" style="margin:6px 0 0">✓ ${esc(S.stock.nightBy||"")} ने ${ftime(S.stock.nightTs)} पर भरा — बदलना हो तो फिर से दबाएँ</p>`:""}</div>
  <div class="card2"><h3>🛒 मंडी की खरीद</h3><p class="note" style="margin:0">सुबह न जुड़ पाई तो दोपहर, शाम या रात को "खरीद" में डाल दें। आधी रात के बाद हो तो वहाँ "कल" चुनें।</p>
    <button class="big ghost" data-gokharid>🛒 खरीद डालें</button></div>
  <div class="card2"><h3>🖼️ आज का भाव-पोस्टर</h3><p class="note" style="margin:0">सब्ज़ियों की फोटो और आज के भाव वाली सुंदर तस्वीर — WhatsApp ग्रुप या स्टेटस पर डालें।</p><button class="big ghost" data-sxposter>🖼️ पोस्टर बनाएँ और भेजें</button></div>`;
  /* 28-11: कल रात का स्टॉक नहीं भरा तो "कल रात" 0 मान लिया जाता था — आज की कमी/ज़्यादा चुपचाप गलत; अब साफ़ चेतावनी */
  const pvMiss=SF._pvOk&&!Object.values(S.prevStock||{}).some(o=>o&&o.close!==undefined&&o.close!=="")&&rows.some(r=>r.buyQ>0||r.saleQ>0);
  return `${pvMiss?`<div class="warn" data-ds="maal">⚠ ${fdate(dayAdd(S.billsDate,-1))} की रात का स्टॉक ऐप में नहीं है — "कल रात" हर सब्ज़ी में 0 माना है, इसलिए आज की कमी/बचत का हिसाब अधूरा है। (उस दिन गाड़ी नहीं चली हो तो ठीक है)</div>`:""}<div data-ds="sar">${P2.html}${SF.xyzWarnHTML()}${window.SR&&SR.miniMapHTML?SR.miniMapHTML():""}</div>
  <div data-ds="paisa">${SF.gpayCardHTML()}</div>
  <div data-ds="ai">${SF.copyCardHTML()+SF.auditCardHTML()}</div>
  <div data-ds="maal">${window.SX?SX.mandiHTML()+(SX.seasonHTML?SX.seasonHTML():'')+SX.priceHTML():""}${SF.liveStockHTML()+SF.nightReviewHTML()}
  ${SF.missingBuyHTML()}
  <div class="card2"><h3>🌙 रात का स्टॉक</h3>
    <p class="note" style="margin:0">दुकान बंद करते समय बचा माल तौलकर डालें। "होना चाहिए" = कल रात का + आज की खरीद − बिका − संस्था।</p>
    <button class="big" data-night>🌙 रात का स्टॉक डालें</button></div>
  ${flags.length?`<div class="warn">⚠ ${flags.length} सब्ज़ियों में माल कम निकला: ${flags.map(r=>esc(r.it.name)+" "+fq(r.short,r.it.unit)).join(", ")}</div>`:""}
  <h3 style="margin:0 0 4px">माल का हिसाब (सब्ज़ी-वार)</h3>
  <div class="list">${rows.map(r=>{const it=r.it,id=esc(it.id);return `<div class="stkrow" data-sid="${id}">${tileHTML(it)}<div style="min-width:0">
    <div class="stkmeta"><b style="color:var(--ink);font-size:16px">${esc(it.name)}</b><span>${r.rate?`खरीद ${rs(r.rate)}/${UNITS[it.unit]||it.unit}`:""}</span></div>
    <div class="dgrid"><span>कल रात<b>${fq(r.prev,it.unit)}</b></span><span>+ खरीदा<b>${fq(r.buyQ,it.unit)}</b></span><span>− बिका<b>${fq(r.saleQ,it.unit)}</b></span><span>− संस्था<b>${fq(r.instQ,it.unit)}</b></span></div>
    <div class="stkf" style="grid-template-columns:1fr 1fr"><label class="fld">खराब हुआ<input class="inp" id="sw-${id}" data-sk="waste" inputmode="decimal" value="${r.waste||""}"></label>
    <label class="fld">रात बचा (होना चाहिए ${fq(Math.max(0,r.expect),it.unit)})<input class="inp ${r.flag?"bad":""}" id="sc-${id}" data-sk="close" inputmode="decimal" value="${r.close??""}"></label></div>
    ${(()=>{const o=(S.stock.items||{})[it.id]||{};return S.isOwner&&o.recount&&o.close1!=null?`<div class="note" style="margin-top:4px">⚖️ पहली गिनती ${fq(num(o.close1),it.unit)} → दोबारा ${fq(num(o.close),it.unit)}${o.closeBy?" · "+esc(o.closeBy):""}</div>`:""})()}
    ${r.short!=null?`<div class="stkmeta" style="margin-top:4px">${r.flag?`<span class="pill red">कमी ${fq(r.short,it.unit)} · ${rs(r2(r.short*(+it.sale||0)))}</span>`:r.extra?`<span class="pill blue">${fq(-r.short,it.unit)} ज़्यादा बचा</span>`:'<span class="pill green">✓ हिसाब मिला</span>'}</div>`:""}
  </div></div>`}).join("")||'<div class="empty">आज अभी कोई माल नहीं — "खरीद" में मंडी की खरीद डालें</div>'}</div></div>`;
};
function dayMoney(rows){
  const bills=liveBills(),sale=bills.filter(b=>b.mode!=="inst"),inst=bills.filter(b=>b.mode==="inst");
  const sum=(a,f)=>r2(a.reduce((x,y)=>x+f(y),0));
  const openVal=r2(rows.reduce((a,r)=>a+r.prev*r.rate,0));
  const buyAll=sum(livePurch(),p=>num(p.total))+r2(rows.reduce((a,r)=>a+num((S.stock.items||{})[r.it.id]?.amt),0));
  const instVal=sum(inst,b=>b.total);
  const allClosed=rows.length&&rows.every(r=>r.close!=null);
  const closeVal=r2(rows.reduce((a,r)=>a+(r.close!=null?r.close:Math.max(0,r.expect))*r.rate,0));
  const cogs=r2(openVal+buyAll-instVal-closeVal);
  const sales=sum(sale,b=>b.total),profit=r2(sales-cogs);
  const expSale=r2(rows.reduce((a,r)=>{const used=r.avail-r.instQ-(r.close!=null?r.close:Math.max(0,r.expect))-r.waste;return a+Math.max(0,used)*(+r.it.sale||0)},0));
  const gap=r2(expSale-sales);
  const html=`<div class="card2"><h3>📊 आज का पूरा हिसाब ${allClosed?"":'<span class="pill blue">रात का स्टॉक बाकी — अभी अंदाज़ा</span>'}</h3>
    <div class="stkmeta"><span>कल रात बचा माल (खरीद भाव)</span><b>${rs(openVal)}</b></div>
    <div class="stkmeta"><span>+ आज की खरीद (${livePurch().length} बिल)</span><b>${rs(buyAll)}</b></div>
    <div class="stkmeta"><span>− संस्थाओं को दिया</span><b>${rs(instVal)}</b></div>
    <div class="stkmeta"><span>− आज रात बचा माल</span><b>${rs(closeVal)}</b></div>
    <div class="amtline" style="margin:0"><span>= ग्राहकों को बिका माल (लागत)</span><b>${rs(cogs)}</b></div>
    <div class="stkmeta"><span>ग्राहकों से बिक्री</span><b>${rs(sales)}</b></div>
    <div class="amtline" style="margin:0;background:${profit>=0?"var(--leaf-bg,#e7f5ec)":"var(--chili-bg)"}"><span>मुनाफ़ा (खर्चे से पहले)</span><b style="color:${profit>=0?"var(--leaf)":"var(--chili)"}">${rs(profit)}</b></div>
    ${(()=>{const kh=r2((S.kharch||[]).reduce((a,k)=>a+num(k.amt),0));return kh>0?`<div class="stkmeta"><span>− आज का खर्चा (डीज़ल, पॉलीथीन…)</span><b>${rs(kh)}</b></div><div class="amtline" style="margin:0"><span>असली मुनाफ़ा (खर्चे के बाद)</span><b style="color:${profit-kh>=0?"var(--leaf)":"var(--chili)"}">${rs(r2(profit-kh))}</b></div>`:""})()}
    <div class="stkmeta"><span>मैनेजर के भाव पर बिक्री होनी चाहिए थी</span><b>${rs(expSale)}</b></div>
    ${Math.abs(gap)>=20?`<div class="${gap>0?"warn":"note"}" style="margin:0">${gap>0?`⚠ ${rs(gap)} की बिक्री कम आई — कम भाव, मुफ्त, खराब या माल कम`:`बोर्ड भाव से ${rs(-gap)} ज़्यादा बिका`}</div>`:'<span class="pill green">✓ बिक्री भाव के हिसाब से ठीक</span>'}
  </div>`;
  return {html,openVal,buyAll,instVal,closeVal,cogs,sales,profit,expSale,gap};
}
SF.dayKpi=()=>{const rows=dayRows().filter(r=>r.active);return {buy:dayMoney(rows).buyAll,short:r2(rows.reduce((a,r)=>a+(r.flag?r.short*(+r.it.sale||0):0),0))}};
/* 🌙 रात का स्टॉक — कर्मचारी एक बार लिखे (बिना "होना चाहिए" देखे); फर्क की जानकारी सिर्फ़ मालिक को, फैसला मालिक का */
const nTol=r=>r.it.unit==="kg"?Math.max(0.2,r2(r.avail*0.03)):0.99;
/* =============== 🌙 रात का बचा माल — बिलिंग जैसा (खोजें/टाइल → मात्रा) =============== */
const HARDY=new Set(["aloo","pyaj","lahsun","adrak","nariyal","kaddu","lalaloo","shakarkand","arbi","haldi","kinnu","malta","mausami"]);
const shelfDays=it=>it.cat==="patta"||["harapyaj","sarson","mushroom"].includes(it.id)?1:HARDY.has(it.id)?2.5:1.5;
/* पिछले 7 दिन में रोज़ औसतन कितना गया (ग्राहक + संस्था) — जिन दिनों गाड़ी चली */
SF._vel=null;
SF.velocity=async function(){
  const end=S.billsDate||today();if(SF._vel&&SF._vel.date===end&&Date.now()-SF._vel.ts<10*60000)return SF._vel.m;
  const use={};let days=0;
  for(let k=0;k<7;k++){const d=dayAdd(end,-k);let L;
    if(d===S.billsDate)L=S.dayBills;else{try{L=S.demo||!S.db?[]:(await S.db.collection("days/"+d+"/bills").get()).docs.map(x=>x.data())}catch(e){L=[]}}
    L=(L||[]).filter(b=>!b.cancelled);if(!L.length)continue;days++;
    L.forEach(b=>(b.lines||[]).forEach(l=>{if(l.id&&!l.free)use[l.id]=(use[l.id]||0)+num(l.qty)}))}
  const m={};Object.keys(use).forEach(id=>m[id]=r2(use[id]/Math.max(1,days)*1000)/1000);
  SF._vel={date:end,ts:Date.now(),m,days};return m;
};
SF.buyAdvice=function(it,left,avg){
  const T=shelfDays(it);left=num(left);avg=num(avg);
  if(!(avg>0))return left>0?{lv:"hi",t:"बिक नहीं रही — कल मत खरीदें",cover:null,need:0}:null;
  const cover=left/avg,step=it.unit==="kg"?0.5:1,need=Math.max(0,Math.ceil((avg*1.1-left)/step)*step);
  if(cover>=T)return {lv:"hi",t:"ज़्यादा है — कल मत खरीदें",cover,need:0};
  if(cover>=T*0.5)return {lv:"mid",t:"थोड़ा ही लें",cover,need};
  return {lv:"lo",t:"खरीदना है",cover,need};
};
function nightVal(N){let v=0;Object.entries(N).forEach(([id,q])=>{if(q===""||q==null)return;const it=item(id);if(it)v+=num(q)*num(SF.costOf(it))});return r2(v)}
function nightSheet(){
  if(S.billsDate!==today()&&!S.isOwner){toast("रात का स्टॉक आज का ही भरें");return}
  const I=S.stock.items||{};const N={};Object.entries(I).forEach(([id,o])=>{if(o&&o.close!==undefined&&o.close!=="")N[id]=num(o.close)});
  let q="",pop=null,sure=0,wask=0;const wid=Date.now().toString(36)+Math.random().toString(36).slice(2,4);const KG=[0.25,0.5,1,2,5,10];const W={};/* 🌙 पक्का (27-11): आज जिसका माल था, हर एक पर वज़न/खत्म — खाली नहीं; खराबी उसी खिड़की में */
  const R=(()=>{try{return dayRows().filter(r=>r.active)}catch(e){return []}})()/* 15-12 (विक्रम जी): हर सामान — जो बिका पर खरीद नहीं डली (सेब, पपीता, मूली, अमरूद छूटे थे) वह भी */,need=()=>R.filter(r=>N[r.it.id]===undefined||N[r.it.id]==="");
  const over=()=>R.filter(r=>N[r.it.id]!==undefined&&N[r.it.id]!==""&&num(N[r.it.id])-num(r.avail)>(r.it.unit==="kg"?0.3:0.99));
  const list=()=>S.items.filter(i=>i.active!==false&&!i.virtual&&!i.track&&!i.pending);
  const match=qq=>{const t=qq.toLowerCase().replace(/\s*\d+([.,]\d+)?\s*(kg|किलो|किग्रा|pc|पीस|नग)?\s*$/i,"").trim();return t?list().filter(i=>(i.name+" "+(window.SN?SN.en(i):"")+" "+i.id+" "+(i.alias||"")).toLowerCase().includes(t)):list()};
  const draw=(keepFocus)=>{
    const L=match(q),ent=Object.entries(N).filter(([id,v])=>v!==""&&v!=null&&item(id));const val=nightVal(N);
    $("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px ns2" role="dialog" aria-label="रात का बचा माल"><div class="grab"></div>
    <div class="sh-head"><div><h3>🌙 रात का बचा माल · ${fdate(S.billsDate).slice(0,5)}</h3><span class="note">भरने वाले: <b>${esc(biller()||"—")}</b> · गाड़ी में जो बचा है, तौलकर/गिनकर डालें</span></div><button class="x" data-close aria-label="बंद करें">✕</button></div>
    ${SF.wasteDone()?"":`<p class="ns-wl">🗑️ जो खराब हुआ, उस सब्ज़ी को दबाकर "खराब हुआ" में लिखें — ₹100+ पर फ़ोटो</p>`}
    <input class="inp" id="nsq" type="search" placeholder="🔍 खोजें — जैसे: आलू 15 (Enter)" value="${esc(q)}" autocomplete="off" enterkeyhint="done" aria-label="सब्ज़ी खोजें">
    ${need().length?`<div class="ns-need"><b>⚠ ये ${need().length} सब्ज़ी अभी बाकी — हर एक दबाकर वज़न या "खत्म" लिखें:</b><div>${need().map(r=>`<button data-nst="${esc(r.it.id)}">${esc(r.it.name)}</button>`).join("")}</div></div>`:R.length?`<p class="note" style="margin:8px 0 0;color:var(--leaf)">✓ आज की सारी सब्ज़ी भर दी</p>`:""}
    <div class="ns-grid" id="nsg">${L.slice(0,q?24:60).map(it=>{const v=N[it.id];return `<button class="ns-t ${v!==undefined&&v!==""?"on":""}" data-nst="${esc(it.id)}">${tileHTML(it)}<span>${esc(it.name)}</span>${v!==undefined&&v!==""?`<b>${num(v)>0?fq(num(v),it.unit):"खत्म"}</b>`:""}</button>`}).join("")||'<p class="note">नहीं मिली — दूसरा नाम लिखें</p>'}</div>
    <h4 style="margin:10px 0 4px">📋 बचा माल (${ent.length})</h4>
    <div class="ns-l">${ent.length?ent.map(([id,v])=>{const it=item(id);const c=num(SF.costOf(it));return `<div class="ns-r" data-nse="${esc(id)}"><span class="ns-n">${esc(it.name)}</span><b>${num(v)>0?fq(num(v),it.unit):"खत्म (0)"}</b><small>${c>0&&num(v)>0?"₹"+r2(num(v)*c):""}</small><button class="pp-x" data-nsx="${esc(id)}" aria-label="${esc(it.name)} हटाएँ">✕</button></div>`}).join(""):'<p class="note" style="margin:0">ऊपर खोजें या टाइल दबाएँ — जैसे "आलू 15"</p>'}</div>
    <div class="ns-sum"><span>आज लगभग बचा माल (खरीद भाव से)</span><b>₹${val}</b></div>
    <button class="big" data-nsave ${ent.length&&(!need().length||S.isOwner)?"":"disabled"}>${need().length&&!S.isOwner?"पहले बाकी "+need().length+" सब्ज़ी भरें":sure?"⚠ फिर भी सेव करें":"✓ रात का स्टॉक सेव करें · "+ent.length+" सब्ज़ी"}</button>
    ${wask?`<div class="ns-wph" role="alert"><b>📷 ${Object.keys(W).length} सब्ज़ी में खराबी लिखी — खराब माल की एक फ़ोटो ले लें</b><span class="note">फ़ोटो से विक्रम जी को पता रहता है कि माल सच में खराब था। फ़ोटो न हो तो भी सेव हो जाएगा।</span><div class="row2" style="margin:6px 0 0"><button class="big" data-nswph>📷 फ़ोटो लें</button><button class="big ghost" data-nswno>बिना फ़ोटो सेव</button></div></div>`:""}
    ${pop?popHTML(pop):""}</div></div>`;
    if(keepFocus){const f=$("#nsq");if(f){f.focus();try{f.setSelectionRange(q.length,q.length)}catch(e){}}}
    if(pop){const f=$("#nsQ");if(f){f.focus();f.select()}}
  };
  const popHTML=id=>{const it=item(id);const kg=it.unit==="kg";const v=N[id];
    return `<div class="ns-pop" role="dialog" aria-label="${esc(it.name)} कितना बचा"><div class="ns-pb">
    <div class="qh">${tileHTML(it)}<div class="qn"><b>${esc(it.name)}</b><span>रात को कितना बचा? (${kg?"किलो":"गिनती / पीस"})</span></div><button class="x" data-nspx aria-label="बंद करें">✕</button></div>
    ${kg?`<div class="ns-kg">${KG.map(k=>`<button data-nsk="${k}">${k<1?(k===0.25?"¼":"½"):k} kg</button>`).join("")}</div>`:`<div class="ns-pc"><button data-nsm aria-label="कम">−</button><button data-nsp aria-label="ज़्यादा">+</button></div>`}
    <div class="ns-in"><input class="inp big-in" id="nsQ" inputmode="decimal" value="${v!==undefined&&v!==""?num(v):""}" placeholder="${kg?"किलो":"गिनती"}" aria-label="मात्रा"><span>${kg?"किलो":"पीस"}</span></div>
    <label class="ns-in ns-w"><span>🗑️ खराब हुआ</span><input class="inp" id="nsW" inputmode="decimal" value="${W[id]||""}" placeholder="0" aria-label="कितना खराब हुआ"><span>${kg?"किलो":"पीस"}</span></label>
    <div class="row2" style="margin:8px 0 0"><button class="big ghost" data-ns0>खत्म (0)</button><button class="big" data-nsok>✓ जोड़ें</button></div></div></div>`};
  const takeW=()=>{const f=$("#nsW");if(f&&pop){const w=num(f.value);if(w>0)W[pop]=r2(w*1000)/1000;else delete W[pop]}};
  const setQ=(id,v)=>{if(v===""||v==null||isNaN(v))return false;N[id]=Math.max(0,r2(num(v)*1000)/1000);return true};
  draw();
  const sh=$("#sheet");
  sh.oninput=e=>{if(e.target.id==="nsq"){q=e.target.value;const g=$("#nsg");const L=match(q);if(g){g.innerHTML=L.slice(0,q?24:60).map(it=>{const v=N[it.id];return `<button class="ns-t ${v!==undefined&&v!==""?"on":""}" data-nst="${esc(it.id)}">${tileHTML(it)}<span>${esc(it.name)}</span>${v!==undefined&&v!==""?`<b>${num(v)>0?fq(num(v),it.unit):"खत्म"}</b>`:""}</button>`}).join("")||'<p class="note">नहीं मिली — दूसरा नाम लिखें</p>'}}};
  sh.onkeydown=e=>{
    if(e.key==="Enter"&&e.target.id==="nsq"){e.preventDefault();const m=/(\d+([.,]\d+)?)\s*(kg|किलो|किग्रा|pc|पीस|नग)?\s*$/i.exec(q);const L=match(q);
      if(L.length===1&&m){setQ(L[0].id,num(m[1]));q="";draw(true);toast("✓ "+L[0].name+" "+fq(N[L[0].id],L[0].unit));return}
      if(L.length>=1){pop=L[0].id;if(m)N[pop]=num(m[1]);draw();return}toast("नहीं मिली");return}
    if(e.key==="Enter"&&e.target.id==="nsQ"){e.preventDefault();takeW();if(setQ(pop,num(e.target.value))||e.target.value.trim()===""){pop=null;q="";draw(true)}}};
  sh.onclick=async e=>{
    if(e.target.matches("[data-close]")){closeSheet();return}
    if(e.target.closest("[data-nspx]")){pop=null;draw();return}
    const t=e.target.closest("[data-nst]");if(t){pop=t.dataset.nst;draw();return}
    const ed=e.target.closest("[data-nsx]");if(ed){N[ed.dataset.nsx]="";delete N[ed.dataset.nsx];N["__rm_"+ed.dataset.nsx]=1;draw();return}
    const r=e.target.closest("[data-nse]");if(r){pop=r.dataset.nse;draw();return}
    const k=e.target.closest("[data-nsk]");if(k){const f=$("#nsQ");if(f)f.value=k.dataset.nsk;return}
    if(e.target.closest("[data-nsm]")||e.target.closest("[data-nsp]")){const f=$("#nsQ");if(f){const v=Math.max(0,num(f.value)+(e.target.closest("[data-nsp]")?1:-1));f.value=v}return}
    if(e.target.closest("[data-ns0]")){takeW();setQ(pop,0);pop=null;sure=0;draw();return}
    if(e.target.closest("[data-nsok]")){const f=$("#nsQ");if(!f||f.value.trim()===""){toast("मात्रा लिखें");return}takeW();setQ(pop,num(f.value));pop=null;q="";sure=0;draw(true);return}
    if(e.target.closest("[data-nsave]")){
      const nd=need();if(nd.length&&!S.isOwner){toast("पहले बाकी "+nd.length+" सब्ज़ी भरें");return}
      /* उपलब्ध से ज़्यादा लिखा → सिर्फ़ "दोबारा तौलें?" (कारण/आँकड़े नहीं), दूसरी बार दबाएँ तो सेव */
      const ov=over();if((ov.length||(nd.length&&S.isOwner))&&!sure){sure=1;draw();toast(ov.length?"⚖️ दोबारा तौलकर देखें: "+ov.map(r=>r.it.name).join(", "):"⚠ "+nd.length+" सब्ज़ी बाकी — फिर भी सेव करें?");return}
      /* 15-12: रात की खराबी पर फ़ोटो की याद — रोक नहीं, "बिना फ़ोटो सेव" भी */
      if(Object.keys(W).length&&!S.isOwner&&!S.demo&&!wask){wask=1;draw();return}
      await doSave(false);
    }
    if(e.target.closest("[data-nswno]")){await doSave(false);return}
    if(e.target.closest("[data-nswph]")){if(window.SF&&SF.takePhoto)SF.takePhoto({kind:"waste",k:"w_"+wid,date:today(),name:today()+"_रात_खराब.jpg"},()=>doSave(true));else await doSave(false);return}
  };
  const doSave=async ph=>{
      const items=S.stock.items||(S.stock.items={});let n=0;const now=Date.now(),by=biller();
      Object.keys(N).filter(k=>k.startsWith("__rm_")).forEach(k=>{const id=k.slice(5);if(items[id]&&N[id]===undefined){delete items[id].close;delete items[id].closeBy;delete items[id].closeTs}});
      Object.entries(N).forEach(([id,v])=>{if(id.startsWith("__rm_")||v===""||v==null)return;const o=items[id]||(items[id]={});o.close=num(v);o.closeBy=by;o.closeTs=now;n++});
      Object.entries(W).forEach(([id,w])=>{const it=item(id);if(!it||!(w>0))return;const o=items[id]||(items[id]={});o.waste=r2((+o.waste||0)+w);(S.stock.wlog||(S.stock.wlog=[])).push({id,name:it.name,unit:it.unit,qty:w,reason:"रात की गिनती में",ts:now,by:S.uid||"",byName:by,wid,...(ph?{ph:1}:{})})});
      S.stock.nightBy=by;S.stock.nightTs=now;S.stock.nightVal=nightVal(Object.fromEntries(Object.entries(N).filter(([k])=>!k.startsWith("__rm_"))));S.stock.nightN=n;
      await saveStock();renderDay();SF.nightDoneSheet();
      if(!S.isOwner&&!(S.close&&S.close.counted!=null&&S.close.counted!==""))setTimeout(()=>toast("💵 अब गल्ला गिनकर लिखें — नीचे 'गल्ला मिलान' में"),1500);
  };
}
/* सेव के बाद: कितने रुपए का माल बचा + कल की खरीद की सलाह (कर्मचारी को बिना बिक्री के आँकड़े) */
SF.nightDoneSheet=async function(){
  const own=S.isOwner,I=S.stock.items||{};
  $("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="रात का स्टॉक सेव"><div class="grab"></div>
  <div class="done"><div class="tick">✓</div><h3 style="margin:0">रात का स्टॉक सेव हुआ</h3><p class="note" style="margin:4px 0 0">${esc(S.stock.nightBy||"")} · ${ftime(S.stock.nightTs||Date.now())} · ${S.stock.nightN||0} सब्ज़ी</p></div>
  <div class="ns-sum big"><span>आज बचा माल (खरीद भाव से)</span><b>₹${r2(S.stock.nightVal||0)}</b></div>
  ${!own&&!SF.wasteDone()?`<div class="buynag ns-wn"><b>🗑️ आज की खराबी नहीं लिखी</b><span>कुछ खराब हुआ हो तो लिख दें (फ़ोटो के साथ)</span><div><button class="nag-go" data-wnag="go">🗑️ खराबी लिखें</button><button data-wnag="none">✓ कुछ खराब नहीं हुआ</button></div></div>`:""}
  <div id="nsadv"><p class="note">⏳ कल की खरीद की सलाह बन रही है…</p></div>
  <button class="big ghost" data-close style="margin-top:8px">बंद करें</button></div></div>`;
  $("#sheet").onclick=e=>{if(e.target.matches("[data-close]"))closeSheet()};
  let V={};try{V=await SF.velocity()}catch(e){}
  const el=document.getElementById("nsadv");if(!el)return;el.innerHTML=SF.adviceHTML(V,own,true);
};
SF.adviceHTML=function(V,own,staff){
  const I=S.stock.items||{};const G={hi:[],mid:[],lo:[]};
  S.items.filter(i=>i.active!==false&&!i.virtual&&!i.track).forEach(it=>{const o=I[it.id];const left=o&&o.close!==undefined&&o.close!==""?num(o.close):0;const a=SF.buyAdvice(it,left,V[it.id]);if(!a)return;if(a.lv==="lo"&&!(V[it.id]>0))return;G[a.lv].push({it,left,a,avg:V[it.id]||0})});
  const sec=(k,h,cls)=>G[k].length?`<div class="adv ${cls}"><h4>${h} (${G[k].length})</h4>${own?`<div class="adv-t">${G[k].map(x=>`<div><b>${esc(x.it.name)}</b><span>बचा ${fq(x.left,x.it.unit)} · ${x.avg>0?"रोज़ ~"+fq(x.avg,x.it.unit):"7 दिन में नहीं बिकी"}${x.a.cover!=null?" · "+(Math.round(x.a.cover*10)/10)+" दिन का माल":""}${x.a.need?" · लें ~"+fq(x.a.need,x.it.unit):""}</span></div>`).join("")}</div>`:`<p>${G[k].map(x=>esc(x.it.name)+(x.left>0?" ("+fq(x.left,x.it.unit)+" बचा)":"")).join(" · ")}</p>`}</div>`:"";
  const body=sec("hi","🔴 ज़्यादा है — कल मत खरीदें","hi")+sec("mid","🟡 थोड़ा ही लें","mid")+sec("lo","🟢 खरीदना है","lo");
  return body?`<h4 style="margin:8px 0 4px">🛒 कल की खरीद की सलाह</h4>${body}<p class="note" style="margin:4px 0 0">पिछले 7 दिन की बिक्री और सब्ज़ी कितने दिन टिकती है, इसके हिसाब से।</p>`:'<p class="note">सलाह के लिए अभी बिक्री का पूरा आँकड़ा नहीं है।</p>';
};
/* 🌅 सुबह: कल रात कर्मचारी ने जो लिखा, वही आज की शुरुआत */
SF.morningHTML=function(){
  if(S.billsDate!==today())return "";const ps=S.prevStock||{};
  const L=Object.entries(ps).filter(([id,o])=>o&&o.close!=null&&o.close!==""&&num(o.close)>0).map(([id,o])=>{const it=item(id);return it?`${esc(it.name)} ${fq(num(o.close),it.unit)}`:""}).filter(Boolean);
  if(!L.length)return "";
  return `<div class="morning"><b>🌅 कल रात आपने लिखा था</b><span>${L.join(" · ")}</span><small>आज की खरीद इसमें जुड़ती जाएगी</small></div>`;
};
/* 🌙 मालिक: रात का मिलान — फर्क, रकम, कॉल/WhatsApp, फैसला */
function nightDiffs(){return dayRows().filter(r=>r.active&&r.avail>0&&r.close!=null&&r.short!=null&&Math.abs(r.short)>nTol(r)).map(r=>({r,val:r2(r.short*num(r.it.sale))}))}
SF.liveStockHTML=function(){
  if(!S.isOwner||S.billsDate!==today())return "";
  const rows=dayRows().filter(r=>r.avail>0||r.saleQ>0).sort((a,b)=>Math.max(0,b.expect)*num(b.it.sale)-Math.max(0,a.expect)*num(a.it.sale));
  const sale=liveBills().filter(b=>b.mode!=="inst"),amt=r2(sale.reduce((a,b)=>a+num(b.total),0));
  const val=r2(rows.reduce((a,r)=>a+Math.max(0,r.expect)*num(r.it.sale),0));
  return `<div class="card2 livestk"><h3>📦 अभी गाड़ी में (लाइव) · ${ftime(Date.now())}</h3>
  <div class="kpis" style="margin:0 0 6px"><div class="kpi"><span>आज अब तक बिक्री</span><b>${rs(amt)}</b></div><div class="kpi"><span>बिल</span><b>${sale.length}</b></div><div class="kpi"><span>गाड़ी में माल (बिक्री भाव)</span><b>${rs(val)}</b></div></div>
  ${rows.length?`<div class="lsgrid">${rows.map(r=>`<div><b>${esc(r.it.name)}</b><span>${fq(Math.max(0,r.expect),r.it.unit)}</span><small>बिका ${fq(r.saleQ,r.it.unit)}</small></div>`).join("")}</div>`:'<p class="note" style="margin:0">आज अभी कोई माल नहीं — खरीद डलते ही यहाँ दिखेगा</p>'}
  <p class="note" style="margin:6px 0 0">= कल रात का + आज खरीदा − बिका − संस्था − खराबी। मौके पर जाकर कभी भी मिलान कर सकते हैं।</p></div>`;
};
/* मालिक: रात के स्टॉक में जो सब्ज़ी नहीं डाली (पर होनी चाहिए थी) + कल की खरीद की सलाह आँकड़ों के साथ */
SF.nightExtraHTML=function(){
  if(!S.isOwner||!S.stock||!S.stock.nightTs)return "";
  const miss=dayRows().filter(r=>r.active&&r.avail>0&&r.close==null&&r.expect>(r.it.unit==="kg"?0.2:0.99));
  const V=SF._vel&&SF._vel.date===S.billsDate?SF._vel.m:null;
  if(!V&&!SF._velBusy){SF._velBusy=1;SF.velocity().then(()=>{SF._velBusy=0;if(S.tab==="day")renderDay()}).catch(()=>{SF._velBusy=0})}
  return `${miss.length?`<div class="warn" style="margin:8px 0 0">📦 <b>रात के स्टॉक में नहीं डाली (${miss.length}):</b> ${miss.map(r=>`${esc(r.it.name)} — होनी चाहिए ${fq(Math.max(0,r.expect),r.it.unit)} (₹${r2(Math.max(0,r.expect)*num(r.rate))})`).join(" · ")}<br><span class="note">कल रात बचा + आज खरीदा − बिका − संस्था के हिसाब से ये बचनी चाहिए थीं। यह सिर्फ़ आपको दिखता है।</span></div>`:""}
  <p class="note" style="margin:6px 0 0">भरने वाले: <b>${esc(S.stock.nightBy||"")}</b> · ${ftime(S.stock.nightTs)}${S.stock.nightVal!=null?` · बचा माल ₹${r2(S.stock.nightVal)} (खरीद भाव)`:""}</p>
  ${V?SF.adviceHTML(V,true):'<p class="note">⏳ कल की खरीद की सलाह बन रही है…</p>'}`;
};
SF.nightReviewHTML=function(){const c=SF._nightReviewCore();if(!c)return "";const x=SF.nightExtraHTML();return x?c.replace(/<\/div>\s*$/,x+"</div>"):c};
SF._nightReviewCore=function(){
  if(!S.isOwner||!S.stock||!S.stock.nightTs)return "";
  const D=nightDiffs(),who=S.stock.nightBy||"",st=(S.staffDocs||[]).find(x=>x.name===who||x.id===S.stock.by)||{};const ph=String(st.phone||"").replace(/\D/g,"").slice(-10);
  const rev=SF._rev&&SF._rev.date===S.billsDate?SF._rev:null;
  const short=D.filter(x=>x.r.short>0),tot=r2(short.reduce((a,x)=>a+x.val,0));
  if(!D.length)return `<div class="card2 nrev ok"><h3>🌙 रात का मिलान</h3><p style="margin:0">✓ ${esc(who)} का लिखा हिसाब एकदम मिल गया 👍 <span class="note">${ftime(S.stock.nightTs)}</span></p>
    ${ph?`<a class="big ghost" style="margin-top:8px;text-align:center;text-decoration:none" target="_blank" rel="noopener" href="${waLink(who+", आज का हिसाब एकदम सही मिला 👍 बहुत बढ़िया। धन्यवाद 🙏",ph)}">🟢 शाबाशी भेजें</a>`:""}</div>`;
  const msg=`${who}, आज के हिसाब में ${short.map(x=>`${x.r.it.name} लगभग ${fq(x.r.short,x.r.it.unit)}`).join(", ")} कम लग रहा है। कोई सब्ज़ी खराब हुई, किसी संस्था/ग्राहक को दी, या तौल में फर्क रहा क्या? बता दीजिए तो हिसाब में लिख दूँ 🙏`;
  return `<div class="card2 nrev"><h3>🌙 रात का मिलान — आपका फैसला</h3>
  <p class="note" style="margin:0 0 6px">${esc(who)} ने ${ftime(S.stock.nightTs)} पर लिखा · ${D.length} ${D.length>1?"सब्ज़ियों":"सब्ज़ी"} में फर्क${tot>0?` · कमी लगभग <b style="color:var(--chili)">${rs(tot)}</b>`:""} · यह सिर्फ़ आपको दिखता है</p>
  <div class="list" style="margin:0">${D.map(({r,val})=>`<div class="li"><div class="mid"><b>${esc(r.it.name)}</b><span>होना चाहिए ${fq(Math.max(0,r.expect),r.it.unit)} · लिखा ${fq(r.close,r.it.unit)}</span></div><div class="rt" style="color:${r.short>0?"var(--chili)":"var(--leaf)"}">${r.short>0?"कम "+fq(r.short,r.it.unit):"ज़्यादा "+fq(-r.short,r.it.unit)}<small>${rs(Math.abs(val))}</small></div></div>`).join("")}</div>
  ${rev?`<p class="pill green" style="margin:8px 0 0;display:inline-block">✓ आपने देख लिया · ${ftime(rev.ts)}${rev.note?" · "+esc(rev.note):""}</p>`:""}
  <div class="sp-btns" style="margin-top:8px">${ph?`<a class="big ghost" style="text-align:center;text-decoration:none" href="tel:+91${ph}">📞 कॉल करें</a><a class="big ghost" style="text-align:center;text-decoration:none" target="_blank" rel="noopener" href="${waLink(msg,ph)}">🟢 प्यार से पूछें</a>`:`<span class="note">कर्मचारी का नंबर सेटिंग में नहीं मिला</span><span></span>`}
  <button class="big" data-nrevok>✓ ठीक है, समझ गया</button><button class="big ghost" data-nrevnote>📝 नोट लिखें</button></div></div>`;
};
SF.saveReview=async function(note){
  const d={date:S.billsDate,ts:Date.now(),note:note||"",diffs:nightDiffs().map(x=>({id:x.r.it.id,name:x.r.it.name,short:x.r.short,val:x.val}))};
  try{if(!S.demo)await S.db.doc("ownerCfg/rev_"+S.billsDate).set(d);SF._rev=d;renderDay();toast("✓ दर्ज हुआ")}catch(e){toast("सेव नहीं हुआ")}
};
SF.nightSheet=nightSheet;
/* दिन में: गाड़ी में अभी कितना माल होना चाहिए (टाइल पर) */
SF.liveLeftMap=function(){if(S.billsDate!==today())return null;const m={};dayRows().forEach(r=>{if(r.avail>0)m[r.it.id]=Math.max(0,r2(r.expect*1000)/1000)});return m};
SF.bindDay=function(){$("#p-day").addEventListener("click",e=>{if(e.target.closest("[data-night]"))nightSheet();
  if(e.target.closest("[data-nrevok]"))SF.saveReview("");if(e.target.closest("[data-nrevnote]")){const n=prompt("क्या पता चला? (जैसे 2 किलो खराब हुआ था)");if(n!=null)SF.saveReview(n.trim())}
  if(e.target.closest("[data-audcopy]"))SF.auditCopy();if(e.target.closest("[data-audfile]"))SF.auditFile()})};
/* =============== 🤖 AI ऑडिट पैक — "कोई टोपी न पहना सके" =============== */
SF.xyzWarnHTML=function(){
  const L=[];liveBills().forEach(b=>(b.lines||[]).forEach(l=>{if(l.id==="xyz")L.push({b,l})}));if(!L.length)return "";
  return `<div class="warn">🅧 आज XYZ (अन्य पैसा) से ${L.length} बार · ${rs(r2(L.reduce((a,x)=>a+num(x.l.amt),0)))}: ${L.map(x=>`${esc(x.l.note||x.l.name)} ${rs(x.l.amt)} (${esc(x.b.byName||"")} ${ftime(x.b.ts)})`).join(" · ")}</div>`;
};
SF.auditCardHTML=function(){
  return `<div class="card2 audcard"><h3>🤖 AI ऑडिट पैक · ${fdate(S.billsDate)}</h3>
  <p class="note" style="margin:0">इस तारीख का पूरा हिसाब + ऑडिटर की हिदायत एक साथ। Claude या किसी भी AI में चिपकाएँ — हर गड़बड़ रकम सहित मिलेगी।</p>
  <div class="row2" style="margin:8px 0 0"><button class="big" data-audcopy>📋 कॉपी करें</button><button class="big ghost" data-audfile>⬇️ फाइल</button></div></div>`;
};
const T=(rows)=>rows.map(r=>"| "+r.map(x=>String(x??"").replace(/\|/g,"/").replace(/\n/g," ")).join(" | ")+" |").join("\n");
const TH=(h)=>T([h])+"\n|"+h.map(()=>"---").join("|")+"|";
SF.auditPack=async function(){
  const d=S.billsDate,all=S.dayBills||[],bills=all.filter(b=>!b.cancelled),sale=bills.filter(b=>b.mode!=="inst"),inst=bills.filter(b=>b.mode==="inst");
  const rows=dayRows().filter(r=>r.active),M=dayMoney(rows),C=typeof cashCalc==="function"?cashCalc(d):null;
  const sum=(a,f)=>r2(a.reduce((x,y)=>x+num(f(y)),0));
  const U=it=>UNITS[it.unit]||it.unit;
  let t=`# 🔍 सब्ज़ी एक्सप्रेस — AI ऑडिट पैक · ${fdate(d)}
(जालीपा कैंट, बाड़मेर · सब्ज़ी की गाड़ी · बनाया: ${new Date().toLocaleString("hi-IN")} · ऐप ${(window.SE&&SE.version)||""})

## 🧑‍⚖️ AI के लिए हिदायत — पहले पूरा पढ़ें
आप विक्रम जी (मालिक) के ईमानदार मुनीम और फॉरेंसिक ऑडिटर हैं। विक्रम जी को अकाउंटिंग नहीं आती — इसलिए **सरल हिंदी**, छोटे वाक्य, हर रकम का जोड़ दिखाकर लिखें।
काम: नीचे दिए आँकड़ों से पकड़ें कि कहीं माल या पैसा कम तो नहीं, कोई "टोपी" तो नहीं पहनाई गई। सिर्फ़ इन्हीं आँकड़ों से बात करें; जहाँ पक्का सबूत नहीं, वहाँ "शक" लिखें, इल्ज़ाम नहीं।

जाँच का तरीका (अंतरराष्ट्रीय रिटेल ऑडिट — stock reconciliation, cash reconciliation, exception review):
1. **माल का मिलान (हर सब्ज़ी)**: कल रात बचा + आज खरीदा − ग्राहक को बिका − संस्था को − खराब = रात को होना चाहिए। फिर "होना चाहिए − असल में बचा" = कमी। कमी × बिक्री भाव = नुकसान ₹। किलो वाली में 150 ग्राम तक (सूखना/तौल) और पीस वाली में 1 तक माफ़। रात का स्टॉक नहीं लिखा हो तो सबसे बड़ा खतरा यही बताएँ।
2. **पैसे का मिलान**: गल्ले में होना चाहिए (सुबह खुला + नकद बिक्री + नकद वसूली − नकद खर्च − गल्ले से खरीद) बनाम गिना हुआ। UPI और उधार अलग देखें। ₹5 से ज़्यादा का फर्क लिखें।
3. **खरीद की जाँच**: भाव पिछली खरीद से 5% से ज़्यादा ऊपर? एक ही सामान दो बार? बिल की फोटो नहीं? गल्ले से भुगतान हुआ तो गल्ले के हिसाब में घटा या नहीं? खरीद ज़्यादा पर बिक्री कम?
4. **बिक्री की जाँच (exceptions)**: भाव बदले/कम किए, मुफ्त, छूट, 🅧 XYZ (अन्य पैसा — हर एक को ध्यान से), रद्द बिल, बिल नंबर का क्रम टूटा, संस्था को ज़्यादा या बार-बार माल, उधार किसके नाम, बहुत छोटे-छोटे बिल एक साथ, गोल रकमें।
5. **रूट/लोकेशन**: गाड़ी कहाँ कितनी देर रुकी, कहाँ बिक्री कम, लोकेशन कब बंद रही, बिना जगह वाले बिल। लोकेशन बंद रहने के समय बिक्री कम है तो शक लिखें।
6. **मुनाफ़ा**: असली मुनाफ़ा = ग्राहकों से बिक्री − (कल रात का माल + आज खरीद − संस्था − आज रात का माल, सब खरीद भाव पर) − खर्च। जोड़ दिखाएँ।

जवाब इसी क्रम में दें:
A. **एक लाइन फैसला** — जैसे "आज ₹___ का हिसाब नहीं मिला" या "हिसाब ठीक है"।
B. **🚨 गड़बड़ी तालिका** — | क्रम | क्या गड़बड़ | सबूत (आँकड़े) | रकम ₹ | पक्का / शक | — सबसे बड़ी रकम ऊपर।
C. **असली मुनाफ़ा** — पूरा जोड़ दिखाकर।
D. **कर्मचारी से पूछने वाले सवाल** — WhatsApp पर सीधे भेजने लायक, क्रम नंबर के साथ, विनम्र भाषा में।
E. **कल के लिए 3 सुझाव** — कमाई बढ़ाने / चोरी रोकने के लिए (कौन सी जगह, कौन सा समय, कौन सी सब्ज़ी)।
F. **कौन सा आँकड़ा अधूरा है** — जो ऐप में भरना रह गया।

---
## 1. एक नज़र में
- कुल बिल: ${all.length} (रद्द ${all.length-bills.length}) · ग्राहक बिल ${sale.length} · संस्था बिल ${inst.length}
- ग्राहकों से बिक्री: ₹${M.sales} · नकद ₹${sum(sale,b=>b.pay&&b.pay.cash)} · UPI ₹${sum(sale,b=>b.pay&&b.pay.upi)} · उधार ₹${sum(sale,b=>b.pay&&b.pay.udhar)}
- संस्था को दिया: ₹${M.instVal}
- मंडी खरीद: ₹${M.buyAll} (${livePurch().length} बिल)
- कल रात का माल (खरीद भाव): ₹${M.openVal} · आज रात का माल: ₹${M.closeVal}${rows.length&&rows.every(r=>r.close!=null)?"":" ⚠ (रात का स्टॉक पूरा नहीं लिखा — अंदाज़ा)"}
- ऐप का निकाला मुनाफ़ा (खर्च घटाए बिना): ₹${M.profit}
- बोर्ड भाव से बिक्री होनी चाहिए थी: ₹${M.expSale} · असल ₹${M.sales} · फर्क ₹${M.gap}
`;
  if(C)t+=`
## 2. गल्ला मिलान (नकद)
- सुबह खुला पैसा: ₹${C.float}
- + नकद बिक्री: ₹${C.cashSale}
- + उधारी की नकद वसूली: ₹${C.jamaCash}
- − नकद खर्च + गल्ले से खरीद: ₹${C.khCash}
${C.gIn?"- + बाहर से गल्ले में आया: ₹"+C.gIn+"\n":""}${C.gOut?"- − गल्ले से निकाला: ₹"+C.gOut+"\n":""}${C.prev!=null&&Math.abs(C.prev-C.float)>5?"- ⚠ कल रात ₹"+C.prev+" गिना था, सुबह ₹"+C.float+" खुला लिखा\n":""}- = गल्ले में होना चाहिए: ₹${C.expected}
- गिना हुआ: ${C.counted==null?"⚠ गिना ही नहीं गया":"₹"+C.counted+(S.close&&S.close.byName?" ("+S.close.byName+" ने "+ftime(S.close.ts)+" पर गिना)":"")}
- फर्क: ${C.diff==null?"—":"₹"+C.diff}
- कुल खर्च (नकद+UPI): ₹${C.khAll}${SF.glLog().length?"\n\n### गल्ले का आना-जाना (कर्मचारी की लिखी एंट्री)\n"+SF.glLog().map(g=>"- "+ftime(g.ts)+" · "+(g.kind==="in"?"📥 आया":"📤 निकाला")+" ₹"+g.amt+" · "+g.why+(g.note?" ("+g.note+")":"")+" · "+(g.byName||"")+(g.ok?" · मालिक ने देखा":" · ⚠ मालिक ने नहीं देखा")).join("\n"):""}
`;
  t+=`
## 3. माल का मिलान (हर सब्ज़ी)
${TH(["सामान","इकाई","कल रात","+खरीदा","खरीद भाव ₹","−ग्राहक","−संस्था","−खराब","होना चाहिए","रात बचा (लिखा)","कमी","कमी ₹ (बिक्री भाव)","बिक्री भाव ₹"])}
${T(rows.map(r=>[r.it.name,U(r.it),r.prev,r.buyQ,r.rate,r.saleQ,r.instQ,r.waste,Math.max(0,r.expect),r.close==null?"⚠ नहीं लिखा":r.close,r.short==null?"—":r.short,r.short!=null&&r.short>0?r2(r.short*num(r.it.sale)):"",num(r.it.sale)]))}

## 4. मंडी खरीद
${TH(["नं","समय","दुकान","किसने","सामान","मात्रा","भाव ₹","पिछला भाव ₹","फर्क %","रकम ₹","भुगतान","फोटो"])}
${T(livePurch().flatMap((p,i)=>(p.lines||[]).map(l=>{const pr=lastRate(l.id,p.ts);const diff=pr&&pr.rate>0?r2((num(l.rate)-pr.rate)/pr.rate*100):"";
  return [pNo(p,i+1),ftime(p.ts),p.supName||"",p.byName||"",l.name,num(l.qty),num(l.rate),pr?pr.rate:"",diff,r2(num(l.qty)*num(l.rate)),PAY[p.pay]||p.pay||"",(p.photos&&p.photos.length)||p.photoPending?"हाँ":"⚠ नहीं"]})))}
${livePurch().filter(p=>num(p.disc)>0).length?"\nछूट मिली: "+livePurch().filter(p=>num(p.disc)>0).map(p=>(p.supName||"")+" बिल ₹"+p.gross+" → दिए ₹"+p.total+" (छूट ₹"+p.disc+")").join("; "):""}
${S.purch.filter(p=>p.cancelled).length?"\nरद्द खरीद: "+S.purch.filter(p=>p.cancelled).map(p=>(p.supName||"")+" ₹"+p.total).join(", "):""}

## 4b. 🔐 UPI भुगतान मिलान (स्क्रीनशॉट से — असली पाने वाला)
${window.SP?SP.auditText(d):"—"}

## 4c. 📱 Google Pay मिलान (मालिक की डाली फ़ाइल से)
${SF.gpAuditText()}

## 5. खर्च
${S.kharch&&S.kharch.length?TH(["क्या","₹","कैसे","किसने"])+"\n"+T(S.kharch.map(k=>[k.what||k.note||k.name||"",num(k.amt),k.mode==="upi"?"UPI":"नकद",k.byName||""])):"कोई खर्च नहीं लिखा"}

## 5b. खराबी (कर्मचारी ने लिखी)
${(()=>{const W=(S.stock&&S.stock.wlog)||[];return W.length?TH(["समय","सामान","मात्रा","वजह","किसने"])+"\n"+T(W.map(w=>[ftime(w.ts),w.name,fq(w.qty,w.unit),w.reason||"",w.byName||""])):"कोई खराबी नहीं लिखी"})()}

## 5c. रात की गिनती
${(()=>{const I=(S.stock&&S.stock.items)||{};const R=rows.filter(r=>I[r.it.id]&&I[r.it.id].recount);return (S.stock&&S.stock.nightBy?"गिनती: "+S.stock.nightBy+" · "+ftime(S.stock.nightTs)+"\n":"⚠ रात की गिनती नहीं हुई\n")+(R.length?"दोबारा तौलने पर: "+R.map(r=>r.it.name+" पहली "+I[r.it.id].close1+" → दोबारा "+I[r.it.id].close).join("; ")+"\n":"")+(SF._rev&&SF._rev.date===d?"मालिक ने मिलान देखा: "+ftime(SF._rev.ts)+(SF._rev.note?" · नोट: "+SF._rev.note:""):"मालिक ने अभी मिलान नहीं देखा")})()}

## 5d. भाव बदलाव (बिक्री भाव)
${(S.priceLog||[]).filter(l=>dOf(l.ts)===d&&l.field!=="cost").map(l=>"- "+ftime(l.ts)+" · "+l.name+" ₹"+l.old+" → ₹"+l.new+" · "+(l.byName||"")).join("\n")||"कोई बिक्री भाव नहीं बदला"}
${(()=>{const C=(S.priceLog||[]).filter(l=>dOf(l.ts)===d&&l.field==="cost");return C.length?"\n(खरीद भाव अपडेट — बिक्री भाव नहीं: "+C.length+" सब्ज़ी, "+(C[0].byName||"")+" "+ftime(C[0].ts)+")":""})()}

## 6. उधार (आज)
${(()=>{const L=(S.ledger||[]).filter(l=>l.date===d);return L.length?TH(["किसका","दिया/जमा","₹","कैसे","बिल","किसने"])+"\n"+T(L.map(l=>[l.partyName||"",l.type==="jama"?"जमा (वसूली)":"उधार दिया",num(l.amt),l.mode||"",l.billNo||"",l.byName||""])):"आज कोई उधार/वसूली नहीं"})()}

## 7. अपवाद (exceptions) — ध्यान से देखें
`;
  const ex=[];
  all.forEach(b=>{
    if(b.cancelled)ex.push(["रद्द बिल",b.no,ftime(b.ts),b.byName,"₹"+b.total,b.cancelReason||""]);
    if(b.settled===false&&!b.cancelled)ex.push(["⏳ भुगतान बाकी (सेटल नहीं हुआ)",b.no,ftime(b.ts),b.byName,"₹"+b.total,""]);
    (b.edits||[]).forEach(x=>ex.push(["✏️ सेव के बाद बिल बदला",b.no,ftime(x.ts),x.byName,"₹"+x.totalBefore+" → ₹"+x.totalAfter,x.diff]));
    if(num(b.disc)>0)ex.push(["छूट",b.no,ftime(b.ts),b.byName,"₹"+b.disc,b.partyName||""]);
    (b.lines||[]).forEach(l=>{
      if(l.id==="xyz")ex.push(["🅧 XYZ अन्य पैसा",b.no,ftime(b.ts),b.byName,"₹"+l.amt,l.note||l.name]);
      else if(l.free)ex.push(["मुफ्त दिया",b.no,ftime(b.ts),b.byName,l.name+" "+fq(l.qty,l.unit),""]);
      else if(l.changed)ex.push(["भाव बदला",b.no,ftime(b.ts),b.byName,l.name+": बोर्ड ₹"+l.board+" → ₹"+l.rate,"फर्क ₹"+r2((num(l.board)-num(l.rate))*num(l.qty))]);
    });
  });
  const dec=all.map(b=>SF.decodeBill(b.no)).filter(Boolean).filter(x=>x.date===d);
  const bySlot={};dec.forEach(x=>(bySlot[x.dev||0]||(bySlot[x.dev||0]=[])).push(x.serial));
  Object.entries(bySlot).forEach(([dev,ss])=>{ss.sort((a,b)=>a-b);const miss=[];for(let i=1;i<=ss[ss.length-1];i++)if(!ss.includes(i))miss.push(i);if(miss.length)ex.push(["बिल नंबर का क्रम टूटा",dev==="0"?"सर्वर क्रम":"फोन-क्रम "+dev,"","","गायब क्रम: "+miss.slice(0,30).join(", "),"(बिल बना पर सेव नहीं हुआ या मिटा)"])});
  (S.cancelReqs||[]).filter(r=>r.date===d).forEach(r=>ex.push(["रद्द की अर्ज़ी (बाकी)",r.no,"",r.byName,"₹"+r.total,r.reason]));
  S.items.filter(i=>i.addedTs&&dOf(i.addedTs)===d).forEach(i=>ex.push(["नया सामान जोड़ा",i.name,ftime(i.addedTs),i.addedByName||"","₹"+i.sale+"/"+U(i),i.pending?"मंज़ूरी बाकी":""]));
  t+=ex.length?TH(["किस्म","बिल/सामान","समय","किसने","क्या","टिप्पणी"])+"\n"+T(ex):"कोई अपवाद नहीं";
  const staff={};bills.forEach(b=>{const k=b.byName||"—";const o=staff[k]||(staff[k]={n:0,sale:0,cash:0,upi:0,ud:0,inst:0,first:b.ts,last:b.ts});o.n++;o.first=Math.min(o.first,b.ts);o.last=Math.max(o.last,b.ts);
    if(b.mode==="inst")o.inst+=num(b.total);else{o.sale+=num(b.total);o.cash+=num(b.pay&&b.pay.cash);o.upi+=num(b.pay&&b.pay.upi);o.ud+=num(b.pay&&b.pay.udhar)}});
  t+=`

## 8. कर्मचारी-वार
${TH(["कर्मचारी","बिल","पहला","आखिरी","बिक्री ₹","नकद","UPI","उधार","संस्था ₹"])}
${T(Object.entries(staff).map(([k,o])=>[k,o.n,ftime(o.first),ftime(o.last),r2(o.sale),r2(o.cash),r2(o.upi),r2(o.ud),r2(o.inst)]))}

## 9. घंटे के हिसाब से बिक्री
${(()=>{const H={};sale.forEach(b=>{const h=new Date(b.ts).getHours();const o=H[h]||(H[h]={n:0,a:0});o.n++;o.a+=num(b.total)});return TH(["समय","बिल","₹"])+"\n"+T(Object.keys(H).sort((a,b)=>a-b).map(h=>[h+"–"+(+h+1)+" बजे",H[h].n,r2(H[h].a)]))})()}

## 10. गाड़ी का रूट और जगह
${window.SR?await SR.routeText(d):"—"}

पिन की हुई जगहें (मालिक): ${window.SR&&SR.places&&SR.places.length?SR.places.map(x=>x.name+" ("+(+x.lat).toFixed(4)+","+(+x.lng).toFixed(4)+", "+(+x.r||150)+" मी)").join(" · "):"—"}

## 11. सभी बिल
${TH(["बिल","समय","किसने","ग्राहक","मोड","सामान","₹","नकद","UPI","उधार","जगह","स्थिति"])}
${T(all.slice().sort((a,b)=>a.ts-b.ts).map(b=>[b.no,ftime(b.ts),b.byName||"",(b.partyName||"")+(b.custPhone?" "+b.custPhone:""),b.mode==="inst"?"संस्था":b.mode==="udhar"?"उधार खाता":"ग्राहक",
  (b.lines||[]).map(l=>l.name+" "+fq(l.qty,l.unit)+"×"+l.rate+(l.changed?"(बदला)":"")+(l.free?"(मुफ्त)":"")).join("; "),b.total,num(b.pay&&b.pay.cash),num(b.pay&&b.pay.upi),num(b.pay&&b.pay.udhar),(()=>{const L=b.loc;if(!L||L.lat==null)return b.place||"—";const pl=window.SR&&SR.placeAt?SR.placeAt(L):null;return (b.place||(pl&&pl.name)||"")+" ("+(+L.lat).toFixed(4)+","+(+L.lng).toFixed(4)+")"})(),b.cancelled?"रद्द":b.pending?"फोन में (सर्वर पर नहीं गया)":"ठीक"]))}

${SF.copyAuditText()}
---
(ऊपर की हिदायत के हिसाब से A से F तक जवाब दें।)
`;
  /* 🤖 15-12 (177 जैसा): निजी हिसाब-रिपो sabji-hisab के "आज का सच" के लिए मशीन-डेटा — पूरा पैक ताले में ही जाता है।
     कोई समय-मुहर नहीं (वरना हर 30 मिनट बिना बदलाव भी नया पैक जाता); कुछ भी गड़बड़ हो तो बस यह हिस्सा छूटे, पैक वैसा ही। */
  try{const W=(S.stock&&S.stock.wlog)||[],P=livePurch();
    const J={v:1,org:"sabji",date:d,app:(window.SE&&SE.version)||"",
      bills:{n:all.length,cancel:all.length-bills.length,sale:sale.length,inst:inst.length,due:sale.filter(b=>b.settled===false).length},
      money:{sales:M.sales,cash:sum(sale,b=>b.pay&&b.pay.cash),upi:sum(sale,b=>b.pay&&b.pay.upi),udhar:sum(sale,b=>b.pay&&b.pay.udhar),
        inst:M.instVal,buy:M.buyAll,openVal:M.openVal,closeVal:M.closeVal,profit:M.profit,expSale:M.expSale,gap:M.gap},
      galla:C?{float:C.float,cashSale:C.cashSale,jama:C.jamaCash,out:C.khCash,gIn:C.gIn||0,gOut:C.gOut||0,prev:C.prev==null?null:C.prev,
        counted:C.counted==null?null:C.counted,diff:C.diff==null?null:C.diff,kharch:C.khAll,by:(S.close&&S.close.byName)||"",at:(S.close&&S.close.ts)||0}:null,
      night:{by:(S.stock&&S.stock.nightBy)||"",at:(S.stock&&S.stock.nightTs)||0,miss:rows.filter(r=>r.close==null&&r.avail>0).map(r=>r.it.name)},
      stock:rows.map(r=>({id:r.it.id,n:r.it.name,u:r.it.unit,prev:r.prev,buy:r.buyQ,cost:r.rate,sold:r.saleQ,inst:r.instQ,waste:r.waste,
        exp:r2(Math.max(0,r.expect)*1000)/1000,close:r.close,short:r.short,sp:num(r.it.sale)})),
      waste:W.map(w=>({ts:w.ts,n:w.name,q:num(w.qty),u:w.unit,why:w.reason||"",by:w.byName||"",ph:w.ph||w.photo?1:0})),
      purch:{n:P.length,total:sum(P,p=>p.total),noPhoto:P.filter(p=>!((p.photos&&p.photos.length)||p.photoPending)).length},
      ex:ex.map(e=>({k:e[0],no:String(e[1]||""),at:e[2]||"",by:e[3]||"",what:e[4]||"",note:String(e[5]||"")})),
      staff:Object.entries(staff).map(([k,o])=>({n:k,bills:o.n,first:o.first,last:o.last,sale:r2(o.sale),cash:r2(o.cash),upi:r2(o.upi),udhar:r2(o.ud),inst:r2(o.inst)}))};
    t+="\n<!--JSON\n"+JSON.stringify(J)+"\nJSON-->\n"}catch(e){}
  return t;
};
const dOf=ts=>today(new Date(ts));
SF.auditCopy=async function(){
  toast("⏳ ऑडिट पैक बन रहा है…");const t=await SF.auditPack();
  try{await navigator.clipboard.writeText(t);toast("📋 कॉपी हो गया — अब Claude खोलकर चिपकाएँ (Paste)")}
  catch(e){const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy");toast("📋 कॉपी हो गया — Claude में चिपकाएँ")}catch(x){toast("कॉपी नहीं हुआ — फाइल वाला बटन दबाएँ")}a.remove()}
};
SF.auditFile=async function(){
  toast("⏳ ऑडिट फाइल बन रही है…");const t=await SF.auditPack();
  if(window.SR)await SR.saveFile("SabjiExpress_Audit_"+S.billsDate+".txt",t,"text/plain");
};

/* =============== 🏷️ बारकोड लेबल =============== */
/* दुकान के अंदर वाला GS1 तरीका (20–29 सिर्फ़ अपनी दुकान के लिए): 20 + सामान कोड(5) + 00000 + जाँच अंक = पक्का कोड।
   (21 + कोड + वज़न ग्राम भी पढ़ लेता है — आगे तराज़ू वाले लेबल के लिए) */
function ean13check(d12){let s=0;for(let i=0;i<12;i++)s+=(+d12[i])*(i%2?3:1);return String((10-s%10)%10)}
SF.vwCode=(plu,kind,val)=>{const d=(kind==="wt"?"21":"20")+String(plu).padStart(5,"0").slice(-5)+String(kind==="wt"?Math.round(val):0).padStart(5,"0").slice(-5);return d+ean13check(d)};
SF.parseVW=function(code){
  code=String(code||"").trim();if(!/^2[01]\d{11}$/.test(code)||ean13check(code.slice(0,12))!==code[12])return null;
  const plu=+code.slice(2,7),v=+code.slice(7,12);const it=S.items.find(i=>+i.plu===plu);if(!it)return {bad:true,plu};
  return code[1]==="1"?{it,qty:r2(v/1000*1000)/1000,kind:"wt"}:{it,qty:1,kind:"fix"};
};
async function ensurePLU(){
  if(S.demo||!S.isOwner||ensurePLU.busy)return;ensurePLU.busy=true;try{
  const used=new Set(S.items.map(i=>+i.plu).filter(Boolean));let next=Math.max(100,...used)+1;
  for(const it of S.items.filter(i=>!i.plu)){while(used.has(next))next++;used.add(next);it.plu=next;try{await S.db.doc("items/"+it.id).update({plu:next})}catch(e){}next++}
  }finally{ensurePLU.busy=false}
}
SF.ensurePLU=ensurePLU;
const SIZES={"50x25":[50,25],"40x30":[40,30],"38x25":[38,25],"60x40":[60,40],"75x50":[75,50],"100x50":[100,50],"100x75":[100,75]};
/* दो तरह के लेबल:
   🥬 सब्ज़ी — टोकरी/लोरी के खाने पर एक बार चिपकाओ: नाम + भाव/किलो + बारकोड (स्कैन पर वज़न पूछेगा)
   🛒 किराना — हर पैकेट पर पक्का: दुकान का नाम, सामान, पैकेट की मात्रा, कीमत, एक्सपायरी, बारकोड */
let L={id:"",type:"",copies:"1",size:LS.get("se_lsize")||"50x25",pack:"",price:"",exp:"",mfg:"",q:""};
/* 📦 01-12 (विक्रम जी): जो सामान किलो में नहीं, पैकेट/पीस में बिकता है (मशरूम पैकेट, स्वीट कॉर्न, कीवी पैकेट, पनीर…) — हर पैकेट पर पक्का लेबल,
   स्कैन = 1 पैकेट। पहले सिर्फ़ किराना (packed) इसमें आता था, मशरूम जैसी सब्ज़ी "टोकरी" वाले लेबल में (स्कैन पर वज़न पूछता) चली जाती थी। */
const isKirana=it=>it&&(it.cat==="packed"||(!!it.unit&&it.unit!=="kg"&&it.unit!=="g"));
SF.isPkt=isKirana;
SF.itemCode=it=>itemCode(it);
function itemCode(it){
  const own=String(it.barcode||"").split(",").map(x=>x.trim()).filter(Boolean)[0];
  if(own)return own;                       // कंपनी का अपना बारकोड (पैकेट पर पहले से छपा)
  return it.plu?SF.vwCode(it.plu,"fix",0):""; // हमारा अपना पक्का कोड: 20 + सामान कोड + 00000
}
function labelSpec(){
  const it=item(L.id);if(!it)return null;
  const kir=L.type==="kirana";
  const en=window.SN&&SN.en?String(SN.en(it)||"").toUpperCase():"";
  return {it,kir,code:itemCode(it),name:kir&&en&&en!==String(it.name).toUpperCase()?en+" "+it.name:it.name,
    price:kir?(num(L.price)||+it.sale||0):(+it.sale||0),unit:it.unit,
    pack:kir?(String(L.pack||it.pack||"").trim()||(it.unit==="pc"?"1 पैकेट":"1 "+(UNITS[it.unit]||it.unit))):"",
    exp:kir&&L.exp?fdate(L.exp):"",mfg:kir&&L.mfg?fdate(L.mfg):""};
}
SF.labelCanvas=function(sp,sizeKey){
  const [wmm,hmm]=SIZES[sizeKey||L.size]||SIZES["50x25"];const W=wmm*8,H=hmm*8,P=10;
  const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,W,H);x.fillStyle="#000";x.textBaseline="top";
  const F='"Baloo 2","Mukta","Noto Sans Devanagari",sans-serif';
  const font=(t,sz,maxW,w)=>{let s=sz;do{x.font=`${w||700} ${s}px ${F}`;s--}while(x.measureText(t).width>maxW&&s>9);return s+1};
  const ctr=(t,y,sz,w)=>{const s=font(t,sz,W-2*P,w);const tw=x.measureText(t).width;x.fillText(t,(W-tw)/2,y);return s};
  let y=4;
  if(sp.kir){
    y+=ctr("सब्ज़ी एक्सप्रेस · जालीपा कैंट",y,Math.round(H*.075),600)+1;x.fillRect(P,y,W-2*P,2);y+=4;
    y+=ctr(sp.name,y,Math.round(H*.13),800)+1;
    const row=[sp.pack,"₹"+sp.price].filter(Boolean);
    const s=font(row.join("    "),Math.round(H*.12),W-2*P,800);
    if(sp.pack)x.fillText(sp.pack,P,y);const pw=x.measureText("₹"+sp.price).width;x.fillText("₹"+sp.price,W-P-pw,y);y+=s+1;
    const dt=[sp.mfg?"पैक: "+sp.mfg:"",sp.exp?"एक्सपायरी: "+sp.exp:""].filter(Boolean).join("   ");
    if(dt)y+=ctr(dt,y,Math.round(H*.068),700)+2;
  }else{
    y+=ctr(sp.name,y,Math.round(H*.2),800)+1;
    y+=ctr("₹"+sp.price+" / "+(sp.unit==="kg"?"किलो":(UNITS[sp.unit]||sp.unit)),y,Math.round(H*.13),800)+2;
  }
  if(sp.code&&window.JsBarcode){const bc=document.createElement("canvas");const ean=/^\d{13}$/.test(sp.code)&&ean13check(sp.code.slice(0,12))===sp.code[12];
    try{JsBarcode(bc,sp.code,{format:ean?"EAN13":"CODE128",width:2,height:60,displayValue:true,fontSize:16,margin:0,textMargin:1,background:"#fff",lineColor:"#000",flat:true});
      const bh=H-y-3,sc=Math.min((W-2*P)/bc.width,bh/bc.height);const bw=Math.round(bc.width*sc),bhh=Math.round(bc.height*sc);x.imageSmoothingEnabled=false;x.drawImage(bc,Math.round((W-bw)/2),H-bhh-2,bw,bhh)}catch(e){}}
  return c;
};
/* TSPL लेबल प्रिंटर के लिए बाइट */
function tspl(cv,sizeKey,copies){const [w,h]=SIZES[sizeKey]||SIZES["50x25"];return SE.tspl(cv,{wmm:w,hmm:h,copies})}
SF.labelPrinter={get addr(){return LS.get("se_lbl")},get name(){return LS.get("se_lbl_n")},get type(){return LS.get("se_lbl_t")||"tspl"}};
async function printLabels(){
  const sp=labelSpec();if(!sp){toast("पहले सामान चुनें");return}
  if(!sp.code){toast("इस सामान का कोड नहीं बना — विक्रम जी एक बार ऐप खोलें");return}
  if(!(sp.price>0)){toast("कीमत लिखें");return}
  const n=Math.max(1,Math.min(300,Math.round(num(L.copies)||1)));const cv=SF.labelCanvas(sp,L.size);
  const how=LS.get("se_lout")||"label";
  try{
    if(how==="a4"){const url=cv.toDataURL("image/png");const [w,h]=SIZES[L.size];
      await SE.printA4("बारकोड लेबल · "+sp.name,`<style>.lg{display:flex;flex-wrap:wrap;gap:2mm}.lg img{width:${w}mm;height:${h}mm;border:0.2mm dashed #bbb}</style><div class="lg">${Array.from({length:n},()=>`<img src="${url}">`).join("")}</div>`)}
    else if(!SE.isNative){const url=cv.toDataURL("image/png");const [w,h]=SIZES[L.size];
      await SE.printA4("लेबल",`<style>@page{size:${w}mm ${h}mm;margin:0}body{margin:0}h1,.sub{display:none}img{width:${w}mm;height:${h}mm;display:block;page-break-after:always}</style>${Array.from({length:n},()=>`<img src="${url}">`).join("")}`)}
    else{const pr=SF.labelPrinter;if(!pr.addr)throw {msg:"पहले \"रेट व सेटिंग\" में लेबल प्रिंटर चुनें"};
      if(pr.type==="escpos"){const one=SE.escpos(cv);let all="";for(let i=0;i<n;i++)all+=atob(one);await SENative.BtPrinter.print({address:pr.addr,data:btoa(all)})}
      else await SENative.BtPrinter.print({address:pr.addr,data:tspl(cv,L.size,n)});
      toast("🏷️ "+n+" लेबल छप रहे हैं")}
    if(!S.demo)S.db.collection("labelLog").doc("l"+uid()).set({itemId:sp.it.id,name:sp.name,type:L.type,code:sp.code,price:sp.price,pack:sp.pack,exp:L.exp||"",copies:n,date:today(),ts:Date.now(),by:S.uid||"",byName:biller()}).catch(()=>{});
    // किराना: पैकेट की मात्रा याद रखो (मालिक के फोन से)
    if(sp.kir&&S.isOwner&&!S.demo&&sp.pack&&sp.pack!==(sp.it.pack||""))S.db.doc("items/"+sp.it.id).update({pack:sp.pack}).catch(()=>{});
  }catch(e){toast(e.msg||("प्रिंट नहीं हुआ: "+(e.message||"")))}
}
function pickList(type,qq){
  return S.items.filter(i=>i.active!==false&&(type==="kirana"?isKirana(i):!isKirana(i))&&(!qq||(i.name+" "+(i.alias||"")).toLowerCase().includes(qq))).slice(0,qq?24:60)
    .map(i=>`<button data-lpick="${esc(i.id)}">${tileHTML(i)}<span>${esc(i.name)}</span></button>`).join("");
}
SF.renderLabel=function(force){
  const el=$("#p-label");if(!el)return;
  if(!force&&el.contains(document.activeElement)&&document.activeElement.matches("input"))return SF.drawPreview();
  const it=item(L.id),qq=(L.q||"").trim().toLowerCase();
  const head=`<h2 class="sec">🏷️ बारकोड लेबल</h2>
  <div class="paym" style="margin:0 0 12px"><button data-ltype="sabzi" aria-pressed="${L.type==="sabzi"}">🥬 सब्ज़ी की टोकरी</button><button data-ltype="kirana" aria-pressed="${L.type==="kirana"}">📦 पैकेट / पीस</button></div>`;
  if(!L.type){el.innerHTML=head+`<div class="card2"><p class="note" style="margin:0"><b>🥬 सब्ज़ी:</b> लोरी/टोकरी के खाने पर एक बार चिपकाएँ — नाम, भाव और बारकोड। स्कैन करने पर ऐप वज़न पूछेगा।<br><b>📦 पैकेट / पीस:</b> मशरूम पैकेट, स्वीट कॉर्न, कीवी पैकेट, पनीर, किराना — हर पैकेट पर पक्का लेबल: नाम, मात्रा, कीमत, एक्सपायरी और बारकोड। स्कैन करते ही 1 पैकेट बिल में — 177 कैंटीन में भी यही बारकोड चलता है।</p></div>`;return}
  if(!it){el.innerHTML=head+`<div class="card2"><h3>${L.type==="kirana"?"कौन-सा पैकेट / पीस वाला सामान?":"कौन-सी सब्ज़ी (किलो वाली)?"}</h3>
    <input class="inp" id="lq" type="search" placeholder="🔍 खोजें" value="${esc(L.q||"")}" autocomplete="off" aria-label="खोजें">
    <div class="ppick">${pickList(L.type,qq)||'<p class="note">कोई सामान नहीं मिला।</p>'}</div></div>
    ${L.type==="kirana"&&S.isOwner?`<div class="card2"><h3>+ नया पैकेट सामान</h3>
      <input class="inp" id="kNm" placeholder="नाम (जैसे चीनी, मूंग दाल)">
      <div class="row2" style="margin:0"><input class="inp" id="kPk" placeholder="मात्रा (जैसे 500 ग्राम)"><input class="inp" id="kPr" inputmode="decimal" placeholder="बिक्री ₹"></div>
      <div class="row2" style="margin:0"><input class="inp" id="kCo" inputmode="decimal" placeholder="खरीद ₹ (ज़रूरी नहीं)"><input class="inp" id="kBc" inputmode="numeric" placeholder="कंपनी का बारकोड (हो तो)"></div>
      <button class="big ghost" data-knew>सामान जोड़ें</button></div>`:""}`;return}
  const kir=L.type==="kirana";
  el.innerHTML=head+`<div class="card2"><div class="supsel">${tileHTML(it)}<b>${esc(it.name)}</b><span class="note">${it.barcode?"कंपनी बारकोड":"कोड "+(it.plu||"—")} · ${rs(+it.sale||0)}${kir?"":"/"+(UNITS[it.unit]||it.unit)}</span><button class="lnk" data-lpick="">बदलें</button></div>
    ${kir?`<div class="row2" style="margin:0"><label class="fld">पैकेट की मात्रा<input class="inp" id="lPack" value="${esc(L.pack||it.pack||"")}" placeholder="जैसे 500 ग्राम"></label><label class="fld">कीमत ₹<input class="inp" id="lPrice" inputmode="decimal" value="${esc(L.price||it.sale||"")}"></label></div>
    <div class="row2" style="margin:0"><label class="fld">पैक तारीख (ज़रूरी नहीं)<input class="inp" id="lMfg" type="date" value="${esc(L.mfg)}"></label><label class="fld">एक्सपायरी<input class="inp" id="lExp" type="date" value="${esc(L.exp)}"></label></div>`
    :`<p class="note" style="margin:0">भाव "रेट व सेटिंग" वाला ही छपेगा। भाव बदले तो नया लेबल छापकर पुराने के ऊपर चिपका दें — बारकोड वही रहेगा।</p>`}
    <div class="row2" style="margin:0"><label class="fld">कितने लेबल<input class="inp" id="lCopies" inputmode="numeric" value="${esc(L.copies)}"></label><span></span></div>
    <div class="seg" style="margin:0">${Object.keys(SIZES).map(k=>`<button class="chip" data-lsize="${k}" aria-pressed="${L.size===k}">${k.replace("x","×")} mm</button>`).join("")}</div>
    <div class="lprev"><canvas id="lPrev"></canvas></div>
    <div class="paym" style="margin:0"><button data-lout="label" aria-pressed="${(LS.get("se_lout")||"label")==="label"}">🏷️ लेबल प्रिंटर</button><button data-lout="a4" aria-pressed="${LS.get("se_lout")==="a4"}">📄 A4 स्टिकर शीट</button></div>
    <button class="big" data-lprint>🖨️ लेबल छापें</button>
    <p class="note" style="margin:0">${kir?"बिलिंग में यह पैकेट स्कैन करते ही 1 पैकेट बिल में जुड़ जाएगा — 177 कैंटीन के ऐप में भी (भाव यहीं वाला)।":"बिलिंग में यह बारकोड स्कैन करते ही "+esc(it.name)+" का वज़न पूछेगा।"}</p></div>`;
  SF.drawPreview();
};
SF.drawPreview=function(){const cv=$("#lPrev");if(!cv)return;const sp=labelSpec();if(!sp)return;const src=SF.labelCanvas(sp,L.size);cv.width=src.width;cv.height=src.height;cv.getContext("2d").drawImage(src,0,0);
  const b=$("[data-lprint]");if(b)b.textContent=`🖨️ ${Math.max(1,Math.round(num(L.copies)||1))} लेबल छापें`};
SF.bindLabel=function(){
  const el=$("#p-label");
  el.addEventListener("input",e=>{const t=e.target;
    if(t.id==="lq"){L.q=t.value;const box=el.querySelector(".ppick");if(box)box.innerHTML=pickList(L.type,t.value.trim().toLowerCase());return}
    const map={lPack:"pack",lPrice:"price",lCopies:"copies",lExp:"exp",lMfg:"mfg"};if(map[t.id]){L[map[t.id]]=t.value;SF.drawPreview()}});
  el.addEventListener("click",async e=>{
    const ty=e.target.closest("[data-ltype]");if(ty){L.type=ty.dataset.ltype;L.id="";L.q="";SF.renderLabel(1);return}
    const p=e.target.closest("[data-lpick]");if(p){L.id=p.dataset.lpick;L.q="";const it=item(L.id);L.pack=it&&it.pack||"";L.price="";SF.renderLabel(1);return}
    const s=e.target.closest("[data-lsize]");if(s){L.size=s.dataset.lsize;LS.set("se_lsize",L.size);SF.renderLabel(1);return}
    const o=e.target.closest("[data-lout]");if(o){LS.set("se_lout",o.dataset.lout);SF.renderLabel(1);return}
    if(e.target.closest("[data-lprint]")){printLabels();return}
    if(e.target.closest("[data-knew]")){
      const name=$("#kNm").value.trim(),pack=$("#kPk").value.trim(),sale=num($("#kPr").value),cost=num($("#kCo").value),bc=$("#kBc").value.replace(/\s/g,"");
      if(!name||!(sale>0)){toast("नाम और बिक्री ₹ लिखें");return}
      if(bc&&findByCode(bc)){toast("यह बारकोड पहले से "+findByCode(bc).name+" में है");return}
      const id="k"+uid(),used=S.items.map(i=>+i.plu||0);
      const it={name,pack,emoji:"🛒",cat:"packed",unit:"pc",sale,cost,hue:210,order:S.items.length+1,active:true,barcode:bc,track:true,alias:"",plu:Math.max(100,...used)+1};
      try{if(!S.demo)await S.db.collection("items").doc(id).set(it);if(!item(id))S.items.push({id,...it});if(!S.demo&&window.logPrice)logPrice(id,"sale",0,sale);
        L.id=id;L.pack=pack;SF.renderLabel(1);toast(name+" जुड़ गया — अब लेबल छापें")}catch(err){toast("नहीं जुड़ा — सिर्फ़ विक्रम जी जोड़ सकते हैं")}}
  });
};
/* सेटिंग में लेबल प्रिंटर */
SF.labelSettingsHTML=function(){
  const pr=SF.labelPrinter;
  return `<div class="card2"><h3>🏷️ बारकोड लेबल प्रिंटर</h3>
  <p class="note" style="margin:0">${SE.isNative?(pr.addr?`चुना हुआ: <b>${esc(pr.name)}</b> · ${pr.type==="escpos"?"रसीद वाला (ESC/POS)":"लेबल वाला (TSPL)"}`:"पहले फोन की Bluetooth सेटिंग में लेबल प्रिंटर pair करें।"):"लेबल प्रिंटर Android ऐप में चुना जाता है।"}</p>
  ${SE.isNative?`<div class="row2" style="margin:0"><button class="big ghost" data-lprn="tspl">लेबल प्रिंटर (TSC/Xprinter)</button><button class="big ghost" data-lprn="escpos">रसीद प्रिंटर पर लेबल</button></div><div id="lprnList"></div>
  <div class="row2" style="margin:0"><label class="fld">लेबल के बीच गैप (mm)<input class="inp" id="lGap" inputmode="decimal" value="${esc(LS.get("se_lgap")||"2")}"></label>
  <label class="note lsw" style="align-self:end"><input type="checkbox" id="lInv" ${LS.get("se_linv")==="1"?"checked":""}> लेबल उल्टा (काला-सफ़ेद) छपे तो</label></div>`:""}</div>`;
};
SF.bindLabelSettings=function(){
  $("#p-set").addEventListener("click",async e=>{
    const b=e.target.closest("[data-lprn]");if(b){try{const list=await SE.printer.list();$("#lprnList").innerHTML=list.map(d=>`<button class="big ghost" data-lprnset="${esc(d.address)}" data-n="${esc(d.name||d.address)}" data-t="${b.dataset.lprn}">🏷️ ${esc(d.name||d.address)}</button>`).join("")||'<p class="note">कोई pair किया प्रिंटर नहीं मिला।</p>'}catch(err){toast(err.msg||err.message||"Bluetooth की अनुमति दें")}return}
    const s=e.target.closest("[data-lprnset]");if(s){LS.set("se_lbl",s.dataset.lprnset);LS.set("se_lbl_n",s.dataset.n);LS.set("se_lbl_t",s.dataset.t);renderSettings();toast("लेबल प्रिंटर चुना: "+s.dataset.n)}});
  $("#p-set").addEventListener("change",e=>{if(e.target.id==="lGap")LS.set("se_lgap",e.target.value.trim()||"2");if(e.target.id==="lInv")LS.set("se_linv",e.target.checked?"1":"0")});
};
/* =============== 📈 रिपोर्ट के ग्राफ़ (हल्के SVG, कोई भारी लाइब्रेरी नहीं) =============== */
const CH={data:null,at:0,busy:false};
async function loadWeek(){
  if(CH.busy||S.demo||!S.db)return;CH.busy=true;
  try{const end=S.repDate||today(),days=[];for(let i=6;i>=0;i--)days.push(dayAdd(end,-i));
    const bills=await Promise.all(days.map(d=>d===S.billsDate?Promise.resolve(S.dayBills):S.db.collection("days/"+d+"/bills").get().then(q=>q.docs.map(x=>x.data())).catch(()=>[])));
    const pur=await S.db.collection("purchases").where("date",">=",days[0]).get().then(q=>q.docs.map(x=>x.data())).catch(()=>[]);
    CH.data=days.map((d,i)=>{const b=bills[i].filter(x=>!x.cancelled);const sale=r2(b.filter(x=>x.mode!=="inst").reduce((a,x)=>a+(x.total||0),0));
      const cost=r2(b.filter(x=>x.mode!=="inst").reduce((a,x)=>a+(x.lines||[]).reduce((y,l)=>y+(l.cost||0)*(l.qty||0),0),0));
      const buy=r2(pur.filter(p=>p.date===d&&!p.cancelled).reduce((a,p)=>a+num(p.total),0));return {d,sale,buy,gm:r2(sale-cost),n:b.length}});
    CH.at=Date.now();CH.end=end;
  }catch(e){}
  CH.busy=false;if(S.tab==="report")renderReport();
}
function weekSVG(rows){
  const W=340,H=170,L=34,B=24,T=10,max=Math.max(100,...rows.map(r=>Math.max(r.sale,r.buy)));
  const bw=(W-L-6)/rows.length,y=v=>T+(H-T-B)*(1-v/max),ticks=[0,max/2,max];
  const k=v=>v>=1000?(Math.round(v/100)/10)+"k":Math.round(v);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="7 दिन की बिक्री और खरीद">
  ${ticks.map(t=>`<line x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="currentColor" opacity=".12"/><text x="${L-4}" y="${y(t)+4}" font-size="10" text-anchor="end" fill="currentColor" opacity=".6">${k(t)}</text>`).join("")}
  ${rows.map((r,i)=>{const x=L+i*bw+bw*.12,w=bw*.36;const [,m,dd]=r.d.split("-");const tod=r.d===today();
    return `<rect x="${x}" y="${y(r.sale)}" width="${w}" height="${Math.max(0,H-B-y(r.sale))}" rx="3" fill="#1f8a4c"><title>${fdate(r.d)} बिक्री ${rs(r.sale)}</title></rect>
    <rect x="${x+w+2}" y="${y(r.buy)}" width="${w}" height="${Math.max(0,H-B-y(r.buy))}" rx="3" fill="#f0a500"><title>${fdate(r.d)} खरीद ${rs(r.buy)}</title></rect>
    ${r.sale?`<text x="${x+w/2}" y="${y(r.sale)-3}" font-size="9" text-anchor="middle" fill="currentColor">${k(r.sale)}</text>`:""}
    <text x="${x+w+1}" y="${H-8}" font-size="10" text-anchor="middle" fill="currentColor" font-weight="${tod?800:400}">${dd}/${m}</text>`}).join("")}
  </svg>`;
}
SF.chartsHTML=function(){
  if(!S.isOwner)return "";
  const end=S.repDate||today();
  if(!CH.data||CH.end!==end||Date.now()-CH.at>120000)setTimeout(loadWeek,0);
  const bills=liveBills(),sale=bills.filter(b=>b.mode!=="inst"),inst=bills.filter(b=>b.mode==="inst");
  const sum=(a,f)=>r2(a.reduce((x,y)=>x+f(y),0));
  const mix=[["नकद",sum(sale,b=>b.pay.cash||0),"#1f8a4c"],["UPI",sum(sale,b=>b.pay.upi||0),"#2f6fdb"],["उधार",sum(sale,b=>b.pay.udhar||0),"#d64545"],["संस्था",sum(inst,b=>b.total),"#8a63d2"]];
  const mt=mix.reduce((a,m)=>a+m[1],0);
  const per={};sale.forEach(b=>(b.lines||[]).forEach(l=>{per[l.name]=r2((per[l.name]||0)+(l.amt||0))}));
  const top=Object.entries(per).sort((a,b)=>b[1]-a[1]).slice(0,8),tmax=top.length?top[0][1]:1;
  const hours=new Array(24).fill(0);sale.forEach(b=>{hours[new Date(b.ts).getHours()]+=b.total||0});
  const hs=hours.map((v,h)=>({h,v})).filter(x=>x.h>=6&&x.h<=22),hmax=Math.max(1,...hs.map(x=>x.v));
  const wk=CH.data&&CH.end===end?CH.data:null;
  const wkSale=wk?r2(wk.reduce((a,r)=>a+r.sale,0)):0,wkBuy=wk?r2(wk.reduce((a,r)=>a+r.buy,0)):0;
  return `<div class="chart"><h3>📊 पिछले 7 दिन</h3><p class="note">${wk?`कुल बिक्री ${rs(wkSale)} · कुल मंडी खरीद ${rs(wkBuy)}`:"लोड हो रहा है…"}</p>
    ${wk?weekSVG(wk):'<div style="height:170px"></div>'}
    <div class="legend"><span><i style="background:#1f8a4c"></i>बिक्री (ग्राहक)</span><span><i style="background:#f0a500"></i>मंडी खरीद</span></div></div>
  ${mt>0?`<div class="chart"><h3>💳 आज पैसा कैसे आया</h3>
    <div class="mixbar">${mix.filter(m=>m[1]>0).map(m=>`<span style="flex:${m[1]};background:${m[2]}">${Math.round(m[1]/mt*100)}%</span>`).join("")}</div>
    <div class="legend">${mix.map(m=>`<span><i style="background:${m[2]}"></i>${m[0]} ${rs(m[1])}</span>`).join("")}</div></div>`:""}
  ${top.length?`<div class="chart"><h3>🥇 आज सबसे ज़्यादा बिकी</h3>${top.map(([n,v])=>`<div class="hbar"><span>${esc(n)}</span><span class="t"><i style="width:${Math.max(3,v/tmax*100)}%"></i></span><b>${rs(v)}</b></div>`).join("")}</div>`:""}
  ${sale.length?`<div class="chart"><h3>⏰ किस समय कितनी बिक्री</h3>
    <svg viewBox="0 0 340 90" role="img" aria-label="घंटे के हिसाब से बिक्री">${hs.map((x,i)=>{const bw=340/hs.length,hh=x.v/hmax*62;return `<rect x="${i*bw+2}" y="${70-hh}" width="${bw-4}" height="${hh}" rx="2" fill="#1f8a4c" opacity="${x.v?1:.15}"><title>${x.h}–${x.h+1} बजे: ${rs(x.v)}</title></rect>${x.h%3===0?`<text x="${i*bw+bw/2}" y="85" font-size="9" text-anchor="middle" fill="currentColor">${x.h>12?x.h-12:x.h}${x.h>=12?"pm":"am"}</text>`:""}`}).join("")}</svg></div>`:""}`;
};

/* =============== बिल नंबर: हर दिन 1 से, पर ग्राहक/बाहर वाले को तारीख या गिनती नहीं दिखती =============== */
/* अंदर: (दिन-क्रमांक × 10 + फोन) × 1000 + आज का क्रम → गुप्त गुणा → 6 अक्षर।  ऐप वापस खोलकर तारीख और क्रम बता देता है। */
const BN={M:2176782336n,A:1000000007n,B:777777777n,AI:1863926711n,E:Date.UTC(2026,0,1)};
const dayIdx=d=>Math.round((Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))-BN.E)/864e5);
SF.encodeBill=function(date,serial,dev){const x=BigInt((dayIdx(date)*10+(dev||0))*1000+serial);const y=(BN.A*x+BN.B)%BN.M;return "SE-"+y.toString(36).toUpperCase().padStart(6,"0")};
SF.decodeBill=function(no){const m=/^SE-([0-9A-Z]{6})$/.exec(String(no||""));if(!m)return null;
  const y=BigInt(parseInt(m[1],36));const x=Number((((y-BN.B)%BN.M+BN.M)%BN.M*BN.AI)%BN.M);
  const serial=x%1000,dev=Math.floor(x/1000)%10,di=Math.floor(x/10000);if(di<0||di>40000||serial<1)return null;
  const dt=new Date(BN.E+di*864e5);const date=dt.getUTCFullYear()+"-"+String(dt.getUTCMonth()+1).padStart(2,"0")+"-"+String(dt.getUTCDate()).padStart(2,"0");
  return {date,serial,dev}};
SF.billLabel=no=>{const d=SF.decodeBill(no);return d?`${fdate(d.date)} का बिल #${d.serial}${d.dev?" · बिना नेट बना":""}`:""};
function devSlot(){let v=LS.get("se_dev");if(!v){v=String(1+Math.floor(Math.random()*9));LS.set("se_dev",v)}return +v}
/* 28-11: बिना-नेट बिल का नंबर टकराए तो उसी तारीख के सर्वर-क्रम से नया (फोन-निशान 0 = पक्का अनोखा) — index.html commitBill */
SF.serverBillNo=async function(date){const ref=S.db.doc("days/"+date+"/meta/counter");
  const n=await Promise.race([S.db.runTransaction(async t=>{const g=await t.get(ref);const n=(g.exists?(+g.data().n||0):0)+1;t.set(ref,{n,ts:Date.now()},{merge:true});return n}),new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),8000))]);
  return SF.encodeBill(date,Math.min(n,999),0)};
SF.reserveBillNo=async function(){
  const d=today(),k="se_cnt_"+d,loc=+LS.get(k)||0;
  if(!S.demo&&S.db&&navigator.onLine!==false){
    try{const ref=S.db.doc("days/"+d+"/meta/counter");
      const n=await Promise.race([S.db.runTransaction(async t=>{const g=await t.get(ref);const n=Math.max(g.exists?(+g.data().n||0):0,loc)+1;t.set(ref,{n,ts:Date.now()},{merge:true});return n}),
        new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),5000))]);
      if(n>=1&&n<=999){LS.set(k,String(n));return SF.encodeBill(d,n,0)}
    }catch(e){}
  }
  // बिना नेट: आगे का क्रम इसी फोन से; फोन-निशान अलग ताकि दो फोन का कोड कभी न टकराए। नेट आने पर सर्वर का क्रम इससे आगे बढ़ेगा।
  const n=loc+1;LS.set(k,String(n));
  return SF.encodeBill(d,Math.min(n,999),devSlot());
};

/* =============== 🧾 कागज़ जैसी रसीद + सेटल + शेयर =============== */
SF.qrCanvas=function(amount,no,px){
  if(!window.QRCode||!upiId())return null;const box=document.createElement("div");
  const upi=`upi://pay?pa=${encodeURIComponent(upiId())}&pn=${encodeURIComponent(UPI_FIXED.pn||"SABJI EXPRESS")}${amount>0?"&am="+(+amount).toFixed(2):""}&cu=INR&tn=${encodeURIComponent("Sabji Express Bill "+no)}`;
  try{new QRCode(box,{text:upi,width:px||240,height:px||240,correctLevel:QRCode.CorrectLevel.M})}catch(e){return null}
  const cv=box.querySelector("canvas");if(cv)cv.dataset.text=upi;return cv;   /* text = ⚡ तेज़ पर्ची का साफ़ QR (se-fastprint.js) */
};
/* ग्राहक पर छपने वाला निशान + घर बैठे ऑर्डर नंबर */
SF.orderPh=function(){const d=String(S.settings.shopPh||S.settings.ownerPh||"").replace(/\D/g,"").slice(-10);return d.length===10?d:""};
SF.fmtPh=d=>d?d.slice(0,5)+" "+d.slice(5):"";
SF.custTag=function(b){return b.mode==="inst"?"🏢 संस्था चालान · खरीद भाव":b.mode==="udhar"?"📒 क्रेडिट / उधार खाता":"⭐ VIP ग्राहक ⭐"};
/* QR हर बिल पर (संस्था छोड़कर): बाकी हो तो उसी रकम का, उधार खाते का कुल बाकी, पैसा मिल चुका हो तो बिना रकम का */
SF.qrFor=function(b){
  if(!b||b.mode==="inst"||b.cancelled||!upiId())return null;
  if(b.settled===false||!b.pay)return {amt:r2(b.total),label:"स्कैन करके भुगतान करें · ₹"+r2(b.total)};
  const due=b.partyId?r2(bal(b.partyId)):0;
  if(due>0)return {amt:due,label:"खाते में कुल बाकी ₹"+due+" — इसी QR से चुकाएँ"};
  return {amt:0,label:"✓ भुगतान हो गया · अगली बार भी इसी QR से भुगतान करें"};
};
/* 🟢 दो ठप्पे — बाएँ: पैसा कैसे आया, दाएँ: बिल किसने बनाया (जिम्मेदारी) — मालिक का नाम कहीं नहीं */
SF.stampPay=function(b,hint){
  if(b.cancelled)return {cls:"red",l1:"❌ रद्द",l2:""};
  const p=b.pay||{};
  if(b.settled===false||!b.pay){const H={upi:["📱 UPI","स्कैन करें"],cash:["💵 नकद","लेना है"],udhar:["📒 उधार","खाते में"],split:["🔀 नकद+उधार",""]}[hint||"upi"]||["⏳ भुगतान","बाकी"];return {cls:"due",l1:H[0],l2:H[1]}}
  const parts=[p.upi?"UPI ₹"+p.upi:"",p.cash?"नकद ₹"+p.cash:""].filter(Boolean);
  if(!parts.length&&p.udhar)return {cls:"ud",l1:"📒 उधार",l2:"खाते में ₹"+p.udhar};
  return {cls:"paid",l1:"✅ PAID",l2:(p.upi&&!p.cash?"by UPI":p.cash&&!p.upi?"नकद":"")+(parts.length>1||!(p.upi||p.cash)?parts.join(" + "):""),l3:p.udhar?"उधार ₹"+p.udhar:""};
};
SF.stampBy=function(b){return {cls:"by",l1:"🧑‍🌾 बिलिंग",l2:b.byName||"—",l3:ftime(b.ts||Date.now())}};
const stampHTML=s=>`<div class="stmp ${s.cls}"><b>${esc(s.l1)}</b>${s.l2?`<span>${esc(s.l2)}</span>`:""}${s.l3?`<small>${esc(s.l3)}</small>`:""}</div>`;
SF.stampHTML=stampHTML;
/* 🧾 छोटी पर्ची के विकल्प — QR सिर्फ़ जब पैसा लेना बाकी हो (रकम भरी), बाकी में कागज़ बचे */
SF.slimOn=()=>{try{return localStorage.getItem("se_slim")!=="0"}catch(e){return true}};
SF.autoPrn=()=>{try{return localStorage.getItem("se_autoprn")!=="0"}catch(e){return true}};
SF.slimOpts=function(b){const q=SF.qrFor(b);const due=q&&q.amt>0&&(b.settled===false||!b.pay||(b.partyId&&q.amt>0));
  return {slim:true,shop:"सब्ज़ी एक्सप्रेस",date:fdate(b.date||today())+" "+ftime(b.ts||Date.now()),fq,paid:!!b.pay,
    qr:due?SF.qrCanvas(q.amt,b.no,Math.round(SE.printer.width*0.8)):null,qrLabel:due?(b.settled===false||!b.pay?"SCAN & PAY  ₹"+q.amt:"BALANCE ₹"+q.amt+" · SCAN & PAY"):"",upi:upiId(),phone:SF.orderPh?SF.fmtPh(SF.orderPh()):""}};
SF.rcptOpts=function(b,withQr){
  if(b&&b.mode!=="inst"&&SF.slimOn()&&withQr!=="full")return SF.slimOpts(b);
  const due=b.pay?(b.pay.udhar||0):b.total;
  const inst=b.mode==="inst";
  return {shop:"सब्ज़ी एक्सप्रेस",tag:inst?"माल चालान — "+(b.partyName||""):"ताज़ी सब्ज़ी, आपके दरवाज़े पर",addr:"जालीपा कैंट, बाड़मेर",phone:inst?"":SF.fmtPh(SF.orderPh()),nutri:!inst,custTag:SF.custTag(b),vip:b.mode!=="inst"&&b.mode!=="udhar",
    date:fdate(b.date||today())+"  "+ftime(b.ts||Date.now()),fq,qr:(q=>q?SF.qrCanvas(q.amt,b.no):null)(SF.qrFor(b)),qrLabel:(SF.qrFor(b)||{}).label||"",upi:upiId(),payee:"",stampL:b.mode==="inst"?null:SF.stampPay(b),stampR:b.mode==="inst"?null:SF.stampBy(b),
    balance:b.partyId?r2(bal(b.partyId)+(b.pay?0:0)):null,paid:!!b.pay};
};
SF.nutriHTML=function(b){
  const t=window.SN&&SN.ofBill(b);if(!t)return "";
  return `<div class="pp-nut"><div class="pn-h">🥗 इस थैले में आपकी सेहत <small>(लगभग)</small></div>
  <div class="pn-g">${SN.cells(t).map(c=>`<div><i>${c[0]}</i><span>${c[1]}</span><b>${c[2]}</b></div>`).join("")}</div>
  ${SN.headline(t)?`<div class="pn-x">${SN.headline(t)}</div>`:""}
  <div class="pn-top">${SN.top(t,3).map(x=>`<div><b>${esc(x.name)} (${esc(x.en)})</b> — ${esc(x.why)}</div>`).join("")}</div>
  ${SN.cheer(t)?`<div class="pn-c">${SN.cheer(t)}</div>`:""}
  <div class="pn-n">${SN.note}</div></div>`;
};
/* चेकआउट के लिए छोटा, कसा हुआ बिल — 10 सामान भी एक नज़र में, QR हमेशा कुल रकम के पास */
SF.compactPaperHTML=function(b,o){
  o=o||{};const ed=!!o.editable,sub=r2((b.lines||[]).reduce((a,l)=>a+(l.amt||0),0));
  const cust=b.custPhone&&(!b.partyName||b.partyName==="ग्राहक "+b.custPhone||b.partyName==="VIP ग्राहक")?"📞 "+b.custPhone:(b.partyName||"")+(b.custPhone?" · "+b.custPhone:"");
  const tag=b.mode==="inst"?'<span class="ppc-tag inst">🏢 संस्था</span>':b.mode==="udhar"?'<span class="ppc-tag ud">📒 उधार</span>':'<span class="ppc-tag vip">⭐ VIP</span>';
  const qr=o.qr&&b.mode!=="inst"&&upiId();
  return `<div class="paper pp-c${o.anim?" pp-anim":""}">
  <div class="ppc-head"><span class="ppc-logo">🥬</span><b>सब्ज़ी एक्सप्रेस</b>${tag}</div>
  <div class="ppc-meta"><span><b>${esc(b.no||"…")}</b> · ${fdate(b.date||today()).slice(0,5)} · ${ftime(b.ts||Date.now())}</span><span class="ppc-cust">${esc(cust)}</span></div>
  ${o.tap?'<div class="ppc-meta ppc-by"><span class="note">👆 सामान पर टैप = मात्रा बदलें</span></div>':""}
  <table class="pp-t ppc-t"><thead><tr><th>#</th><th>सामान</th><th class="r">मात्रा</th><th class="r">भाव</th><th class="r">रकम</th>${ed?"<th></th>":""}</tr></thead><tbody>
  ${(b.lines||[]).map((l,i)=>`<tr${ed?` data-edit="${i}"`:o.tap?` data-sbrow="${i}" class="tap"`:""}><td>${i+1}</td><td>${esc(l.name)}${window.SN&&SN.en(l.name)?` <small class="pp-en">${esc(SN.en(l.name))}</small>`:""}${l.changed?' <span class="pp-chg">भाव बदला</span>':""}${l.free?' <span class="pp-chg">मुफ्त</span>':""}</td><td class="r">${fq(l.qty,l.unit).replace(" कि.ग्रा"," kg")}</td><td class="r">${l.free?"—":"₹"+l.rate}</td><td class="r"><b>₹${l.amt}</b></td>${ed?`<td><button class="pp-x" data-del="${i}" aria-label="${esc(l.name)} हटाएँ">✕</button></td>`:""}</tr>`).join("")}
  </tbody></table>
  ${b.disc?`<div class="pp-row"><span>जोड़ ₹${sub}</span><span>छूट −₹${b.disc}</span></div>`:""}
  <div class="ppc-sum"><span>कुल रकम · ${(b.lines||[]).length} सामान${SF.roff(b)?`<small class="roff">जोड़ ₹${r2(num(b.sub!=null?b.sub:sub))} · ${SF.roffTxt(SF.roff(b))}</small>`:""}</span><b>₹${b.total}</b></div>
  ${b.mode==="inst"?"":`<div class="ppc-row3">${stampHTML(SF.stampPay(b,o.hint))}${qr?`<div class="ppc-qr" id="${o.qrId||"ppqr"}"></div>`:"<div></div>"}${stampHTML(SF.stampBy(b))}</div>
  ${qr?`<div class="ppc-upi">📱 स्कैन करके भुगतान · UPI: ${esc(upiId())}</div>`:""}`}
  </div>`;
};
SF.paperHTML=function(b,o){
  if(b.mode==="inst"&&window.SB&&SB.challanHTML)return SB.challanHTML(b,o);
  o=o||{};const ed=!!o.editable;const sub=r2((b.lines||[]).reduce((a,l)=>a+(l.amt||0),0));
  const pay=b.pay;const stamp=b.settled===false?"⏳ भुगतान बाकी":pay?[pay.cash?"नकद "+rs(pay.cash):"",pay.upi?"UPI "+rs(pay.upi):"",pay.udhar?"उधार "+rs(pay.udhar):"",b.mode==="inst"?"संस्था · खरीद भाव":""].filter(Boolean).join(" · "):"";
  return `<div class="paper${o.anim?" pp-anim":""}">
  <div class="pp-head"><div class="pp-logo">🥬</div><b>सब्ज़ी एक्सप्रेस</b><small>ताज़ी सब्ज़ी, आपके दरवाज़े पर · जालीपा कैंट, बाड़मेर${SF.orderPh()?" · 📞 "+SF.fmtPh(SF.orderPh()):""}</small></div>
  <div class="pp-rule"></div>
  <div class="pp-tag ${b.mode==="inst"?"inst":b.mode==="udhar"?"ud":"vip"}">${SF.custTag(b)}</div>
  <div class="pp-meta"><span>बिल नं <b>${esc(b.no||"…")}</b></span><span>${fdate(b.date||today())} · ${ftime(b.ts||Date.now())}</span></div>
  <div class="pp-meta"><span>ग्राहक: <b>${esc(b.partyName||"VIP ग्राहक")}</b>${b.custPhone?" · "+esc(b.custPhone):""}</span><span>बिलर: ${esc(b.byName||"")}</span></div>
  <div class="pp-dash"></div>
  <table class="pp-t"><thead><tr><th>क्र.</th><th>सामान</th><th class="r">मात्रा</th><th class="r">भाव</th><th class="r">रकम</th>${ed?"<th></th>":""}</tr></thead><tbody>
  ${(b.lines||[]).map((l,i)=>`<tr${ed?` data-edit="${i}"`:""}><td>${i+1}</td><td>${esc(l.name)}${window.SN&&SN.en(l.name)?` <small class="pp-en">(${esc(SN.en(l.name))})</small>`:""}${l.changed?' <span class="pp-chg">भाव बदला</span>':""}${l.free?' <span class="pp-chg">मुफ्त</span>':""}</td><td class="r">${fq(l.qty,l.unit).replace(" कि.ग्रा"," kg")}</td><td class="r">${l.free?"—":"₹"+l.rate}</td><td class="r"><b>₹${l.amt}</b></td>${ed?`<td><button class="pp-x" data-del="${i}" aria-label="${esc(l.name)} हटाएँ">✕</button></td>`:""}</tr>`).join("")}
  </tbody></table>
  <div class="pp-dash"></div>
  ${b.disc?`<div class="pp-row"><span>जोड़</span><span>₹${sub}</span></div><div class="pp-row"><span>छूट</span><span>−₹${b.disc}</span></div>`:""}
  ${SF.roff(b)?`<div class="pp-row roff"><span>जोड़ ₹${r2(num(b.sub!=null?b.sub:sub))}</span><span>${SF.roffTxt(SF.roff(b))}</span></div>`:""}
  <div class="pp-total"><span>कुल रकम</span><b>₹${b.total}</b></div>
  <div class="pp-row note"><span>${(b.lines||[]).length} सामान</span><span>${b.partyId&&!ed&&bal(b.partyId)>0?"खाते में कुल बाकी ₹"+r2(bal(b.partyId)):""}</span></div>
  ${b.cancelled?`<div class="pp-stamp red">रद्द · ${esc(b.cancelReason||"")}</div>`:""}
  ${b.mode==="inst"?"":`<div class="pp-row3">${stampHTML(SF.stampPay(b))}${o.qr&&SF.qrFor(b)?`<div class="pp-qrbox"><div id="${o.qrId||"ppqr"}"></div></div>`:"<div></div>"}${stampHTML(SF.stampBy(b))}</div>
  ${o.qr&&SF.qrFor(b)?`<div class="pp-qr"><b>${esc(SF.qrFor(b).label)}</b><span>UPI: ${esc(upiId())}</span></div>`:""}`}
  <div class="pp-dash"></div>
  ${SF.nutriHTML(b)}
  ${SF.orderPh()?`<div class="pp-order"><b>📲 घर बैठे ताज़ी सब्ज़ी मँगाएँ</b><span>WhatsApp या कॉल करें</span><big>${SF.fmtPh(SF.orderPh())}</big></div>`:""}
  <div class="pp-thanks">🙏 धन्यवाद! फिर पधारें</div>
  </div>`;
};
function drawQR(id,amt,no,size){const el=document.getElementById(id);if(!el||!window.QRCode||!upiId())return;el.innerHTML="";
  try{new QRCode(el,{text:`upi://pay?pa=${encodeURIComponent(upiId())}&pn=${encodeURIComponent(UPI_FIXED.pn||"SABJI EXPRESS")}${+amt>0?"&am="+(+amt).toFixed(2):""}&cu=INR&tn=${encodeURIComponent("Sabji Express Bill "+no)}`,width:size||190,height:size||190,correctLevel:QRCode.CorrectLevel.M})}catch(e){}}
SF.drawQR=drawQR;
SF.drawPaperQR=function(b,id,size){const q=SF.qrFor(b);if(q)drawQR(id||"ppqr",q.amt,b.no,size||150)};
function draftBill(){
  const c=S.chk,party=S.parties.find(p=>p.id===S.partyId);
  const custName=S.mode==="inst"?S.inst:S.mode==="udhar"?(party?party.name:""):(S.cust.name||(S.cust.phone?"ग्राहक "+S.cust.phone:"VIP ग्राहक"));
  return {no:c.no,date:today(),ts:c.ts||(c.ts=Date.now()),mode:S.mode,partyId:S.mode==="udhar"?S.partyId:"",partyName:custName,custPhone:S.cust.phone||(party&&party.phone)||"",
    byName:biller(),lines:S.cart,sub:cartTotal(),disc:+c.disc||0,total:chkTotal()};
}
SF.shareBill=function(b,phone,saved){if(window.SR&&SR.shareAsk)return SR.shareAsk(b,phone,saved);return SF._shareNow(b,phone,saved)};
SF._shareNow=async function(b,phone,saved){
  try{toast("📄 बिल का PDF बन रहा है…");
    const how=await SE.shareReceipt(b,SF.rcptOpts(b,"full"),phone,receiptText(b));
    if(how==="download")toast("बिल की फोटो डाउनलोड हुई — WhatsApp में भेज दें")}
  catch(e){if(e&&e.code==="oldapk"){toast(e.msg);location.href=waLink(receiptText(b),phone);return}toast(e.msg||("शेयर नहीं हुआ: "+(e.message||"")))}
};
/* "बिल देखें" दबाते ही बिल सेव होता है (SB.autoSave) — यहाँ सिर्फ़ सेव होते समय का दृश्य; ✕/हटाने/भाव बदलने का कोई बटन नहीं */
SF.drawCheckout=function(){
  if(S.chk)S.chk.disc=0; // छूट बंद — किसी को छूट नहीं
  const c=S.chk,b=draftBill();
  if(S.mode==="inst"&&window.SB){const x={...b,lines:b.lines.map(l=>({...l}))};SB.instReprice(x);Object.assign(b,x)}
  $("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="बिल"><div class="grab"></div>
    <div class="sh-head ppc-sh"><h3>🧾 ${S.mode==="inst"?"संस्था चालान":"बिल"} <small class="note">· ${esc(biller())}</small></h3><button class="x" data-close aria-label="बंद करें">✕</button></div>
    ${window.SB?SB.savingHTML(b):SF.compactPaperHTML(b,{})}</div></div>`;
  const sh=$("#sheet");sh.oninput=null;sh.onchange=null;
  sh.onclick=e=>{
    if(e.target.matches("[data-close]")){if(S.saving){toast("बिल सेव हो रहा है, एक पल…");return}closeSheet();return}
    if(e.target.closest("[data-billsave]")){c.pay=S.mode==="inst"?"inst":"pending";saveBill();return}
  };
};

/* =============== 🚫 बिल रद्द करने की अर्ज़ी → विक्रम जी के WhatsApp + ऐप में =============== */
S.cancelReqs=[];
SF.watchCancelReqs=function(db){
  db.collection("cancelReq").where("status","==","pending").onSnapshot(s=>{S.cancelReqs=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.ts-a.ts);
    if(S.isOwner){renderTabs();if(S.tab==="report")renderReport();SF._crN=S.cancelReqs.length/* 28-11: बीप/पॉप-अप नहीं (विक्रम जी) — ऐप खुलते ही ownerOpenNote बताता है, टैब पर 🔴 */}
    else{try{renderPane(true)}catch(e){}}},()=>{});
};
/* 🚫 27-11 (विक्रम जी, 177 MH जैसा): साथी की अर्ज़ी जाते ही बिल उसकी सूची/भुगतान-बाकी से हट जाता है; रद्द सिर्फ़ मालिक की मंज़ूरी पर।
   मालिक मना करे → बिल फिर साथी की सूची में (भुगतान बाकी हो तो वहीं)। */
SF.reqHidden=no=>!S.isOwner&&(S.cancelReqs||[]).some(r=>r.no===no);
SF.cancelReqHTML=function(b,fresh){
  if(S.isOwner||S.demo||b.cancelled||b.pending)return "";
  const mine=S.cancelReqs.find(r=>r.no===b.no);
  if(mine)return `<div class="warn" style="margin-top:10px">📩 इस बिल की अर्ज़ी विक्रम जी के पास है — वही देखेंगे</div>`;
  return `<details class="creq"><summary>🚫 यह बिल रद्द करना है?</summary>
    <label class="fld">रद्द करने की वजह<input class="inp" id="crWhy" placeholder="जैसे ग्राहक ने सामान लौटाया / गलत बिल बना"></label>
    <p class="note" style="margin:4px 0 0">अर्ज़ी विक्रम जी के पास जाएगी — यह बिल आपकी सूची से हट जाएगा, आगे वही देखेंगे।</p>
    <button class="big ghost" data-creq style="margin-top:8px;color:var(--chili)">📩 रद्द की अर्ज़ी भेजें</button></details>`;
};
/* 🚫 कर्मचारी वजह लिखकर रद्द करे → बिल तुरंत रद्द (माल स्टॉक में वापस, उधार खाते से हटे), मालिक को सिर्फ़ सूचना (ऐप + चाहें तो WhatsApp) */
SF.doCancel=async function(b,why){
  const ch={cancelled:true,cancelledBy:S.uid||"",cancelByName:biller(),cancelReason:why,cancelTs:Date.now()};
  const before={cancelled:b.cancelled,cancelledBy:b.cancelledBy,cancelByName:b.cancelByName,cancelReason:b.cancelReason,cancelTs:b.cancelTs};
  try{await SB.patchBill(b,ch)}catch(e){Object.assign(b,before);throw e}
  if(b.pay&&num(b.pay.udhar)>0){try{G.okdel.add(b.no)}catch(x){}try{if(!S.demo&&S.db)await S.db.doc("ledger/"+b.no).delete()}catch(x){}S.ledger=(S.ledger||[]).filter(l=>l.id!==b.no)}
  try{await adjStock(trackedPairs(b.lines||[],1),"रद्द बिल "+b.no)}catch(x){}
  custAdj(b,-1);
};
/* 28-11: बिल रद्द/वापस हो तो ग्राहक-रजिस्टर की "कुल खरीद" और "कितनी बार" भी (पहले रद्द बिल भी गिने रहते थे) */
function custAdj(b,sign){try{const ph=String((b&&b.custPhone)||"");if(ph.length!==10||S.demo||!S.db)return;const F=firebase.firestore.FieldValue;
  S.db.collection("customers").doc(ph).set({spent:F.increment(r2(sign*num(b.total))),visits:F.increment(sign)},{merge:true}).catch(()=>{});
  S.db.doc("customers/"+ph+"/hist/"+b.no).set({cancelled:sign<0},{merge:true}).catch(()=>{})}catch(e){}}
SF.sendCancelReq=async function(b){
  const why=($("#crWhy")?.value||"").trim();if(why.length<3){toast("पहले रद्द करने की वजह लिखें");return}
  /* साथी खुद रद्द नहीं करता — सिर्फ़ अर्ज़ी (मालिक ✓ करें तब स्टॉक/उधार वापस) */
  const done=false;
  const req={no:b.no,date:b.date,total:b.total,partyName:b.partyName||"",byName:biller(),by:S.uid||"",reason:why,ts:Date.now(),status:"pending",billBy:b.byName||"",settled:b.settled!==false,done};if(window.SR&&SR.locNow&&SR.locNow())req.loc=SR.locNow();
  try{if(!S.demo)await S.db.collection("cancelReq").doc(b.no).set(req)}catch(e){toast("अर्ज़ी नहीं गई — इंटरनेट देखें ("+(e.code||"")+")");return}
  S.cancelReqs.push({id:b.no,...req});
  const txt=`🚫 *बिल ${done?"रद्द किया गया":"रद्द करने की अर्ज़ी"}*\nसब्ज़ी एक्सप्रेस\n━━━━━━━━━━━━\n🧾 बिल नं: ${b.no}\n📅 ${fdate(b.date)} · ${ftime(b.ts)}\n👤 ग्राहक: ${b.partyName||""}\n💰 रकम: ₹${b.total}\n🥬 ${(b.lines||[]).map(l=>l.name+" "+fq(l.qty,l.unit)).join(", ")}\n📝 वजह: ${why}\n🧑‍🌾 रद्द किया: ${biller()} · ${ftime(Date.now())}\n━━━━━━━━━━━━\n${done?"माल स्टॉक में वापस जुड़ गया। ठीक न लगे तो ऐप की \"रिपोर्ट\" से बिल वापस चालू कर सकते हैं।":"विक्रम जी, ऐप की \"रिपोर्ट\" में मंज़ूर करें।"}`;
  closeSheet();try{renderPane()}catch(x){}
  toast("📩 अर्ज़ी विक्रम जी को गई — बिल "+b.no+" आपकी सूची से हटा");
  const ph=String(S.settings.ownerPh||"").replace(/\D/g,"").slice(-10);
  if(ph.length===10)setTimeout(()=>{SB.waNotice&&SB.waNotice(txt,ph)},400);
};
SF.cancelReqsHTML=function(){
  if(!S.isOwner||!S.cancelReqs.length)return "";
  return `<div class="card2" style="border:2px solid var(--chili)"><h3 style="color:var(--chili)">🚫 रद्द हुए बिल (${S.cancelReqs.length})</h3>
  ${S.cancelReqs.map(r=>`<div class="creq-row"><div><b>${esc(r.no)} · ${rs(r.total)} ${r.done===false?'<span class="pill red">अर्ज़ी — अभी रद्द नहीं</span>':'<span class="pill red">रद्द हो गया</span>'}</b><span class="note">${fdate(r.date)} · ${ftime(r.ts)} · ग्राहक ${esc(r.partyName)} · बिल बनाया ${esc(r.billBy)} · रद्द किया ${esc(r.byName)}</span><span>📝 ${esc(r.reason)}</span></div>
    <div class="row2" style="margin:0">${r.done===false?`<button class="big" data-crok="${esc(r.id)}" style="background:var(--chili);color:#fff">✓ रद्द करें</button><button class="big ghost" data-crno="${esc(r.id)}">✗ मना करें</button>`:`<button class="big" data-crok="${esc(r.id)}">✓ ठीक है, देख लिया</button><button class="big ghost" data-crno="${esc(r.id)}">↩ गलत — बिल वापस चालू</button>`}</div></div>`).join("")}</div>`;
};
SF.decideCancel=async function(id,ok){
  const r=S.cancelReqs.find(x=>x.id===id);if(!r)return;
  try{
    if(ok){const ref=S.db.doc("days/"+r.date+"/bills/"+r.no);const g=await ref.get();if(!g.exists){toast("बिल नहीं मिला");return}const b=g.data();
      if(!b.cancelled){await ref.update({cancelled:true,cancelledBy:S.uid||"",cancelReason:"अर्ज़ी: "+r.reason+" ("+r.byName+")",cancelTs:Date.now()});
        if(b.pay&&b.pay.udhar>0){try{await S.db.doc("ledger/"+b.no).delete()}catch(e){}}
        await adjStock(trackedPairs(b.lines||[],1),"रद्द बिल "+b.no);custAdj(b,-1)}}
    if(!ok){const ref=S.db.doc("days/"+r.date+"/bills/"+r.no);const g=await ref.get();const b=g.exists?g.data():null;
      if(b&&b.cancelled){await ref.update({cancelled:false,restoredTs:Date.now(),restoredBy:S.uid||"",cancelNote:"रद्द वापस — "+(b.cancelReason||"")});
        if(b.pay&&b.pay.udhar>0&&b.partyId)await S.db.collection("ledger").doc(b.no).set({ts:b.ts,date:b.date,partyId:b.partyId,partyName:b.partyName||"",type:"udhar",amt:b.pay.udhar,billNo:b.no,by:b.by||"",byName:b.byName||"",restored:true});
        await adjStock(trackedPairs(b.lines||[],-1),"रद्द वापस "+b.no);custAdj(b,1)}}
    await S.db.doc("cancelReq/"+id).update({status:ok?"approved":"rejected",decidedTs:Date.now()});
    S.cancelReqs=S.cancelReqs.filter(x=>x.id!==id);renderTabs();renderReport();toast(ok?"✓ ठीक — बिल रद्द रहेगा":"↩ बिल वापस चालू — पहले जैसा रहेगा");
  }catch(e){toast("नहीं हुआ: "+(e.code||e.message||""))}
};

/* A4 रिपोर्ट में खरीद */
SF.purchA4HTML=function(){
  const list=livePurch();if(!list.length)return "";
  const tot=r2(list.reduce((a,p)=>a+num(p.total),0));
  const by={};list.forEach(p=>{by[p.pay]=r2((by[p.pay]||0)+num(p.paid));});
  return `<h2>मंडी खरीद (${list.length} बिल · ${rs(tot)})</h2><table><tr><th>नं</th><th>दुकान</th><th>किसने</th><th>सामान</th><th class="r">रकम</th><th>भुगतान</th><th>फोटो</th></tr>
  ${list.map((p,i)=>`<tr><td>${pNo(p,i+1)}</td><td>${esc(p.supName||"")}</td><td>${esc(p.byName||"")}</td><td>${(p.lines||[]).map(l=>`${esc(l.name)} ${fq(l.qty,l.unit)}×${rs(l.rate)}${l.prev&&l.rate>l.prev*1.03?" 🔺":""}`).join(", ")}</td><td class="r">${rs(p.total)}</td><td>${PAY[p.pay]||""}${num(p.due)>0?" · बाकी "+rs(p.due):""}</td><td>${(p.photos||[]).length?(p.photos||[]).map((f,j)=>f.url?`<a href="${esc(f.url)}">${j+1}</a>`:"📷"+(j+1)).join(" "):"—"}</td></tr>`).join("")}</table>
  <p>भुगतान: ${Object.entries(by).map(([k,v])=>`${PAY[k]||k} ${rs(v)}`).join(" · ")}</p>`;
};
/* =============== 💹 हर बिल का मुनाफ़ा (सिर्फ़ मालिक, सूची में — बिल पर नहीं छपता) =============== */
SF.lineCost=function(l,date){const it=l.id?item(l.id):null;if(!it)return num(l.cost);
  const b=buyOf(it.id,S.purchHist.filter(p=>!p.cancelled&&p.date===(date||today())));if(b.q>0)return r2(b.a/b.q);
  if(num(l.cost)>0)return num(l.cost);return num(SF.costOf(it))};
/* राउंड ऑफ: कुल रकम पूरे रुपये में, जोड़ और कुल का फर्क (संस्था में नहीं) */
SF.roff=function(b){if(!b||b.mode==="inst")return 0;const sub=b.sub!=null?num(b.sub):(b.lines||[]).reduce((a,l)=>a+num(l.amt),0);const r=r2(num(b.total)-(sub-num(b.disc)));return Math.abs(r)>=0.01&&Math.abs(r)<1?r:0};
SF.roffTxt=r=>"राउंड ऑफ "+(r>0?"+":"−")+"₹"+Math.abs(r).toFixed(2);
SF.billProfit=function(b){
  if(!b||b.cancelled)return null;if(b.mode==="inst")return {p:0,pct:0,inst:true,miss:0};
  let p=0,miss=0;(b.lines||[]).forEach(l=>{if(l.id==="xyz")return;/* 28-11: XYZ (थैली/पुराना हिसाब…) की लागत पता नहीं — बिल की cost में पूरी रकम लागत है, इसलिए यहाँ भी फायदा 0 (पहले यहाँ पूरा फायदा गिना जाता था) */const c=SF.lineCost(l,b.date);if(!(c>0))miss++;p+=(l.free?0:num(l.amt))-num(l.qty)*c});
  p=r2(p-num(b.disc)+SF.roff(b));return {p,pct:num(b.total)>0?Math.round(p/num(b.total)*100):0,miss}};
SF.billProfitTag=function(b){const x=SF.billProfit(b);if(!x)return "";if(x.inst)return '<small class="pf z">खरीद भाव</small>';
  return `<small class="pf ${x.p<0?"neg":x.pct<20?"low":""}">${x.p<0?"घाटा":"फायदा"} ₹${Math.abs(Math.round(x.p))} · ${x.pct}%${x.miss?" *":""}</small>`};
SF.profitKpiHTML=function(L){const P=L.map(SF.billProfit).filter(Boolean);const p=r2(P.reduce((a,x)=>a+x.p,0)),t=r2(L.filter(b=>b.mode!=="inst").reduce((a,b)=>a+num(b.total),0));
  const lowN=P.filter(x=>!x.inst&&x.pct<20).length,miss=P.some(x=>x.miss);
  return `<div class="pfk"><span>💹 इन बिलों पर कुल फायदा <small>(सिर्फ़ आपको दिखता है)</small></span><b>${rs(Math.round(p))}</b><small>बिक्री ${rs(t)} · औसत ${t>0?Math.round(p/t*100):0}%${lowN?` · ${lowN} बिल में 20% से कम`:""}${miss?" · * कुछ सब्ज़ियों का खरीद भाव नहीं मिला":""}</small></div>`};

/* =============== 🤖 कर्मचारी की कॉपी → AI → ऐप (सिर्फ़ मालिक) =============== */
SF.PROMPT_DAY=`तुम सब्ज़ी एक्सप्रेस (सब्ज़ी की गाड़ी, जालीपा कैंट, बाड़मेर) के हिसाब-किताब के मुंशी हो।
मैं कर्मचारी (कमल भाई) की हाथ से लिखी कॉपी के पन्नों की फोटो दे रहा हूँ। इनमें ये हो सकता है:
(1) मंडी की खरीद — सामान, किलो/नग × भाव = रकम, और कई लाइनों के ब्रैकेट वाले जोड़
(2) होटल/संस्था को दिया माल (मारवाड़ रसोई, 177 MH कैंटीन, डोसा पॉइंट, भैरव कैंटीन) — सामान, मात्रा, रकम
(3) "अवेलेबल सब्ज़ी" = रात को गाड़ी में बचा माल, और "बेकार/खराब" वाला माल
(4) बिक्री — ऑनलाइन, कैश, और किस-किस के नाम "बाकी" (उधार)
(5) खर्च — टैक्सी किराया, भाड़ा, हम्माली वगैरह

नियम (ध्यान से):
• जो लिखा है वही लिखो — अपनी तरफ़ से कुछ मत जोड़ो, अंदाज़ा मत लगाओ।
• पन्ने पर लिखी तारीख का महीना अक्सर गलत होता है (जैसे 02/10/26 असल में 02/11/26) — मैं जो तारीख बताऊँ वही लिखो: तारीख = ____ (YYYY-MM-DD)।
• ग्राम को किलो में बदलो: 500 gm = 0.5, 300 gm = 0.3; "1½" = 1.5, "20½" = 20.5। नग/पीस/Pac/Nos वाले सामान में unit = "pc"।
• हर खरीद लाइन में मात्रा × भाव खुद गुणा करके देखो; लिखी रकम से न मिले तो वह लाइन "unclear" में भी लिखो (लिखी रकम + तुम्हारा गुणा)।
• ब्रैकेट वाले जोड़ और कुल जोड़ (जैसे "टोटल सब्ज़ी 6700") भी खुद जोड़कर देखो; न मिले तो "unclear" में लिखो।
• नाम वैसे ही लिखो जैसे कॉपी में है (जैसे G4, मोटी मिर्च, बिन्स, नारंगी)। जो शब्द पढ़ा न जाए उसके आगे (?) लगाओ।
• सिर्फ़ नीचे वाला JSON दो — कोई और बात, शीर्षक या समझाइश नहीं।

{"type":"sabji-copy","date":"YYYY-MM-DD",
 "kharid":[{"name":"खीरा","qty":30,"unit":"kg","rate":30,"amount":900,"shop":""}],
 "kharidTotalWritten":0,
 "sanstha":[{"to":"मारवाड़ रसोई","name":"खीरा","qty":5,"unit":"kg","amount":150}],
 "night":[{"name":"आलू","qty":30,"unit":"kg"}],
 "kharab":[{"name":"पपीता","qty":2.5,"unit":"kg"}],
 "sale":{"online":0,"cash":0,"udhar":[{"name":"अफसर मेस","amount":500,"items":""}],"totalWritten":0,"bachatWritten":0},
 "kharch":[{"what":"टैक्सी किराया","amount":250}],
 "unclear":["जो पढ़ा न गया या जोड़ न मिला — साफ़ लिखो"]}`;
SF.PROMPT_NIGHT=`तुम सब्ज़ी एक्सप्रेस (सब्ज़ी की गाड़ी) के स्टॉक मुंशी हो। फोटो में कर्मचारी की कॉपी का "अवेलेबल सब्ज़ी" (रात को गाड़ी में बचा माल) वाला पन्ना है, और साथ में "बेकार/खराब" वाला हिस्सा भी हो सकता है।
नियम:
• हर सब्ज़ी जैसी लिखी है वैसे ही, उसकी मात्रा के साथ — अपनी तरफ़ से कुछ मत जोड़ो।
• ग्राम को किलो में: 500 gm = 0.5, 300 gm = 0.3, 700 gm = 0.7; "1½" = 1.5। नग/पीस/Pac/Nos = unit "pc"। जहाँ सिर्फ़ गिनती है (नारियल, कीवी, मक्का) वहाँ "pc"।
• "बेकार/खराब" वाली लाइनें "kharab" में, बाकी "night" में।
• जो पढ़ा न जाए उसके आगे (?) और "unclear" में लिखो।
• तारीख = ____ (YYYY-MM-DD) — पन्ने की तारीख का महीना गलत हो सकता है, मेरी बताई तारीख लिखो।
• सिर्फ़ यह JSON दो, और कुछ नहीं:
{"type":"sabji-night","date":"YYYY-MM-DD","night":[{"name":"आलू","qty":30,"unit":"kg"}],"kharab":[{"name":"पपीता","qty":2.5,"unit":"kg"}],"unclear":[]}`;
const NAL={"g4":"harimirch","जी4":"harimirch","मिर्ची":"harimirch","मिर्च":"harimirch","हरीमिर्च":"harimirch","मोटीमिर्च":"motimirch","बड़ीमिर्च":"motimirch","बडीमिर्च":"motimirch","शिमला":"shimla","शिमलामिर्च":"shimla","नारंगी":"malta","संतरा":"malta","ऑरेंज":"malta","बिन्स":"beans","बीन्स":"beans","निम्बू":"nimbu","नींबू":"nimbu","पोदीना":"podina","पुदीना":"podina","कोदीना":"podina","मक्का":"makka","स्वीटकॉर्न":"makka","तुरई":"toroi","तोरी":"toroi","तोरई":"toroi","गोभी":"phoolgobhi","फुलगोभी":"phoolgobhi","पतागोभी":"pattagobhi","पत्तागोबी":"pattagobhi","अमरुद":"amrood","अमरूद":"amrood","तरबुज":"tarbooj","तरबूज":"tarbooj","कदु":"kaddu","कद्दू":"kaddu","कड्डू":"kaddu","कीवि":"kiwi","किवी":"kiwi","पपिता":"papita","अनानास":"ananas","पाइनेपल":"ananas","सहजन":"sahjan","सेब":"seb","केला":"kela","धनिया":"dhaniya","मटर":"matar","आलू":"aloo","लालआलू":"lalaloo","प्याज":"pyaj","प्याज़":"pyaj","चुकंदर":"chukandar","चकुन्दर":"chukandar","खीरा":"kheera"};
const nrm2=s=>String(s||"").toLowerCase().replace(/\(\?\)|\?/g,"").replace(/[\s.\-_()]/g,"").replace(/ं/g,"ं");
SF.matchItem=function(name){const n=nrm2(name);if(!n)return null;if(NAL[n]&&item(NAL[n]))return item(NAL[n]);
  const L=S.items.filter(i=>!i.virtual);return L.find(i=>nrm2(i.name)===n)||L.find(i=>nrm2(String(i.name).replace(/\(.*\)/,""))===n)||L.find(i=>(window.SN&&nrm2(SN.en(i))===n))||L.find(i=>nrm2(i.name).includes(n)||n.includes(nrm2(String(i.name).replace(/\(.*\)/,""))))||L.find(i=>String(i.alias||"").toLowerCase().split(/\s+/).includes(String(name).toLowerCase()))||null};
SF.parseCopy=function(txt){const s=String(txt||"");const i=s.indexOf("{"),j=s.lastIndexOf("}");if(i<0||j<i)throw new Error("JSON नहीं मिला");
  const o=JSON.parse(s.slice(i,j+1).replace(/[“”]/g,'"'));if(!o||(o.type!=="sabji-copy"&&o.type!=="sabji-night"))throw new Error("type sabji-copy या sabji-night नहीं");return o};
SF.copyDoc=null;
SF.loadCopy=function(d){SF.copyDoc=null;if(!S.isOwner||S.demo||!S.db)return;S.db.doc("days/"+d+"/meta/copy").get().then(x=>{SF.copyDoc=x.exists?x.data():null;if(S.tab==="day")renderDay()}).catch(()=>{})};
SF.copyCardHTML=function(){
  if(!S.isOwner)return "";const C=SF.copyDoc&&SF.copyDoc.day,N=SF.copyDoc&&SF.copyDoc.night;
  const yd=dayAdd(today(),-1),d=S.billsDate;
  return `<div class="card2 cpy"><h3>🤖 कर्मचारी की कॉपी → AI → ऐप</h3>
  <div class="cpd"><span>📅 पन्ना किस दिन का है?</span><div class="rt-chips">${[[today(),"आज"],[yd,"कल"]].map(([v,t])=>`<button class="chip" data-cpday="${v}" aria-pressed="${d===v}">${t} · ${fdate(v).slice(0,5)}</button>`).join("")}<input class="inp" type="date" id="cpyDate" value="${d}" aria-label="पन्ने की तारीख"></div>
  <b class="cpd-now">अभी चुनी तारीख: ${fdate(d)}</b></div>
  <p class="note" style="margin:6px 0">① ऊपर पन्ने की तारीख चुनें ② प्रॉम्प्ट कॉपी करें — उसमें यही तारीख अपने-आप लिखी होगी ③ AI (Claude / ChatGPT / Gemini) में पन्नों की फोटो + प्रॉम्प्ट ④ AI का JSON यहाँ चिपकाएँ — यह इसी तारीख में सेव होगा, पन्ने पर लिखी गलत तारीख से फर्क नहीं पड़ेगा। यह सिर्फ़ आपको दिखता है।</p>
  <div class="row2" style="margin:0"><button class="big ghost" data-cpp="day">📋 पूरे दिन का प्रॉम्प्ट</button><button class="big ghost" data-cpp="night">📋 सिर्फ़ रात का स्टॉक</button></div>
  <textarea class="inp" id="cpyIn" rows="3" placeholder="AI का जवाब (JSON) यहाँ चिपकाएँ" style="margin-top:8px;width:100%"></textarea>
  <button class="big" data-cpsave style="margin-top:6px">✓ पढ़ें और सेव करें</button>
  ${C||N?SF.copyCompareHTML(C,N):""}</div>`;
};
function sumA(L,f){return r2((L||[]).reduce((a,x)=>a+num(f(x)),0))}
SF.copyCompareHTML=function(C,N){
  const bills=S.dayBills.filter(b=>!b.cancelled),sale=bills.filter(b=>b.mode!=="inst");
  const app={upi:sumA(sale,b=>b.pay&&b.pay.upi),cash:sumA(sale,b=>b.pay&&b.pay.cash),ud:sumA(sale,b=>b.pay&&b.pay.udhar),tot:sumA(sale,b=>b.total),inst:sumA(bills.filter(b=>b.mode==="inst"),b=>b.total)};
  const row=(t,a,b)=>{const d=r2(num(a)-num(b));return `<tr><td>${t}</td><td class="r">${rs(a)}</td><td class="r">${rs(b)}</td><td class="r ${Math.abs(d)>5?"bad":""}">${d>0?"+":""}${rs(d)}</td></tr>`};
  let h="";
  if(C){const cs=C.sale||{},cud=sumA(cs.udhar,x=>x.amount),ctot=r2(num(cs.online)+num(cs.cash)+cud);
    h+=`<h4>🧾 बिक्री — कॉपी बनाम ऐप</h4><table class="cpt"><tr><th></th><th class="r">कॉपी</th><th class="r">ऐप</th><th class="r">फर्क</th></tr>${row("ऑनलाइन / UPI",cs.online,app.upi)}${row("नकद",cs.cash,app.cash)}${row("उधार",cud,app.ud)}${row("<b>कुल</b>",ctot,app.tot)}</table>
    ${Math.abs(ctot-app.tot)>5?`<p class="ud-w">⚠ कॉपी में ${rs(ctot)} की बिक्री, ऐप में ${rs(app.tot)} के बिल — ${rs(Math.abs(r2(ctot-app.tot)))} ${ctot>app.tot?"की बिक्री बिना बिल के":"का फर्क"}</p>`:""}
    ${(()=>{const A={};(S.ledger||[]).filter(l=>l.date===S.billsDate&&l.type==="udhar").forEach(l=>A[l.partyName]=(A[l.partyName]||0)+num(l.amt));const K=new Set([...(cs.udhar||[]).map(x=>x.name),...Object.keys(A)]);
      return K.size?`<p class="note" style="margin:4px 0 0">📒 उधार: ${[...K].map(k=>{const c=num(((cs.udhar||[]).find(x=>x.name===k)||{}).amount),a=num(A[k]);return `${esc(k)} कॉपी ${rs(c)} / ऐप ${rs(a)}${Math.abs(c-a)>1?" ⚠":""}`}).join(" · ")}</p>`:""})()}`;
    const PA={};livePurch().forEach(p=>(p.lines||[]).forEach(l=>{const k=l.id||l.name;PA[k]=(PA[k]||0)+num(l.billAmt||l.amt)}));const used=new Set();
    const pr=(C.kharid||[]).map(x=>{const it=SF.matchItem(x.name);const k=it?it.id:x.name;used.add(k);const a=r2(PA[k]||0),calc=num(x.qty)*num(x.rate);return {n:x.name,it,c:num(x.amount),a,calc,q:x.qty,u:x.unit,r:x.rate}});
    Object.entries(PA).forEach(([k,a])=>{if(!used.has(k)){const it=item(k);pr.push({n:it?it.name:k,it,c:0,a:r2(a),calc:0})}});
    const pc=sumA(C.kharid,x=>x.amount),pa=sumA(livePurch(),p=>p.total);
    h+=`<h4>🛒 खरीद — कॉपी बनाम ऐप</h4><table class="cpt"><tr><th>सामान</th><th class="r">कॉपी</th><th class="r">ऐप</th><th class="r">फर्क</th></tr>${pr.map(x=>{const d=r2(x.c-x.a);const bad=Math.abs(d)>5||(x.calc>0&&Math.abs(x.calc-x.c)>5);return `<tr class="${bad?"bad":""}"><td>${esc(x.n)}${x.it?"":" <small>(ऐप में नहीं मिला)</small>"}${x.calc>0&&Math.abs(x.calc-x.c)>5?` <small>⚠ ${x.q}×${x.r}=${rs(x.calc)}</small>`:""}</td><td class="r">${rs(x.c)}</td><td class="r">${rs(x.a)}</td><td class="r">${d>0?"+":""}${rs(d)}</td></tr>`}).join("")}${row("<b>कुल</b>",pc,pa)}</table>
    ${num(C.kharidTotalWritten)&&Math.abs(num(C.kharidTotalWritten)-pc)>5?`<p class="ud-w">⚠ कॉपी में कुल ${rs(C.kharidTotalWritten)} लिखा, लाइनों का जोड़ ${rs(pc)}</p>`:""}`;
    const sc=sumA(C.sanstha,x=>x.amount);if(sc||app.inst)h+=`<h4>🏢 संस्था — कॉपी ${rs(sc)} · ऐप ${rs(app.inst)}</h4>${sc&&!app.inst?`<p class="ud-w">⚠ संस्था का माल ऐप में चालान बनाए बिना गया</p>`:""}<p class="note" style="margin:0">${(C.sanstha||[]).map(x=>esc((x.to?x.to+": ":"")+x.name+" "+x.qty+(x.unit==="pc"?" नग":" kg")+" ₹"+num(x.amount))).join(" · ")}</p>`;
    const kc=sumA(C.kharch,x=>x.amount);if(kc)h+=`<p class="note">💸 खर्च (कॉपी): ${(C.kharch||[]).map(x=>esc(x.what)+" ₹"+num(x.amount)).join(" · ")} · ऐप में ${rs(sumA(S.kharch,k=>k.amt))}</p>`;
    if((C.unclear||[]).length)h+=`<p class="ud-w">❓ AI को साफ़ नहीं: ${(C.unclear||[]).map(esc).join(" · ")}</p>`;
  }
  const NN=(N&&N.night)||(C&&C.night)||[],KK=(N&&N.kharab)||(C&&C.kharab)||[];
  if(NN.length){const I=S.stock.items||{};const M=NN.map(x=>({x,it:SF.matchItem(x.name)}));const un=M.filter(m=>!m.it);const appFilled=!!(S.stock&&S.stock.nightTs);
    h+=`<h4>🌙 रात का बचा माल — कॉपी${appFilled?" बनाम ऐप":""}</h4><div class="mbuy-l">${M.map(({x,it})=>{const a=it&&I[it.id]&&I[it.id].close!==undefined?num(I[it.id].close):null;return `<span>${esc(x.name)} <b>${x.qty}${x.unit==="pc"?" नग":" kg"}</b>${appFilled&&it?(a==null?" · ऐप: —":Math.abs(a-num(x.qty))>0.15?` · ऐप ${a} ⚠`:" ✓"):""}${it?"":" (?)"}</span>`}).join("")}</div>
    ${KK.length?`<p class="note" style="margin:4px 0 0">🗑️ खराब (कॉपी): ${KK.map(x=>esc(x.name)+" "+x.qty+(x.unit==="pc"?" नग":" kg")).join(" · ")}</p>`:""}
    ${un.length?`<p class="ud-w">ऐप में नाम नहीं मिला: ${un.map(m=>esc(m.x.name)).join(", ")}</p>`:""}
    <button class="big" data-cpnight style="margin-top:6px">🌙 कॉपी वाला रात का स्टॉक${KK.length?" + खराबी":""} ऐप में चढ़ाएँ${appFilled?" (जो ऐप में नहीं भरा, सिर्फ़ वही)":""}</button>`}
  return h;
};
SF.copySave=async function(){
  const t=($("#cpyIn")||{}).value||"";let o;try{o=SF.parseCopy(t)}catch(e){toast("❌ "+e.message+" — AI का पूरा जवाब चिपकाएँ");return}
  const aiDate=o.date;o.date=S.billsDate;/* तारीख हमेशा ऐप में चुनी हुई — पन्ने/AI की तारीख नहीं */
  if(aiDate&&aiDate!==S.billsDate)toast("ℹ️ AI ने तारीख "+aiDate+" लिखी थी — "+fdate(S.billsDate)+" में सेव कर रहे हैं");
  const doc={...(SF.copyDoc||{}),ts:Date.now(),by:biller()};if(o.type==="sabji-night")doc.night=o;else doc.day=o;
  try{await S.db.doc("days/"+S.billsDate+"/meta/copy").set(doc);SF.copyDoc=doc;toast("✓ कॉपी का हिसाब सेव — नीचे मिलान देखें");renderDay()}catch(e){toast("सेव नहीं हुआ: "+(e.code||""))}
};
SF.copyApplyNight=async function(){
  const C=SF.copyDoc||{};const NN=(C.night&&C.night.night)||(C.day&&C.day.night)||[],KK=(C.night&&C.night.kharab)||(C.day&&C.day.kharab)||[];
  const items=S.stock.items||(S.stock.items={});const now=Date.now(),by="कॉपी से (AI) · "+biller();let n=0,w=0;
  NN.forEach(x=>{const it=SF.matchItem(x.name);if(!it)return;const o=items[it.id]||(items[it.id]={});if(o.close!==undefined&&o.close!=="")return;o.close=num(x.qty);o.closeBy=by;o.closeTs=now;o.src="copy";n++});
  KK.forEach(x=>{const it=SF.matchItem(x.name);if(!it)return;const o=items[it.id]||(items[it.id]={});if(num(o.waste)>0)return;o.waste=num(x.qty);o.wasteSrc="copy";w++;
    (S.stock.wlog||(S.stock.wlog=[])).push({id:it.id,name:it.name,unit:it.unit,qty:num(x.qty),reason:"कॉपी में खराब लिखा",ts:now,by:S.uid||"",byName:by})});
  if(!S.stock.nightTs){S.stock.nightBy=by;S.stock.nightTs=now}
  await saveStock();renderDay();toast("🌙 "+n+" सब्ज़ी रात के स्टॉक में"+(w?" · "+w+" खराबी":"")+" चढ़ीं");
};
SF.setDayDate=function(d){if(!d||d===S.billsDate)return;S.billsDate=d;S.repDate=d;try{subBills()}catch(x){}setTimeout(()=>{try{renderDay()}catch(x){}},300)};
document.addEventListener("change",e=>{if(e.target.id==="cpyDate"&&e.target.value)SF.setDayDate(e.target.value)});
document.addEventListener("click",async e=>{
  const cd=e.target.closest("[data-cpday]");if(cd){SF.setDayDate(cd.dataset.cpday);return}
  const p=e.target.closest("[data-cpp]");if(p){const t=(p.dataset.cpp==="day"?SF.PROMPT_DAY:SF.PROMPT_NIGHT).replace("तारीख = ____ (YYYY-MM-DD)","तारीख = "+S.billsDate);try{await navigator.clipboard.writeText(t);toast("📋 प्रॉम्प्ट कॉपी हुआ — AI में फोटो के साथ चिपकाएँ")}catch(x){const ta=$("#cpyIn");if(ta){ta.value=t;ta.select()}toast("प्रॉम्प्ट डिब्बे में है — कॉपी कर लें")}return}
  if(e.target.closest("[data-cpsave]")){SF.copySave();return}
  if(e.target.closest("[data-cpnight]")){SF.copyApplyNight();return}
});
SF.copyAuditText=function(){const C=SF.copyDoc;if(!C)return "";const D=C.day||{},N=C.night||{};const cs=D.sale||{};
  return `\n## 12. कर्मचारी की कॉपी (AI से पढ़ी — मिलान के लिए)\n- बिक्री (कॉपी): ऑनलाइन ₹${num(cs.online)} · नकद ₹${num(cs.cash)} · उधार ${(cs.udhar||[]).map(x=>x.name+" ₹"+num(x.amount)).join(", ")||"—"} · लिखा कुल ₹${num(cs.totalWritten)}\n- खरीद (कॉपी): ${(D.kharid||[]).map(x=>x.name+" "+x.qty+"×"+x.rate+"="+x.amount).join("; ")||"—"} · लिखा कुल ₹${num(D.kharidTotalWritten)}\n- संस्था (कॉपी): ${(D.sanstha||[]).map(x=>(x.to||"")+" "+x.name+" ₹"+x.amount).join("; ")||"—"}\n- रात का बचा (कॉपी): ${((N.night)||D.night||[]).map(x=>x.name+" "+x.qty+(x.unit==="pc"?"नग":"kg")).join(", ")||"—"}\n- खराब (कॉपी): ${((N.kharab)||D.kharab||[]).map(x=>x.name+" "+x.qty).join(", ")||"—"}\n- खर्च (कॉपी): ${(D.kharch||[]).map(x=>x.what+" ₹"+x.amount).join(", ")||"—"}\n- AI को साफ़ नहीं: ${(D.unclear||[]).concat(N.unclear||[]).join("; ")||"—"}\n`};
/* =============== 📱 Google Pay मिलान (सिर्फ़ मालिक) — GPay Business की CSV फ़ाइल → हर पेमेंट किस बिल का =============== */
/* 1) नोट में बिल नंबर (बिल वाला QR) 2) वही रकम, बिल से 15 मिनट पहले से 25 मिनट बाद तक 3) ₹1 से कम का फर्क = "लगभग" */
SF.gp=null;
SF.loadGpay=function(d){SF.gp=null;if(!S.isOwner||S.demo||!S.db)return;S.db.doc("ownerCfg/gpay_"+d).get().then(x=>{SF.gp=x.exists?x.data():null;if(S.billsDate===d&&(S.tab==="day"||S.tab==="bills"))renderPane()}).catch(()=>{})};
function csvRows(t){const R=[];let row=[],f="",q=false;t=String(t||"").replace(/^﻿/,"");
  for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;else if(c===","){row.push(f);f=""}else if(c==="\n"||c==="\r"){if(c==="\r"&&t[i+1]==="\n")i++;row.push(f);f="";if(row.some(x=>x.trim()))R.push(row);row=[]}else f+=c}
  row.push(f);if(row.some(x=>x.trim()))R.push(row);return R}
const noKey=n=>String(n||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
SF.parseGpay=function(text){
  const R=csvRows(text);if(!R.length)return [];const H=R[0].map(h=>h.trim().toLowerCase());
  const ix=k=>H.findIndex(h=>h.includes(k));const iN=ix("payer"),iT=ix("creation"),iX=ix("transaction id"),iA=H.findIndex(h=>h==="amount"),iS=ix("status"),iO=ix("notes"),iY=H.findIndex(h=>h==="type"),iV=ix("paid via");
  if(iT<0||iA<0)return [];
  return R.slice(1).map(r=>{const tm=(r[iT]||"").trim(),note=(r[iO]||"").trim(),m=noKey(note).match(/BILL(?:NO)?(SE[A-Z0-9]{6})/);/* 28-11: नोट अब "Sabji Express Bill SE-…" (No नहीं) — पहले यह पकड़ में ही नहीं आता था */
    return {name:(r[iN]||"").trim(),ts:new Date(tm.replace(" ","T")+"+05:30").getTime(),date:tm.slice(0,10),txn:(r[iX]||"").trim(),amt:num(r[iA]),ok:iS<0||/success/i.test(r[iS]||""),note,via:((iV>-1?r[iV]:"")+" "+(iY>-1?r[iY]:"")).trim(),bill:m?m[1]:""}})
    .filter(p=>p.ok&&p.amt>0&&p.ts>0);
};
/* मिलान — बिल हर बार ताज़ा (नए/बदले बिल भी गिने जाते हैं) */
SF.gpMatch=function(pays,bills){
  const B=(bills||[]).filter(b=>!b.cancelled&&b.mode!=="inst"&&num(b.pay&&b.pay.upi)>0);const used=new Set(),out=pays.map(p=>({p,b:null,how:""}));
  const byK={};B.forEach(b=>byK[noKey(b.no)]=b);
  out.forEach(o=>{const b=o.p.bill&&byK[o.p.bill];if(b&&!used.has(b.no)){used.add(b.no);o.b=b;o.how=Math.abs(num(b.pay.upi)-o.p.amt)<0.01?"नोट":"नोट (रकम अलग)"}});
  const pass=(tol,how)=>out.forEach(o=>{if(o.b)return;const c=B.filter(b=>!used.has(b.no)&&Math.abs(num(b.pay.upi)-o.p.amt)<tol&&o.p.ts-b.ts>=-15*60000&&o.p.ts-b.ts<=25*60000).sort((x,y)=>Math.abs(o.p.ts-x.ts)-Math.abs(o.p.ts-y.ts));
    if(c.length){used.add(c[0].no);o.b=c[0];o.how=how}});
  pass(0.01,"रकम+समय");pass(1.01,"लगभग");
  return {rows:out,free:out.filter(o=>!o.b),miss:B.filter(b=>!used.has(b.no)),upiApp:r2(B.reduce((a,b)=>a+num(b.pay.upi),0)),gp:r2(pays.reduce((a,p)=>a+p.amt,0))};
};
/* 28-11: उधार का "UPI से जमा" भी मिलान में — पहले सिर्फ़ बिल गिने जाते थे, झूठा UPI-जमा कभी पकड़ में नहीं आता */
SF.jamaUpi=d=>(S.ledger||[]).filter(l=>l.type==="jama"&&l.mode==="upi"&&l.date===d).map(l=>({no:"जमा·"+(l.partyName||"").slice(0,14),jama:1,ts:l.ts,byName:l.byName||"",mode:"jama",pay:{upi:num(l.amt)},cancelled:false}));
SF.gpNow=function(){if(!SF.gp||!(SF.gp.pays||[]).length)return null;return SF.gpMatch(SF.gp.pays,(S.dayBills||[]).concat(SF.jamaUpi(S.billsDate)))};
const gpNear=o=>o.how==="लगभग"||o.how==="नोट (रकम अलग)";
SF.gpTag=function(b){if(!S.isOwner)return "";const M=SF.gpNow();if(!M)return "";const o=M.rows.find(x=>x.b&&x.b.no===b.no);
  if(o)return `<small class="gp-tag">📱 ${esc(o.p.name)}${gpNear(o)?" · ₹"+o.p.amt:""}</small>`;
  const last=M.rows.reduce((a,x)=>Math.max(a,x.p.ts),0);
  return num(b.pay&&b.pay.upi)>0&&!b.cancelled&&b.mode!=="inst"&&b.ts<=last?`<small class="gp-tag bad">🚨 UPI नहीं आया</small>`:""};
SF.gpayCardHTML=function(){
  if(!S.isOwner)return "";const M=SF.gpNow(),d=S.billsDate;
  const head=`<div class="card2 gpc"><h3>📱 Google Pay मिलान <small class="note">· सिर्फ़ आपको</small></h3>
  <p class="note" style="margin:0 0 6px">Google Pay Business → Transactions → डाउनलोड (CSV) → यहाँ फ़ाइल चुनें। हर पेमेंट अपने बिल से मिलेगा, बिल पर भरने वाले का नाम जुड़ेगा।</p>
  <label class="big ghost gp-file">📂 Google Pay फ़ाइल चुनें<input type="file" id="gpFile" accept=".csv,text/csv,text/plain" hidden></label>`;
  if(!M)return head+`<p class="note" style="margin:6px 0 0">${fdate(d)} की कोई फ़ाइल अभी नहीं डाली।</p></div>`;
  const ok=M.rows.filter(o=>o.b),near=ok.filter(gpNear),fr=r2(M.free.reduce((a,o)=>a+o.p.amt,0)),ms=r2(M.miss.reduce((a,b)=>a+num(b.pay.upi),0));
  const last=M.rows.reduce((a,o)=>Math.max(a,o.p.ts),0),df=r2(M.gp-M.upiApp);
  return head+`<div class="gp-sum"><div><span>Google Pay में आया</span><b>${rs(M.gp)}</b><small>${M.rows.length} पेमेंट · ${ftime(last)} तक</small></div><div><span>बिलों में UPI</span><b>${rs(M.upiApp)}</b><small>फर्क ${df>=0?"+":"−"}${rs(Math.abs(df))}</small></div><div><span>✅ बिल से मिले</span><b>${ok.length}</b><small>${near.length?near.length+" लगभग":"सब पक्के"}</small></div></div>
  ${M.free.length?`<div class="gp-l bad"><b>⚠ पैसा आया, पर बिल नहीं मिला — ${M.free.length} · ${rs(fr)}</b>${M.free.map(o=>`<span>${ftime(o.p.ts)} · ${esc(o.p.name)} · <b>${rs(o.p.amt)}</b>${o.p.bill?" · नोट में बिल "+esc(o.p.bill):""}</span>`).join("")}<small>पूछें: किस चीज़ का पैसा है? (पुरानी उधारी, बिना बिल की बिक्री?)</small></div>`:""}
  ${M.miss.length?`<div class="gp-l bad"><b>🚨 बिल में UPI लिखा, पर पैसा नहीं आया — ${M.miss.length} · ${rs(ms)}</b>${M.miss.map(b=>`<span>${ftime(b.ts)} · ${esc(b.no)} · ${esc(b.byName||"")} · <b>${rs(b.pay.upi)}</b>${b.ts>last?" · (फ़ाइल के बाद का बिल)":""}</span>`).join("")}<small>या तो नकद लिया गया, या पैसा आया ही नहीं — कर्मचारी से पूछें।</small></div>`:""}
  ${near.length?`<div class="gp-l"><b>≈ लगभग मिले (रकम में थोड़ा फर्क)</b>${near.map(o=>`<span>${esc(o.b.no)} बिल ${rs(o.b.pay.upi)} · आया ${rs(o.p.amt)} · ${esc(o.p.name)}</span>`).join("")}</div>`:""}
  ${!M.free.length&&!M.miss.length?`<p class="ok" style="margin:6px 0 0">✅ हर UPI बिल का पैसा आया, हर पेमेंट का बिल मिला</p>`:""}</div>`;
};
SF.gpAuditText=function(){const M=SF.gpNow();if(!M)return "Google Pay फ़ाइल नहीं डाली गई।";
  const ok=M.rows.filter(o=>o.b);
  return `- Google Pay में आया: ₹${M.gp} (${M.rows.length} पेमेंट) · ऐप के बिलों में UPI: ₹${M.upiApp} · फर्क ₹${r2(M.gp-M.upiApp)}
- बिल से मिले: ${ok.length} (${ok.filter(o=>o.how==="नोट").length} बिल नंबर से, ${ok.filter(o=>o.how==="रकम+समय").length} रकम+समय से, ${ok.filter(gpNear).length} लगभग)
- पैसा आया पर बिल नहीं: ${M.free.length?M.free.map(o=>ftime(o.p.ts)+" "+o.p.name+" ₹"+o.p.amt).join("; "):"कोई नहीं"}
- बिल में UPI पर पैसा नहीं आया: ${M.miss.length?M.miss.map(b=>b.no+" "+ftime(b.ts)+" "+(b.byName||"")+" ₹"+num(b.pay.upi)).join("; "):"कोई नहीं"}
- लगभग: ${ok.filter(gpNear).map(o=>o.b.no+" बिल ₹"+num(o.b.pay.upi)+" आया ₹"+o.p.amt).join("; ")||"—"}`};
SF.importGpay=async function(text){
  if(!S.isOwner)return;const P=SF.parseGpay(text);if(!P.length){toast("इस फ़ाइल में Google Pay के पेमेंट नहीं मिले — सही CSV फ़ाइल चुनें");return}
  const by={};P.forEach(p=>(by[p.date]=by[p.date]||[]).push(p));const dates=Object.keys(by).sort();let named=0;
  for(const d of dates){
    let old=[];if(d===S.billsDate&&SF.gp)old=SF.gp.pays||[];else if(!S.demo&&S.db){try{const x=await S.db.doc("ownerCfg/gpay_"+d).get();old=(x.exists&&x.data().pays)||[]}catch(e){}}
    const seen=new Set(old.map(p=>p.txn));const pays=[...old,...by[d].filter(p=>!seen.has(p.txn))].sort((a,b)=>b.ts-a.ts);
    let bills=d===S.billsDate?S.dayBills:null;
    if(!bills&&!S.demo&&S.db){try{const q=await S.db.collection("days/"+d+"/bills").get();bills=q.docs.map(x=>x.data())}catch(e){bills=[]}}
    const M=SF.gpMatch(pays,(bills||[]).concat(SF.jamaUpi(d)));
    const doc={date:d,pays,ts:Date.now(),by:S.uid||"",n:pays.length};
    if(!S.demo&&S.db){try{await S.db.doc("ownerCfg/gpay_"+d).set(doc)}catch(e){toast("सेव नहीं हुआ: "+(e.code||""));return}}
    for(const o of M.rows){if(!o.b||o.b.jama||(o.b.upiPayer&&o.b.upiPayer.txn===o.p.txn))continue;const up={name:o.p.name,txn:o.p.txn,amt:o.p.amt,ts:o.p.ts,how:o.how};o.b.upiPayer=up;named++;
      if(!S.demo&&S.db)try{await S.db.doc("days/"+d+"/bills/"+o.b.no).update({upiPayer:up})}catch(e){}}
    if(d===S.billsDate)SF.gp=doc;
  }
  const d=dates[dates.length-1];
  if(d!==S.billsDate&&SF.setDayDate)SF.setDayDate(d);else renderPane();
  const M=SF.gpNow();
  toast("📱 "+P.length+" पेमेंट पढ़े · "+named+" बिलों पर नाम जुड़ा"+(M&&(M.free.length||M.miss.length)?" · ⚠ "+(M.free.length+M.miss.length)+" बेमेल":""));
};
document.addEventListener("change",e=>{if(e.target.id!=="gpFile")return;const f=e.target.files&&e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>SF.importGpay(String(r.result||""));r.readAsText(f);e.target.value=""});
/* 💵 रात की गल्ला गिनती — मालिक को अपने-आप नतीजा (कर्मचारी को "होना चाहिए" कभी नहीं दिखता) */
SF.watchClose=function(d){if(SF._unC)try{SF._unC()}catch(e){}SF._ct=undefined;if(!S.isOwner||S.demo||!S.db||d!==today())return;
  SF._unC=S.db.doc("days/"+d+"/meta/close").onSnapshot(x=>{const v=x.exists?x.data():null;const k=v&&v.counted!=null&&v.counted!==""?String(v.counted)+"|"+(v.ts||""):"";
    if(SF._ct!==undefined&&k&&k!==SF._ct&&v.by!==S.uid)setTimeout(()=>{S.close=v;const c=cashCalc(d);const bad=c.diff!=null&&c.diff<-5;
      toast((bad?"🚨 ":"💵 ")+(v.byName||"कर्मचारी")+" ने ₹"+c.counted+" गिना · होना चाहिए ₹"+c.expected+" → "+(c.diff===0?"ठीक":(c.diff>0?"+₹"+c.diff+" ज़्यादा":"₹"+Math.abs(c.diff)+" कम")));/* 28-11: आवाज़ नहीं (पहले गड़बड़ पर बीप बजती थी) */},900);
    SF._ct=k},()=>{})};
SF.gallaTileHTML=function(){if(!S.isOwner)return "";const c=cashCalc(S.billsDate);
  return `<div><span>💵 गल्ला गिनती</span><b>${c.counted==null?"— अभी नहीं":rs(c.counted)}</b><small>होना चाहिए ${rs(c.expected)}${c.diff!=null?" · "+(c.diff===0?"✅ ठीक":c.diff>0?"+"+rs(c.diff):"🚨 "+rs(Math.abs(c.diff))+" कम"):""}${S.close&&S.close.byName&&c.counted!=null?" · "+esc(S.close.byName):""}${(()=>{const n=SF.glLog().filter(g=>!g.ok).length;return n?" · 🔔 "+n+" एंट्री देखनी है":""})()}</small></div>`};
/* 💵 गल्ले का आना-जाना (13-11, नक्शा चरण 2 — docs/GALLA-PROMPT-2026-11-13.md): days/<d>/meta/galla {log:[…]} — एंट्री मिटती नहीं;
   कर्मचारी को सिर्फ़ अपनी एंट्री, "होना चाहिए"/फर्क कभी नहीं */
SF.GL={out:["विक्रम जी को दिए","अपने/घर के लिए लिया","MH कैंटीन को दिए","दूसरा काम"],in:["विक्रम जी ने दिए","MH कैंटीन से लिए","किसी से उधार लिए","दूसरा"]};
SF.glF={kind:"out",why:""};
SF.glLog=()=>((S.gl&&S.gl.log)||[]).filter(g=>g&&!g.void).slice().sort((a,b)=>a.ts-b.ts);
SF.glSum=()=>{let i=0,o=0;SF.glLog().forEach(g=>{if(g.kind==="in")i+=num(g.amt);else o+=num(g.amt)});return {in:r2(i),out:r2(o)}};
SF.glNeedNote=w=>/दूसरा|उधार/.test(w||"");
SF.glCardHTML=function(){const F=SF.glF,own=S.isOwner,L=SF.glLog().filter(g=>own||g.by===(S.uid||"")),sm=SF.glSum();
  return `<div class="card2" data-ds="paisa"><h3>💵 गल्ले से पैसा निकला / बाहर से आया</h3>
  <p class="note" style="margin:0 0 6px">मंडी खरीद और खर्चा यहाँ नहीं — वे अपनी जगह चढ़ाएँ। यहाँ सिर्फ़: गल्ले से किसी को पैसा दिया, या बाहर से गल्ले में पैसा आया।</p>
  <div class="seg"><button class="chip" data-glk="out" aria-pressed="${F.kind==="out"}">📤 गल्ले से निकाला</button><button class="chip" data-glk="in" aria-pressed="${F.kind==="in"}">📥 बाहर से आया</button></div>
  <div class="seg">${SF.GL[F.kind].map(w=>`<button class="chip" data-glw="${esc(w)}" aria-pressed="${F.why===w}">${esc(w)}</button>`).join("")}</div>
  <div class="row2" style="margin:0"><input class="inp" id="glAmt" inputmode="decimal" placeholder="₹ रकम" aria-label="रकम"><input class="inp" id="glNote" placeholder="${SF.glNeedNote(F.why)?"किससे / किस लिए (ज़रूरी)":"किस लिए (चाहें तो)"}" aria-label="किस लिए"></div>
  <button class="big" data-glsave>✓ एंट्री सेव करें</button>
  ${own&&(sm.in||sm.out)?`<p class="note" style="margin:6px 0 0">आज: 📥 आया <b>${rs(sm.in)}</b> · 📤 निकाला <b>${rs(sm.out)}</b></p>`:""}
  ${L.length?`<div style="margin-top:6px">${L.slice().reverse().map(g=>`<div class="stkmeta"><span>${g.kind==="in"?"📥":"📤"} ${esc(g.why)}${g.note?" · "+esc(g.note):""}<br><small class="note">${ftime(g.ts)} · ${esc(g.byName||"")}${g.ok?" · ✓ देख लिया":""}</small></span><b>${rs(g.amt)}${own&&!g.ok?` <button class="lnk" data-glok="${esc(g.id)}">✓ देख लिया</button>`:""}</b></div>`).join("")}</div>`:""}
  </div>`};
SF.glWrite=async function(log){const d=S.billsDate;if(S.demo){S.gl={log};return}await S.db.doc("days/"+d+"/meta/galla").set({log,ts:Date.now()},{merge:true});S.gl={...(S.gl||{}),log}};
/* 28-11: नई एंट्री arrayUnion से — पहले पूरी सूची दोबारा लिखी जाती थी, दो फोन एक साथ लिखें तो एक की एंट्री मिट जाती थी */
SF.glAdd=async function(g,date){const d=date||S.billsDate;if(S.demo||!S.db){if(d===S.billsDate)S.gl={...(S.gl||{}),log:((S.gl&&S.gl.log)||[]).concat([g])};return}
  await S.db.doc("days/"+d+"/meta/galla").set({log:firebase.firestore.FieldValue.arrayUnion(g),ts:Date.now()},{merge:true});
  if(d===S.billsDate)S.gl={...(S.gl||{}),log:((S.gl&&S.gl.log)||[]).filter(x=>x.id!==g.id).concat([g])}};
SF.glSave=async function(){const F=SF.glF,amt=r2(num(($("#glAmt")||{}).value)),note=String(($("#glNote")||{}).value||"").trim();
  if(!F.why){toast("पहले चुनें — पैसा किसको दिया / कहाँ से आया");return false}
  if(!(amt>0)){toast("रकम लिखें");return false}
  if(SF.glNeedNote(F.why)&&note.length<2){toast("लिखें — किससे / किस लिए");return false}
  const ts=Date.now(),g={id:"g"+ts.toString(36),ts,kind:F.kind,why:F.why,amt,note,by:S.uid||"",byName:biller(),...(S.isOwner?{ok:{ts}}:{})};
  try{await SF.glAdd(g,S.isOwner?S.billsDate:today());SF.glF={kind:F.kind,why:""};toast((g.kind==="in"?"📥 ":"📤 ")+rs(amt)+" की एंट्री सेव हुई");renderDay();return true}catch(e){toast("एंट्री सेव नहीं हुई: "+(e.code||""));return false}};
document.addEventListener("click",e=>{const t=e.target;if(!t.closest)return;
  const k=t.closest("[data-glk]");if(k){SF.glF={kind:k.dataset.glk,why:""};renderDay();return}
  const w=t.closest("[data-glw]");if(w){const a=($("#glAmt")||{}).value,n=($("#glNote")||{}).value;SF.glF.why=w.dataset.glw;renderDay();if($("#glAmt")){$("#glAmt").value=a||"";$("#glNote").value=n||""}return}
  if(t.closest("[data-glsave]")){SF.glSave();return}
  const o=t.closest("[data-glok]");if(o&&S.isOwner){const log=((S.gl&&S.gl.log)||[]).map(g=>g.id===o.dataset.glok?{...g,ok:{ts:Date.now()}}:g);SF.glWrite(log).then(()=>renderDay()).catch(()=>toast("सेव नहीं हुआ"));return}});
/* 🛒 कर्मचारी को छोटी याद: आज की मंडी खरीद ऐप में नहीं डली (पहली 15 मिनट बाद, फिर हर 45 मिनट; 9 से 10 बजे रात तक) */
SF.nobuy=null;
SF.loadNobuy=function(d){SF.nobuy=null;if(S.demo||!S.db)return;S.db.doc("days/"+d+"/meta/nobuy").get().then(x=>{SF.nobuy=x.exists?x.data():null}).catch(()=>{})};
SF.buyNag=function(force){
  if(S.isOwner||!S.db||!biller()||S.billsDate!==today())return false;
  const h=new Date().getHours();if(!force&&(h<9||h>=22))return false;
  if(livePurch().length||SF.nobuy)return false;
  if(document.querySelector("#sheet .scrim")||document.getElementById("buyNag"))return false;
  const k="se_nag_"+today();let last=0;try{last=+localStorage.getItem(k)||0}catch(e){}
  if(!force&&Date.now()-last<45*60000)return false;
  try{localStorage.setItem(k,String(Date.now()))}catch(e){}
  const el=document.createElement("div");el.id="buyNag";el.className="buynag";el.setAttribute("role","status");
  el.innerHTML=`<b>🛒 आज की मंडी खरीद अभी ऐप में नहीं डली</b><span>${esc(biller())} जी, जब भी फ्री हों — मंडी से खरीदी सब्ज़ी "खरीद" में डाल दें 🙏</span><div><button class="nag-go" data-nag="go">🛒 अभी डालें</button><button data-nag="later">⏰ बाद में</button><button data-nag="none">आज खरीद नहीं हुई</button></div>`;
  document.body.appendChild(el);return true;
};
document.addEventListener("click",e=>{const b=e.target.closest("[data-nag]");if(!b)return;const k=b.dataset.nag;const el=document.getElementById("buyNag");if(el)el.remove();
  if(k==="go"){const t=document.querySelector('[data-tab="kharid"]');if(t)t.click()}
  if(k==="none"){const d={by:S.uid||"",byName:biller(),ts:Date.now()};SF.nobuy=d;if(!S.demo&&S.db)S.db.doc("days/"+today()+"/meta/nobuy").set(d).catch(()=>{});toast("ठीक है — आज खरीद की याद नहीं आएगी")}});
setTimeout(()=>{try{SF.buyNag()}catch(e){}},15*60000);setInterval(()=>{try{SF.buyNag()}catch(e){}},5*60000);

/* 🗑️ 15-12 (विक्रम जी: "खराबी हर रात लिखी जाए — पीली याद, रोक नहीं, फ़ोटो के साथ"): साथी को शाम 7 से रात 11 तक हर 45 मिनट,
   जब तक आज की कोई खराबी न लिखी हो या "✓ कुछ खराब नहीं हुआ" न दबाया हो (meta/stock.noWaste)। मालिक के फ़ोन पर कभी नहीं। */
SF.wasteDone=function(){const st=S.stock||{};return !!(st.noWaste||(st.wlog||[]).some(w=>w&&w.qty>0))};
SF.wasteNag=function(force){
  if(S.isOwner||!S.db||!biller()||S.billsDate!==today()||SF.wasteDone())return false;
  const h=new Date().getHours();if(!force&&(h<19||h>=23))return false;
  if(document.querySelector("#sheet .scrim")||document.getElementById("wasteNag")||document.getElementById("buyNag"))return false;
  const k="se_wnag_"+today();let last=0;try{last=+localStorage.getItem(k)||0}catch(e){}
  if(!force&&Date.now()-last<45*60000)return false;
  try{localStorage.setItem(k,String(Date.now()))}catch(e){}
  const el=document.createElement("div");el.id="wasteNag";el.className="buynag";el.setAttribute("role","status");
  el.innerHTML=`<b>🗑️ आज की खराबी अभी नहीं लिखी</b><span>${esc(biller())} जी, जो सब्ज़ी-फल खराब हुआ (सड़ा, सूखा, दबा) उसे फ़ोटो के साथ लिख दें 🙏</span><div><button class="nag-go" data-wnag="go">🗑️ अभी लिखें</button><button data-wnag="later">⏰ बाद में</button><button data-wnag="none">✓ कुछ खराब नहीं हुआ</button></div>`;
  document.body.appendChild(el);return true;
};
SF.setNoWaste=function(){const d={by:S.uid||"",byName:biller(),ts:Date.now()};S.stock=S.stock||{};S.stock.noWaste=d;
  if(!S.demo&&S.db)S.db.doc("days/"+today()+"/meta/stock").set({noWaste:d},{merge:true}).catch(()=>{});toast("✓ लिख दिया — आज कुछ खराब नहीं हुआ")};
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-wnag]");if(!b)return;const k=b.dataset.wnag;const el=document.getElementById("wasteNag");if(el)el.remove();
  if(k==="go"){if(document.querySelector("#sheet .scrim")&&typeof closeSheet==="function")closeSheet();if(window.SR&&SR.wasteSheet)SR.wasteSheet()}
  if(k==="none"){SF.setNoWaste();const w=document.querySelector(".ns-wn");if(w)w.remove()}});
setInterval(()=>{try{SF.wasteNag()}catch(e){}},5*60000);

/* 🛒 खरीदा, पर बिक्री में नहीं (विक्रम जी 27-11): पिछले 20 दिन की खरीद में (क) जो सामान बंद है/भाव नहीं — जैसे सर्दी का बथुआ,
   (ख) जो नाम लिखकर खरीदा पर ऐप में सामान ही नहीं — मालिक एक टैप में भाव डालकर चालू करें / नया सामान बनाएँ। WhatsApp-चैट वाली पुरानी खरीद (src chat) नहीं गिनी। */
SF.buyGap=function(){if(!S.isOwner)return {off:[],nw:[]};const P=[...(S.purchHist||[]),...(S.purch||[])].filter(p=>p&&!p.cancelled&&p.src!=="chat");const seen=new Set(),off={},nw={};
  const norm=x=>String(x||"").toLowerCase().replace(/[\s().\-]+/g,"");const byName=n=>S.items.find(i=>norm(i.name)===norm(n)||String(i.alias||"").split(/[,\s]+/).some(a=>a&&norm(a)===norm(n)));
  P.forEach(p=>{if(seen.has(p.id))return;seen.add(p.id);(p.lines||[]).forEach(l=>{const it=l.id?item(l.id):byName(l.name);const nm=String(l.name||"").trim();
    if(it){if(it.virtual||it.track||(it.active!==false&&num(it.sale)>0))return;const o=off[it.id]||(off[it.id]={it,q:0,last:0,rate:0});o.q+=num(l.qty);if((p.ts||0)>=o.last){o.last=p.ts||0;o.rate=num(l.rate)}return}
    if(!nm||l.id)return;const k=norm(nm),o=nw[k]||(nw[k]={name:nm,unit:l.unit||"kg",q:0,last:0,rate:0});o.q+=num(l.qty);if((p.ts||0)>=o.last){o.last=p.ts||0;o.rate=num(l.rate)}})});
  return {off:Object.values(off).sort((a,b)=>b.last-a.last),nw:Object.values(nw).filter(o=>!(SF._bgDone||{})[o.name]).sort((a,b)=>b.last-a.last)}};
SF.buyGapHTML=function(){if(!S.isOwner)return "";const G=SF.buyGap();if(!G.off.length&&!G.nw.length)return "";
  const sug=r=>r>0?Math.ceil(r*1.35/5)*5:"";
  return `<div class="card2" style="border:2px solid #f59e0b"><h3>🛒 खरीदा, पर बिक्री में नहीं (${G.off.length+G.nw.length})</h3><p class="note" style="margin:0 0 6px">ये माल पिछले दिनों खरीदा गया, पर ऐप में बिक नहीं सकता (बंद है / भाव नहीं / सामान ही नहीं) — बिक्री भाव लिखकर चालू करें। सुझाया भाव = खरीद + 35%।</p>
  ${G.off.map(o=>`<div class="creq-row"><div><b>${esc(o.it.name)}</b><span class="note">${o.it.active===false?"बंद है":"भाव नहीं"} · खरीदा ${fq(o.q,o.it.unit)} · आख़िरी खरीद ₹${o.rate}/${UNITS[o.it.unit]||o.it.unit}</span></div>
    <div class="row3" style="margin:0"><input class="inp" data-bgr="${esc(o.it.id)}" inputmode="decimal" value="${num(o.it.sale)||sug(o.rate)}" aria-label="${esc(o.it.name)} का बिक्री भाव"><button class="big" data-bgon="${esc(o.it.id)}">▶ चालू</button><span></span></div></div>`).join("")}
  ${G.nw.map((o,i)=>`<div class="creq-row"><div><b>${esc(o.name)} <span class="pill blue">ऐप में नहीं</span></b><span class="note">खरीदा ${fq(o.q,o.unit)} · आख़िरी खरीद ₹${o.rate}/${UNITS[o.unit]||o.unit}</span></div>
    <div class="row3" style="margin:0"><input class="inp" data-bgnr="${i}" inputmode="decimal" value="${sug(o.rate)}" aria-label="${esc(o.name)} का बिक्री भाव"><button class="big" data-bgnew="${i}">➕ बनाएँ</button><button class="big ghost" data-bgskip="${i}">छोड़ें</button></div></div>`).join("")}</div>`};
document.addEventListener("click",async e=>{const t=e.target;if(!t.closest||!S.isOwner)return;
  const on=t.closest("[data-bgon]");if(on){const id=on.dataset.bgon,it=item(id),v=num((document.querySelector(`[data-bgr="${id}"]`)||{}).value);if(!(v>0)){toast("बिक्री भाव लिखें");return}
    const old=num(it&&it.sale);await saveItem(id,{active:true,sale:v});if(it){it.active=true;it.sale=v}logPrice(id,"sale",old,v);toast("▶ "+(it?it.name:id)+" चालू · ₹"+v);try{renderReport()}catch(x){}return}
  const nw=t.closest("[data-bgnew]"),sk=t.closest("[data-bgskip]");if(nw||sk){const G=SF.buyGap(),o=G.nw[+(nw||sk).dataset[nw?"bgnew":"bgskip"]];if(!o)return;
    if(sk){(SF._bgDone||(SF._bgDone={}))[o.name]=1;try{renderReport()}catch(x){}return}
    const v=num((document.querySelector(`[data-bgnr="${nw.dataset.bgnew}"]`)||{}).value);if(!(v>0)){toast("बिक्री भाव लिखें");return}
    const id="n"+uid(),doc={name:o.name,unit:o.unit,cat:"sabzi",emoji:"🥬",hue:110,sale:v,cost:o.rate,active:true,order:900,ts:Date.now(),addedByName:biller()};
    try{if(S.demo)S.items.push({id,...doc});else await S.db.collection("items").doc(id).set(doc);(SF._bgDone||(SF._bgDone={}))[o.name]=1;toast("➕ "+o.name+" बिक्री में जुड़ा · ₹"+v+" — फोटो सेटिंग में लगाएँ");try{renderReport()}catch(x){}}catch(x){toast("नहीं बना: "+(x.code||""))}}});

/* ⏱️ हर घंटे गल्ला गिनती (विक्रम जी 27-11-2026): दिन में कई बार गिनती — हर गिनती अलग लाइन में रहती है (पुरानी कभी नहीं मिटती),
   उस पल का "होना चाहिए" उसी समय पक्का; कर्मचारी को सिर्फ़ "गिनें" — होना चाहिए/फर्क कभी नहीं। मालिक तय करे: हर 1/2/3 घंटे या बंद (settings/main.gcEvery)。
   ⏳ भुगतान बाकी वाले बिल पहले सेटल — वरना उनका पैसा गल्ले में "ज़्यादा" दिखता है (या जेब में चला जाता है)। */
SF.gcEvery=()=>{const v=S.settings&&S.settings.gcEvery;return v===0||v==="0"?0:(num(v)||1)};
SF.gcHist=()=>{const c=S.close||{};const h=(c.hist||[]).slice();if(!h.length&&c.counted!=null&&c.counted!=="")h.push({ts:c.ts||0,counted:num(c.counted),expected:num(c.expected),diff:c.diff,byName:c.byName||""});return h.sort((a,b)=>a.ts-b.ts)};
SF.pendBills=()=>(S.dayBills||[]).filter(b=>b.settled===false&&!b.cancelled&&b.mode!=="inst"&&!SF.reqHidden(b.no));
SF.gcSave=async function(float,counted,ex){const d=S.billsDate,c=cashCalc(d),fl=float==null?c.float:float;
  const expected=r2(fl+c.cashSale+c.jamaCash+c.gIn-c.khCash-c.gOut),ts=Date.now();
  const hist=((S.close&&S.close.hist)||SF.gcHist()).slice();
  /* 02-12: नोट-वार गिनती (n) + उस पल का हिस्सा-हिसाब (c) — "💸 पैसे का रास्ता" इसी से (दो गिनतियों के बीच पैसा कहाँ गया) */
  const nt=SF._gcNotes||null;SF._gcNotes=null;
  const h=counted!=null?{ts,counted,expected,diff:r2(counted-expected),by:S.uid||"",byName:biller(),pend:SF.pendBills().length,
    c:{f:r2(fl),s:c.cashSale,j:c.jamaCash,k:c.khCash,i:c.gIn,o:c.gOut},...(nt?{n:nt}:{})}:null;
  /* 15-12 🟠10: 📱 लिखा UPI + 🔄 गल्ला सौंपना (se-milan.js) — उसी गिनती-पंक्ति में */
  if(h&&ex){if(ex.upi!=null&&isFinite(+ex.upi))h.upi=r2(ex.upi);if(ex.hand)h.hand={to:String(ex.hand.to||"").slice(0,40)}}if(h)hist.push(h);
  const doc={float:fl,counted,expected,diff:counted==null?null:r2(counted-expected),ts,by:S.uid||"",byName:biller(),hist};
  /* 28-11: पहले पूरा doc (hist समेत) दोबारा लिखा जाता था — फोन में पुरानी गिनतियाँ अभी लोड न हुई हों तो सर्वर की पिछली गिनतियाँ मिट जातीं। अब नई गिनती arrayUnion से जुड़ती है */
  if(!S.demo){const F=firebase.firestore.FieldValue,{hist:_h,...top}=doc;await S.db.doc("days/"+d+"/meta/close").set({...top,...(h?{hist:F.arrayUnion(h)}:{})},{merge:true})}S.close=doc;try{localStorage.setItem("se_gc_"+d,String(ts))}catch(e){}if(h&&window.GTK&&d===today()){try{GTK.markDone()}catch(e){}}return doc};
SF.gcPendHTML=function(){const P=SF.pendBills();if(!P.length)return "";
  return `<div class="ud-w" style="margin:4px 0 8px">⏳ ${P.length} बिल का भुगतान अभी बाकी है${S.isOwner?" ("+rs(P.reduce((a,b)=>a+num(b.total),0))+")":""} — पहले इन्हें सेटल करें, फिर गल्ला गिनें:
    <div class="seg" style="margin-top:4px">${P.slice(0,6).map(b=>`<button class="chip" data-sbopen="${esc(b.no)}">${esc(b.partyName||"ग्राहक")} · ${ftime(b.ts)}</button>`).join("")}</div></div>`};
SF.gcOwnerHTML=function(){if(!S.isOwner)return "";const H=SF.gcHist(),ev=SF.gcEvery();
  return `<div class="gc-own"><b>⏱️ आज की गिनतियाँ (${H.length})</b>${H.length?H.slice().reverse().map(h=>`<div class="stkmeta"><span>${ftime(h.ts)} · ${esc(h.byName||"")}${h.pend?` · <small class="note">⏳ ${h.pend} बिल बाकी थे</small>`:""}<br><small class="note">गिना ${rs(h.counted)} · होना चाहिए ${rs(h.expected)}</small></span><b>${diffPill(h.diff)}</b></div>`).join(""):'<p class="note" style="margin:2px 0">अभी कोई गिनती नहीं</p>'}
  <div class="seg" style="margin:6px 0 0"><span class="note" style="align-self:center">🚨 अचानक सायरन (${SF.gcWinTxt()}):</span>${[[1,"चालू"],[0,"बंद"]].map(([v,l])=>`<button class="chip" data-gcsir="${v}" aria-pressed="${SF.sirenOn()===!!v}">${l}</button>`).join("")}</div>
  ${SF.sirenOn()?`<div class="seg" style="margin:6px 0 0"><span class="note" style="align-self:center">सायरन कितनी बार:</span>${[1,2,3,5].map(v=>`<button class="chip" data-gcgap="${v}" aria-pressed="${SF.gcGap()===v}">${v===1?"हर घंटे":"हर "+v+" घंटे"}</button>`).join("")}</div><p class="note" style="margin:2px 0 0">अभी सायरन के घंटे: ${SF.gcWinEff().map(w=>window.GTK?GTK.hh(w[0]):w[0]).join(", ")}</p>`:""}${SF.sirenOn()?'<p class="note" style="margin:2px 0 0">हर तय घंटे में एक अनजान पल पर साथी के फोन पर सायरन — ऐप बंद हो तब भी (नया APK डला हो तो)। वह 20 मिनट तक (घंटे में 2 बार) टाल सकता है। आपके फोन पर कोई आवाज़ नहीं।</p>':`<div class="seg" style="margin:6px 0 0"><span class="note" style="align-self:center">साथी को याद:</span>${[[1,"हर घंटे"],[2,"हर 2 घंटे"],[3,"हर 3 घंटे"],[5,"हर 5 घंटे"],[0,"बंद"]].map(([v,l])=>`<button class="chip" data-gcev="${v}" aria-pressed="${ev===v}">${l}</button>`).join("")}</div>`}
  ${window.GTK?GTK.cardHTML(S.billsDate,true):""}${SF.rastaHTML()}</div>`};
/* 🚨 02-12 (विक्रम जी): सुबह 9–2, शाम 5–9 हर घंटे अचानक सायरन — settings/main.gcSiren (चालू/बंद), gcWin [[9,14],[17,21]] */
SF.sirenOn=()=>!(S.settings&&S.settings.gcSiren===false);
SF.gcWin=()=>{const w=S.settings&&S.settings.gcWin;return Array.isArray(w)&&w.length&&w.every(x=>Array.isArray(x)&&x.length===2)?w:[[9,14],[17,21]]};
/* 09-12 (विक्रम जी: "हर 2 घंटे की जगह हर 5 घंटे — सब्ज़ी बेचने में दिक्कत"): सायरन हर N घंटे (settings/main.gcGap, पहले से 5) — खिड़कियों के घंटों में से हर N-वाँ घंटा, 1-1 घंटे की खिड़की बनाकर GTK/फोन-सेवा को (नया APK नहीं चाहिए) */
SF.gcGap=()=>{const v=num(S.settings&&S.settings.gcGap);return v>=1?Math.round(v):5};
SF.gcWinEff=()=>{const g=SF.gcGap(),H=[];SF.gcWin().forEach(([f,t])=>{for(let h=f;h<t;h++)if(!H.includes(h))H.push(h)});H.sort((a,b)=>a-b);if(g<=1)return SF.gcWin();
  const o=[];let last=-99;H.forEach(h=>{if(h-last>=g){o.push([h,h+1]);last=h}});return o.length?o:SF.gcWin()};
SF.gcWinTxt=()=>SF.gcWin().map(([f,t])=>(window.GTK?GTK.hh(f)+"–"+GTK.hh(t):f+"–"+t)).join(", ");
/* 💸 पैसे का रास्ता — हर दो गिनतियों के बीच: नकद बिक्री, उधार जमा, खर्च/खरीद (गल्ले से), गल्ले में आया/निकाला → होना चाहिए बदलाव बनाम असल */
SF.rastaHTML=function(){if(!S.isOwner)return "";const H=SF.gcHist().filter(h=>h.c);if(!H.length)return "";
  const pn=t=>esc(t||"");const ev=[];
  (S.kharch||[]).forEach(k=>{if(k.mode!=="upi"&&k.ts)ev.push({ts:k.ts,t:"💸 "+pn(k.what),a:-num(k.amt),by:k.byName})});
  livePurch().filter(p=>p.pay==="galla"&&num(p.paid)>0&&p.ts).forEach(p=>ev.push({ts:p.ts,t:"🥬 खरीद · "+pn(p.supName),a:-num(p.paid),by:p.byName}));
  (S.supPay||[]).filter(x=>x.mode==="galla"&&x.date===S.billsDate&&x.ts).forEach(x=>ev.push({ts:x.ts,t:"🏪 बाकी चुकाया · "+pn(x.supName),a:-num(x.amt),by:x.byName}));
  SF.glLog().forEach(g=>ev.push({ts:g.ts,t:(g.kind==="in"?"📥 ":"📤 ")+pn(g.why)+(g.note?" · "+pn(g.note):""),a:g.kind==="in"?num(g.amt):-num(g.amt),by:g.byName}));
  let prev={ts:0,counted:H[0].c.f,c:{f:H[0].c.f,s:0,j:0,k:0,i:0,o:0}};const rows=[];
  H.forEach(h=>{const a=prev.c,b=h.c,sale=r2(b.s-a.s),jama=r2(b.j-a.j),kh=r2(b.k-a.k),gi=r2(b.i-a.i),go=r2(b.o-a.o),should=r2(sale+jama+gi-kh-go),real=r2(h.counted-prev.counted),gap=r2(real-should);
    const E=ev.filter(e=>e.ts>prev.ts&&e.ts<=h.ts);
    rows.push(`<div class="rasta-r${Math.abs(gap)>5?" bad":""}"><div class="rasta-h"><b>${prev.ts?ftime(prev.ts):"सुबह"} → ${ftime(h.ts)}</b><span>${esc(h.byName||"")}</span>${Math.abs(gap)>5?`<em>${gap<0?"🚨 "+rs(-gap)+" कम":"+"+rs(gap)+" ज़्यादा"}</em>`:"<em class=ok>✓ मिला</em>"}</div>
      <div class="rasta-g"><span>🧾 नकद बिक्री <b>+${rs(sale)}</b></span>${jama?`<span>💰 उधार जमा <b>+${rs(jama)}</b></span>`:""}${kh?`<span>💸 खर्च/खरीद <b>−${rs(kh)}</b></span>`:""}${gi?`<span>📥 आया <b>+${rs(gi)}</b></span>`:""}${go?`<span>📤 निकाला <b>−${rs(go)}</b></span>`:""}
      <span>होना चाहिए बदलाव <b>${should>=0?"+":"−"}${rs(Math.abs(should))}</b></span><span>असल बदलाव <b>${real>=0?"+":"−"}${rs(Math.abs(real))}</b></span></div>
      ${E.length?`<div class="rasta-e">${E.map(e=>`<span>${ftime(e.ts)} ${e.t} <b>${e.a<0?"−":"+"}${rs(Math.abs(e.a))}</b>${e.by?" · "+esc(e.by):""}</span>`).join("")}</div>`:""}
      ${h.n?`<div class="rasta-n">🪙 ${[...GC_N.map(String),"coin"].filter(k=>h.n[k]).map(k=>k==="coin"?"सिक्के "+rs(h.n[k]):"₹"+k+"×"+h.n[k]).join(" · ")}${h.n.typed!=null?" · (कुल हाथ से "+rs(h.n.typed)+")":""}</div>`:""}</div>`);prev=h});
  return `<details class="rasta" open><summary>💸 पैसे का रास्ता — हर गिनती के बीच पैसा कहाँ गया</summary>${rows.reverse().join("")}<p class="note" style="margin:4px 0 0">दिन बदलें (ऊपर तारीख) तो उस दिन का रास्ता। पुरानी (02-12 से पहले की) गिनतियों में यह हिसाब नहीं था।</p></details>`};
/* 📊 साझा पहरा-मॉड्यूल (web/se-gtk.js) से जुड़ाव */
SF.gcCounts=(d)=>d===S.billsDate?SF.gcHist().map(h=>({ts:h.ts,amt:h.counted,by:h.byName,exp:h.expected,diff:h.diff})):[];
if(window.GTK)GTK.use({app:"sabji",wins:()=>SF.gcWinEff(),who:()=>biller(),openCount:()=>SF.gcSheet(),sirenOn:()=>SF.sirenOn(),
  /* 📱 02-12: ऐप बंद हो तब भी — फोन की सेवा (नया APK)। मालिक के फोन पर कभी नहीं */
  nat:()=>{const N=window.SENative;return N&&N.isNative&&N.BtPrinter&&N.BtPrinter.sirenSync?N.BtPrinter:null},
  natReady:()=>!!S.db&&!!S.settings,natOn:()=>!S.isOwner&&!!S.db&&!!biller(),
  canRing:()=>!S.isOwner&&!!(S.db||S.demo)&&!!biller()&&S.billsDate===today(),
  counts:d=>{if(d===S.billsDate)return SF.gcCounts(d);const c=(SF._gcOld||{})[d];return c||[]},
  countsAsync:async d=>{if(d===S.billsDate)return SF.gcCounts(d);if(S.demo||!S.db)return [];const x=(SF._gcOld||(SF._gcOld={}));if(x[d])return x[d];
    try{const s=await S.db.doc("days/"+d+"/meta/close").get();const c=s.exists?s.data():{};const h=(c.hist||[]).slice();if(!h.length&&c.counted!=null&&c.counted!=="")h.push({ts:c.ts,counted:c.counted,byName:c.byName});
      x[d]=h.map(h=>({ts:h.ts,amt:num(h.counted),by:h.byName,diff:h.diff}))}catch(e){x[d]=[]}return x[d]}});
const GC_N=[500,200,100,50,20,10];
SF.gcSheet=function(){$("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="गल्ला गिनती"><div class="grab"></div>
  <div class="sh-head"><div><h3>💵 गल्ला गिनें</h3><span class="note">हर नोट कितने हैं, गिनकर लिखें — कुल अपने-आप बनेगा</span></div><button class="x" data-close aria-label="बंद करें">✕</button></div>
  ${window.SML?SML.handHTML().replace(/<button[\s\S]*?<\/button>/,""):""}${SF.gcPendHTML()}<div class="gc-grid">${GC_N.map(v=>`<label class="gc-row"><span class="gc-n">₹${v}</span><span class="gc-x">×</span><input class="inp" data-gcnt="${v}" inputmode="numeric" placeholder="0" aria-label="₹${v} के कितने नोट"><b data-gcr="${v}"></b></label>`).join("")}
  <label class="gc-row"><span class="gc-n">🪙 सिक्के / खुले</span><span class="gc-x">₹</span><input class="inp" data-gcnt="coin" inputmode="decimal" placeholder="0" aria-label="सिक्के और खुले कुल रुपये"><b data-gcr="coin"></b></label></div>
  <label class="fld">अभी गल्ले में कुल ₹<input class="inp" id="gcIn" inputmode="decimal" autocomplete="off" placeholder="ऊपर नोट गिनें या सीधा कुल लिखें"></label>
  ${window.SML?SML.sheetHTML():""}<button class="big" data-gcsave>✓ गिनती सेव करें</button>${window.GTK?GTK.sndHTML():""}</div></div>`;
  const first=document.querySelector("[data-gcnt='500']");if(first)first.focus();
  const sum=()=>{let t=0,any=0;const n={};GC_N.forEach(v=>{const k=num((document.querySelector(`[data-gcnt="${v}"]`)||{}).value);if(k>0){n[v]=k;any=1}t+=v*k;const r=document.querySelector(`[data-gcr="${v}"]`);if(r)r.textContent=k>0?rs(v*k):""});
    const co=num((document.querySelector('[data-gcnt="coin"]')||{}).value);if(co>0){n.coin=r2(co);any=1}t+=co;return {t:r2(t),n:any?n:null}};
  $("#sheet").oninput=e=>{if(!e.target.dataset||e.target.dataset.gcnt==null)return;const x=sum();const f=$("#gcIn");if(f&&x.n)f.value=x.t};
  $("#sheet").onclick=async e=>{if(e.target.matches("[data-close]")){closeSheet();return}
    if(e.target.closest("[data-gcsave]")){const v=String(($("#gcIn")||{}).value||"").trim();if(v===""){toast("नोट गिनें या गल्ले की कुल रकम लिखें");return}
      if(!biller()){openBiller(SF.gcSheet);return}
      const x=sum();SF._gcNotes=x.n&&Math.abs(x.t-r2(num(v)))<0.01?x.n:(x.n?{...x.n,typed:r2(num(v))}:null);
      try{await SF.gcSave(null,r2(num(v)),window.SML?SML.read():null);closeSheet();toast("✓ गिनती सेव हुई — धन्यवाद 🙏");if(S.tab==="day")renderDay()}catch(x2){toast("सेव नहीं हुआ — इंटरनेट देखें")}}}};
SF.gcNag=function(force){
  if(S.isOwner||(!S.db&&!S.demo)||!biller()||S.billsDate!==today())return false;if(!force&&SF.sirenOn())return false;/* 02-12: सायरन चालू हो तो पुरानी याद नहीं (दोहरी नहीं) */const ev=SF.gcEvery();if(!ev&&!force)return false;
  const h=new Date().getHours();if(!force&&(h<9||h>=22))return false;
  if(document.querySelector("#sheet .scrim")||document.getElementById("gcNag")||document.getElementById("buyNag"))return false;
  const H=SF.gcHist(),lastC=H.length?H[H.length-1].ts:0;let lastN=0;try{lastN=+localStorage.getItem("se_gcn_"+today())||0}catch(e){}
  const gap=ev*3600e3;if(!force&&(Date.now()-lastC<gap||Date.now()-lastN<gap))return false;
  try{localStorage.setItem("se_gcn_"+today(),String(Date.now()))}catch(e){}
  const el=document.createElement("div");el.id="gcNag";el.className="buynag";el.setAttribute("role","status");
  el.innerHTML=`<b>💵 गल्ला गिनने का समय</b><span>${esc(biller())} जी, एक मिनट — गल्ला गिनकर रकम लिख दें 🙏</span><div><button class="nag-go" data-gcn="go">💵 अभी गिनें</button><button data-gcn="later">⏰ बाद में</button></div>`;
  document.body.appendChild(el);return true};
document.addEventListener("click",e=>{const t=e.target;if(!t.closest)return;
  const n=t.closest("[data-gcn]");if(n){const el=document.getElementById("gcNag");if(el)el.remove();if(n.dataset.gcn==="go")SF.gcSheet();return}
  if(t.closest("[data-gcopen]")){SF.gcSheet();return}
  const sr=t.closest("[data-gcsir]");if(sr&&S.isOwner){const x=sr.dataset.gcsir==="1";S.settings.gcSiren=x;saveSetting({gcSiren:x}).then(()=>renderDay());return}
  const gg=t.closest("[data-gcgap]");if(gg&&S.isOwner){const x=+gg.dataset.gcgap;S.settings.gcGap=x;saveSetting({gcGap:x}).then(()=>{renderDay();try{window.GTK&&GTK.nsync()}catch(e){}});return}
  const v=t.closest("[data-gcev]");if(v&&S.isOwner){const x=+v.dataset.gcev;S.settings.gcEvery=x;saveSetting({gcEvery:x}).then(()=>renderDay());return}});
setInterval(()=>{try{SF.gcNag()}catch(e){}},5*60000);
{const st=document.createElement("style");st.textContent=`
.gc-grid{display:grid;gap:6px;margin:4px 0 8px}.gc-row{display:grid;grid-template-columns:92px 18px 1fr 76px;align-items:center;gap:6px}
.gc-n{font-weight:800;font-size:16px;color:inherit}.gc-x{color:#94a3b8;text-align:center}.gc-row .inp{min-height:44px;font-size:18px;text-align:center}.gc-row b{text-align:right;font-size:14px;color:inherit}
.rasta{margin:10px 0 0;border:1px solid #e5e7eb;border-radius:12px;padding:6px 8px;background:#fff;color:#0f172a}.rasta summary{font-weight:800;min-height:34px;display:flex;align-items:center;cursor:pointer}
.rasta-r{border-top:1px dashed #e5e7eb;padding:7px 0}.rasta-r.bad{background:#fff7ed;margin:0 -8px;padding:7px 8px}
.rasta-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.rasta-h span{color:#64748b;font-size:12.5px}.rasta-h em{margin-left:auto;font-style:normal;font-weight:800;color:#b91c1c;font-size:13px}.rasta-h em.ok{color:#1e3a8a}
.rasta-g{display:flex;flex-wrap:wrap;gap:3px 10px;font-size:12.5px;margin-top:3px;color:#334155}.rasta-e{display:grid;gap:2px;font-size:12px;color:#475569;margin-top:4px;padding-left:6px;border-left:3px solid #fdba74}
.rasta-n{font-size:12px;color:#475569;margin-top:3px}`;document.head.appendChild(st)}

/* 📑 दिन का हिसाब (मालिक) — खंड-पट्टी */
const DSEG=[["sar","📊 सार"],["paisa","💵 पैसा"],["maal","📦 माल"],["ai","🤖 कॉपी·AI"]];
SF.dseg=(()=>{try{return localStorage.getItem("se_dseg")||"sar"}catch(e){return "sar"}})();
SF.dsegHTML=function(){let fl=0,mb=0;try{fl=dayRows().filter(r=>r.active&&r.flag).length}catch(e){}try{mb=SF.missingBuy().length}catch(e){}
  const c=cashCalc(S.billsDate),gb=c.diff!=null&&c.diff<-5?1:0;const bad={maal:fl+mb,paisa:gb};
  return `<nav class="dseg" role="tablist" aria-label="दिन का हिसाब — खंड">${DSEG.map(([k,t])=>`<button role="tab" data-dseg="${k}" aria-pressed="${SF.dseg===k}">${t}${bad[k]?`<i>${bad[k]}</i>`:""}</button>`).join("")}</nav>${window.SR&&SR.quickStripHTML?SR.quickStripHTML():""}`};
SF.dsegApply=function(){const el=$("#p-day");if(!el)return;if(S.isOwner)el.dataset.dsec=SF.dseg;else delete el.dataset.dsec;
  const h=document.querySelector("header");if(h)document.documentElement.style.setProperty("--hdrh",h.offsetHeight+"px")};
document.addEventListener("click",e=>{const b=e.target.closest("[data-dseg]");if(!b)return;SF.dseg=b.dataset.dseg;try{localStorage.setItem("se_dseg",SF.dseg)}catch(x){}
  document.querySelectorAll("[data-dseg]").forEach(x=>x.setAttribute("aria-pressed",x===b));SF.dsegApply();if(SF.dseg==="sar"&&window.SR&&SR.miniInit)SR.miniInit();
  const n=document.querySelector(".dseg");if(n&&n.getBoundingClientRect().top<0)n.scrollIntoView({block:"start"})});
/* =============== 🧾 आज के बिल (मालिक) — ऊपर टिके फिल्टर + तारीख "से–तक" =============== */
SF.bf={mode:"all",who:"",q:"",from:"",to:""};
SF.rng={key:"",bills:[],loading:false};
const dayList=(a,b)=>{const L=[];let d=a;for(let i=0;i<93&&d<=b;i++){L.push(d);d=dayAdd(d,1)}return L};
SF.fetchRange=async function(from,to){const key=from+"|"+to;if(SF.rng.key===key&&!SF.rng.loading&&Date.now()-(SF.rng.ts||0)<120000)return SF.rng.bills;
  SF.rng={key,bills:SF.rng.key===key?SF.rng.bills:[],loading:true,ts:0};let out=[];
  try{for(const d of dayList(from,to)){if(d===S.billsDate){out=out.concat(S.dayBills.map(b=>({...b,date:b.date||d})));continue}
      if(S.demo||!S.db)continue;const q=await S.db.collection("days/"+d+"/bills").get();out=out.concat(q.docs.map(x=>({...x.data(),date:x.data().date||d})))}}catch(e){}
  SF.rng={key,bills:out,loading:false,ts:Date.now()};return out};
const BF=[["all","सब"],["cash","💵 नकद"],["upi","📱 UPI"],["udhar","📒 उधार"],["inst","🏢 संस्था"],["pend","⏳ बाकी"],["cancel","🚫 रद्द"],["phone","☎️ नंबर वाले"],["edit","✏️ बदले गए"]];
const bfOk={all:b=>true,cash:b=>!b.cancelled&&num(b.pay&&b.pay.cash)>0,upi:b=>!b.cancelled&&num(b.pay&&b.pay.upi)>0,udhar:b=>!b.cancelled&&num(b.pay&&b.pay.udhar)>0,inst:b=>!b.cancelled&&b.mode==="inst",
  pend:b=>!b.cancelled&&b.settled===false,cancel:b=>!!b.cancelled,phone:b=>String(b.custPhone||"").length===10,edit:b=>num(b.editCount)>0};
SF.bfRange=function(){const f=SF.bf,from=f.from||S.billsDate,to=f.to||S.billsDate;if(from===to)return [S.billsDate,S.billsDate];return from<=to?[from,to]:[to,from]};
SF.renderBills=function(){
  const el=$("#p-bills");if(!el)return;const f=SF.bf,[from,to]=SF.bfRange(),multi=from!==to;
  let all=multi?(SF.rng.key===from+"|"+to?SF.rng.bills:null):S.dayBills;
  if(multi&&(!all||Date.now()-(SF.rng.ts||0)>120000)&&!SF.rng.loading){SF.fetchRange(from,to).then(()=>{if(S.tab==="bills")SF.renderBills()})}
  all=(all||[]).slice().sort((a,b)=>b.ts-a.ts);
  const q=f.q.trim().toLowerCase();
  const base=all.filter(b=>(!f.who||b.byName===f.who)&&(!q||[b.no,b.partyName,b.custName,b.custPhone,(b.upiPayer||{}).name,(b.lines||[]).map(l=>l.name).join(" ")].join(" ").toLowerCase().includes(q)));
  const list=base.filter(bfOk[f.mode]||bfOk.all),live=list.filter(b=>!b.cancelled);
  const sum=k=>r2(live.reduce((a,b)=>a+num(b.pay&&b.pay[k]),0)),saleT=r2(live.filter(b=>b.mode!=="inst").reduce((a,b)=>a+num(b.total),0)),instT=r2(live.filter(b=>b.mode==="inst").reduce((a,b)=>a+num(b.total),0));
  const who=[...new Set(all.map(b=>b.byName).filter(Boolean))];
  const y=dayAdd(today(),-1),mStart=today().slice(0,8)+"01";
  const qk=[[today(),today(),"आज"],[y,y,"कल"],[dayAdd(today(),-6),today(),"7 दिन"],[mStart,today(),"इस महीने"]];
  el.innerHTML=liveHTML()+`<div class="bfbar">
    <div class="bf-r">${qk.map(([a,b,t])=>`<button class="chip" data-bfq="${a}|${b}" aria-pressed="${from===a&&to===b}">${t}</button>`).join("")}
      <label class="bf-d">से<input type="date" id="bfFrom" value="${from}"></label><label class="bf-d">तक<input type="date" id="bfTo" value="${to}"></label></div>
    <div class="bf-r">${BF.map(([k,t])=>{const n=base.filter(bfOk[k]).length;return k!=="all"&&!n?"":`<button class="chip" data-bfm="${k}" aria-pressed="${f.mode===k}">${t} <small>${n}</small></button>`}).join("")}</div>
    <div class="bf-r"><input class="inp bf-q" id="bfQ" type="search" value="${esc(f.q)}" placeholder="🔍 बिल नं / ग्राहक / नंबर / सब्ज़ी" autocomplete="off">${who.length>1?`<select class="inp bf-w" id="bfW" aria-label="कर्मचारी"><option value="">👥 सब</option>${who.map(w=>`<option ${w===f.who?"selected":""}>${esc(w)}</option>`).join("")}</select>`:""}</div>
  </div>
  ${multi&&SF.rng.loading?'<p class="note">⏳ '+fdate(from)+' से '+fdate(to)+' तक के बिल आ रहे हैं…</p>':""}
  <div class="kpis k4"><div class="kpi"><span>बिल</span><b>${live.length}</b></div><div class="kpi"><span>बिक्री</span><b>${rs(saleT)}</b></div><div class="kpi"><span>नकद</span><b>${rs(sum("cash"))}</b></div><div class="kpi blue"><span>UPI</span><b>${rs(sum("upi"))}</b></div><div class="kpi red"><span>उधार</span><b>${rs(sum("udhar"))}</b></div><div class="kpi"><span>संस्था</span><b>${rs(instT)}</b></div></div>
  ${SF.profitKpiHTML?SF.profitKpiHTML(live):""}
  <div class="list">${list.length?list.map(b=>`<button class="li${b.cancelled?" bcx":""}" data-bill="${esc(b.no)}" data-bdate="${esc(b.date||"")}"><div class="mid"><b>${b.pending?"📴 ":""}${esc(b.partyName)} ${b.rateChanged||b.disc?'<span class="pill red">ध्यान दें</span>':""}${b.cancelled?' <span class="pill red">रद्द</span>':""}</b><span>${multi?fdate(b.date).slice(0,5)+" ":""}${ftime(b.ts)} · ${esc(b.no)} · ${esc(b.byName)} · ${(b.lines||[]).length} चीज़ें${b.custPhone?" · ☎️ "+esc(b.custPhone):""}</span></div><div class="rt">${rs(b.total)}<small>${b.mode==="inst"?"संस्था":b.payMode==="upi"?"UPI":b.payMode==="cash"?"नकद":b.payMode==="split"?"नकद+उधार":b.settled===false?"⏳ बाकी":"उधार"}</small>${!b.cancelled&&SF.billProfitTag?SF.billProfitTag(b):""}${SF.gpTag&&!multi?SF.gpTag(b):""}</div></button>`).join(""):`<div class="empty"><b>इस फिल्टर में कोई बिल नहीं</b>ऊपर फिल्टर बदलें।</div>`}</div>`;
  const h=document.querySelector("header");if(h)document.documentElement.style.setProperty("--hdrh",h.offsetHeight+"px");
};
document.addEventListener("click",e=>{
  const qb=e.target.closest("[data-bfq]");if(qb){const [a,b]=qb.dataset.bfq.split("|");SF.bf.from=a;SF.bf.to=b;if(a===b&&a!==S.billsDate&&SF.setDayDate){SF.setDayDate(a);return}SF.renderBills();return}
  const mb=e.target.closest("[data-bfm]");if(mb){SF.bf.mode=mb.dataset.bfm;SF.renderBills();return}
  const bb=e.target.closest("#p-bills [data-bill]");if(bb&&S.isOwner&&!S.dayBills.find(y=>y.no===bb.dataset.bill)){const x=(SF.rng.bills||[]).find(y=>y.no===bb.dataset.bill);if(x&&typeof showReceipt==="function")showReceipt(x,false)}
});
document.addEventListener("change",e=>{const t=e.target;
  if(t.id==="bfFrom"||t.id==="bfTo"){SF.bf[t.id==="bfFrom"?"from":"to"]=t.value||today();const [a,b]=SF.bfRange();if(a===b&&a!==S.billsDate&&SF.setDayDate){SF.setDayDate(a);return}SF.renderBills();return}
  if(t.id==="bfW"){SF.bf.who=t.value;SF.renderBills()}});
document.addEventListener("input",e=>{if(e.target.id!=="bfQ")return;SF.bf.q=e.target.value;clearTimeout(SF._bfT);SF._bfT=setTimeout(()=>{const pos=e.target.selectionStart;SF.renderBills();const x=$("#bfQ");if(x){x.focus();try{x.setSelectionRange(pos,pos)}catch(y){}}},250)});

/* =============== 📅 अवधि रिपोर्ट (मालिक) — से–तक, दिन-वार =============== */
SF.rr={from:"",to:"",open:false};
SF.rangeHTML=function(){if(!S.isOwner)return "";const r=SF.rr;const to=r.to||today(),from=r.from||dayAdd(to,-6);const key=from+"|"+to;const B=SF.rng.key===key?SF.rng.bills:null;
  if(r.open&&!B&&!SF.rng.loading)SF.fetchRange(from,to).then(()=>{if(S.tab==="report")renderReport()});
  let body="";
  if(r.open&&B){const days={};B.forEach(b=>{const d=b.date;const o=days[d]||(days[d]={n:0,sale:0,cash:0,upi:0,ud:0,inst:0,pf:0,cx:0});if(b.cancelled){o.cx++;return}o.n++;
      if(b.mode==="inst")o.inst+=num(b.total);else{o.sale+=num(b.total);o.cash+=num(b.pay&&b.pay.cash);o.upi+=num(b.pay&&b.pay.upi);o.ud+=num(b.pay&&b.pay.udhar);try{o.pf+=num(SF.billProfit(b).p)}catch(x){}}});
    const D=Object.keys(days).sort();const T={n:0,sale:0,cash:0,upi:0,ud:0,inst:0,pf:0,cx:0};D.forEach(d=>Object.keys(T).forEach(k=>T[k]+=days[d][k]));
    const per={};B.filter(b=>!b.cancelled&&b.mode!=="inst").forEach(b=>{const o=per[b.byName||"—"]||(per[b.byName||"—"]={n:0,sale:0});o.n++;o.sale+=num(b.total)});
    const td=v=>`<td class="r">${rs(r2(v))}</td>`;
    body=D.length?`<div class="tblwrap"><table class="rrt"><thead><tr><th>दिन</th><th class="r">बिल</th><th class="r">बिक्री</th><th class="r">नकद</th><th class="r">UPI</th><th class="r">उधार</th><th class="r">संस्था</th><th class="r">फायदा</th></tr></thead><tbody>
      ${D.map(d=>{const o=days[d];return `<tr><td>${fdate(d).slice(0,5)}</td><td class="r">${o.n}${o.cx?` <small>(${o.cx} रद्द)</small>`:""}</td>${td(o.sale)}${td(o.cash)}${td(o.upi)}${td(o.ud)}${td(o.inst)}${td(o.pf)}</tr>`}).join("")}
      <tr class="tot"><td>कुल</td><td class="r">${T.n}</td>${td(T.sale)}${td(T.cash)}${td(T.upi)}${td(T.ud)}${td(T.inst)}${td(T.pf)}</tr></tbody></table></div>
      <p class="note" style="margin:6px 0 0">रोज़ औसत बिक्री ${rs(r2(T.sale/Math.max(1,D.length)))} · औसत फायदा ${rs(r2(T.pf/Math.max(1,D.length)))} · ${Object.entries(per).map(([k,o])=>esc(k)+": "+o.n+" बिल "+rs(r2(o.sale))).join(" · ")}</p>`:'<p class="note">इन तारीखों में कोई बिल नहीं</p>';}
  else if(r.open)body='<p class="note">⏳ बिल आ रहे हैं…</p>';
  return `<div class="card2 rrc"><div class="rr-h"><h3 style="margin:0">📅 अवधि रिपोर्ट</h3><button class="lnk" data-rropen>${r.open?"बंद करें":"खोलें ›"}</button></div>
    ${r.open?`<div class="bf-r" style="margin:6px 0">${[[dayAdd(today(),-6),today(),"7 दिन"],[today().slice(0,8)+"01",today(),"इस महीने"],[dayAdd(today(),-29),today(),"30 दिन"]].map(([a,b,t])=>`<button class="chip" data-rrq="${a}|${b}" aria-pressed="${from===a&&to===b}">${t}</button>`).join("")}<label class="bf-d">से<input type="date" id="rrFrom" value="${from}"></label><label class="bf-d">तक<input type="date" id="rrTo" value="${to}"></label></div>${body}`:'<p class="note" style="margin:4px 0 0">किसी भी तारीख से किसी तारीख तक — दिन-वार बिक्री, नकद, UPI, उधार, संस्था, फायदा</p>'}</div>`};
document.addEventListener("click",e=>{if(e.target.closest("[data-rropen]")){SF.rr.open=!SF.rr.open;renderReport();return}
  const q=e.target.closest("[data-rrq]");if(q){const [a,b]=q.dataset.rrq.split("|");SF.rr.from=a;SF.rr.to=b;renderReport()}});
document.addEventListener("change",e=>{if(e.target.id==="rrFrom"||e.target.id==="rrTo"){SF.rr[e.target.id==="rrFrom"?"from":"to"]=e.target.value;if(SF.rr.from&&SF.rr.to&&SF.rr.from>SF.rr.to){const t=SF.rr.from;SF.rr.from=SF.rr.to;SF.rr.to=t}renderReport()}});

/* 📒 उधार खाता — खोज + फिल्टर + क्रम (मालिक को रकम वाले फिल्टर; कर्मचारी को सिर्फ़ खोज) */
SF.uf={q:"",mode:"all",sort:"bal"};
SF.udBarHTML=function(){const f=SF.uf;const M=[["all","सब"],["due","बाकी वाले"],["old","15+ दिन पुराने"],["clear","साफ़"],["hide","🔒 छिपे"]];
  return `<div class="bfbar udbar"><div class="bf-r"><input class="inp bf-q" id="ufQ" type="search" value="${esc(f.q)}" placeholder="🔍 नाम / नंबर / क्वार्टर" autocomplete="off">${S.isOwner?`<select class="inp bf-w" id="ufS" aria-label="क्रम"><option value="bal" ${f.sort==="bal"?"selected":""}>ज़्यादा बाकी ऊपर</option><option value="age" ${f.sort==="age"?"selected":""}>सबसे पुराना ऊपर</option><option value="name" ${f.sort==="name"?"selected":""}>नाम से</option></select>`:""}</div>
  ${S.isOwner?`<div class="bf-r">${M.map(([k,t])=>`<button class="chip" data-ufm="${k}" aria-pressed="${f.mode===k}">${t}</button>`).join("")}</div>`:""}</div>`};
SF.udFilter=function(rows){const f=SF.uf,q=f.q.trim().toLowerCase();let L=rows.filter(r=>!q||[r.name,r.phone,r.qtr].join(" ").toLowerCase().includes(q));
  if(S.isOwner){const age=r=>{try{return udharAge(r.id)||0}catch(e){return 0}};
    L=L.filter(r=>f.mode==="all"?true:f.mode==="due"?r.b>0:f.mode==="old"?r.b>0&&age(r)>15:f.mode==="clear"?!r.hide&&r.b<=0:f.mode==="hide"?!!r.hide:true);
    if(f.sort==="name")L.sort((a,b)=>String(a.name).localeCompare(String(b.name),"hi"));else if(f.sort==="age")L.sort((a,b)=>age(b)-age(a))}
  return L};
document.addEventListener("click",e=>{const b=e.target.closest("[data-ufm]");if(!b)return;SF.uf.mode=b.dataset.ufm;renderUdhar()});
document.addEventListener("change",e=>{if(e.target.id==="ufS"){SF.uf.sort=e.target.value;renderUdhar()}});
document.addEventListener("input",e=>{if(e.target.id!=="ufQ")return;SF.uf.q=e.target.value;clearTimeout(SF._ufT);SF._ufT=setTimeout(()=>{const pos=e.target.selectionStart;renderUdhar();const x=$("#ufQ");if(x){x.focus();try{x.setSelectionRange(pos,pos)}catch(y){}}},250)});
SF.dayRows=dayRows;SF.lastRate=lastRate;SF.livePurch=livePurch;
SF.bindKharid();SF.bindLabel();SF.bindDay();SF.bindLabelSettings();
})();
