/* 🕵️ ऑडिटर की नज़र — सब्ज़ी एक्सप्रेस (15-12-2026, 177 के se-audit.js से, सब्ज़ी के अपने डेटा पर) — window.SAU
   सिर्फ़ मालिक के फ़ोन पर, रिपोर्ट की ऊपर वाली पट्टी में:
   1) 🔢 बिल नंबर का क्रम टूटा (नंबर बना पर बिल नहीं मिला)   2) साथी-वार जोखिम: रद्द · बाद में बदला · छूट · भाव बदला · मुफ़्त · 🅧 XYZ ·
   हटाया सामान · खराबी · गल्ला कम · बिना कारण पैसा निकला · बहुत कम भाव (🔴)   3) ✏️ आज भाव बदले (पूरी सूची).
   ⛔ बिलिंग कभी नहीं रुकती — यह कार्ड सिर्फ़ पढ़ता है, कोई नई Firestore पढ़ाई नहीं (जो डेटा फ़ोन में पहले से है वही)।
   🔕 घंटी चुप: कोई बीप/झटका नहीं — नई 🔴 बातें सिर्फ़ ऐप खोलने पर ownerOpenNote की एक सूचना में (28-11 का सब्ज़ी नियम)।
   ये गिनती चोरी साबित नहीं करती — सिर्फ़ बताती है कहाँ पूछना है। जाँच: tests/audit.py */
