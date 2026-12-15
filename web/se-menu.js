/* ☰ सब काम — एक जगह, खोज के साथ (15-12-2026, योजना 🟢13c; 177 के SMN का छोटा सब्ज़ी रूप)
   कुछ भी छिपता/मिटता नहीं — यह सिर्फ़ एक और रास्ता है: टैब, काम, रिपोर्ट, सेटिंग के हिस्से, और मॉड्यूल के जोड़े काम (SMN.ACTS)।
   साथी को सिर्फ़ उसके काम दिखते हैं (रिपोर्ट/सेटिंग/मालिक वाले नहीं)। मॉड्यूल जोड़ें: SMN.ACTS.push({k,i,t,d,g,run,need,own,kw}) */
(function(){
const SMN=window.SMN=window.SMN||{};SMN.ACTS=SMN.ACTS||[];
const $=s=>document.querySelector(s);
const E=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const own=()=>typeof S!=="undefined"&&!!S.isOwner;
/* खोज: छोटे अक्षर, बिंदी/हलंत/नुक़्ता/खाली जगह हटाकर, दोहरा अक्षर एक — "गल्ला" = "गला", "galla" kw से */
const nz=s=>String(s||"").toLowerCase().replace(/[ऀ-ः़्‌‍\s·\-_/(),.:]/g,"").replace(/(.)\1+/g,"$1");
const go=t=>()=>{S.tab=t;showTab();window.scrollTo(0,0)};
const TABKW={bill:"billing bill bechna grahak",kharid:"kharid purchase mandi dukan",udhar:"udhar khata credit sanstha",bills:"aaj ke bill raddi cancel",
  day:"din hisab galla kharcha raat stock",label:"label barcode tag chapai",route:"route naksha map gaadi jagah",report:"report hisab munafa",set:"setting rate bhav saathi photo"};
const TABI={bill:"🧾",kharid:"🛒",udhar:"📒",bills:"📋",day:"📅",label:"🏷️",route:"🗺️",report:"📊",set:"⚙️"};
SMN.G=[["tab","🗂️ टैब"],["kaam","⚡ रोज़ के काम"],["rep","📊 रिपोर्ट"],["set","⚙️ सेटिंग के हिस्से"],["aur","🧰 और"]];
/* रोज़ के काम — सिर्फ़ जो इस ऐप में सच में हैं (need = window पर वह चीज़ हो) */
SMN.FIX=[
  {k:"prn",i:"🖨️",t:"बिल का प्रिंटर",d:"जोड़ें · छोटी पर्ची · तेज़ पर्ची · QR जाँच",g:"kaam",run:()=>prnSheet(),fn:"prnSheet",kw:"printer parchi chapai bluetooth qr"},
  {k:"galla",i:"💵",t:"गल्ला गिनती",d:"अभी गल्ले का पैसा गिनें",g:"kaam",run:()=>SF.gcSheet(),need:"SF.gcSheet",kw:"galla ginti cash paisa note"},
  {k:"night",i:"🌙",t:"रात का बचा माल",d:"हर सामान की गिनती + खराबी",g:"kaam",run:()=>SF.nightSheet(),need:"SF.nightSheet",kw:"raat stock bacha maal kharabi waste ginti"},
  {k:"who",i:"👤",t:"मेरा नाम · ऐप अपडेट · लॉग-आउट",d:"इस फ़ोन पर किसके नाम से बिल",g:"kaam",run:()=>$("#who").click(),kw:"naam login logout update version biller"},
  {k:"claude",i:"🧑‍💼",t:"Claude को दिन का डेटा",d:"ताले में भेजें · ऑडिट देखें",g:"aur",run:()=>SCL.open(),need:"SCL.open",own:1,kw:"claude data audit bhejo"},
  {k:"qr",i:"📲",t:"ग्राहक का QR कार्ड",d:"घर-घर/गाड़ी पर लगाने को",g:"aur",run:()=>SX.qrCard(),need:"SX.qrCard",own:1,kw:"qr card order online grahak"}
];
const has=p=>{if(!p)return true;try{return p.split(".").reduce((o,k)=>o&&o[k],window)!=null}catch(e){return false}};
function reps(){if(!own())return [];
  if(!S._reps&&typeof renderReport==="function"){try{renderReport()}catch(e){}}
  return (S._reps||[]).map(r=>({k:"r:"+r.id,i:r.ic,t:r.t,d:"रिपोर्ट",g:"rep",kw:"report "+r.id,
    run:()=>{if(r.tab){S.tab=r.tab;showTab()}else{S.tab="report";S.repSel=r.id;showTab()}window.scrollTo(0,0)}}))}
function sets(){if(!own())return [];const P=$("#p-set");if(!P)return [];
  if(!P.querySelector(".card2")&&typeof renderSettings==="function"){try{renderSettings()}catch(e){}}
  const H=[...P.querySelectorAll(":scope > .card2 > h3, :scope > h3, :scope > details > summary")].map(h=>h.textContent.replace(/\s+/g," ").trim()).filter(Boolean);
  const seen={};return H.filter(t=>!seen[t]&&(seen[t]=1)).map((t,i)=>{const m=t.match(/^(\p{Extended_Pictographic}️?)\s*/u);
    return {k:"s:"+i,i:m?m[1]:"⚙️",t:(m?t.slice(m[0].length):t).slice(0,60),d:"सेटिंग",g:"set",kw:"setting",
      run:()=>{S.tab="set";showTab();setTimeout(()=>{const h=[...document.querySelectorAll("#p-set h3,#p-set summary")].find(x=>x.textContent.replace(/\s+/g," ").trim()===t);
        if(h)(h.closest(".card2,details")||h).scrollIntoView({block:"start"})},60)}}})}
SMN.list=function(){const L=[];
  try{(typeof tabsList==="function"?tabsList():[]).forEach(([id,t])=>L.push({k:"t:"+id,i:TABI[id]||"🗂️",t:t,d:"टैब",g:"tab",run:go(id),kw:TABKW[id]||id}))}catch(e){}
  SMN.FIX.concat(SMN.ACTS).forEach(a=>{if(a.own&&!own())return;if(a.need&&!has(a.need))return;if(a.fn&&typeof window[a.fn]!=="function")return;L.push(a)});
  try{L.push(...reps())}catch(e){}try{L.push(...sets())}catch(e){}
  return L};
SMN.find=function(q,L){L=L||SMN.list();const z=nz(q);if(!z)return L;return L.filter(a=>nz([a.t,a.d,a.kw,a.g].join(" ")).includes(z))};
const row=a=>`<button type="button" class="li smn-r" data-smn="${E(a.k)}"><i aria-hidden="true">${a.i||"•"}</i><span class="mid"><b>${E(a.t)}</b>${a.d?`<small>${E(a.d)}</small>`:""}</span><em aria-hidden="true">›</em></button>`;
SMN.body=function(q){const L=SMN.find(q,SMN._L);if(!L.length)return `<div class="empty">"${E(q)}" — कुछ नहीं मिला। दूसरे शब्द से खोजें (हिंदी या English)</div>`;
  return SMN.G.map(([g,t])=>{const R=L.filter(a=>a.g===g);return R.length?`<div class="smn-g"><h4>${t} <span>${R.length}</span></h4>${R.map(row).join("")}</div>`:""}).join("")};
SMN.open=function(){SMN._L=SMN.list();
  $("#sheet").innerHTML=`<div class="scrim" data-close><div class="sheet px smn" role="dialog" aria-label="सब काम"><div class="grab"></div>
  <div class="sh-head"><div><h3>☰ सब काम</h3><span class="note">कोई भी काम/रिपोर्ट/सेटिंग नाम से खोजें</span></div><button class="x" data-close aria-label="बंद करें">✕</button></div>
  <input type="search" id="smnQ" class="smn-q" placeholder="🔍 खोजें — गल्ला, प्रिंटर, खराबी, report…" aria-label="काम खोजें" autocomplete="off">
  <div id="smnL">${SMN.body("")}</div></div></div>`;
  const sh=$("#sheet");
  sh.onclick=e=>{if(e.target.matches("[data-close]")||e.target.closest(".x[data-close]")){closeSheet();return}
    const b=e.target.closest("[data-smn]");if(!b)return;const a=(SMN._L||[]).find(x=>x.k===b.dataset.smn);closeSheet();
    if(a&&a.run){try{a.run()}catch(err){if(window.SEW&&SEW.report)SEW.report("☰ "+a.k+": "+(err&&err.message||err));if(typeof toast==="function")toast("यह काम अभी नहीं खुला — दोबारा दबाएँ")}}};
  sh.oninput=e=>{if(e.target.id==="smnQ")$("#smnL").innerHTML=SMN.body(e.target.value)}};
/* ☰ बटन ऊपर 👤 से पहले */
SMN.mount=function(){if($("#smnBtn"))return;const w=$("#who");if(!w)return;
  w.insertAdjacentHTML("beforebegin",`<button class="who smn-b" id="smnBtn" type="button" aria-label="सब काम — खोजें">☰</button>`);
  $("#smnBtn").onclick=()=>SMN.open()};
SMN.mount();
})();
