/* सब्ज़ी एक्सप्रेस — ⚡ तेज़ पर्ची (15-12-2026, दौर 2 काम 🟢13; 177 MH की se-fastprint.js का विचार, सब्ज़ी की अपनी पर्ची)
   पहले 2 इंच की छोटी पर्ची पूरी तस्वीर (raster, ≈25-45 KB) बनकर जाती थी — Bluetooth पर धीमी, और बीच में टूटे तो आधी लाइन/लकीरें।
   अब: प्रिंटर के अपने अक्षर (ESC/POS text, ≈1 KB) + QR (साफ़ तस्वीर ≈6 KB, या प्रिंटर का अपना QR ≈150 B)।
   पर्ची वही: SABJI EXPRESS · बिल + समय · सामान (अंग्रेज़ी नाम) · TOTAL · भुगतान · बाकी हो तो रकम-भरा QR · धन्यवाद।
   SBI रोल के लोगो के लिए बाएँ 3 और दाएँ ≥4 अक्षर खाली (पहले जैसा 7.5% / 13%)।
   कोई काली भराई / उल्टा रंग नहीं। हर काम की शुरुआत 1200 शून्य + CAN + ESC @ + FS . + ESC t 0 (पिछली टूटी छपाई का कचरा साफ़, चीनी अक्षर-मोड बंद)।
   कुछ भी गड़बड़ (बनाने में) → अपने-आप पुरानी तस्वीर वाली पर्ची — बिल/छपाई कभी नहीं रुकती। 🖨️ प्रिंटर-खिड़की में बंद/चालू + QR का तरीका + 🧪 QR जाँच।
   संस्था चालान, 3 इंच, WhatsApp/PDF वाली पूरी रसीद, TSPL प्रिंटर — वैसे ही तस्वीर। window.SFP · जाँच tests/fastprint.py */
