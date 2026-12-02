/* 📒🏢 SXK — सब्ज़ी एक्सप्रेस का उधार · संस्था बिल-रजिस्टर (02-12-2026, विक्रम जी)
   "अपनी संस्था (मारवाड़ रसोई…) के बिल खरीद भाव पर; कौन-से बिल किस तारीख को गए; संस्था ने कब पेमेंट दिया/उधार लिया;
    उधार और आज के बिल में संस्था का फ़िल्टर; साथी भी टैप करके देख सके कौन-सी सब्ज़ी गई; तारीख से–तक, पार्टी खोज; बिल टैप = बिल खुले (WhatsApp)।"
   ⚠ 177 MH ऐप में यही काम अलग कोड (se-khata.js = window.SKT) से है — दोनों अलग संस्थाएँ, कोड/डेटा कभी नहीं जुड़ते।
   • बिल: days/<d>/bills (mode "inst" = संस्था, खरीद भाव पर — SB.instReprice; pay.udhar>0 = उधार), दिन-वार कैश; जमा: S.ledger type jama।
   • कहीं भी <… data-sxob="बिल नं" data-sxd="तारीख"> = टैप पर बिल खुले (SXK.open → showReceipt)।
   ब्योरा: docs/KHATA-REGISTER-PROMPT-2026-12-02.md */
