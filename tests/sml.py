"""🔄📱 गल्ला सौंपना + UPI मिलान (15-12-2026, 🟠10, se-milan.js SML): गिनती-खिड़की में UPI/सौंपना, अंधी पट्टी (कोई रकम नहीं),
मालिक का कार्ड, ऑडिटर में 🔴 (UPI कम · सौंपने में कम · रात की गिनती में माल कम), साथी को कोई रकम नहीं, बिलिंग कभी नहीं रुकती।
उपयोग: python3 tests/sml.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8830
os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:""};"""
errs=[]
SEED="""()=>{const d=S.billsDate,t0=Date.now()-3*3600e3;window.__t0=t0;
  const B=(s,o)=>Object.assign({no:SF.encodeBill(d,s,0),date:d,ts:t0+s*60e3,mode:'walk',byName:'कमल',total:100,pay:{cash:0,upi:100},settled:true,lines:[]},o||{});
  S.dayBills=[B(1,{pay:{upi:200}}),B(2,{pay:{upi:150}}),B(3,{cancelled:true,pay:{upi:500}}),B(4,{mode:'inst',pay:{upi:700}}),B(90,{pay:{upi:999}})];
  S.ledger=(S.ledger||[]).filter(l=>l.date!==d).concat([{id:'j1',ts:t0+180e3,date:d,partyId:'p1',type:'jama',amt:50,mode:'upi',byName:'कमल'},{id:'j2',ts:t0+190e3,date:d,partyId:'p1',type:'jama',amt:70,mode:'cash',byName:'कमल'}]);
  S.close={hist:[{ts:t0+1e6,counted:1000,expected:1005,diff:-5,byName:'कमल',upi:300,hand:{to:'राजू'}},{ts:t0+2e6,counted:1100,expected:1255,diff:-155,byName:'राजू'}]};
  S.stock=Object.assign(S.stock||{},{nightTs:Date.now()-6e5,nightBy:'मोहन',wlog:[]});
  if(!SF._k0)SF._k0=SF.dayKpi;SF.dayKpi=()=>({buy:0,short:250});return d}"""
