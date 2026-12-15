/* 📲 SAK — ऐप की जाँच: वेब-अपडेट + नया APK ऐप के अंदर से (13-12-2026, विक्रम जी)
   • ऐप खुलते ही (और ☰ → 🔄 ऐप की जाँच / सेटिंग में) GitHub Releases का latest देखो — सिर्फ़ इसी संस्था का रिपो
     (web/config.js → apk:{repo,name,pkg}; 177, भैरव और सब्ज़ी के अपने-अपने, कभी न मिलें; फ़ोन का package अलग हो तो कुछ नहीं)।
   • नया APK हो तो ऊपर पट्टी "नया ऐप (APK v1.___) — ⬇ डाउनलोड करें"; रिलीज़ में "ज़रूरी" (build.yml: Java/Manifest/NATIVE_MIN बदले) = लाल पट्टी।
   • बटन → पहले रुके बिल (SBK.safe: "अभी भेजें", न जाएँ तो ताले वाला बैकअप पक्का) → APK ऐप के अंदर डाउनलोड (BtPrinter.apkGet:
     package + नया संस्करण जाँच) → Android की इंस्टॉल-स्क्रीन (apkOpen)। हमेशा ऊपर से इंस्टॉल — "पुराना ऐप हटाओ" कभी नहीं।
     पुराने APK (जिनमें apkGet नहीं) = ब्राउज़र में वही पक्का लिंक + हिंदी में तरीका।
   • GitHub API: 60 बार/घंटा/IP की मुफ़्त सीमा — इसलिए 3 घंटे में एक बार (बटन से तुरंत)। Firebase की कोई पढ़ाई नहीं।
   • presence में apk (versionCode) → मालिक को हर फ़ोन का APK + वेब संस्करण (पुराना = लाल), SAK.phonesHTML।
   जाँच: tests/apk.py (नकली प्लगइन + नकली GitHub) */
(function(){
"use strict";
const SAK=window.SAK={};
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}};
const P=()=>{try{return window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.BtPrinter}catch(e){return null}};
const nat=()=>!!(window.SE&&SE.isNative);
const has=f=>{const p=P();return !!(p&&typeof p[f]==="function"&&nat())};
const E=s=>typeof esc==="function"?esc(s):String(s==null?"":s);
const T=m=>{try{toast(m)}catch(e){}};
const own=()=>typeof S!=="undefined"&&!!S.isOwner;
SAK.cfg=function(){const c=(window.SE_CONFIG||{}).apk;if(!c||!/^[\w.-]+\/[\w.-]+$/.test(c.repo||"")||!/^[\w.-]+\.apk$/.test(c.name||""))return null;return c};
/* हमेशा एक ही पक्का लिंक (सबसे नया APK) */
SAK.link=function(){const c=SAK.cfg();return c?`https://github.com/${c.repo}/releases/latest/download/${c.name}`:""};
SAK.tagCode=t=>{const m=/^app-v\d+\.(\d+)\./.exec(String(t||""));return m?+m[1]:0};
/* इस फ़ोन का APK: versionCode (= GitHub run नंबर) */
SAK.mine=null;
SAK.me=async function(){if(SAK.mine)return SAK.mine;if(!nat())return null;
  try{if(has("apkInfo")){const r=await P().apkInfo();SAK.mine={code:+r.code||0,pkg:r.pkg||"",can:r.can!==false,sdk:+r.sdk||0,inst:true};}
    else{const A=window.SENative&&SENative.App;if(A&&A.getInfo){const i=await A.getInfo();SAK.mine={code:+i.build||0,pkg:i.id||"",can:null,inst:false}}}}catch(e){}
  if(SAK.mine)LS("sak_me",String(SAK.mine.code));return SAK.mine};
