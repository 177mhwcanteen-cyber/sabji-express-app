"""⚡ तेज़ पर्ची (15-12-2026, 177 का SFP सब्ज़ी में): 2 इंच छोटी पर्ची प्रिंटर के अपने अक्षरों में —
कोई काली भराई/उल्टा रंग नहीं, QR ही अकेली तस्वीर, शुरुआत 1200 शून्य + CAN + ESC @, अंग्रेज़ी नाम;
TSPL/3 इंच/संस्था-चालान पर पुराना तरीका; गलती हो तो पुराना तरीका (null); प्रिंटर-शीट 360px; बिलिंग चलती रहे।
उपयोग: python3 tests/fastprint.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8831
os.makedirs(SHOTS,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=WWW));threading.Thread(target=srv.serve_forever,daemon=True).start()
MOCK=open(H+"/mock-firebase.js",encoding="utf8").read()+"\ntry{firebase.firestore.FieldValue.delete=firebase.firestore.FieldValue.delete||(()=>null)}catch(e){}\n"+open(os.path.join(R,"node_modules/jsbarcode/dist/JsBarcode.all.min.js"),encoding="utf8").read()
CFG="""window.SE_CONFIG={org:"sabji",firebase:{apiKey:"TEST",projectId:"t"},ownerHash:"465bf0ff70fca5f4025f1dab7dd7a1ad8298b39f1635f64b0ad3cfa0bb78c334",ownerName:"विक्रम जी",updateUrl:"",photoUrl:""};"""
errs=[]
BILL="""{no:'L15-7',date:today(),ts:Date.now(),mode:'walk',settled:false,byName:'कमल',lines:[
 {id:'tamatar',name:'टमाटर',unit:'kg',qty:1.5,rate:30,amt:45},{id:'dhaniya',name:'धनिया',unit:'kg',qty:0.25,rate:120,amt:30},
 {id:'xx_nahin',name:'कोई नया सामान जिसका अंग्रेज़ी नाम नहीं',unit:'pc',qty:12,rate:5,amt:60}],total:135}"""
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
        await pg.click('[data-lg="owner-go"]');await pg.wait_for_selector("#lock",state="hidden");await pg.wait_for_timeout(1200)
        assert await pg.evaluate("!!window.SFP&&typeof SFP.build==='function'"), "SFP लोड"
        await pg.evaluate("localStorage.setItem('se_prn_w','58');localStorage.setItem('se_prn_t','escpos');localStorage.removeItem('se_fastprn');localStorage.removeItem('se_qrmode')")
        # 1) बाकी बिल = QR वाली पर्ची, तस्वीर-QR
        r=await pg.evaluate(f"""(()=>{{const b={BILL};const o=SF.rcptOpts(b);const use=SFP.use(b,o);const x=SFP.build(b,o);const u=x.u8;
          let gsB=0,gsv=0;for(let i=0;i+1<u.length;i++){{if(u[i]===0x1d&&u[i+1]===0x42)gsB++;if(u[i]===0x1d&&u[i+1]===0x76)gsv++}}
          return {{use,hasQr:!!(o.qr&&o.qr.dataset.text),z:Array.from(u.slice(0,1200)).every(v=>v===0),head:Array.from(u.slice(1200,1203)),gsB,gsv,last:SFP.last,lines:x.lines,b64:(SFP.data(b,o)||'').length}}}})()""")
        print(json.dumps({k:r[k] for k in r if k!="lines"},ensure_ascii=False)); print("\n".join(r["lines"]))
        assert r["use"] and r["hasQr"], r
        assert r["z"] and r["head"]==[0x18,0x1b,0x40], r["head"]
        # QR की तस्वीर के डेटा में भी ये बाइट आ सकते हैं, इसलिए गिनती बिना-QR (चुकता) पर्ची पर नीचे
        assert r["last"]["txt"]<=2000, r["last"]
        assert 0<r["last"]["qr"]<=9000, r["last"]
        assert r["b64"]>0
        T="\n".join(r["lines"])
        for s in ["SABJI EXPRESS","TOTAL","L15-7","[QR]"]: assert s in T, s
        assert not re.search(r"[ऀ-ॿ]",T), "पर्ची में देवनागरी नहीं (प्रिंटर के अक्षर)"
        # 2) प्रिंटर का अपना QR = बहुत छोटा
        n=await pg.evaluate(f"(()=>{{localStorage.setItem('se_qrmode','native');const b={BILL};SFP.build(b,SF.rcptOpts(b));localStorage.removeItem('se_qrmode');return SFP.last.qr}})()")
        assert 0<n<=300, n
        # 3) पुराना तरीका: TSPL, 3 इंच, संस्था-चालान, बंद, गलती
        f=await pg.evaluate(f"""(()=>{{const b={BILL},o=SF.rcptOpts(b),out={{}};
          localStorage.setItem('se_prn_t','tspl');out.tspl=SFP.use(b,o);localStorage.setItem('se_prn_t','escpos');
          localStorage.setItem('se_prn_w','80');out.w80=SFP.use(b,o);localStorage.setItem('se_prn_w','58');
          out.inst=SFP.use(Object.assign({{}},b,{{mode:'inst'}}),o);
          localStorage.setItem('se_fastprn','0');out.off=SFP.use(b,o);localStorage.removeItem('se_fastprn');
          const k=SFP.build;SFP.build=()=>{{throw new Error('x')}};out.err=SFP.data(b,o);SFP.build=k;
          out.ok=SFP.use(b,o);return out}})()""")
        assert f=={"tspl":False,"w80":False,"inst":False,"off":False,"err":None,"ok":True}, f
        # 4) चुकता बिल: QR नहीं, PAID
        pd=await pg.evaluate(f"(()=>{{const b=Object.assign({BILL},{{settled:true,pay:{{cash:135}}}});const x=SFP.build(b,SF.rcptOpts(b)),u=x.u8;let gsB=0,gsv=0;for(let i=0;i+1<u.length;i++){{if(u[i]===0x1d&&u[i+1]===0x42)gsB++;if(u[i]===0x1d&&u[i+1]===0x76)gsv++}}return [SFP.last.qr,x.lines.join('\\n'),gsB,gsv,u.length]}})()")
        assert pd[0]==0 and "PAID" in pd[1], pd
        assert pd[2]==0 and pd[3]==0, f"बिना QR पर्ची में कोई तस्वीर/उल्टा रंग नहीं {pd}"
        assert pd[4]-1200<=1500, pd
        # 5) झलक की तस्वीर
        await pg.evaluate("t=>{const d=document.createElement('pre');d.id='fpPrev';d.style.cssText='position:fixed;inset:0;z-index:99999;background:#fff;color:#000;font:14px monospace;padding:12px;margin:0';d.textContent=t;document.body.appendChild(d)}", T)
        await pg.screenshot(path=f"{SHOTS}/fastprint-1-parchi.png"); await pg.evaluate("document.getElementById('fpPrev').remove()")
        # 6) प्रिंटर-शीट 360px
        await pg.evaluate("prnSheet()"); await pg.wait_for_selector(".sfp-box")
        hs=await pg.evaluate("[...document.querySelectorAll('.sfp-box [data-sfpq],.sfp-box [data-sfpqtest]')].map(e=>e.getBoundingClientRect().height)")
        assert hs and min(hs)>=38, hs
        await pg.click('[data-sfpq="native"]'); assert await pg.evaluate("SFP.qrMode()")=="native"
        await pg.click('[data-sfpq="img"]'); assert await pg.evaluate("SFP.qrMode()")=="img"
        sw=await pg.evaluate("document.documentElement.scrollWidth"); assert sw<=360, f"स्क्रीन से बाहर {sw}"
        await pg.screenshot(path=f"{SHOTS}/fastprint-2-sheet-360.png")
        await pg.evaluate("closeSheet()")
        # 7) बिलिंग चलती रहे
        n0=await pg.evaluate("S.dayBills.length")
        await pg.evaluate("""async()=>{S.tab='bill';showTab();S.mode='walk';S.cart=[{key:'k1',id:'aloo',name:'आलू',unit:'kg',qty:1,rate:50,board:50,amt:50}];S.chk={no:'',disc:0,pay:'cash',given:'',cashPart:'',upiOk:false};await saveBill()}"""); await pg.wait_for_timeout(1500)
        assert await pg.evaluate("S.dayBills.length")>n0 or await pg.evaluate("S.cart.length")==0, "बिल बना"
        assert not errs, errs
        print("✅ तेज़ पर्ची टेस्ट पास")
        await b.close()
asyncio.run(main())
