/* ⏳ SBK — कोई बिल कभी न अटके (13-12-2026, विक्रम जी)
   • "⏳ बिल भेजने बाकी" पट्टी पर साफ़ कारण: 📴 नेट नहीं · 🔥 Firebase की आज की सीमा भरी (कब खुलेगी, भारत का समय) · ⛔ नियम-गलती · ⚠ और कुछ
     — हर कारण के आगे "क्या करें" + बटन 🔁 अभी दोबारा भेजें · 📶 नेट दोबारा जोड़ें · 📤 रुके बिल मालिक को भेजें।
   • 🔐 ताले वाला बैकअप: हर रुका बिल फ़ोन के Downloads/VBE-बिल-बैकअप/ruke-bill-<संस्था>.vbe में (BtPrinter.bkpWrite) — ऐप अपडेट/कैश-सफ़ाई में नहीं मिटता।
     ताला = AES-256-GCM, उसकी चाबी RSA-OAEP से दो बार बंद: (1) हिसाब-रिपो की चाबी (config.js bkp — खुलती सिर्फ़ हिसाब-रिपो के Action में,
     Secret CX_PASS से) (2) मालिक के फ़ोन की चाबी (settings/main.obk; निजी हिस्सा ownerCfg/obk — सिर्फ़ मालिक पढ़ सकते हैं)।
     फ़ाइल = टुकड़े (chunks); हर टुकड़े पर खुले में सिर्फ़ बिल-नंबर/गिनती/जोड़ (कौन-से बिल अंदर हैं), बाकी सब ताले में।
     टुकड़ा तभी हटे जब उसके सारे बिल इसी फ़ोन से सर्वर पर पक्के हुए (se_bkp_ok) — फ़ोन की याद मिटे तो फ़ाइल कभी छोटी नहीं होती।
   • 📤 वही फ़ाइल WhatsApp पर मालिक (config bkpWa, 9509553600) को। फ़ोन में GitHub की कोई चाबी नहीं।
   • चढ़ाना: मालिक का फ़ोन ☰ → 🔄 ऐप की जाँच → 📥 फ़ाइल चुनें; या कोई भी Claude `python3 scripts/obk.py <फ़ाइल>` → claude-data/claude/obk/
     → मालिक का फ़ोन अपने-आप (GitHub raw, Firebase पढ़ाई 0) चढ़ाए। दोहराव कभी नहीं: बिल-नंबर का doc पहले से हो तो छोड़ो।
     हिसाब-रिपो (mh177-hisab / bhairav-hisab / sabji-hisab) में bill-backup/aaye/ में रखो → Action खोलकर रिपोर्ट (बिल-नंबर से दोहराव-जाँच)।
   • बिलिंग कभी नहीं रुकती (नियम 16) — यह सब सिर्फ़ बचाव है।
   जाँच: tests/bkp.py */
(function(){
"use strict";
const SBK=window.SBK={};
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}};
const P=()=>{try{return window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.BtPrinter}catch(e){return null}};
const nat=()=>!!(window.SE&&SE.isNative);
const has=f=>{const p=P();return !!(p&&typeof p[f]==="function"&&nat())};
const E=s=>typeof esc==="function"?esc(s):String(s==null?"":s);
const T=m=>{try{toast(m)}catch(e){}};
const CFG=()=>window.SE_CONFIG||{};
const own=()=>typeof S!=="undefined"&&!!S.isOwner;
const OB=()=>{try{return typeof outbox==="function"?outbox():[]}catch(e){return []}};
const cs=()=>window.crypto&&crypto.subtle;
const b64=u=>{let s="";const a=new Uint8Array(u);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s)};
const unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const u8b64=t=>b64(new TextEncoder().encode(t));
SBK.org=()=>CFG().org||"x";
SBK.FILE=()=>"ruke-bill-"+SBK.org()+".vbe";
SBK.WA=()=>String(CFG().bkpWa||"9509553600").replace(/\D/g,"").slice(-10);