SAK.myCode=()=>SAK.mine?SAK.mine.code:(+LS("sak_me")||0);
/* संस्था-पहरा: फ़ोन का ऐप इसी संस्था का हो */
SAK.orgOk=function(){const c=SAK.cfg(),m=SAK.mine;return !!(c&&(!m||!m.pkg||!c.pkg||m.pkg===c.pkg))};
/* GitHub Releases latest */
SAK.rel=null;try{SAK.rel=JSON.parse(LS("sak_rel")||"null")}catch(e){}
SAK.check=async function(force){const c=SAK.cfg();if(!c)return null;
  if(!force&&SAK.rel&&SAK.rel.repo===c.repo&&Date.now()-(SAK.rel.at||0)<3*3600e3){SAK.bar();return SAK.rel}
  if(navigator.onLine===false){SAK.bar();return SAK.rel}
  try{const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),12000);
    const r=await fetch(`https://api.github.com/repos/${c.repo}/releases/latest`,{signal:ctl.signal,cache:"no-store",headers:{Accept:"application/vnd.github+json"}});clearTimeout(tm);
    if(!r.ok)throw new Error("GitHub "+r.status);const j=await r.json();
    const a=(j.assets||[]).find(x=>x&&x.name===c.name);const pre=`https://github.com/${c.repo}/releases/download/`;
    const url=a&&String(a.browser_download_url||"");
    if(!url||!url.startsWith(pre))throw new Error("इस संस्था का APK नहीं मिला");
    const body=String(j.body||"");
    SAK.rel={repo:c.repo,tag:String(j.tag_name||""),code:SAK.tagCode(j.tag_name),url,size:+a.size||0,zaruri:/ज़रूरी|ZARURI/.test(body),
      why:((/ज़रूरी[^\n]*/.exec(body)||[""])[0]).slice(0,120),ts:Date.parse(j.published_at||"")||0,at:Date.now()};
    LS("sak_rel",JSON.stringify(SAK.rel));SAK.err=""}
  catch(e){SAK.err=String(e&&e.name==="AbortError"?"GitHub से जवाब नहीं आया":(e.message||e)).slice(0,80)}
  SAK.bar();return SAK.rel};
/* नया APK है? */
SAK.isNew=function(){const r=SAK.rel,m=SAK.mine;return !!(nat()&&SAK.orgOk()&&r&&r.code&&m&&m.code&&r.code>m.code)};
SAK.vtxt=r=>"v1."+(r&&r.code||"?");
/* ⬆ ऊपर पट्टी */
SAK.bar=function(){const el=document.getElementById("sakBar");if(!el)return;
  if(!SAK.isNew()){el.hidden=true;el.innerHTML="";return}
  const r=SAK.rel,zk="sak_x_"+r.tag;const x=+LS(zk)||0;
  if(x&&Date.now()-x<(r.zaruri?2:24)*3600e3){el.hidden=true;return}
  el.className="sakbar"+(r.zaruri?" zr":"");el.setAttribute("role","status");
  el.innerHTML=`<span>${r.zaruri?"🔴 <b>ज़रूरी</b> · ":"📲 "}नया ऐप (APK ${E(SAK.vtxt(r))})${SAK.busy?" — ⏳ "+E(SAK.busy):""}</span>
    <button type="button" class="sak-go" data-sak="get"${SAK.busy?" disabled":""}>⬇ डाउनलोड करें</button><button type="button" class="sak-x" data-sak="x" aria-label="अभी नहीं">✕</button>`;
  el.hidden=false};