(function(){
"use strict";
if(window.SXK)return;
const SXK=window.SXK={f:{from:"",to:"",kind:"all",q:"",who:""},days:{},busy:false};
const num=v=>{const n=parseFloat(String(v??"").replace(",","."));return isFinite(n)?n:0};
const T=()=>today(),D=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return today(x)};
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
SXK.seg=LS.get("sxk_seg")||"khata";
SXK.rng=function(){const f=SXK.f,to=f.to||T(),from=f.from||D(to,-6);return from<=to?[from,to]:[to,from]};
const days=(a,b)=>{const L=[];let d=a;for(let i=0;i<93&&d<=b;i++){L.push(d);d=D(d,1)}return L};
SXK.load=async function(){const [a,b]=SXK.rng();const need=days(a,b).filter(d=>d!==S.billsDate&&!(SXK.days[d]&&Date.now()-SXK.days[d].t<180000));
  if(!need.length||SXK.busy||S.demo||!S.db)return false;SXK.busy=true;
  try{await Promise.all(need.map(async d=>{try{const q=await S.db.collection("days/"+d+"/bills").get();SXK.days[d]={t:Date.now(),b:q.docs.map(x=>({...x.data(),date:x.data().date||d}))}}catch(e){SXK.days[d]={t:Date.now(),b:[]}}}))}finally{SXK.busy=false}return true};
SXK.bills=function(a,b){let o=[];days(a,b).forEach(d=>{if(d===S.billsDate)o=o.concat((S.dayBills||[]).map(x=>({...x,date:x.date||d})));else if(SXK.days[d])o=o.concat(SXK.days[d].b)});return o};
const kindOf=b=>b.mode==="inst"?"inst":num(b.pay&&b.pay.udhar)>0?"ud":"";
const qty=l=>{try{return fq(l.qty,l.unit)}catch(e){return l.qty+" "+(l.unit||"")}};
const goods=b=>(b.lines||[]).map(l=>(l.name||"")+" "+qty(l)).join(", ");
SXK.rows=function(){const [a,b]=SXK.rng(),f=SXK.f,q=f.q.trim().toLowerCase();
  const R=SXK.bills(a,b).filter(x=>!x.cancelled&&kindOf(x)).map(x=>({t:kindOf(x),ts:x.ts,date:x.date,party:x.partyName||"",amt:x.mode==="inst"?num(x.total):num(x.pay.udhar),sale:num(x.saleTotal),no:x.no,by:x.byName||"",n:(x.lines||[]).length,goods:goods(x),pid:x.partyId||""}));
  (S.ledger||[]).filter(l=>l.type==="jama"&&l.date>=a&&l.date<=b).forEach(l=>R.push({t:"jama",ts:l.ts,date:l.date,party:l.partyName||"",amt:num(l.amt),no:"",by:l.byName||"",mode:l.mode,pid:l.partyId||"",goods:""}));
  return R.filter(r=>(f.kind==="all"||r.t===f.kind)&&(!f.who||r.by===f.who)&&(!q||[r.party,r.no,r.by,r.goods].join(" ").toLowerCase().includes(q))).sort((x,y)=>y.ts-x.ts)};
const PILL={ud:'<span class="pill red">📒 उधार</span>',inst:'<span class="pill blue">🏢 संस्था · खरीद भाव</span>',jama:'<span class="pill sxk-j">💰 जमा</span>'};
const wd=d=>{try{return new Date(d+"T12:00:00").toLocaleDateString("hi-IN",{weekday:"short"})}catch(e){return ""}};
SXK.segHTML=()=>`<div class="sxk-seg" role="tablist">${[["khata","👥 उधार खाते"],["reg","🧾 बिल-रजिस्टर (उधार · संस्था)"]].map(([k,t])=>`<button type="button" role="tab" data-sxkseg="${k}" aria-selected="${SXK.seg===k}" aria-pressed="${SXK.seg===k}">${t}</button>`).join("")}</div>`;
SXK.html=function(){const [a,b]=SXK.rng(),f=SXK.f;
  const miss=!S.demo&&!!S.db&&days(a,b).some(d=>d!==S.billsDate&&!SXK.days[d]);
  if(miss)SXK.load().then(x=>{if(x&&S.tab==="udhar"&&SXK.seg==="reg")SXK.render()});
  const L=SXK.rows(),all=SXK.bills(a,b),who=[...new Set(all.map(x=>x.byName).filter(Boolean))];
  const names=[...new Set([...all.filter(x=>x.mode==="inst"&&!x.cancelled).map(x=>x.partyName),...(typeof insts==="function"?insts():[])].filter(Boolean))].slice(0,8);
  const sm=k=>r2(L.filter(r=>r.t===k).reduce((s,r)=>s+r.amt,0)),y=D(T(),-1),m1=T().slice(0,8)+"01";
  const qk=[[T(),T(),"आज"],[y,y,"कल"],[D(T(),-6),T(),"7 दिन"],[m1,T(),"इस महीने"],[D(T(),-29),T(),"30 दिन"]];
  /* 🏢 संस्था-वार जोड़ (मालिक) */
  const per={};L.filter(r=>r.t==="inst").forEach(r=>{const o=per[r.party]||(per[r.party]={n:0,amt:0,sale:0,last:""});o.n++;o.amt+=r.amt;o.sale+=r.sale;if(r.date>o.last)o.last=r.date});
  const perH=S.isOwner&&Object.keys(per).length?`<div class="sxk-per"><b>🏢 संस्था-वार (खरीद भाव पर)</b>${Object.entries(per).sort((x,z)=>z[1].amt-x[1].amt).map(([k,o])=>`<button type="button" class="sxk-pr" data-sxkp="${esc(k)}"><span>${esc(k)}</span><small>${o.n} बिल · आख़िरी ${fdate(o.last).slice(0,5)}</small><b>${rs(r2(o.amt))}</b>${o.sale>o.amt?`<i>बिक्री भाव पर ${rs(r2(o.sale))}</i>`:""}</button>`).join("")}</div>`:"";
  let lastD="";const body=L.map(r=>{const hd=r.date!==lastD?(lastD=r.date,`<div class="sxk-dh">📅 ${fdate(r.date)} · ${wd(r.date)}</div>`):"";
    return hd+`<button type="button" class="li sxk-r ${r.t}" ${r.no?`data-sxob="${esc(r.no)}" data-sxd="${esc(r.date)}"`:`data-sxkparty="${esc(r.pid)}"`}>
      <div class="mid"><b>${esc(r.party||"—")} ${PILL[r.t]}</b><span>${ftime(r.ts)}${r.no?" · बिल "+esc(r.no):r.mode?" · "+(r.mode==="upi"?"UPI":"नकद"):""}${r.by?" · "+esc(r.by):""}</span>${r.goods?`<small class="sxk-g">🥬 ${esc(r.goods.slice(0,110))}${r.goods.length>110?"…":""}</small>`:""}</div>
      <div class="rt"><b>${rs(r.amt)}</b><small>${r.no?"🧾 खोलें ›":"खाता ›"}</small></div></button>`}).join("");
  return `<div class="bfbar sxk-bar">
    <div class="bf-r">${qk.map(([x,z,t])=>`<button type="button" class="chip" data-sxkq="${x}|${z}" aria-pressed="${a===x&&b===z}">${t}</button>`).join("")}
      <label class="bf-d">से<input type="date" id="sxkFrom" value="${a}"></label><label class="bf-d">तक<input type="date" id="sxkTo" value="${b}"></label></div>
    <div class="bf-r">${[["all","सब"],["inst","🏢 अपनी संस्था"],["ud","📒 उधार (व्यक्ति)"],["jama","💰 जमा / पेमेंट"]].map(([k,t])=>`<button type="button" class="chip" data-sxkk="${k}" aria-pressed="${f.kind===k}">${t}</button>`).join("")}</div>
    ${names.length&&f.kind!=="ud"&&f.kind!=="jama"?`<div class="bf-r">${names.map(n=>`<button type="button" class="chip" data-sxkp="${esc(n)}" aria-pressed="${f.q===n}">🏢 ${esc(n)}</button>`).join("")}</div>`:""}
    <div class="bf-r"><input class="inp bf-q" id="sxkQ" type="search" value="${esc(f.q)}" placeholder="🔍 पार्टी / संस्था / बिल नं / सब्ज़ी" autocomplete="off">${who.length>1?`<select class="inp bf-w" id="sxkW" aria-label="किसने बिल बनाया"><option value="">👥 सब साथी</option>${who.map(w=>`<option ${w===f.who?"selected":""}>${esc(w)}</option>`).join("")}</select>`:""}</div></div>
  ${miss?`<p class="note">⏳ ${fdate(a)} से ${fdate(b)} तक के बिल आ रहे हैं…</p>`:""}
  ${S.isOwner?`<div class="kpis k4"><div class="kpi blue"><span>🏢 संस्था को माल</span><b>${rs(sm("inst"))}</b></div><div class="kpi red"><span>📒 उधार दिया</span><b>${rs(sm("ud"))}</b></div><div class="kpi"><span>💰 जमा मिला</span><b>${rs(sm("jama"))}</b></div><div class="kpi"><span>एंट्री</span><b>${L.length}</b></div></div>`:""}
  ${perH}${L.length&&S.isOwner?`<button type="button" class="big ghost sxk-wa" data-sxkwa>📲 यह सूची WhatsApp पर भेजें</button>`:""}
  <div class="list">${body||`<div class="empty"><b>इन तारीखों में कोई उधार / संस्था बिल नहीं</b>ऊपर तारीख या फ़िल्टर बदलें</div>`}</div>
  <p class="note" style="margin:8px 0 0">🧾 बिल पर टैप = पूरा बिल (कौन-सी सब्ज़ी, कितनी) — वहीं से WhatsApp / PDF / प्रिंट। संस्था के बिल खरीद भाव पर बनते हैं।</p>`};
SXK.render=function(){const el=document.getElementById("p-udhar");if(!el)return;el.innerHTML=`<h2 class="sec">उधार खाता</h2>`+SXK.segHTML()+SXK.html()};
SXK.waText=function(){const [a,b]=SXK.rng(),L=SXK.rows(),nm={ud:"उधार",inst:"संस्था",jama:"जमा"};
  return `*सब्ज़ी एक्सप्रेस — ${fdate(a)}${a!==b?" से "+fdate(b):""}*${SXK.f.q?"\n🔍 "+SXK.f.q:""}\n`+L.slice(0,60).map(r=>`${fdate(r.date).slice(0,5)} ${ftime(r.ts)} · ${r.party} · ${nm[r.t]} ₹${r.amt}${r.no?" · बिल "+r.no:""}${r.goods?"\n   "+r.goods.slice(0,90):""}`).join("\n")+(L.length>60?`\n…और ${L.length-60}`:"")};
SXK.open=async function(no,date){if(!no)return;let b=(S.dayBills||[]).find(x=>x.no===no);
  if(!b)for(const d in SXK.days){b=(SXK.days[d].b||[]).find(x=>x.no===no);if(b)break}
  if(!b&&window.SF&&SF.rng&&Array.isArray(SF.rng.bills))b=SF.rng.bills.find(x=>x.no===no);
  if(!b&&date&&!S.demo&&S.db){try{const g=await S.db.doc("days/"+date+"/bills/"+no).get();if(g.exists)b={...g.data(),date:g.data().date||date}}catch(e){}}
  if(!b){toast("🧾 बिल "+no+" नहीं मिला"+(date?" ("+fdate(date)+")":""));return}
  if(typeof showReceipt==="function")showReceipt(b,false)};
SXK.go=function(o){o=o||{};SXK.seg="reg";LS.set("sxk_seg","reg");Object.assign(SXK.f,o);S.tab="udhar";if(typeof showTab==="function")showTab();setTimeout(()=>window.scrollTo(0,0),50)};
SXK.todayHTML=function(){const L=(S.dayBills||[]).filter(b=>!b.cancelled&&kindOf(b)).sort((a,b)=>b.ts-a.ts);
  return `<div class="card2"><h3>📒 आज किसने उधार / संस्था में माल लिया (${L.length})</h3><div class="list">${L.length?L.map(b=>`<button type="button" class="li sxk-r ${kindOf(b)}" data-sxob="${esc(b.no)}" data-sxd="${esc(b.date||S.billsDate)}"><div class="mid"><b>${esc(b.partyName||"—")} ${PILL[kindOf(b)]}</b><span>${ftime(b.ts)} · बिल ${esc(b.no)} · ${esc(b.byName||"")}</span><small class="sxk-g">🥬 ${esc(goods(b).slice(0,110))}</small></div><div class="rt"><b>${rs(b.mode==="inst"?b.total:b.pay.udhar)}</b><small>🧾 खोलें ›</small></div></button>`).join(""):'<div class="empty">आज कोई उधार / संस्था बिल नहीं</div>'}</div>
  <button type="button" class="big ghost" data-sxkgo style="margin-top:8px">🧾 पूरा रजिस्टर — तारीख से–तक, पार्टी खोज ›</button></div>`};
/* 📋 बिल टैब (साथी): सब / 📒 उधार / 🏢 संस्था + रजिस्टर का रास्ता */
SXK.bf="all";
SXK.billChipsHTML=function(bills){const n=k=>bills.filter(b=>!b.cancelled&&kindOf(b)===k).length;
  return `<div class="bf-r sxk-bc">${[["all","सब"],["ud","📒 उधार "+n("ud")],["inst","🏢 संस्था "+n("inst")]].map(([k,t])=>`<button type="button" class="chip" data-sxkbf="${k}" aria-pressed="${SXK.bf===k}">${t}</button>`).join("")}<button type="button" class="chip" data-sxkgo>🧾 पुराने उधार / संस्था बिल ›</button></div>`};
SXK.billOk=b=>SXK.bf==="all"||kindOf(b)===SXK.bf;
document.addEventListener("click",e=>{const t=e.target;if(!t||!t.closest)return;let b;
  if((b=t.closest("[data-sxob]"))){e.preventDefault();SXK.open(b.dataset.sxob,b.dataset.sxd);return}
  if((b=t.closest("[data-sxkseg]"))){SXK.seg=b.dataset.sxkseg;LS.set("sxk_seg",SXK.seg);if(typeof renderUdhar==="function")renderUdhar();return}
  if((b=t.closest("[data-sxkq]"))){const [x,z]=b.dataset.sxkq.split("|");SXK.f.from=x;SXK.f.to=z;SXK.render();return}
  if((b=t.closest("[data-sxkk]"))){SXK.f.kind=b.dataset.sxkk;SXK.render();return}
  if((b=t.closest("[data-sxkp]"))){SXK.f.q=SXK.f.q===b.dataset.sxkp?"":b.dataset.sxkp;if(SXK.f.q)SXK.f.kind="inst";SXK.render();return}
  if((b=t.closest("[data-sxkparty]"))){if(b.dataset.sxkparty&&typeof openParty==="function")openParty(b.dataset.sxkparty);return}
  if((b=t.closest("[data-sxkbf]"))){SXK.bf=b.dataset.sxkbf;if(typeof renderBills==="function")renderBills();return}
  if(t.closest("[data-sxkgo]")){SXK.go({from:S.isOwner?T():D(T(),-6),to:T(),kind:"all",q:""});return}
  if(t.closest("[data-sxkwa]")){try{window.open("https://wa.me/?text="+encodeURIComponent(SXK.waText()),"_blank")}catch(x){}return}});
document.addEventListener("change",e=>{const t=e.target;if(t.id==="sxkFrom"||t.id==="sxkTo"){SXK.f[t.id==="sxkFrom"?"from":"to"]=t.value||T();SXK.render();return}if(t.id==="sxkW"){SXK.f.who=t.value;SXK.render()}});
document.addEventListener("input",e=>{if(e.target.id!=="sxkQ")return;SXK.f.q=e.target.value;clearTimeout(SXK._t);SXK._t=setTimeout(()=>{const pos=e.target.selectionStart;SXK.render();const x=document.getElementById("sxkQ");if(x){x.focus();try{x.setSelectionRange(pos,pos)}catch(y){}}},250)});
const st=document.createElement("style");st.textContent=`
.sxk-seg{display:grid;grid-template-columns:1fr 1.6fr;gap:6px;margin:0 0 10px}.sxk-seg button{min-height:44px;border-radius:12px;border:1.5px solid var(--line,#e5e7eb);background:var(--surface,#fff);color:inherit;font-weight:800;font-size:13.5px;padding:6px}
.sxk-seg button[aria-pressed="true"]{background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;border-color:#ea580c}
.sxk-dh{font-weight:800;font-size:13px;opacity:.8;margin:10px 2px 4px}
.sxk-r .rt{display:grid;justify-items:end;gap:1px}.sxk-r .rt small{font-size:11.5px;opacity:.75;font-weight:700}
.sxk-r.inst{border-left:4px solid #2563eb}.sxk-r.ud{border-left:4px solid #dc2626}.sxk-r.jama{border-left:4px solid #0f766e}
.sxk-g{display:block;font-size:12px;opacity:.8;margin-top:2px;line-height:1.3}.sxk-wa{margin:0 0 8px}.pill.sxk-j{background:#ccfbf1;color:#0f766e}
.sxk-per{display:grid;gap:6px;margin:0 0 10px}.sxk-pr{display:grid;grid-template-columns:1fr auto;gap:0 8px;text-align:left;border:1.5px solid #bfdbfe;background:#eff6ff;color:#1e3a8a;border-radius:12px;padding:8px 10px}
.sxk-pr span{font-weight:800}.sxk-pr small{grid-column:1;font-size:12px;opacity:.8}.sxk-pr b{grid-row:1/3;grid-column:2;align-self:center;font-size:16px}.sxk-pr i{grid-column:1/3;font-style:normal;font-size:11.5px;opacity:.75}
.sxk-bc{margin:0 0 8px}`;document.head.appendChild(st);
})();
