/* 🎨 SCK — चार्ट-किट (15-12-2026, 🟢13d, 177 के se-charts.js वाले SCK की नकल — सब्ज़ी के अपने रंग)
   • 177 से फ़र्क सिर्फ़ रंग: खाना 1 = सब्ज़ी का नेवी (ऐप/गिनती, --hdr-solid), खाना 2 = केसरिया (पैसा, --accent); बाकी 4 वही
     (फ़िरोज़ी · सुनहरा · गुलाबी · हरा), 7वाँ+ = "अन्य" धूसर। क्रम कभी न बदलें।
   • साझा se-gtk.js का TH() यही SCK.base लेता है (177/भैरव में se-charts.js से, यहाँ इस फ़ाइल से) — गल्ला-पहरा चार्ट एक जैसे।
   • SCK.base(opt) · SCK.draw/put/mount · SCK.mean · SCK.table · SCK.top · --ck-* CSS चर (SVG वाले छोटे चार्ट भी यही रंग लें)।
   ⛔ कोई Firebase पढ़ाई नहीं, बिलिंग पर कोई असर नहीं (ECharts तभी लोड जब कोई चार्ट खुले)। जाँच tests/ck.py */
(function(){
"use strict";
if(window.SCK)return;
const SCK=window.SCK={};
const E=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
SCK.FONT='"Mukta","Baloo 2",system-ui,sans-serif';
/* पक्के रंग — दोनों थीम अलग चुने (अँधेरी = उसी रंग के अँधेरे-लायक कदम, उल्टा नहीं) */
SCK.PAL={
  light:{s:["#1b3566","#ef5a0a","#00a383","#b98500","#d6408a","#1f8a3c"],other:"#9a9caf",
    ink:"#14162b",muted:"#5f6379",grid:"#eceef5",axis:"#c9ccd9",surface:"#ffffff",
    good:"#1d6a44",warn:"#b45309",bad:"#c42f28",info:"#2563eb",
    seq:["#eef2fb","#c8d3ee","#93a8dc","#5a78c2","#1b3566","#0f1f40"]},
  dark:{s:["#7d9be8","#e76624","#00a888","#c08a10","#e24d8b","#0aac23"],other:"#6e7083",
    ink:"#f1f2fb",muted:"#a3a6bd",grid:"#2a2b33",axis:"#45475a",surface:"#1c1c1e",
    good:"#46b97c",warn:"#ffb35c",bad:"#f0675d",info:"#7aa8ff",
    seq:["#1a2233","#22345e","#33508f","#5576c4","#7d9be8","#bccbf4"]}};
SCK.APP=0;SCK.MONEY=1;
/* नाम → खाना (रंग इकाई के साथ रहता है, क्रम/रैंक के साथ नहीं) */
SCK.ENT={"UPI":0,"खरीद":0,"माल खरीद":0,"ख़रीद":0,"बिल":0,"नकद":1,"बिक्री":1,"बिक्री ₹":1,"इस हफ़्ते":1,"आज":1,"उधार":2,"मुनाफ़ा":2,"मुनाफ़ा ₹":2,"संस्था":3,"टोकन":3,
  "पिछला हफ़्ता":"other","कल":"other","अन्य":"other"};
/* पुराने सीधे लिखे रंग → किट (अर्थ वही: हरा = ठीक, लाल = ख़राब, पीला = ध्यान) */
const LEG0={good:["#16a34a","#15803d","#22a06b","#1f8a4c","#0f766e","#30d158","#86efac"],bad:["#dc2626","#ef4444","#d64545","#b91c1c","#dc3c3d","#ff6961"],
  warn:["#f59e0b","#eab308","#f0a500","#fbbf24","#fde68a"],info:["#2563eb","#3b82f6","#2f6fdb","#257de0","#64a8ff"],money:["#f97316","#ea580c","#ff7a1a","#c2410c"],
  app:["#6366f1","#4f46e5","#7c3aed","#1e3a8a","#8a63d2","#8b85ff"],other:["#cbd5e1","#64748b","#9ca3af","#6b7280","#e5e7eb","#666","#666666"]};
SCK.LEG={};Object.entries(LEG0).forEach(([k,L])=>L.forEach(h=>SCK.LEG[h]=k));
SCK.dark=function(){try{const h=document.documentElement,t=h.dataset.theme;if(t==="dark")return true;if(t==="light")return false;return !!(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)}catch(e){return false}};
SCK.tok=function(){const P=SCK.PAL[SCK.dark()?"dark":"light"];return {...P,s:P.s.slice(),dark:SCK.dark(),app:P.s[0],money:P.s[1]}};
/* रंग: खाना-नंबर (0-5) | नाम (ENT) | भूमिका (app/money/good/warn/bad/info/other) */
SCK.c=function(k){const t=SCK.tok();if(typeof k==="number")return k>=0&&k<6?t.s[k]:t.other;if(k==null)return t.s[0];
  if(Object.prototype.hasOwnProperty.call(SCK.ENT,k)){const v=SCK.ENT[k];return v==="other"?t.other:t.s[v]}
  if(t[k]&&typeof t[k]==="string")return t[k];const m=SCK.LEG[String(k).toLowerCase()];return m?SCK.c(m):k};
SCK.seq=()=>SCK.tok().seq.slice();
/* 6 से ज़्यादा हिस्से → पहले 5 + "अन्य" (कभी नया रंग नहीं बनता) */
SCK.top=function(L,n,val,nm){n=n||6;val=val||(x=>+x.v||0);nm=nm||"अन्य";if(!Array.isArray(L)||L.length<=n)return (L||[]).slice();
  const a=L.slice(0,n-1),rest=L.slice(n-1),s=rest.reduce((x,y)=>x+val(y),0);return a.concat([{nm,name:nm,v:s,value:s,other:1,n:rest.length}])};
SCK.mean=function(t){return t?`<p class="sck-m"><b>💡 इसका मतलब:</b> ${t}</p>`:""};
SCK.table=function(cols,rows,o){o=o||{};if(!rows||!rows.length)return "";
  return `<details class="sck-tb"><summary>📋 ${E(o.title||"आँकड़े तालिका में")}</summary><div class="sck-tw"><table><thead><tr>${cols.map(c=>`<th${c.n?' class="n"':""}>${E(c.l)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r=>`<tr>${cols.map(c=>{const v=typeof c.f==="function"?c.f(r):r[c.k];return `<td${c.n?' class="n"':""}>${E(v==null?"—":v)}</td>`}).join("")}</tr>`).join("")}</tbody></table></div></details>`};
SCK.box=function(id,h,label){return `<div class="sck-ch" data-sck="${E(id)}" style="height:${+h||220}px" role="img" aria-label="${E(label||"चार्ट")}"></div>`};
const k1=v=>{v=+v||0;const a=Math.abs(v);return a>=1e5?(v/1e5).toFixed(1).replace(/\.0$/,"")+"L":a>=1000?(v/1000).toFixed(1).replace(/\.0$/,"")+"k":String(Math.round(v))};
SCK.k=k1;
/* ---------- एक जैसी परत ---------- */
const arr=v=>v==null?[]:Array.isArray(v)?v:[v];
const mapCol=(c,t)=>{if(typeof c!=="string")return c;const m=SCK.LEG[c.toLowerCase()];if(!m)return c;return m==="app"?t.app:m==="money"?t.money:t[m]};
const fixAxis=(a,t)=>{if(!a)return;a.axisLine={show:a.type!=="value",...(a.axisLine||{}),lineStyle:{...((a.axisLine||{}).lineStyle||{}),color:t.axis}};
  a.axisTick={show:false,...(a.axisTick||{})};const L=a.axisLabel||{};a.axisLabel={hideOverlap:true,...L,color:t.muted,fontSize:Math.max(12,+L.fontSize||13),fontFamily:SCK.FONT};
  a.nameTextStyle={...(a.nameTextStyle||{}),color:t.muted,fontSize:12};
  const sl=a.splitLine||{};if(sl.show!==false)a.splitLine={...sl,lineStyle:{...(sl.lineStyle||{}),color:t.grid,type:"solid",width:1}}};
SCK.base=function(o,x){x=x||{};const t=SCK.tok();o=o||{};
  o.backgroundColor="transparent";o.color=t.s.concat([t.other]);o.animationDuration=o.animationDuration||350;
  o.textStyle={...(o.textStyle||{}),fontFamily:SCK.FONT,fontSize:13,color:t.ink};
  if(o.grid&&!Array.isArray(o.grid)&&o.grid.containLabel==null){/* बाएँ जगह अपने-आप — 13px के अंक कटें नहीं */}
  arr(o.tooltip).forEach(tp=>{tp.confine=true;tp.backgroundColor=t.surface;tp.borderColor=t.axis;tp.borderWidth=1;tp.padding=[8,10];
    tp.textStyle={...(tp.textStyle||{}),color:t.ink,fontSize:13,fontFamily:SCK.FONT};tp.extraCssText="border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.18);max-width:78vw;white-space:normal"});
  arr(o.legend).forEach(lg=>{lg.textStyle={...(lg.textStyle||{}),color:t.muted,fontSize:13,fontFamily:SCK.FONT};lg.itemWidth=lg.itemWidth||12;lg.itemHeight=lg.itemHeight||10;lg.icon=lg.icon||"roundRect";lg.inactiveColor=t.axis});
  arr(o.xAxis).forEach(a=>fixAxis(a,t));arr(o.yAxis).forEach(a=>fixAxis(a,t));
  arr(o.visualMap).forEach(v=>{v.textStyle={...(v.textStyle||{}),color:t.muted,fontSize:12};if(x.seq!==false&&v.inRange&&!v.keepColor)v.inRange={...v.inRange,color:SCK.seq()}});
  arr(o.dataZoom).forEach(z=>{if(z.type==="slider"){z.borderColor=t.axis;z.fillerColor="rgba(128,128,160,.16)";z.textStyle={color:t.muted}}});
  arr(o.series).forEach(s=>{if(!s)return;const ent=s.name!=null&&Object.prototype.hasOwnProperty.call(SCK.ENT,s.name)&&!s.keepColor?SCK.c(s.name):null;
    const is=s.itemStyle=s.itemStyle||{};if(ent)is.color=ent;else if(is.color)is.color=mapCol(is.color,t);
    if(s.type==="line"){const ls=s.lineStyle=s.lineStyle||{};ls.width=s.thick?3:2;ls.color=ent||mapCol(ls.color,t)||is.color;if(s.areaStyle&&typeof s.areaStyle.color==="string"&&!/^rgba/.test(s.areaStyle.color))s.areaStyle.color=mapCol(s.areaStyle.color,t)}
    if(s.type==="bar"){if(is.borderRadius==null)is.borderRadius=s.stack?0:[4,4,0,0];if(s.barMaxWidth==null)s.barMaxWidth=28;if(s.stack){is.borderColor=t.surface;is.borderWidth=1}}
    if(s.type==="pie"){is.borderColor=t.surface;is.borderWidth=2;s.label={...(s.label||{}),color:t.ink,fontSize:13}}
    if(s.type==="scatter"&&is.borderColor&&/^#fff/i.test(is.borderColor))is.borderColor=t.surface;
    if(s.label&&s.label.show&&!s.label.color&&s.type!=="pie")s.label.color=t.ink;if(s.label&&s.label.fontSize&&s.label.fontSize<12)s.label.fontSize=12;
    if(s.markLine){const ml=s.markLine;ml.lineStyle={...(ml.lineStyle||{}),color:mapCol((ml.lineStyle||{}).color,t)||t.muted};ml.label={...(ml.label||{}),color:t.muted,fontSize:12};
      (ml.data||[]).forEach(d=>{if(d&&d.lineStyle&&d.lineStyle.color)d.lineStyle.color=mapCol(d.lineStyle.color,t);if(d&&d.label&&d.label.color)d.label.color=mapCol(d.label.color,t)})}
    if(Array.isArray(s.data))s.data.forEach(d=>{if(d&&typeof d==="object"&&!Array.isArray(d)&&d.itemStyle){if(d.itemStyle.color)d.itemStyle.color=mapCol(d.itemStyle.color,t);if(d.itemStyle.borderColor&&/^#fff/i.test(d.itemStyle.borderColor))d.itemStyle.borderColor=t.surface}})});
  return o};
/* ---------- बनाना / साफ़ करना ---------- */
const LIVE=new Set();let RO=null;
SCK.ec=function(){if(window.echarts)return Promise.resolve(window.echarts);if(window.GTK&&GTK.ec)return GTK.ec();return Promise.reject(new Error("echarts"))};
SCK.sweep=function(){LIVE.forEach(el=>{if(!el.isConnected){try{const i=window.echarts&&echarts.getInstanceByDom(el);i&&i.dispose()}catch(e){}try{RO&&RO.unobserve(el)}catch(e){}LIVE.delete(el)}})};
SCK.live=()=>LIVE.size;
/* fn = (tok)=>ECharts सेटिंग; el का पुराना चार्ट रहे तो उसी पर नई सेटिंग */
SCK.draw=async function(el,fn,o){o=o||{};if(!el)return null;SCK.sweep();
  try{await SCK.ec()}catch(e){el.innerHTML='<p class="note" style="margin:6px">चार्ट लोड नहीं हुआ — ऐप अपडेट करें (ऊपर का हिसाब सही है)</p>';return null}
  if(!el.isConnected)return null;
  try{const ec=window.echarts;let c=ec.getInstanceByDom(el);if(!c){c=ec.init(el,null,{renderer:"canvas"});
      try{if(!RO&&window.ResizeObserver)RO=new ResizeObserver(es=>es.forEach(z=>{try{const i=window.echarts.getInstanceByDom(z.target);i&&i.resize()}catch(_){}}));RO&&RO.observe(el)}catch(_){}}
    const opt=SCK.base(typeof fn==="function"?fn(SCK.tok()):fn,o);el._sck=fn;LIVE.add(el);c.setOption(opt,true);try{c.resize()}catch(_){}
    if(o.click&&c.on){try{c.off&&c.off("click")}catch(_){}c.on("click",p=>{try{o.click(p)}catch(_){}})}return c}
  catch(err){console.warn("sck",err);el.innerHTML='<p class="note" style="margin:6px">चार्ट नहीं बना — ऊपर का हिसाब सही है</p>';return null}};
/* [data-sck] वाले खाने — SCK.put(id, fn) से रजिस्टर, SCK.mount(root) से एक साथ बनें */
SCK.REG={};SCK.put=(id,fn,o)=>{SCK.REG[id]={fn,o:o||{}};return id};
SCK.mount=async function(root){root=root||document;const L=[...root.querySelectorAll("[data-sck]")].filter(el=>SCK.REG[el.dataset.sck]&&!el.closest("details:not([open])"));
  for(const el of L){const r=SCK.REG[el.dataset.sck];await SCK.draw(el,r.fn,r.o)}return L.length};
/* थीम बदली (उजली ↔ अँधेरी) → खुले चार्ट नए रंग में */
SCK.repaint=function(){SCK.sweep();LIVE.forEach(el=>{if(el._sck)SCK.draw(el,el._sck)})};
try{new MutationObserver(()=>SCK.repaint()).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]})}catch(e){}
try{const mq=matchMedia("(prefers-color-scheme: dark)");(mq.addEventListener?mq.addEventListener.bind(mq,"change"):mq.addListener.bind(mq))(()=>SCK.repaint())}catch(e){}
document.addEventListener("toggle",ev=>{const d=ev.target;if(d&&d.open&&d.querySelector&&d.querySelector("[data-sck]"))SCK.mount(d)},true);
/* ---------- CSS चर: SVG/CSS वाले छोटे चार्ट भी यही रंग लें (var(--ck-1) …) ---------- */
const vars=P=>P.s.map((c,i)=>`--ck-${i+1}:${c}`).concat([`--ck-app:${P.s[0]}`,`--ck-money:${P.s[1]}`,`--ck-other:${P.other}`,`--ck-good:${P.good}`,`--ck-warn:${P.warn}`,`--ck-bad:${P.bad}`,
  `--ck-info:${P.info}`,`--ck-grid:${P.grid}`,`--ck-axis:${P.axis}`,`--ck-ink:${P.ink}`,`--ck-muted:${P.muted}`]).join(";");
const css=document.createElement("style");css.id="sckCss";css.textContent=`
:root{${vars(SCK.PAL.light)}}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${vars(SCK.PAL.dark)}}}
:root[data-theme="dark"]{${vars(SCK.PAL.dark)}}
.sck-m{margin:2px 0 6px;font-size:14px;line-height:1.45;color:var(--ink)}.sck-m b{color:var(--ck-app);font-weight:800}
.sck-ch{width:100%;min-width:0;margin:4px 0 6px}
.sck-tb{margin:2px 0 8px;font-size:13px}.sck-tb summary{cursor:pointer;min-height:38px;display:flex;align-items:center;font-weight:700;color:var(--muted)}
.sck-tw{overflow-x:auto}.sck-tb table{width:100%;border-collapse:collapse}.sck-tb th,.sck-tb td{padding:6px 5px;border-bottom:1px solid var(--line);text-align:left;color:var(--ink);white-space:nowrap}
.sck-tb .n{text-align:right;font-variant-numeric:tabular-nums}.sck-tb thead th{color:var(--muted);font-size:12px}
.sck-lg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:13px;color:var(--muted);margin:2px 0 4px}.sck-lg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:4px;vertical-align:-1px}`;
document.head.appendChild(css);
})();
