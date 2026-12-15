"""☰ सब काम (se-menu.js, 15-12-2026, 🟢13c): ऊपर ☰ बटन → टैब · रोज़ के काम · रिपोर्ट · सेटिंग के हिस्से एक जगह, खोज के साथ।
मालिक को सब, साथी को सिर्फ़ उसके काम; कुछ भी छिपता/मिटता नहीं; बिलिंग वैसे ही। उपयोग: python3 tests/menu.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8833
os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:""};"""

async def main():
    errs=[]
    users={"sabziexpress3600@gmail.com":{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":360,"height":800},service_workers="block");pg=await ctx.new_page()
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};")
        await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
        await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
        await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
        await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail","sabziexpress3600@gmail.com");await pg.fill("#lgPass","secret123")
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1200)
        # 1) ☰ बटन ऊपर, छूने लायक, पट्टी चौड़ी नहीं
        bx=await pg.evaluate("(()=>{const r=document.getElementById('smnBtn').getBoundingClientRect();return [r.width,r.height,document.documentElement.scrollWidth]})()")
        print("☰",bx); assert bx[0]>=38 and bx[1]>=38 and bx[2]<=360, bx
        await pg.click("#smnBtn"); await pg.wait_for_selector(".smn")
        G=await pg.evaluate("(()=>{const o={};document.querySelectorAll('.smn-g').forEach(g=>{o[g.querySelector('h4').textContent.trim()]=g.querySelectorAll('[data-smn]').length});return o})()")
        print("समूह",json.dumps(G,ensure_ascii=False)); g=lambda w: sum(v for k,v in G.items() if w in k)
        assert g("टैब")>=8 and g("रिपोर्ट")>=10 and g("सेटिंग")>=3 and g("रोज़")>=3, G
        txt=await pg.inner_text(".smn")
        for s in ["बिल का प्रिंटर","गल्ला गिनती","रात का बचा माल","उधार खाता"]: assert s in txt, s
        small=await pg.evaluate("[...document.querySelectorAll('.smn [data-smn]')].filter(e=>e.getBoundingClientRect().height<44).length"); assert small==0, small
        assert await pg.evaluate("document.querySelector('.smn').scrollWidth<=document.querySelector('.smn').clientWidth+1"), "शीट आड़ी सरकती है"
        await pg.screenshot(path=f"{SHOTS}/menu-1-sheet-360.png")
        # 2) खोज: अंग्रेज़ी kw, बिना हलंत/दोहरे अक्षर, कुछ न मिले तो संदेश
        async def q(s):
            await pg.fill("#smnQ",s); await pg.wait_for_timeout(120); return await pg.inner_text("#smnL")
        assert "बिल का प्रिंटर" in await q("printer")
        t=await q("गला"); assert "गल्ला गिनती" in t, t
        t=await q("खराबी"); assert "खराबी" in t, t
        await pg.screenshot(path=f"{SHOTS}/menu-2-search-360.png")
        assert "कुछ नहीं मिला" in await q("zzqqxx")
        # 3) टैप = सही जगह
        await q("उधार"); await pg.click('[data-smn="t:udhar"]'); await pg.wait_for_timeout(300)
        assert await pg.evaluate("S.tab")=="udhar"; assert await pg.evaluate("!document.querySelector('.smn')"), "टैप पर शीट बंद"
        await pg.click("#smnBtn"); await pg.wait_for_selector(".smn")
        rid=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('[data-smn^=\"r:\"]')].find(x=>x.textContent.includes('गल्ला मिलान'));return b&&b.dataset.smn})()")
        assert rid, "रिपोर्ट गल्ला मिलान"; await pg.click(f'[data-smn="{rid}"]'); await pg.wait_for_timeout(400)
        assert await pg.evaluate("S.tab==='report'&&S.repSel==='galla'"), await pg.evaluate("[S.tab,S.repSel]")
        await pg.click("#smnBtn"); await pg.wait_for_selector(".smn")
        await pg.click('[data-smn="s:0"]'); await pg.wait_for_timeout(400)
        assert await pg.evaluate("S.tab")=="set"
        # 4) साथी: रिपोर्ट/सेटिंग/मालिक वाले काम नहीं
        await pg.evaluate("S.isOwner=false;S.tab='bill';showTab()"); await pg.wait_for_timeout(300)
        await pg.click("#smnBtn"); await pg.wait_for_selector(".smn")
        ks=await pg.evaluate("[...document.querySelectorAll('.smn [data-smn]')].map(e=>e.dataset.smn)")
        print("साथी",ks)
        assert not [k for k in ks if k.startswith(("r:","s:")) or k in ("claude","qr","t:report","t:set","t:route")], ks
        assert "galla" in ks and "prn" in ks, ks
        await pg.screenshot(path=f"{SHOTS}/menu-3-saathi-360.png")
        await pg.evaluate("closeSheet()")
        # 5) बिलिंग वैसे ही
        n0=await pg.evaluate("S.dayBills.length")
        await pg.evaluate("""async()=>{S.mode='walk';S.cart=[{key:'k1',id:'aloo',name:'आलू',unit:'kg',qty:1,rate:50,board:50,amt:50}];S.chk={no:'',disc:0,pay:'cash',given:'',cashPart:'',upiOk:false};await saveBill()}"""); await pg.wait_for_timeout(1500)
        assert await pg.evaluate("S.dayBills.length")>n0 or await pg.evaluate("S.cart.length")==0, "बिल बना"
        await b.close()
    assert not errs, errs
    print("✅ ☰ सब काम टेस्ट पास")
asyncio.run(main())