/* ☰ / सेटिंग का कार्ड */
SAK.cardHTML=function(){const c=SAK.cfg(),r=SAK.rel,m=SAK.mine;
  if(!c)return "";
  const myv=m&&m.code?"v1."+m.code:nat()?"—":"(वेब — APK नहीं)";
  const st=!nat()?`<span class="note">यह ब्राउज़र है — APK सिर्फ़ Android फ़ोन में</span>`
    :SAK.isNew()?`<b class="${r.zaruri?"sak-red":""}">${r.zaruri?"🔴 ज़रूरी: ":"📲 "}नया APK ${E(SAK.vtxt(r))} आया है</b>`
    :r&&r.code&&m&&m.code?`<b style="color:var(--leaf)">✅ APK सबसे नया है</b>`:`<span class="note">${SAK.err?"⚠ "+E(SAK.err):"⏳ जाँच…"}</span>`;
  const perm=nat()&&m&&m.can===false?`<p class="note sak-red" style="margin:4px 0">⚠ "इस ऐप से इंस्टॉल" की अनुमति अभी बंद है — बटन दबाने पर Android पूछेगा: <b>सेटिंग → "इस स्रोत से अनुमति दें" चालू करें</b> → पीछे आएँ।</p>`:"";
  return `<div class="sakcard" id="sakCard"><div class="sak-row"><span>📱 इस फ़ोन का APK: <b>${E(myv)}</b></span><span>🌐 वेब: <b>${E((window.SE&&SE.version)||"")}</b></span></div>
    <div class="sak-row">${st}</div>${perm}
    <div class="sak-btns">${nat()&&SAK.isNew()?`<button type="button" class="big${r.zaruri?" sak-zbtn":""}" data-sak="get"${SAK.busy?" disabled":""}>⬇ नया APK डाउनलोड + इंस्टॉल</button>`:""}
      <button type="button" class="big ghost" data-sak="chk">🔍 APK जाँचें</button></div>
    <p class="note sak-msg" style="margin:6px 0 0">${SAK.busy?"⏳ "+E(SAK.busy):"हमेशा ऊपर से इंस्टॉल — पुराना ऐप कभी न हटाएँ, बिल/डेटा सुरक्षित रहते हैं"}</p>
    ${c?`<p class="note" style="margin:4px 0 0;word-break:break-all">पक्का लिंक: ${E(SAK.link())}</p>`:""}</div>`};
SAK.redraw=function(){SAK.bar();document.querySelectorAll("#sakCard").forEach(x=>{const d=document.createElement("div");d.innerHTML=SAK.cardHTML();if(d.firstElementChild)x.replaceWith(d.firstElementChild)})};
SAK.say=function(m){SAK.busy=m||"";SAK.redraw()};
/* 🔄 ऐप की जाँच — एक शीट: वेब-अपडेट + APK + रुके बिल */
SAK.open=async function(){const sh=document.getElementById("sheet");if(!sh)return;
  sh.innerHTML=`<div class="scrim" data-close><div class="sheet px sak-sh" role="dialog" aria-label="ऐप की जाँच"><div class="grab"></div>
    <div class="sh-head"><div><h3>🔄 ऐप की जाँच</h3><span class="note">वेब-अपडेट · नया APK · रुके बिल</span></div><button class="x" data-close aria-label="बंद करें">✕</button></div>
    <div class="card2"><h3>🌐 वेब-अपडेट</h3>${typeof updBoxHTML==="function"?updBoxHTML():""}</div>
    <div class="card2"><h3>📲 APK (पूरा ऐप)</h3>${SAK.cardHTML()}</div>
    ${window.SBK&&SBK.cardHTML?`<div class="card2"><h3>⏳ बिल भेजने की हालत</h3>${SBK.cardHTML()}</div>`:""}
    ${own()?`<div class="card2"><h3>📱 सब फ़ोन के संस्करण</h3>${SAK.phonesHTML()}</div>`:""}</div></div>`;
  sh.onclick=e=>{if(e.target.matches("[data-close]")||e.target.closest("[data-close].x")){if(typeof closeSheet==="function")closeSheet();return}
    if(e.target.closest("[data-updnow]")&&typeof runUpdate==="function"){runUpdate();return}};
  await SAK.me();SAK.check(true).then(()=>SAK.redraw())};
/* पुराना APK: ब्राउज़र में पक्का लिंक (Capacitor बाहर का पता ब्राउज़र में खोलता है) */
SAK.openLink=function(u){try{const a=document.createElement("a");a.href=u;a.target="_blank";a.rel="noopener";document.body.appendChild(a);a.click();a.remove()}catch(e){location.href=u}};
SAK.help=function(html){const sh=document.getElementById("sheet");if(!sh)return;
  sh.innerHTML=`<div class="scrim" data-close><div class="sheet px" role="dialog" aria-label="नया ऐप कैसे लगाएँ"><div class="grab"></div>
    <div class="sh-head"><h3>📲 नया ऐप कैसे लगाएँ</h3><button class="x" data-close aria-label="बंद करें">✕</button></div>${html}
    <button class="big ghost" data-close>ठीक है</button></div></div>`;
  sh.onclick=e=>{if(e.target.matches("[data-close]")||e.target.closest("[data-close]")){if(typeof closeSheet==="function")closeSheet()}}};