/* ---------------- 1) कारण ---------------- */
/* Firebase का दिन अमेरिका (Los Angeles) की आधी रात को बदलता है → भारत का समय (सर्दी 1:30, गर्मी 12:30 दोपहर) */
SBK.quotaOpen=function(now){const t=now||Date.now();try{
  const la=new Date(new Date(t).toLocaleString("en-US",{timeZone:"America/Los_Angeles"}));const off=la.getTime()-t;
  const mid=new Date(la.getTime());mid.setHours(24,0,0,0);const at=mid.getTime()-off;
  const tm=new Date(at).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"numeric",minute:"2-digit",hour12:true}).replace(/\s?(am|AM)/,"").replace(/\s?(pm|PM)/,"");
  const h=+new Date(at).toLocaleString("en-US",{timeZone:"Asia/Kolkata",hour:"numeric",hour12:false});
  const dayIst=d=>new Date(d).toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});
  const when=dayIst(at)===dayIst(t)?"आज":"कल";
  return {at,txt:when+" "+(h<12?"सुबह":h<16?"दोपहर":h<19?"शाम":"रात")+" "+tm+" बजे"}}catch(e){return {at:0,txt:"दोपहर 1:30 बजे"}}};
SBK.reason=function(code){const c=String(code||"").toLowerCase();const off=navigator.onLine===false;
  const H=window.OBR&&OBR.hard;
  if(off||/unavailable|timeout|deadline|network|failed to fetch|offline/.test(c))
    return {k:"net",t:"📴 नेट नहीं (या बहुत धीमा)",do:"📶 नेट दोबारा जोड़ें दबाएँ · Wi-Fi/मोबाइल डेटा देखें — बिलिंग चालू रखें, नेट आते ही बिल अपने-आप जाएँगे"};
  if(/resource-exhausted|quota|429/.test(c)){const q=SBK.quotaOpen();
    return {k:"quota",t:"🔥 Firebase की आज की मुफ़्त सीमा भरी — "+q.txt+" (भारत का समय) खुलेगी",do:"कुछ न करें — बिलिंग चालू है, बिल फ़ोन में सुरक्षित; सीमा खुलते ही अपने-आप जाएँगे · चाहें तो 📤 मालिक को भेजें"}}
  if(/unauthenticated/.test(c))
    return {k:"rule",t:"⛔ लॉगिन पुराना (अनुमति नहीं: "+code+")",do:"ऐप एक बार बंद करके खोलें · न जाएँ तो 📤 रुके बिल मालिक को भेजें"};
  if(H&&H(c))
    return {k:"rule",t:"⛔ नियम-गलती — अनुमति/डेटा ("+code+")",do:"3 कोशिश के बाद विक्रम जी के फ़ोन से अपने-आप चढ़ेंगे · जल्दी हो तो 📤 रुके बिल मालिक को भेजें"};
  if(c)return {k:"other",t:"⚠ और कुछ ("+code+")",do:"🔁 अभी दोबारा भेजें दबाएँ · न जाएँ तो 📤 रुके बिल मालिक को भेजें"};
  return {k:"wait",t:"इंटरनेट मिलते ही अपने-आप जाएँगे",do:""}};
SBK.code=function(){const o=OB();return (typeof S!=="undefined"&&S.obErr)||(o.find(x=>x.err)||{err:{}}).err.c||""};
/* netbar का अंदर (index.html netbar() बुलाता है) */
SBK.barHTML=function(n){const r=SBK.reason(SBK.code()),off=navigator.onLine===false;
  return `<div class="nbk-t">${off?"📴 इंटरनेट नहीं है — बिलिंग चालू है · "+n+" बिल फ़ोन में सेव":"⏳ "+n+" बिल भेजने बाकी — "+(r.k==="wait"?E(r.t):"कारण: "+E(r.t))}</div>
    ${r.do?`<div class="nbk-do">👉 ${E(r.do)}</div>`:""}
    <div class="nbk-b"><button type="button" data-sbk="send">🔁 अभी दोबारा भेजें</button><button type="button" data-sbk="net">📶 नेट दोबारा जोड़ें</button>${own()?`<button type="button" data-sbk="save">💾 बैकअप</button>`:`<button type="button" data-sbk="wa">📤 रुके बिल मालिक को भेजें</button>`}</div>
    ${SBK.st.at?`<div class="nbk-s">🔐 ताले वाला बैकअप: ${E(SBK.st.n)} बिल · ${E(ago(SBK.st.at))}${SBK.st.where?" · "+E(SBK.st.where):""}</div>`:""}`};