(function(){"use strict";
const SFP=window.SFP={};
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
SFP.on=()=>ls.get("se_fastprn")!=="0";                                   /* पहले से चालू */
SFP.qrMode=()=>ls.get("se_qrmode")==="native"?"native":"img";           /* img = साफ़ तस्वीर (हर प्रिंटर) · native = प्रिंटर का अपना QR */
SFP.L=3;SFP.COLS=24;                                                     /* 58mm = 32 अक्षर: बाएँ 3 खाली, 24 लिखाई, दाएँ 5 खाली */

/* सिर्फ़ ASCII — ₹ → Rs., देवनागरी हटे */
function asc(t){return String(t==null?"":t).replace(/₹\s*/g,"Rs.").replace(/[×✕]/g,"x").replace(/[·•]/g,"-").replace(/[✔✓]/g,"").replace(/[–—]/g,"-").replace(/[‘’]/g,"'").replace(/[“”]/g,'"')
  .replace(/[ऀ-ॿ]+/g,"").replace(/[^\x20-\x7e]/g,"").replace(/ {2,}/g," ").trim()}
const pad=(t,n,right)=>{t=String(t);if(t.length>=n)return t.slice(0,n);return right?" ".repeat(n-t.length)+t:t+" ".repeat(n-t.length)};
function wrap(t,n){t=asc(t);const out=[];let cur="";t.split(" ").forEach(w=>{while(w.length>n){if(cur){out.push(cur);cur=""}out.push(w.slice(0,n));w=w.slice(n)}
  if(!w)return;if(!cur)cur=w;else if((cur+" "+w).length<=n)cur+=" "+w;else{out.push(cur);cur=w}});if(cur)out.push(cur);return out.length?out:[""]}
const num=v=>{const n=Math.round((+v||0)*100)/100;return String(Number.isInteger(n)?n:n.toFixed(2).replace(/0$/,""))};
const b64=u8=>{let s="";for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
SFP.b64=b64;SFP.asc=asc;

/* ---------- QR ---------- */
/* साफ़ QR: qrcodejs के अंदर का नक्शा (isDark) सीधे — हर मॉड्यूल पूरे डॉट का, धुंधले किनारे नहीं */
function qrModel(text){if(!window.QRCode)return null;const d=document.createElement("div");
  try{const q=new QRCode(d,{text,width:64,height:64,correctLevel:QRCode.CorrectLevel.M});return q._oQRCode||null}catch(e){return null}}
SFP.qrModel=qrModel;
function qrRaster(text,W,mid){const m0=qrModel(text);if(!m0||!m0.getModuleCount)return null;const n=m0.getModuleCount(),Q=2,tot=n+2*Q;
  const m=Math.max(2,Math.floor(W*0.56/tot)),s=tot*m,off=Math.max(0,Math.round(mid-s/2)),bw=(off+s+7)>>3,out=[];
  const row=new Uint8Array(bw);
  for(let y0=0;y0<s;y0+=24){const h=Math.min(24,s-y0);out.push(0x1d,0x76,0x30,0,bw&255,bw>>8,h&255,h>>8);
    for(let yy=0;yy<h;yy++){row.fill(0);const r=Math.floor((y0+yy)/m)-Q;
      if(r>=0&&r<n)for(let c=0;c<n;c++)if(m0.isDark(r,c)){const x0=off+(c+Q)*m;for(let x=x0;x<x0+m;x++)row[x>>3]|=0x80>>(x&7)}
      for(const v of row)out.push(v)}}
  return out}
/* प्रिंटर का अपना QR (GS ( k) — मॉडल 2, ECL M, बीच में */
function qrNative(text){const d=[...new TextEncoder().encode(text)],L=d.length+3;
  return [0x1b,0x61,1,0x1d,0x28,0x6b,4,0,0x31,0x41,0x32,0,0x1d,0x28,0x6b,3,0,0x31,0x43,6,0x1d,0x28,0x6b,3,0,0x31,0x45,0x31,
    0x1d,0x28,0x6b,L&255,L>>8,0x31,0x50,0x30,...d,0x1d,0x28,0x6b,3,0,0x31,0x51,0x30,0x0a,0x1b,0x61,0]}
SFP.qrBytes=(text,mode)=>{const W=(window.SE&&SE.printer&&SE.printer.width)||384,mid=Math.round((W*0.075+W*0.87)/2);
  return mode==="native"?qrNative(text):qrRaster(text,W,mid)};

/* ---------- पर्ची ---------- */
/* सामान का अंग्रेज़ी नाम: SN.en → it.en → सामान की id (tamatar) — देवनागरी कभी नहीं (प्रिंटर में अक्षर नहीं) */
SFP.enName=function(l){let it=null;try{it=l.id&&typeof item==="function"?item(l.id):null}catch(e){}
  let e="";try{e=(window.SN&&SN.en&&SN.en(it||l.name))||""}catch(x){}
  e=asc(e||(it&&it.en)||"");if(!e)e=asc(String(l.id||"").replace(/[_-]+/g," "));if(!e)e="Item";
  return e.replace(/^./,c=>c.toUpperCase())};
const unit=u=>u==="kg"?"kg":u==="g"?"g":u==="pc"||u==="nag"?"pc":u==="dozen"?"dz":asc(u||"");
const qtyTxt=l=>(+l.qty%1?(+l.qty).toFixed(2).replace(/0$/,""):String(+l.qty||0))+unit(l.unit);

/* वापसी: {u8, lines} — lines = पर्ची की सादी लिखाई (झलक/जाँच के लिए) */
SFP.build=function(b,o){o=o||{};const A=[],T=[],L=SFP.L,N=SFP.COLS,IN=" ".repeat(L);
  const raw=(...x)=>x.forEach(v=>Array.isArray(v)?A.push(...v):A.push(v));
  const ln=(t,st)=>{t=String(t);T.push((st||"")+t);raw(...[...(IN+t)].map(c=>{const k=c.charCodeAt(0);return k>126||k<32?63:k}),0x0a)};
  const MODE=n=>raw(0x1b,0x21,n);                                     /* ESC ! — 0 सामान्य, 8 मोटा, 0x18 मोटा+दो-गुना ऊँचा (चौड़ाई वही) */
  const C=(t,m)=>{if(m)MODE(m);wrap(t,N).forEach(s=>{const sp=Math.floor((N-s.length)/2);ln(" ".repeat(sp)+s,m===0x18?"## ":m?"** ":"")});if(m)MODE(0)};
  const LR=(l,r,m)=>{l=asc(l);r=asc(r);if(m)MODE(m);if(l.length+1+r.length<=N)ln(pad(l,N-r.length)+r,m?"** ":"");else{ln(l,m?"** ":"");ln(pad(r,N,true),m?"** ":"")}if(m)MODE(0)};
  const DASH=()=>ln("-".repeat(N));
  raw(...new Array(1200).fill(0),0x18,0x1b,0x40,0x1c,0x2e,0x1b,0x74,0,0x1b,0x32,0x1b,0x61,0);
  C("SABJI EXPRESS",0x18);C("Fresh Vegetables & Fruits".length<=SFP.COLS?"Fresh Vegetables & Fruits":"Fresh Veg & Fruits");
  DASH();
  const dt=asc(String(o.date||"")).replace(/(\d\d-\d\d)-\d{4}/,"$1").replace(/(\d\d-\d\d)-\d\d\b/,"$1");
  LR("Bill: "+asc(b.no||""),dt,8);
  DASH();
  const AW=5;
  MODE(8);ln(pad("ITEM",N-AW-9)+pad("QTYxRATE",9,true)+pad("AMT",AW,true),"** ");MODE(0);
  (b.lines||[]).forEach(l=>{const q=asc(qtyTxt(l)+(l.free?" free":"x"+num(l.rate))),am=num(l.amt),nm=SFP.enName(l),QW=N-AW;
    /* एक लाइन में आ जाए तो: नाम ……… मात्राxभाव  रकम; नहीं तो नाम ऊपर, मात्रा-रकम नीचे दाएँ */
    if(nm.length+1+q.length+1<=QW)ln(pad(nm,QW-q.length)+q+pad(am,AW,true));
    else{wrap(nm,N).forEach(s=>ln(s));ln(pad(q,QW,true)+pad(am,AW,true))}});
  DASH();
  const n=(b.lines||[]).length;
  ln(n+" item"+(n>1?"s":""));
  MODE(0x18);{const t="TOTAL Rs."+num(b.total);ln(pad(t,N,true),"## ")}MODE(0);
  const p=b.pay;if(p&&o.paid!==false){const parts=[p.upi?"UPI "+num(p.upi):"",p.cash?"Cash "+num(p.cash):"",p.udhar?"Credit "+num(p.udhar):""].filter(Boolean);
    if(parts.length)C((p.udhar&&!p.upi&&!p.cash?"":"PAID - ")+parts.join(" - "),8)}
  let qrB=0;
  if(o.qr){DASH();C(asc(o.qrLabel||"SCAN & PAY"),8);const text=o.qr.dataset&&o.qr.dataset.text;
    let q=text?SFP.qrBytes(text,SFP.qrMode()):null;
    if(!q){/* पुराना QR (बिना लिखाई) — उसकी तस्वीर ही, बीच में */const W=(window.SE&&SE.printer&&SE.printer.width)||384,s=Math.round(W*0.56),c=document.createElement("canvas");
      c.width=W;c.height=s;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,W,s);x.imageSmoothingEnabled=false;x.drawImage(o.qr,Math.round((W*0.075+W*0.87)/2-s/2),0,s,s);
      const d=x.getImageData(0,0,W,s).data,bw=W>>3;q=[];for(let y0=0;y0<s;y0+=24){const h=Math.min(24,s-y0);q.push(0x1d,0x76,0x30,0,bw&255,bw>>8,h&255,h>>8);
        for(let yy=0;yy<h;yy++)for(let xb=0;xb<bw;xb++){let v=0;for(let bit=0;bit<8;bit++){const i=((y0+yy)*W+xb*8+bit)*4;if(d[i]*.3+d[i+1]*.59+d[i+2]*.11<150)v|=0x80>>bit}q.push(v)}}}
    qrB=q.length;raw(q);T.push("[QR]");raw(0x0a);
    if(o.upi)C("UPI: "+asc(o.upi))}
  else DASH();
  C("Thank you! Visit again",8);
  if(o.phone)C("Order: "+asc(o.phone));
  raw(0x1b,0x64,4,0x1d,0x56,0x42,0);
  const u8=new Uint8Array(A);SFP.last={no:b&&b.no,bytes:u8.length,qr:qrB,txt:u8.length-qrB-1200};return {u8,lines:T}};

/* se-platform के SE._printReceipt इसे पूछता है: 2 इंच छोटी पर्ची, ESC/POS प्रिंटर, Android ऐप, चालू हो तो base64 — नहीं तो null (= पुराना तरीका) */
SFP.use=(b,o)=>!!(SFP.on()&&o&&o.slim&&b&&b.mode!=="inst"&&window.SE&&SE.printer&&SE.printer.type!=="tspl"&&SE.printer.width<=384);
SFP.data=function(b,o){if(!SFP.use(b,o))return null;try{return b64(SFP.build(b,o).u8)}catch(e){console.warn("fastprint",e);try{window.SEW&&SEW.report&&SEW.report("तेज़ पर्ची नहीं बनी: "+(e&&e.message||e),{bill:b&&b.no})}catch(x){}return null}};

/* ---------- 🖨️ प्रिंटर-खिड़की ---------- */
SFP.sheetHTML=function(){const qm=SFP.qrMode();
  return `<div class="sfp-box"><label class="chk"><input type="checkbox" data-prnopt="se_fastprn" ${SFP.on()?"checked":""}> ⚡ तेज़ पर्ची — प्रिंटर के अपने अक्षर (बहुत कम डेटा, जल्दी छपे, लाइन नहीं कटती)</label>
  <div class="sfp-q"><span class="note">QR कैसे छपे:</span><button type="button" class="chip" data-sfpq="img" aria-pressed="${qm==="img"}">A तस्वीर</button><button type="button" class="chip" data-sfpq="native" aria-pressed="${qm==="native"}">B प्रिंटर का QR</button></div>
  <button type="button" class="big ghost" data-sfpqtest>🧪 QR जाँच — A और B दोनों छापें</button>
  <p class="note" style="margin:0">जो QR साफ़ छपे और फ़ोन से स्कैन हो, वही चुनें (B सबसे तेज़, पर कुछ प्रिंटर में नहीं चलता)। तेज़ पर्ची में दिक्कत दिखे तो ऊपर का टिक हटा दें — पुरानी पर्ची लौट आएगी।</p></div>`};
document.addEventListener("click",async e=>{const q=e.target.closest&&e.target.closest("[data-sfpq]");
  if(q){ls.set("se_qrmode",q.dataset.sfpq);document.querySelectorAll("[data-sfpq]").forEach(x=>x.setAttribute("aria-pressed",String(x===q)));if(typeof toast==="function")toast("QR: "+q.textContent);return}
  if(e.target.closest&&e.target.closest("[data-sfpqtest]")){try{if(!window.SE||!SE.printer.addr)throw {msg:"पहले ऊपर से प्रिंटर चुनें"};if(!SE.rawPrint)throw {msg:"यह फ़ोन छपाई नहीं कर सकता"};
      const text="upi://pay?pa="+encodeURIComponent((typeof upiId==="function"&&upiId())||"")+"&pn=SABJI%20EXPRESS&cu=INR&tn=QR%20TEST",A=[...new Array(1200).fill(0),0x18,0x1b,0x40,0x1c,0x2e,0x1b,0x74,0];
      [["A","img"],["B","native"]].forEach(([n,m])=>{A.push(0x1b,0x61,1,0x1b,0x21,8,...[..."--- QR "+n+" ---"].map(c=>c.charCodeAt(0)),0x1b,0x21,0,0x0a,0x1b,0x61,0);const qb=SFP.qrBytes(text,m);if(qb)A.push(...qb);A.push(0x0a)});
      A.push(0x1b,0x64,4,0x1d,0x56,0x42,0);await SE.rawPrint(b64(new Uint8Array(A)));if(typeof toast==="function")toast("🧪 दोनों QR छप रहे हैं — जो स्कैन हो वही चुनें")}
    catch(err){if(typeof toast==="function")toast(err.msg||("नहीं छपा: "+(err.message||"")))}}});
const st=document.createElement("style");st.textContent=`.sfp-box{display:grid;gap:6px;margin:10px 0 4px;padding:10px;border-radius:14px;background:var(--sky-bg,#eef3ff);border:1px solid var(--line,#dde)}
.sfp-q{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.sfp-q .chip{min-height:38px}.sfp-q .chip[aria-pressed="true"]{background:var(--ink,#123);color:var(--bg,#fff)}`;
document.head.appendChild(st);
})();
