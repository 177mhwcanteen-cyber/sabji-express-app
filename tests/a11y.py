"""👆📱 सब्ज़ी एक्सप्रेस — हर टैब कसा हुआ (15-12-2026, 177 का a11y + डिज़ाइन-नियम "छूने लायक ≥38px"):
मालिक + साथी, 360 और 412px पर हर टैब: (1) पेज कभी स्क्रीन से चौड़ा नहीं (2) हर बटन/खाने का नाम
(3) कोई बटन 24px से छोटा नहीं (4) 38px से छोटे बटन गिने जाते हैं — सूची छपती है, सीमा MAX38 से ज़्यादा = फ़ेल।
उपयोग: python3 tests/a11y.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8832
MAX38=int(os.environ.get("MAX38","9999"))
os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:""};"""
JS="""async()=>{const out={},small={};for(const tab of ['bill','kharid','udhar','bills','day','route','label','report','set']){if(!document.getElementById('p-'+tab))continue;S.tab=tab;showTab();await new Promise(r=>setTimeout(r,600));
 const bad=[],sm=[];document.querySelectorAll('#p-'+tab+' button, #p-'+tab+' input:not([type=hidden]), #p-'+tab+' select, #p-'+tab+' [role=button]').forEach(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);if(!r.width||!r.height||cs.visibility==='hidden'||cs.display==='none')return;
  if(r.bottom<0||r.top>innerHeight*6)return;
  const nm=(e.getAttribute('aria-label')||e.title||e.textContent||e.placeholder||e.value||(e.labels&&e.labels[0]&&e.labels[0].textContent)||'').trim().replace(/\\s+/g,' ');
  if(!nm&&e.type!=='checkbox'&&e.type!=='radio')bad.push('नाम नहीं: '+e.outerHTML.slice(0,90));
  if(e.tagName==='BUTTON'){if(r.width<24||r.height<24)bad.push('बहुत छोटा: '+nm.slice(0,24)+' '+Math.round(r.width)+'x'+Math.round(r.height));
   else if(r.height<38||r.width<38)sm.push(nm.slice(0,24)+' '+Math.round(r.width)+'x'+Math.round(r.height)+' .'+String(e.className||'').split(' ')[0])}});
 if(document.documentElement.scrollWidth>innerWidth+1)bad.push('पेज चौड़ा '+document.documentElement.scrollWidth);
 if(bad.length)out[tab]=bad.slice(0,10);if(sm.length)small[tab]=sm}return {out,small}}"""
async def main():
    errs=[];fails=[];total38=0
    users={"sabziexpress3600@gmail.com":{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for who in ("own","saathi"):
            for vw in (360,412):
                ctx=await b.new_context(viewport={"width":vw,"height":800},service_workers="block");pg=await ctx.new_page()
                pg.on("pageerror",lambda e: errs.append(str(e)))
                await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};")
                await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
                await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
                await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
                await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
                await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail","sabziexpress3600@gmail.com");await pg.fill("#lgPass","secret123")
                await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1200)
                if who=="saathi": await pg.evaluate("S.isOwner=false;try{S.me=Object.assign({},S.me||{},{role:'staff'})}catch(e){}")
                r=await pg.evaluate(JS)
                n=sum(len(v) for v in r["small"].values()); total38+=n
                print(f"== {who} {vw}px: गड़बड़ {json.dumps(r['out'],ensure_ascii=False)}")
                print(f"   38px से छोटे बटन: {n}"); 
                for t,v in r["small"].items(): print("   ",t,len(v),"·",json.dumps(sorted(set(v))[:40],ensure_ascii=False))
                if r["out"]: fails.append((who,vw,r["out"]))
                if vw==360:
                    S0=await pg.evaluate("S.tab='bill';showTab()"); await pg.wait_for_timeout(300); await pg.screenshot(path=f"{SHOTS}/a11y-{who}-bill-360.png")
                await ctx.close()
        await b.close()
    print("कुल 38px से छोटे (सब मिलाकर):",total38)
    assert not errs, errs
    assert not fails, fails
    assert total38<=MAX38, f"38px से छोटे बटन {total38} > {MAX38}"
    print("✅ कसाव टेस्ट पास")
asyncio.run(main())