async def main():
    users={"sabziexpress3600@gmail.com":{"uid":"own","pw":"secret123"}}
    async with async_playwright() as p:
        b=await p.chromium.launch();ctx=await b.new_context(viewport={"width":360,"height":780},service_workers="block")
        pg=await ctx.new_page();pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.add_init_script(f"window.__MOCK__={{}};window.__USERS__={json.dumps(users)};window.print=()=>{{}};window.confirm=()=>true;window.alert=()=>{{}};")
        await pg.route("**/lib/vendor.js",lambda r: r.fulfill(body=MOCK,content_type="application/javascript"))
        await pg.route("**/config.js",lambda r: r.fulfill(body=CFG,content_type="application/javascript"))
        await pg.route(re.compile(r"^(?!http://127\.0\.0\.1).*"),lambda r: r.abort())
        await pg.goto(f"http://127.0.0.1:{PORT}/index.html");await pg.wait_for_selector("#lock:not([hidden])")
        await pg.click('[data-lg="to-owner"]');await pg.fill("#lgEmail","sabziexpress3600@gmail.com");await pg.fill("#lgPass","secret123")
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1500)
        assert await pg.evaluate("!!window.SML&&!!window.SAU&&S.isOwner"), "SML लोड / मालिक"
        await pg.evaluate("if(!biller()){S.staff='विक्रम जी'}")
        await pg.evaluate(SEED)
        # 1) ऐप का UPI: बिल (रद्द/संस्था नहीं, बाद वाला नहीं) + उधार-वसूली UPI (नकद नहीं)
        u=await pg.evaluate("SML.upiApp(__t0+1e6)"); assert u=={"bill":350,"jama":50,"tot":400}, u
        U=await pg.evaluate("SML.upiGaps()"); assert len(U)==1 and U[0]["df"]==-100 and U[0]["by"]=="कमल", U
        # 2) सौंपना: कमल −5 → राजू −155 = 150 कम
        G=await pg.evaluate("SML.handGaps()"); assert len(G)==1 and G[0]["from"]=="कमल" and G[0]["to"]=="राजू" and G[0]["df"]==-150, G
        assert await pg.evaluate("SML.handPending()") is None, "राजू ने गिन लिया = सौंपना पूरा"
        # 3) ऑडिटर में 🔴
        R=await pg.evaluate("Object.fromEntries(SAU.rows().map(o=>[o.nm,o.why]))"); print(json.dumps(R,ensure_ascii=False)[:700])
        assert any("📱" in w and "₹100 कम" in w for w in R["कमल"]), R["कमल"]
        assert any("🔄" in w and "₹150 कम" in w and "राजू" in w for w in R["कमल"]), R["कमल"]
        assert any("🌙" in w and "₹250" in w for w in R["मोहन"]), R.get("मोहन")
        # 4) दिन का हिसाब: मालिक का कार्ड
        await pg.click('[data-tab="day"]'); await pg.wait_for_timeout(300); await pg.evaluate("SF.dseg='paisa';renderDay();SF.dsegApply&&SF.dsegApply()"); await pg.wait_for_timeout(300)
        t=await pg.inner_text(".sml-own"); 
        for s in ["गल्ला सौंपना","कमल → राजू","₹150 कम","UPI लिखा ₹300","₹400","₹100 कम"]: assert s in t, (s,t)
        sw=await pg.evaluate("document.documentElement.scrollWidth"); assert sw<=360, f"स्क्रीन से बाहर {sw}"
        await pg.locator(".sml-own").screenshot(path=f"{SHOTS}/sml-1-owner-360.png")
        # 5) गिनती-खिड़की: UPI + सौंपना सेव हो (नोट गिनती वही रहे)
        await pg.evaluate("SF.gcSheet()"); await pg.wait_for_selector("#gcUpi")
        assert await pg.is_hidden("#gcTo"), "नाम-खाना पहले छिपा"
        await pg.fill("#gcIn","1200"); await pg.fill("#gcUpi","450"); await pg.check("#gcHand"); await pg.wait_for_timeout(100)
        assert await pg.is_visible("#gcTo"); await pg.fill("#gcTo","सुरेश")
        sw=await pg.evaluate("document.documentElement.scrollWidth"); assert sw<=360, f"खिड़की बाहर {sw}"
        await pg.screenshot(path=f"{SHOTS}/sml-2-sheet-360.png",full_page=False)
        await pg.click("[data-gcsave]"); await pg.wait_for_timeout(600)
        h=await pg.evaluate("S.close.hist[S.close.hist.length-1]")
        assert h["counted"]==1200 and h["upi"]==450 and h["hand"]=={"to":"सुरेश"}, h
        # पुरानी गिनतियाँ: gcSave नई पंक्ति arrayUnion से जोड़ता है (मॉक का सुनना S.close को सर्वर-doc से बदल देता है, इसलिए यहाँ लंबाई नहीं गिनते)
        # खाली UPI = कुछ नहीं जुड़ता
        await pg.evaluate("SF.gcSheet()"); await pg.wait_for_selector("#gcUpi"); await pg.fill("#gcIn","1210"); await pg.click("[data-gcsave]"); await pg.wait_for_timeout(500)
        h2=await pg.evaluate("S.close.hist[S.close.hist.length-1]"); assert "upi" not in h2 and "hand" not in h2, h2
        # 6) अंधी पट्टी: आख़िरी गिनती में सौंपा, किसी और ने नहीं गिना → सबको पट्टी, कोई रकम नहीं
        # एक ही evaluate में (मॉक का सुनना बीच में S.close बदल देता है)
        hh=await pg.evaluate("(()=>{S.close.hist.push({ts:Date.now(),counted:1300,expected:1300,diff:0,byName:'सुरेश',hand:{to:'कमल'}});S.isOwner=false;const x=[SML.handHTML(),SML.ownerHTML()];S.isOwner=true;return x})()")
        assert "सुरेश ने" in hh[0] and "→ कमल" in hh[0] and "₹" not in hh[0] and hh[1]=="", hh
        await pg.evaluate("renderDay();SF.dsegApply&&SF.dsegApply()"); await pg.wait_for_timeout(200)
        assert await pg.locator("#p-day .sml-hand").count()==1
        try: await pg.locator("#p-day .sml-hand").screenshot(path=f"{SHOTS}/sml-3-hand-360.png",timeout=3000)
        except Exception as e: print("स्क्रीनशॉट छूटा (पन्ना दोबारा बना):",str(e)[:80])
        await pg.evaluate("document.querySelector('#p-day .sml-hand [data-gcopen]').click()"); await pg.wait_for_selector("#gcUpi")
        assert "₹" not in await pg.inner_text("#sheet .sml-hand"), "खिड़की की पट्टी में भी रकम नहीं"
        await pg.evaluate("closeSheet()")
        # 7) बिलिंग चलती रहे
        await pg.evaluate("S.tab='bill';showTab()"); await pg.wait_for_timeout(200)
        n0=await pg.evaluate("S.dayBills.length")
        await pg.evaluate("""async()=>{S.mode='walk';S.cart=[{key:'k1',id:'aloo',name:'आलू',unit:'kg',qty:1,rate:50,board:50,amt:50}];S.chk={no:'',disc:0,pay:'cash',given:'',cashPart:'',upiOk:false};await saveBill()}"""); await pg.wait_for_timeout(1500)
        assert await pg.evaluate("S.dayBills.length")>n0 or await pg.evaluate("S.cart.length")==0, "बिल बना"
        assert not errs, errs
        print("✅ गल्ला सौंपना + UPI मिलान टेस्ट पास")
        await b.close()
asyncio.run(main())