(function(){const SAU=window.SAU={};
const own=()=>typeof S!=="undefined"&&!!S.isOwner;const n=x=>+x||0;
const E=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const RS=v=>(typeof rs==="function"?rs(v):"₹"+Math.round(v));
const TM=t=>(typeof ftime==="function"?ftime(t):"");
const dOf=t=>(typeof today==="function"?today(new Date(t)):"");
const day=()=>(typeof S!=="undefined"&&S.billsDate)||(typeof today==="function"?today():"");
SAU.COLS=[["red","🔴"],["canc","🚫 रद्द"],["edit","✏️ बदला"],["disc","🏷️ छूट"],["rate","💲 भाव"],["free","🎁 मुफ़्त"],["rm","✕ हटाया"],["wst","🥀 खराब"],["gl","💵 गल्ला"]];

/* 🔢 बिल नंबर का क्रम: उस दिन के सारे बिल (सर्वर क्रम + बिना-नेट फ़ोन-क्रम एक ही गिनती बाँटते हैं) — 1…सबसे बड़ा में जो नहीं मिला */
SAU.gaps=function(d){d=d||day();if(!window.SF||!SF.decodeBill)return [];const got=new Set();let mx=0;
  ((typeof S!=="undefined"&&S.dayBills)||[]).forEach(b=>{const x=SF.decodeBill(b&&b.no);if(x&&x.date===d){got.add(x.serial);mx=Math.max(mx,x.serial)}});
  const miss=[];for(let i=1;i<=mx;i++)if(!got.has(i))miss.push(i);return miss};

SAU.rows=function(d){if(!own())return [];d=d||day();const M={};
  const g=k=>M[k||"—"]||(M[k||"—"]={nm:k||"—",red:0,canc:0,edit:0,disc:0,discAmt:0,rate:0,rateAmt:0,free:0,xyz:0,rm:0,rmAmt:0,wst:0,wstAmt:0,gl:0,why:[]});
  const B=(S.dayBills||[]).filter(b=>(b.date||d)===d);
  B.forEach(b=>{const o=g(b.byName);
    if(b.cancelled){o.canc++;o.why.push("🚫 रद्द "+b.no+" "+RS(n(b.total))+(b.cancelReason?" — "+b.cancelReason:""));return}
    (b.edits||[]).forEach(x=>{const e=g(x.byName||b.byName);e.edit++;const dn=n(x.totalAfter)<n(x.totalBefore);if(dn)e.red++;
      e.why.push((dn?"🔴 ":"")+"✏️ सेव के बाद बदला "+b.no+" "+RS(n(x.totalBefore))+" → "+RS(n(x.totalAfter))+(x.diff?" ("+x.diff+")":""))});
    if(n(b.disc)>0){o.disc++;o.discAmt+=n(b.disc)}
    (b.lines||[]).forEach(l=>{if(l.id==="xyz"){o.xyz++;return}
      if(l.free){o.free++;o.why.push("🎁 मुफ़्त "+(l.name||"")+" "+(typeof fq==="function"?fq(l.qty,l.unit):n(l.qty))+" ("+b.no+")")}
      else if(l.changed){o.rate++;o.rateAmt+=Math.max(0,(n(l.board)-n(l.rate))*n(l.qty))}})});
  /* रद्द की अर्ज़ी (मंज़ूरी बाकी) */
  (S.cancelReqs||[]).filter(r=>(r.date||d)===d).forEach(r=>{const o=g(r.byName);o.canc++;o.why.push("🚫 रद्द की अर्ज़ी "+(r.no||"")+" "+RS(n(r.total))+(r.reason?" — "+r.reason:""))});
  /* 💲 बहुत कम भाव (पिछले से 30%+ कम / खरीद से नीचे) — पहले रुकता था, अब priceLog में w */
  (S.priceLog||[]).filter(x=>x&&x.w&&x.ts&&dOf(x.ts)===d).forEach(x=>{const o=g(x.byName);o.red++;o.rate++;o.why.push("🔴 💲 "+(x.name||"")+" "+RS(n(x.old))+" → "+RS(n(x.new))+(typeof x.w==="string"?" — "+x.w:""))});
  /* ✕ बिल से हटाया / पूरा बिल-टैब बंद (मालिक की मंज़ूरी वाली सूची, आज की) */
  try{if(typeof crmAll==="function")crmAll().filter(x=>x._d===d&&!x._waste).forEach(x=>{const o=g(x.by);o.rm++;o.rmAmt+=n(x.a)})}catch(e){}
  /* 🥀 खराबी (meta/stock.wlog) — ₹100+ बिना फ़ोटो = 🔴 */
  try{if(d===S.billsDate)((S.stock&&S.stock.wlog)||[]).forEach(w=>{if(!w)return;const o=g(w.byName);const it=typeof item==="function"?item(w.id):null;
    const c=it&&window.SF&&SF.costOf?n(SF.costOf(it)):0,v=Math.round(n(w.qty)*c);o.wst++;o.wstAmt+=v;const bad=v>=100&&!w.ph&&!/कॉपी/.test(w.reason||"");/* 15-12: रात की खराबी पर भी फ़ोटो चाहिए (विक्रम जी) */if(bad)o.red++;
    o.why.push((bad?"🔴 ":"")+"🥀 खराब "+(w.name||"")+" "+(typeof fq==="function"?fq(w.qty,w.unit):n(w.qty))+(w.reason?" ("+w.reason+")":"")+(v?" ≈"+RS(v):"")+(bad?" — फ़ोटो नहीं":""))})}catch(e){}
  /* 💵 गल्ला: गिनती में कम (₹20 से ज़्यादा) · बिना कारण पैसा निकाला */
  try{if(d===S.billsDate&&window.SF){(SF.gcHist?SF.gcHist():[]).forEach(h=>{if(h.diff!=null&&n(h.diff)<-20){const o=g(h.byName);o.gl++;o.red++;o.why.push("🔴 💵 "+TM(h.ts)+" की गिनती में "+RS(-n(h.diff))+" कम (गिना "+RS(n(h.counted))+", होना चाहिए "+RS(n(h.expected))+")")}});
    (SF.glLog?SF.glLog():[]).filter(x=>x.kind!=="in"&&!x.ok&&!String(x.note||"").trim()&&SF.glNeedNote&&SF.glNeedNote(x.why)).forEach(x=>{const o=g(x.byName);o.gl++;o.red++;o.why.push("🔴 📤 "+RS(n(x.amt))+" गल्ले से ("+(x.why||"")+") — किसे/क्यों नहीं लिखा")})}}catch(e){}
  /* 15-12 🟠10: 📱 UPI मिलान · 🔄 गल्ला सौंपना · 🌙 रात की गिनती में कमी (se-milan.js, SF.dayKpi) */
  try{if(d===S.billsDate&&window.SML){SML.upiGaps().forEach(u=>{if(u.df<-20){const o=g(u.by);o.gl++;o.red++;o.why.push("🔴 📱 "+TM(u.ts)+" UPI में लिखा "+RS(u.wrote)+", ऐप के बिलों में "+RS(u.app)+" — "+RS(-u.df)+" कम")}});
    SML.handGaps().forEach(h=>{if(h.df<-20){const o=g(h.from);o.gl++;o.red++;o.why.push("🔴 🔄 "+TM(h.ts)+" गल्ला सौंपा "+h.from+" → "+h.to+": "+RS(-h.df)+" कम मिला (किसकी गिनती ग़लत, दोनों से पूछें)")}})}}catch(e){}
  try{if(d===S.billsDate&&window.SF&&SF.dayKpi&&S.stock&&S.stock.nightTs){const sh=n(SF.dayKpi().short);if(sh>=100){const o=g(S.stock.nightBy);o.red++;o.why.push("🔴 🌙 रात की गिनती में माल कम ≈"+RS(sh)+" (बिक्री भाव) — दिन का हिसाब → सामान-वार फ़र्क")}}}catch(e){}
  return Object.values(M).filter(o=>o.red+o.canc+o.edit+o.disc+o.rate+o.free+o.rm+o.wst+o.gl>0).sort((a,b)=>b.red-a.red||(b.why.length-a.why.length))};

/* 🔔 चुप घंटी: आज की 🔴 बातें + टूटा क्रम — जो मालिक ने अभी तक कार्ड में नहीं देखीं */
SAU.reds=function(d){d=d||day();const out=[];SAU.rows(d).forEach(o=>o.why.filter(w=>w.startsWith("🔴")).forEach(w=>out.push(o.nm+"|"+w)));
  SAU.gaps(d).forEach(i=>out.push("gap|"+i));return out};
const SK=d=>"se_saub_"+d;
const seenSet=d=>{try{return new Set(JSON.parse(localStorage.getItem(SK(d))||"[]"))}catch(e){return new Set()}};
SAU.fresh=function(){if(!own())return 0;const d=day(),s=seenSet(d);return SAU.reds(d).filter(k=>!s.has(k)).length};
SAU.seen=function(){if(!own())return;const d=day();try{localStorage.setItem(SK(d),JSON.stringify(SAU.reds(d).slice(-300)))}catch(e){}};
SAU.note=function(){const f=SAU.fresh();return f?"🕵️ "+f+" नई जोखिम-बात":""};

SAU.html=function(d){if(!own())return "";d=d||day();const R=SAU.rows(d),G=SAU.gaps(d);if(!R.length&&!G.length)return "";
  const reds=R.reduce((a,o)=>a+o.red,0)+(G.length?1:0);
  const cell=(o,k)=>{const v=o[k];if(!v)return '<td class="sau-z">·</td>';
    const ex=k==="disc"&&o.discAmt?"<small>"+RS(o.discAmt)+"</small>":k==="rm"&&o.rmAmt?"<small>"+RS(o.rmAmt)+"</small>":k==="wst"&&o.wstAmt?"<small>"+RS(o.wstAmt)+"</small>":k==="rate"&&o.rateAmt?"<small>−"+RS(o.rateAmt)+"</small>":"";
    return `<td${k==="red"?' class="sau-r"':""}><b>${v}</b>${ex}</td>`};
  const h=`<div class="card2 sau" style="border:2px solid ${reds?"var(--chili)":"var(--line,#cbd5e1)"};margin-bottom:10px">
  <h3 style="margin:0 0 4px${reds?";color:var(--chili)":""}">🕵️ ऑडिटर की नज़र — आज${reds?" · 🔴 "+reds:""}</h3>
  <p class="note" style="margin:0 0 6px">बिलिंग कहीं नहीं रुकी। यह गिनती चोरी साबित नहीं करती — सिर्फ़ बताती है किससे क्या पूछना है।</p>
  ${G.length?`<p class="sau-gap" style="margin:0 0 6px;padding:7px 9px;border-radius:10px;background:var(--warn-bg,#fff4e5);color:var(--warn-ink,#8a3b00);font-weight:700">🔴 🔢 बिल नंबर का क्रम टूटा — ${G.length} नंबर बने पर बिल नहीं मिला: #${G.slice(0,25).join(", #")}${G.length>25?" …":""}<br><small style="font-weight:400">बिल सेव नहीं हुआ, किसी फ़ोन में अटका है, या बिल बनाकर छोड़ दिया — उस समय ड्यूटी वाले साथी से पूछें।</small></p>`:""}
  ${R.length?`<div class="sau-tw" style="overflow-x:auto"><table class="sau-t"><thead><tr><th>साथी</th>${SAU.COLS.map(c=>`<th>${c[1]}</th>`).join("")}</tr></thead><tbody>
  ${R.map(o=>`<tr><th>${E(o.nm)}</th>${SAU.COLS.map(c=>cell(o,c[0])).join("")}</tr>`).join("")}</tbody></table></div>
  ${R.filter(o=>o.why.length).map(o=>`<details class="sau-d"${o.red?" open":""}><summary><b>${E(o.nm)}</b> — ${o.why.length} बात${o.red?` · <span style="color:var(--chili)">🔴 ${o.red}</span>`:""}</summary>${o.why.slice(0,40).map(w=>`<div class="sau-w${w.startsWith("🔴")?" red":""}">${E(w)}</div>`).join("")}</details>`).join("")}`:""}
  </div>`;
  if(d===day())SAU.seen();return h};

/* ✏️ आज भाव बदले — priceLog (मालिक का फ़ोन पहले से सुनता है, आख़िरी 30) में से आज के */
SAU.ratesHTML=function(d){if(!own())return "";d=d||day();const L=(S.priceLog||[]).filter(x=>x&&x.ts&&dOf(x.ts)===d);if(!L.length)return "";
  return `<details class="card2 sau-rt" style="margin-bottom:10px"><summary><b>✏️ आज भाव बदले (${L.length})</b>${L.some(x=>x.w)?' <span style="color:var(--chili)">· 🔴 '+L.filter(x=>x.w).length+" बहुत कम</span>":""}</summary>
  <div class="list">${L.map(x=>`<div class="li"${x.w?' style="border-left:4px solid var(--chili)"':""}><div class="mid"><b${x.w?' style="color:var(--chili)"':""}>${x.w?"🔴 ":""}${E(x.name||x.itemId||"")} · ${x.field==="sale"?"बिक्री":x.field==="cost"?"खरीद":E(x.field||"")}</b><span>${TM(x.ts)} · ${E(x.byName||"")}</span></div><div class="rt">${RS(n(x.old))} → ${RS(n(x.new))}</div></div>`).join("")}</div></details>`};

/* CSS — रंग सिर्फ़ CSS चर से (दोनों थीम) */
try{const st=document.createElement("style");st.textContent=`
.sau-t{border-collapse:collapse;width:100%;font-size:13px;min-width:0}
.sau-t th,.sau-t td{padding:5px 4px;text-align:center;border-bottom:1px solid var(--line,#e5e7eb);white-space:nowrap}
.sau-t thead th{font-size:11px;color:var(--muted)}
.sau-t tbody th{text-align:left;max-width:96px;overflow:hidden;text-overflow:ellipsis}
.sau-t td small{display:block;font-size:10px;color:var(--muted)}
.sau-t td.sau-r b{color:var(--chili)}.sau-t td.sau-z{color:var(--muted)}
.sau-d{margin:6px 0 0}.sau-d summary{cursor:pointer;min-height:38px;display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.sau-w{font-size:13px;padding:3px 0 3px 8px;border-left:3px solid var(--line,#e5e7eb);margin:2px 0;overflow-wrap:anywhere}
.sau-w.red{border-left-color:var(--chili);color:var(--chili);font-weight:600}
.sau-rt summary{cursor:pointer;min-height:38px;display:flex;align-items:center;gap:4px;flex-wrap:wrap}`;document.head.appendChild(st)}catch(e){}
})();