function ago(t){const m=Math.round((Date.now()-t)/60000);return m<1?"अभी":m<60?m+" मिनट पहले":Math.round(m/60)+" घंटे पहले"}

/* ---------------- 2) बटन ---------------- */
SBK.send=async function(){const n0=OB().length;if(!n0){T("✅ कोई बिल बाकी नहीं");return 0}
  if(navigator.onLine===false){T("📴 नेट नहीं है — 📶 नेट दोबारा जोड़ें दबाएँ");return 0}
  /* 60 से. से पुराना "भेजा जा रहा" अटका निशान हटाओ — वरना वह बिल छूटता रहता */
  try{const F=(typeof S!=="undefined"&&S._inflight)||{};for(const k of Object.keys(F))if(Date.now()-F[k]>30000)delete F[k]}catch(e){}
  T("🔁 "+n0+" बिल दोबारा भेज रहे…");
  try{await Promise.race([flushOutbox(),new Promise(r=>setTimeout(r,25000))])}catch(e){}
  const n1=OB().length;if(n1&&n1>=n0)T("⏳ अभी नहीं गए — "+SBK.reason(SBK.code()).t);return n0-n1};
SBK.net=async function(){if(navigator.onLine===false){SBK.netHelp();return}
  T("📶 नेट दोबारा जोड़ रहे…");
  try{if(typeof S!=="undefined"&&S.db&&S.db.disableNetwork){await S.db.disableNetwork();await new Promise(r=>setTimeout(r,700));await S.db.enableNetwork()}}catch(e){}
  const n=await SBK.send();if(OB().length&&SBK.reason(SBK.code()).k==="net")SBK.netHelp();return n};