SAK.STEPS=`<ol class="sak-steps"><li>नीचे <b>"इंस्टॉल"</b> (या <b>"अपडेट"</b>) दबाएँ।</li>
  <li>पहली बार Android पूछे "इस स्रोत से ऐप इंस्टॉल नहीं कर सकते" → <b>सेटिंग</b> → <b>"इस स्रोत से अनुमति दें"</b> चालू → पीछे (◀) आएँ → फिर <b>इंस्टॉल</b>।</li>
  <li>❌ पुराना ऐप <b>कभी न हटाएँ</b> — ऊपर से इंस्टॉल करें, बिल/डेटा नहीं मिटते।</li><li>इंस्टॉल के बाद <b>"खोलें"</b> दबाएँ।</li></ol>`;
/* ⬇ डाउनलोड + इंस्टॉल */
SAK.get=async function(){if(SAK._run)return;const c=SAK.cfg();if(!c)return;await SAK.me();if(!SAK.rel)await SAK.check(true);
  const r=SAK.rel;if(!r||!r.url){T("नया APK नहीं मिला — नेट जाँचें");return}
  if(!SAK.orgOk()){T("⛔ यह फ़ोन दूसरी संस्था का ऐप है — APK नहीं लगेगा");return}
  if(typeof S!=="undefined"&&S.saving){T("बिल सेव हो रहा है — एक पल रुकें");return}
  SAK._run=1;
  try{
    /* 8️⃣ इंस्टॉल से पहले: रुके बिल भेजो; न जाएँ तो ताले वाला बैकअप पक्का — तभी आगे */
    if(window.SBK&&SBK.safe){SAK.say("रुके बिल पहले भेज रहे…");const ok=await SBK.safe(m=>SAK.say(m));if(!ok){SAK.say("");T("⛔ रुके बिलों का बैकअप नहीं बना — इंस्टॉल रोका (बिलिंग चालू है)। ⏳ पट्टी से 📤 मालिक को भेजें, फिर दोबारा दबाएँ");return}}
    if(!has("apkGet")){/* पुराना APK: ब्राउज़र से */
      SAK.say("");SAK.openLink(SAK.link());
      SAK.help(`<p>फ़ोन के ब्राउज़र में नया ऐप (${E(SAK.vtxt(r))}) डाउनलोड हो रहा है। पूरा होने पर ऊपर की सूचना या <b>Downloads</b> में <b>${E(c.name)}</b> दबाएँ।</p>${SAK.STEPS}
        <p class="note">इस बार के बाद हर नया APK ऐप के अंदर से ही आएगा।</p>`);return}
    let h=null;try{h=await P().addListener("apkProgress",e=>{const pc=+e.pc;SAK.say(pc>=0?"⬇ नया ऐप आ रहा है… "+pc+"%":"⬇ नया ऐप आ रहा है… "+Math.round((+e.got||0)/1048576)+" MB")})}catch(e){}
    SAK.say("⬇ नया ऐप आ रहा है…");let g;
    try{g=await P().apkGet({url:r.url,repo:c.repo})}finally{try{h&&h.remove()}catch(e){}}
    if(g&&SAK.mine&&+g.code<=SAK.mine.code){SAK.say("");T("✅ यह APK पहले से लगा है");return}
    /* डाउनलोड के बीच बिल बने हों तो फिर से पक्का */
    if(window.SBK&&SBK.safe){const ok=await SBK.safe(m=>SAK.say(m));if(!ok){SAK.say("");T("⛔ रुके बिलों का बैकअप नहीं बना — इंस्टॉल रोका");return}}
    SAK.say("✨ इंस्टॉल-स्क्रीन खुल रही है…");
    try{const o=await P().apkOpen();SAK.help(`${o&&o.can===false?`<p class="sak-red"><b>पहली बार:</b> Android अनुमति माँगेगा — नीचे दूसरा कदम देखें।</p>`:""}${SAK.STEPS}`)}
    catch(e){T("इंस्टॉल-स्क्रीन नहीं खुली: "+String(e.message||e).slice(0,80));SAK.openLink(SAK.link())}
    SAK.say("")}
  catch(e){SAK.say("");T("⚠ "+String(e&&e.message||e).slice(0,120)+" — थोड़ी देर बाद दोबारा दबाएँ");try{window.SEW&&SEW.report("APK डाउनलोड नहीं: "+String(e&&e.message||e).slice(0,120),{})}catch(x){}}
  finally{SAK._run=0;SAK.redraw()}};
