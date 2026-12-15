/* 🔄📱 गल्ला सौंपना + UPI मिलान (15-12-2026, 🟠10 — 177 के SG.handGaps/SG.upiRow जैसा, सब्ज़ी की गल्ला-गिनती days/<d>/meta/close.hist पर)
   - गिनती की खिड़की (SF.gcSheet) में दो नए खाने: 📱 "अभी तक UPI में कितना आया" (QR/बैंक ऐप देखकर, खाली छोड़ सकते हैं)
     और ☑ "मेरी ड्यूटी ख़त्म — गल्ला सौंप रहा हूँ" (+ किसे)। दोनों गिनती की उसी hist-पंक्ति में जुड़ते हैं (upi, hand) — कुछ नहीं मिटता।
   - सौंपा पर अभी किसी और ने नहीं गिना → सबको पीली पट्टी "बिना देखे गल्ला गिनें" (कोई रकम नहीं, कोई रोक नहीं)।
   - मालिक: सौंपने में फ़र्क = लेने वाले की गिनती का फ़र्क − देने वाले का (बीच के बिल अपने-आप घट जाते हैं), UPI लिखा बनाम ऐप के बिलों का UPI।
   - ऑडिटर कार्ड (SAU) इन्हीं से 🔴 बनाता है। साथी को कभी "होना चाहिए" या ऐप का UPI नहीं दिखता (अंधी गिनती)। */