SBK.netHelp=function(){const sh=document.getElementById("sheet");if(!sh)return;
  sh.innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="नेट दोबारा जोड़ें"><div class="grab"></div>
    <div class="sh-head"><h3>📶 नेट दोबारा जोड़ें</h3><button class="x" data-close aria-label="बंद करें">✕</button></div>
    <ol class="sak-steps"><li>फ़ोन की स्क्रीन ऊपर से <b>नीचे खींचें</b>।</li><li><b>✈ एरोप्लेन मोड</b> दबाकर चालू करें, <b>5 सेकंड</b> रुकें, फिर दोबारा दबाकर <b>बंद</b> करें।</li>
      <li><b>मोबाइल डेटा</b> (या Wi-Fi) चालू है — देखें।</li><li>ऐप में वापस आकर <b>🔁 अभी दोबारा भेजें</b> दबाएँ।</li></ol>
    <p class="note">बिलिंग चालू रखें — बिल फ़ोन में सुरक्षित हैं।</p>
    ${has("openSettings")?`<button class="big" data-sbk="set-net">📶 नेट की सेटिंग खोलें</button><button class="big ghost" data-sbk="set-air">✈ एरोप्लेन मोड की सेटिंग</button>`:""}
    <button class="big ghost" data-close>ठीक है</button></div></div>`;
  sh.onclick=e=>{if(e.target.matches("[data-close]")||e.target.closest("[data-close]")){if(typeof closeSheet==="function")closeSheet()}}};

/* ---------------- 3) 🔐 ताला ---------------- */
SBK.keys=function(){const L=[];const h=CFG().bkp;if(h&&h.pub)L.push({to:"hisab",kid:h.kid||"h",pub:h.pub});
  const o=typeof S!=="undefined"&&S.settings&&S.settings.obk;if(o&&o.pub)L.push({to:"owner",kid:o.kid||"o",pub:o.pub});
  try{if(o&&o.pub)LS("sbk_okey",JSON.stringify(o));else{const c=JSON.parse(LS("sbk_okey")||"null");if(c&&c.pub)L.push({to:"owner",kid:c.kid,pub:c.pub})}}catch(e){}
  return L};
SBK.lock=async function(text){const K=SBK.keys();if(!K.length||!cs())throw new Error("ताले की चाबी नहीं");
  const raw=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
  const ak=await cs().importKey("raw",raw,"AES-GCM",false,["encrypt"]);
  const ct=await cs().encrypt({name:"AES-GCM",iv},ak,new TextEncoder().encode(text));
  const k=[];for(const x of K){try{const pk=await cs().importKey("spki",unb(x.pub),{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);
    k.push({to:x.to,kid:x.kid,wk:b64(await cs().encrypt({name:"RSA-OAEP"},pk,raw))})}catch(e){}}
  if(!k.length)throw new Error("ताला नहीं लगा");return {k,iv:b64(iv),ct:b64(ct)}};
/* फ़ाइल की स्थिति (फ़ोन की याद में भी — se_bkp_file; KEEP सूची में) */
SBK.st={};try{SBK.st=JSON.parse(LS("se_bkp_st")||"{}")||{}}catch(e){}
SBK.okSet=function(){try{return new Set(JSON.parse(LS("se_bkp_ok")||"[]"))}catch(e){return new Set()}};
/* सर्वर पर पक्का हुआ बिल (index.html की कतार बुलाती है) */
SBK.ok=function(no){if(!no)return;try{const a=JSON.parse(LS("se_bkp_ok")||"[]");if(!a.includes(no)){a.push(no);LS("se_bkp_ok",JSON.stringify(a.slice(-800)))}}catch(e){}
  /* फ़ाइल में कुछ हो तभी दोबारा लिखो (हर बिल पर फ़ाइल नहीं) */if(+SBK.st.n>0){clearTimeout(SBK._okT);SBK._okT=setTimeout(()=>SBK.backup().catch(()=>{}),4000)}};
SBK.readFile=async function(){let txt=LS("se_bkp_file")||"";
  if(has("bkpRead")){try{const r=await P().bkpRead({name:SBK.FILE()});if(r&&r.ok&&r.text){const a=parseF(r.text),b=parseF(txt);
    /* दोनों के टुकड़े मिलाओ (फ़ोन की याद मिटी हो तो फ़ाइल वाले बचें) */
    if(a&&(!b||a.chunks.length>=b.chunks.length))txt=r.text;else if(a&&b){const seen=new Set(b.chunks.map(c=>c.iv));a.chunks.forEach(c=>{if(!seen.has(c.iv))b.chunks.push(c)});txt=JSON.stringify(b)}}}catch(e){}}
  return parseF(txt)||{t:"vbe-bkp",v:1,org:SBK.org(),chunks:[]}};
function parseF(t){try{const j=JSON.parse(t);if(j&&j.t==="vbe-bkp"&&Array.isArray(j.chunks))return j}catch(e){}return null}
/* बैकअप लिखो: कतार के जो बिल फ़ाइल में नहीं, उनका नया टुकड़ा; जिन टुकड़ों के सारे बिल पक्के — हटाओ */
SBK.backup=async function(force){if(SBK._bk)return SBK._bk;SBK._bk=(async()=>{try{
  const o=OB(),F=await SBK.readFile();if(F.org&&F.org!==SBK.org())F.chunks=[];/* दूसरी संस्था की फ़ाइल कभी न मिले */
  const okS=SBK.okSet(),inQ=new Set(o.map(x=>x.bill&&x.bill.no));
  const have=new Set();F.chunks.forEach(c=>(c.nos||[]).forEach(n=>have.add(n)));
  const before=F.chunks.length;
  F.chunks=F.chunks.filter(c=>(c.nos||[]).some(n=>inQ.has(n)||!okS.has(n)));
  const add=o.filter(x=>x&&x.bill&&x.bill.no&&!have.has(x.bill.no));
  if(add.length){const items=add.map(x=>JSON.parse(JSON.stringify({bill:x.bill,done:x.done||{},localStock:!!x.localStock,err:x.err||null})));
    const by=(typeof S!=="undefined"&&S.uid)||"",bn=typeof biller==="function"?biller():"";
    const L=await SBK.lock(JSON.stringify({org:SBK.org(),by,byName:bn,ts:Date.now(),items}));
    F.chunks.push({ts:Date.now(),nos:add.map(x=>x.bill.no),n:add.length,sum:Math.round(add.reduce((s,x)=>s+(+x.bill.total||0),0)),byName:bn,...L})}
  if(!add.length&&F.chunks.length===before&&!force&&SBK.st.at)return true;
  F.org=SBK.org();F.dev=(window.SSW&&SSW.dev&&SSW.dev())||"";F.upd=Date.now();F.wa=SBK.WA();
  const txt=JSON.stringify(F);LS("se_bkp_file",txt);let where="फ़ोन की याद";
  if(has("bkpWrite")){const r=await P().bkpWrite({name:SBK.FILE(),text:txt});where=r&&r.where||where;
    /* पक्का: वापस पढ़कर देखो */
    const back=await P().bkpRead({name:SBK.FILE()});const B=back&&back.ok&&parseF(back.text);
    const got=new Set();(B?B.chunks:[]).forEach(c=>(c.nos||[]).forEach(n=>got.add(n)));
    if(!o.every(x=>got.has(x.bill.no)))throw new Error("फ़ाइल पढ़कर मिलान नहीं हुआ")}
  const n=F.chunks.reduce((s,c)=>s+(c.n||0),0);SBK.st={at:Date.now(),n,where,file:!!has("bkpWrite")};LS("se_bkp_st",JSON.stringify(SBK.st));return true}
  catch(e){SBK.st.err=String(e&&e.message||e).slice(0,80);return false}finally{SBK._bk=null}})();return SBK._bk};
/* इस फ़ोन के हर रुके बिल का बैकअप पक्का? */
SBK.covered=async function(){const o=OB();if(!o.length)return true;const F=await SBK.readFile();const got=new Set();F.chunks.forEach(c=>(c.nos||[]).forEach(n=>got.add(n)));
  if(!has("bkpWrite")){/* पुराना APK/ब्राउज़र: फ़ाइल WhatsApp से मालिक को गई हो तो पक्का */let w={};try{w=JSON.parse(LS("se_bkp_wa")||"{}")}catch(e){}const s=new Set(w.nos||[]);return o.every(x=>s.has(x.bill.no))}
  return o.every(x=>got.has(x.bill.no))};
/* 8️⃣ APK इंस्टॉल से पहले: पहले भेजो, फिर भी बचें तो बैकअप पक्का */
SBK.safe=async function(say){say=say||(()=>{});if(!OB().length)return true;
  if(navigator.onLine!==false){say("🔁 रुके बिल पहले भेज रहे…");try{await SBK.send()}catch(e){}}
  if(!OB().length)return true;
  say("🔐 रुके बिलों का ताले वाला बैकअप पक्का कर रहे…");try{await SBK.backup(true)}catch(e){}
  return await SBK.covered()};
/* 📤 मालिक को WhatsApp */
SBK.wa=async function(){const o=OB();
  try{await SBK.backup(true)}catch(e){}
  let F=await SBK.readFile();
  if(!F.chunks.length&&o.length){/* बैकअप न लिखा जा सका (पुराना APK) — सीधे ताले वाला टुकड़ा */try{const L=await SBK.lock(JSON.stringify({org:SBK.org(),by:(typeof S!=="undefined"&&S.uid)||"",byName:typeof biller==="function"?biller():"",ts:Date.now(),items:o.map(x=>({bill:x.bill,done:x.done||{},localStock:!!x.localStock}))}));
    F={t:"vbe-bkp",v:1,org:SBK.org(),chunks:[{ts:Date.now(),nos:o.map(x=>x.bill.no),n:o.length,sum:Math.round(o.reduce((s,x)=>s+(+x.bill.total||0),0)),...L}]}}catch(e){T("⚠ ताला नहीं लगा: "+(e.message||e));return false}}
  if(!F.chunks.length){T("✅ कोई रुका बिल नहीं — भेजने को कुछ नहीं");return false}
  F.upd=Date.now();const txt=JSON.stringify(F),n=F.chunks.reduce((s,c)=>s+(c.n||0),0),sum=F.chunks.reduce((s,c)=>s+(c.sum||0),0);
  const d=new Date(),p=x=>String(x).padStart(2,"0"),nm="VBE-ruke-bill-"+SBK.org()+"-"+p(d.getDate())+p(d.getMonth()+1)+"-"+p(d.getHours())+p(d.getMinutes());
  const msg="🔐 "+({bhairav:"भैरव",mh177:"177",sabji:"सब्ज़ी एक्सप्रेस"}[SBK.org()]||SBK.org())+" के रुके बिल: "+n+" (₹"+sum+") · "+(typeof biller==="function"?biller():"")+" · ताले वाली फ़ाइल — Claude/मालिक का फ़ोन ही खोल सकता है";
  const rec=()=>{const all=new Set();F.chunks.forEach(c=>(c.nos||[]).forEach(x=>all.add(x)));LS("se_bkp_wa",JSON.stringify({ts:Date.now(),nos:[...all]}))};
  if(nat()&&P()&&typeof P().shareFile==="function"){try{await P().shareFile({data:u8b64(txt),name:nm,mime:"application/octet-stream",ext:"vbe",pdf:false,phone:SBK.WA(),text:msg});rec();return true}catch(e){T("WhatsApp नहीं खुला: "+String(e.message||e).slice(0,60));return false}}
  /* ब्राउज़र: फ़ाइल डाउनलोड */
  try{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"application/octet-stream"}));a.download=nm+".vbe";document.body.appendChild(a);a.click();a.remove();rec();T("💾 फ़ाइल डाउनलोड हुई — WhatsApp पर "+SBK.WA()+" को भेजें");return true}catch(e){return false}};

/* ---------------- 4) 👑 मालिक की चाबी + चढ़ाना ---------------- */
SBK.ownerKey=async function(){if(!own()||typeof S==="undefined"||S.demo||!S.db||!S.settings||!cs()||SBK._ok)return;
  /* pub/obk: खुला हिस्सा सार्वजनिक भी (हिसाब-रिपो का Action पुराने टुकड़े इसी चाबी से दोबारा ताला लगाकर भेजता है) — एक बार लिखना, पढ़ाई 0 */
  const pubIt=o=>{if(LS("sbk_pobk")===o.kid)return;S.db.doc("pub/obk").set({kid:o.kid,pub:o.pub,ts:Date.now()}).then(()=>LS("sbk_pobk",o.kid)).catch(()=>{})};
  if(S.settings.obk&&S.settings.obk.pub){SBK._ok=1;pubIt(S.settings.obk);return}SBK._ok=1;
  try{const ref=S.db.doc("ownerCfg/obk");const g=await ref.get();let d=g.exists?g.data():null;
    if(!d||!d.pub||!d.priv){const kp=await cs().generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["encrypt","decrypt"]);
      d={kid:"o"+Date.now().toString(36),pub:b64(await cs().exportKey("spki",kp.publicKey)),priv:b64(await cs().exportKey("pkcs8",kp.privateKey)),ts:Date.now()};
      await ref.set(d)}
    await S.db.doc("settings/main").set({obk:{kid:d.kid,pub:d.pub}},{merge:true});pubIt(d)}catch(e){SBK._ok=0}};
SBK._pk=null;
SBK.priv=async function(){if(SBK._pk)return SBK._pk;const g=await S.db.doc("ownerCfg/obk").get();const d=g.exists?g.data():null;if(!d||!d.priv)throw new Error("मालिक की चाबी नहीं मिली");
  SBK._pk={kid:d.kid,k:await cs().importKey("pkcs8",unb(d.priv),{name:"RSA-OAEP",hash:"SHA-256"},false,["decrypt"])};return SBK._pk};
SBK.openChunk=async function(c){const K=await SBK.priv();const w=(c.k||[]).find(x=>x.to==="owner"&&x.kid===K.kid);if(!w)throw new Error("यह टुकड़ा मालिक की चाबी से पहले का है — Claude हिसाब-रिपो से दोबारा ताला लगाकर भेजेगा");
  const raw=await cs().decrypt({name:"RSA-OAEP"},K.k,unb(w.wk));const ak=await cs().importKey("raw",raw,"AES-GCM",false,["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await cs().decrypt({name:"AES-GCM",iv:unb(c.iv)},ak,unb(c.ct))))};
/* फ़ाइल चढ़ाओ — दोहराव कभी नहीं (बिल का doc पहले से = छोड़ो) */
SBK.importText=async function(txt){if(!own()||typeof S==="undefined"||!S.db||S.demo)throw new Error("सिर्फ़ मालिक के फ़ोन से");
  const F=parseF(txt);if(!F)throw new Error("यह VBE बिल-बैकअप फ़ाइल नहीं");if(F.org&&F.org!==SBK.org())throw new Error("⛔ यह दूसरी संस्था ("+F.org+") की फ़ाइल है — यहाँ नहीं चढ़ेगी");
  let add=0,dup=0,bad=0,lock=0;const why=[];
  for(const c of F.chunks){let J;try{J=await SBK.openChunk(c)}catch(e){lock+=c.n||0;why.push(String(e.message||e));continue}
    if(J.org&&J.org!==SBK.org()){bad+=(J.items||[]).length;continue}
    for(const it of J.items||[]){const b=it&&it.bill;if(!b||!b.no||!b.date){bad++;continue}
      try{const g=await S.db.collection("days/"+b.date+"/bills").doc(b.no).get();if(g.exists){dup++;continue}
        await commitBill({bill:b,done:{},localStock:true});add++}catch(e){bad++;why.push(String(e&&(e.code||e.message)||e).slice(0,60))}}}
  return {add,dup,bad,lock,why:why.slice(0,3)}};
SBK.pick=function(){const i=document.createElement("input");i.type="file";i.accept=".vbe,application/octet-stream,*/*";
  i.onchange=async()=>{const f=i.files&&i.files[0];if(!f)return;try{T("📥 फ़ाइल खोल रहे…");const r=await SBK.importText(await f.text());SBK.say(r)}catch(e){T("⚠ "+String(e.message||e).slice(0,120))}};i.click()};
SBK.say=function(r){T("📥 "+r.add+" बिल चढ़ाए · "+r.dup+" पहले से थे"+(r.lock?" · 🔒 "+r.lock+" मालिक-चाबी से नहीं खुले (Claude हिसाब-रिपो से चढ़ाएगा)":"")+(r.bad?" · ⚠ "+r.bad+" नहीं चढ़े":""));SBK.last=r};
/* Claude ने scripts/obk.py से रखी फ़ाइलें: claude-data/claude/obk/index.json (GitHub raw — Firebase पढ़ाई 0) */
SBK.pull=async function(){const c=(window.SAK&&SAK.cfg&&SAK.cfg())||null;if(!own()||!c||typeof S==="undefined"||!S.db||S.demo||navigator.onLine===false||SBK._pl)return;SBK._pl=1;
  try{const raw="https://raw.githubusercontent.com/"+c.repo+"/claude-data/claude/obk/";
    const r=await fetch(raw+"index.json?t="+Date.now(),{cache:"no-store"});if(!r.ok)return;const ix=await r.json();
    let seen={};try{seen=JSON.parse(LS("sbk_seen")||"{}")}catch(e){}
    for(const f of (ix.files||[]).slice(-30)){const nm=String(f.name||"");if(!/^[\w.-]+\.vbe$/.test(nm)||seen[nm])continue;
      try{const x=await fetch(raw+nm+"?t="+(f.ts||0),{cache:"no-store"});if(!x.ok)continue;const res=await SBK.importText(await x.text());
        seen[nm]=Date.now();LS("sbk_seen",JSON.stringify(seen));if(res.add||res.dup||res.lock)SBK.say(res)}catch(e){}}}
  catch(e){}finally{SBK._pl=0}};

/* ---------------- 5) कार्ड (☰ → 🔄 ऐप की जाँच) ---------------- */
SBK.cardHTML=function(){const n=OB().length,r=SBK.reason(SBK.code());
  return `<div class="sbkcard">${n?`<p style="margin:0 0 4px"><b>⏳ ${n} बिल भेजने बाकी</b> — ${E(r.t)}</p>${r.do?`<p class="note" style="margin:0 0 6px">👉 ${E(r.do)}</p>`:""}`:`<p style="margin:0 0 6px"><b style="color:var(--leaf)">✅ इस फ़ोन का हर बिल सर्वर पर है</b></p>`}
    <div class="nbk-b"><button type="button" data-sbk="send">🔁 अभी दोबारा भेजें</button><button type="button" data-sbk="net">📶 नेट दोबारा जोड़ें</button><button type="button" data-sbk="wa">📤 रुके बिल मालिक को भेजें</button></div>
    <p class="note" style="margin:6px 0 0">🔐 ताले वाला बैकअप: ${SBK.st.at?E(SBK.st.n)+" बिल · "+E(ago(SBK.st.at))+" · "+E(SBK.st.where||""):"अभी कोई नहीं"}${has("bkpWrite")?" (फ़ोन के Downloads/VBE-बिल-बैकअप में — अपडेट/कैश-सफ़ाई में नहीं मिटता)":""}</p>
    ${own()?`<button type="button" class="big ghost" data-sbk="imp" style="margin-top:6px">📥 रुके बिल की फ़ाइल चढ़ाएँ (साथी ने भेजी)</button><p class="note" style="margin:4px 0 0">${typeof S!=="undefined"&&S.settings&&S.settings.obk?"🔑 मालिक की चाबी लगी है":"🔑 मालिक की चाबी बन रही है…"} · दोहराव नहीं होता (बिल-नंबर से जाँच)</p>`:""}</div>`};

/* ---------------- क्लिक ---------------- */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-sbk]");if(!b)return;const k=b.dataset.sbk;
  const re=()=>{try{typeof netbar==="function"&&netbar()}catch(x){}};
  if(k==="send")SBK.send().finally(re);
  else if(k==="net")SBK.net().finally(re);
  else if(k==="wa")SBK.wa();
  else if(k==="save")SBK.backup(true).then(ok=>{T(ok?"🔐 बैकअप पक्का — "+(SBK.st.where||""):"⚠ बैकअप नहीं बना: "+(SBK.st.err||""));re()});
  else if(k==="imp")SBK.pick();
  else if(k==="set-net"&&has("openSettings"))P().openSettings({what:"net"}).catch(()=>{});
  else if(k==="set-air"&&has("openSettings"))P().openSettings({what:"air"}).catch(()=>{})});
/* कतार में बिल हों तो बैकअप (हर 2 मिनट जाँच; बदला हो तभी लिखो) · मालिक: चाबी + Claude की रखी फ़ाइलें */
setInterval(()=>{try{if(OB().length)SBK.backup()}catch(e){}},120000);
setTimeout(()=>{try{if(OB().length)SBK.backup()}catch(e){}},15000);
setTimeout(()=>{SBK.ownerKey().catch(()=>{});SBK.pull().catch(()=>{})},20000);
setInterval(()=>{if(!document.hidden){SBK.ownerKey().catch(()=>{});SBK.pull().catch(()=>{})}},30*60000);
})();