/* 📱 मालिक: हर फ़ोन का APK + वेब संस्करण (presence से — कोई नई पढ़ाई नहीं) */
SAK.phonesHTML=function(){if(!own())return "";const L=((typeof S!=="undefined"&&S.presence)||[]).filter(p=>p&&p.name&&Date.now()-(+p.ts||0)<7*864e5);
  if(!L.length)return `<p class="note">अभी कोई फ़ोन नहीं दिखा।</p>`;
  const r=SAK.rel,top=r&&r.code||0;const wv=[window.SE&&SE.version,...L.map(p=>p.ver)].filter(Boolean).sort((a,b)=>vcmp(b,a))[0]||"";
  const rows=L.sort((a,b)=>(+b.ts||0)-(+a.ts||0)).map(p=>{const ap=+p.apk||0,oa=top&&ap&&ap<top,ow=p.ver&&wv&&vcmp(p.ver,wv)<0;
    return `<tr class="${oa||ow?"sak-old":""}"><td>${E(p.name)}${p.owner?" 👑":""}<div class="note">${E(p.dev||"")}</div></td>
      <td class="${oa?"sak-red":""}">${ap?"v1."+ap:"—"}${oa?" ⬆":""}</td><td class="${ow?"sak-red":""}">${E(p.ver||"—")}${ow?" ⬆":""}</td></tr>`}).join("");
  return `<table class="sak-tbl"><tr><th>फ़ोन</th><th>APK</th><th>वेब</th></tr>${rows}</table>
    <p class="note" style="margin:4px 0 0">लाल = पुराना${top?" (सबसे नया APK v1."+top+")":""} · उस फ़ोन पर ☰ → 🔄 ऐप की जाँच दबाएँ</p>`};
function vcmp(a,b){const x=String(a||"").split(/\D+/).map(Number),y=String(b||"").split(/\D+/).map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}
SAK.vcmp=vcmp;
/* क्लिक */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-sak]");if(!b)return;const k=b.dataset.sak;
  if(k==="get")SAK.get();
  else if(k==="x"){if(SAK.rel)LS("sak_x_"+SAK.rel.tag,String(Date.now()));SAK.bar()}
  else if(k==="chk"){SAK.say("🔍 GitHub पर देख रहे…");SAK.mine=null;SAK.me().then(()=>SAK.check(true)).then(()=>{SAK.say("");if(!SAK.isNew()&&!SAK.err)T("✅ APK सबसे नया है")})}
  else if(k==="perm"&&has("apkPerm"))P().apkPerm({open:true}).catch(()=>{})});
/* ☰ में */
function addMenu(){if(window.SMN&&SMN.ACTS&&!SMN.ACTS.some(a=>a.k==="apk"))SMN.ACTS.push({k:"apk",i:"🔄",t:"ऐप की जाँच",d:"वेब-अपडेट · नया APK · रुके बिल",g:"aur",run:()=>SAK.open(),need:"SAK",kw:"update apk app naya version jaanch upgrade install ruke bill"})}
addMenu();
/* खुलते ही (8 से. बाद, ताकि बिलिंग पहले) और फ़ोन पर लौटते ही (3 घंटे की याद) */
SAK.start=async function(){addMenu();await SAK.me();SAK.check(false)};
setTimeout(()=>{SAK.start().catch(()=>{})},8000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)SAK.check(false).catch(()=>{})});
})();