(function(){
  const SML=window.SML={};
  const n=v=>+v||0,r2=v=>Math.round(n(v)*100)/100,RS=v=>"₹"+Math.round(n(v)).toLocaleString("en-IN");
  const E=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const TM=ts=>{try{return ftime(ts)}catch(e){return ""}};
  const own=()=>typeof S!=="undefined"&&S.isOwner;
  SML.TOL=20;
  SML.hist=()=>{try{return window.SF&&SF.gcHist?SF.gcHist():[]}catch(e){return []}};
  /* 📱 ऐप में समय t तक आया UPI: आज के बिल (रद्द/संस्था नहीं) + उधार-वसूली का UPI */
  SML.upiApp=function(t){t=t||Date.now();if(typeof S==="undefined")return {bill:0,jama:0,tot:0};const d=S.billsDate;
    const b=(S.dayBills||[]).filter(x=>!x.cancelled&&x.mode!=="inst"&&n(x.settleTs||x.ts)<=t).reduce((a,x)=>a+n(x.pay&&x.pay.upi),0);
    const j=(S.ledger||[]).filter(l=>l.date===d&&l.type==="jama"&&l.mode==="upi"&&n(l.ts)<=t).reduce((a,l)=>a+n(l.amt),0);
    return {bill:r2(b),jama:r2(j),tot:r2(b+j)}};
  /* हर UPI वाली गिनती का मिलान */
  SML.upiGaps=()=>SML.hist().filter(h=>h.upi!=null&&h.upi!=="").map(h=>{const a=SML.upiApp(h.ts).tot;return {ts:h.ts,by:h.byName||"",wrote:r2(h.upi),app:a,df:r2(n(h.upi)-a)}});
  /* 🔄 सौंपने के जोड़े: सौंपने वाली गिनती → उसके बाद किसी और की पहली गिनती */
  SML.handGaps=function(){const H=SML.hist();const out=[];
    H.forEach((h,i)=>{if(!h.hand)return;const r=H.slice(i+1).find(x=>(x.byName||"")!==(h.byName||""));
      if(!r)return;out.push({from:h.byName||"",to:r.byName||"",want:(h.hand&&h.hand.to)||"",gave:r2(h.counted),got:r2(r.counted),df:r2(n(r.diff)-n(h.diff)),ts:r.ts,hts:h.ts})});return out};
  SML.handPending=function(){if(typeof S==="undefined"||S.billsDate!==(typeof today==="function"?today():S.billsDate))return null;
    const H=SML.hist();for(let i=H.length-1;i>=0;i--){const h=H[i];if(H.slice(i+1).some(x=>(x.byName||"")!==(h.byName||"")))return null;if(h.hand)return h}return null};
  /* सबके लिए पीली पट्टी — कोई रकम नहीं */
  SML.handHTML=function(){const h=SML.handPending();if(!h)return "";
    return `<div class="sml-hand" role="status"><b>🔄 ${E(h.byName||"साथी")} ने ${TM(h.ts)} पर गल्ला सौंपा${h.hand&&h.hand.to?" → "+E(h.hand.to):""}</b><span>लेने वाले: बिना देखे नोट गिनें और रकम लिखें</span><button type="button" class="big" data-gcopen>💵 गल्ला गिनें</button></div>`};
  /* गिनती की खिड़की के नए खाने */
  SML.sheetHTML=function(){return `<label class="fld sml-upi">📱 अभी तक UPI में कितना आया ₹ <small class="note">(QR / बैंक ऐप देखकर — न पता हो तो खाली छोड़ें)</small><input class="inp" id="gcUpi" inputmode="decimal" autocomplete="off" placeholder="खाली छोड़ सकते हैं"></label>
    <label class="sml-hk"><input type="checkbox" id="gcHand"> 🔄 मेरी ड्यूटी ख़त्म — गल्ला सौंप रहा हूँ</label>
    <input class="inp" id="gcTo" placeholder="किसे सौंपा (नाम)" autocomplete="off" hidden aria-label="किसे सौंपा">`};
  SML.read=function(){const o={};const u=document.getElementById("gcUpi"),hk=document.getElementById("gcHand"),to=document.getElementById("gcTo");
    const uv=u?String(u.value||"").trim():"";if(uv!==""&&!isNaN(+uv))o.upi=r2(uv);
    if(hk&&hk.checked)o.hand={to:to?String(to.value||"").trim().slice(0,40):""};return o};
  document.addEventListener("change",e=>{if(e.target&&e.target.id==="gcHand"){const to=document.getElementById("gcTo");if(to){to.hidden=!e.target.checked;if(e.target.checked)to.focus()}}});
  /* मालिक का कार्ड */
  SML.ownerHTML=function(){if(!own())return "";const U=SML.upiGaps(),G=SML.handGaps(),P=SML.handPending();if(!U.length&&!G.length&&!P)return "";
    const pill=df=>Math.abs(df)<=SML.TOL?`<b style="color:var(--leaf)">✓</b>`:`<b style="color:var(--chili)">${df<0?RS(-df)+" कम":"+"+RS(df)+" ज़्यादा"}</b>`;
    return `<div class="sml-own"><b>🔄 गल्ला सौंपना · 📱 UPI मिलान</b>
    ${P?`<div class="stkmeta"><span>⏳ ${E(P.byName)} ने ${TM(P.ts)} पर सौंपा — अभी किसी ने गिना नहीं</span></div>`:""}
    ${G.map(g=>`<div class="stkmeta"><span>🔄 ${TM(g.ts)} · ${E(g.from)} → ${E(g.to)}${g.want&&g.want!==g.to?` <small class="note">(सौंपा था ${E(g.want)} को)</small>`:""}<br><small class="note">${E(g.from)} ने गिना ${RS(g.gave)} · ${E(g.to)} ने गिना ${RS(g.got)} (बीच के बिल जोड़कर)</small></span>${pill(g.df)}</div>`).join("")}
    ${U.map(u=>`<div class="stkmeta"><span>📱 ${TM(u.ts)} · ${E(u.by)}<br><small class="note">UPI लिखा ${RS(u.wrote)} · ऐप के बिलों में ${RS(u.app)}</small></span>${pill(u.df)}</div>`).join("")}</div>`};
  {const st=document.createElement("style");st.textContent=`
.sml-hand{display:grid;gap:4px;margin:4px 0 8px;padding:8px 10px;border-radius:12px;background:var(--warn-bg,#fff8e1);color:var(--ink);border:2px solid var(--haldi,#f5b800)}
.sml-hand b{font-size:14px}.sml-hand span{font-size:13px}.sml-hand .big{margin:2px 0 0;min-height:44px}
.sml-upi{margin-top:4px}.sml-upi small{display:block;font-weight:500}
.sml-hk{display:flex;gap:10px;align-items:center;font-weight:700;padding:8px 0;font-size:15px;min-height:44px}.sml-hk input{width:22px;height:22px;accent-color:var(--leaf)}
#gcTo{margin:0 0 8px}
.sml-own{margin:8px 0 4px;padding:8px;border-radius:12px;background:var(--chip-bg)}.sml-own .stkmeta span{min-width:0}`;document.head.appendChild(st)}
})();
