"""🎨 चार्ट-किट (se-ck.js = window.SCK, 15-12-2026, 🟢13d — 177 के SCK की नकल, सब्ज़ी के रंग):
रंगों का पक्का क्रम (उजली/अँधेरी, नेवी = ऐप, केसरिया = पैसा), --ck-* चर थीम से बदलें, SCK.base हर चार्ट पर 13px/एक जैसे रंग,
साझा se-gtk.js का गल्ला-पहरा चार्ट किट से बने और उसमें एक ही y-अक्ष; बिलिंग पर ECharts लोड नहीं। उपयोग: python3 tests/ck.py <www> <shots>"""
import asyncio, json, os, sys, threading, http.server, functools, re
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(H,".."); WWW=os.path.abspath(sys.argv[1]); SHOTS=sys.argv[2] if len(sys.argv)>2 else "/tmp"; PORT=8834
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
        # 0) बिलिंग खुलते समय ECharts लोड नहीं (बिल धीमा न हो)
        assert not await pg.evaluate("!!window.echarts"), "बिलिंग पर ECharts लोड हो गया"
        z=await pg.evaluate("""()=>{const o={};o.kit=!!window.SCK;const P=SCK.PAL;o.pal=[P.light.s,P.dark.s];
          const ck=t=>{document.documentElement.dataset.theme=t;return getComputedStyle(document.documentElement).getPropertyValue('--ck-1').trim()+'|'+getComputedStyle(document.documentElement).getPropertyValue('--ck-money').trim()};
          o.ck=[ck('light'),ck('dark')];o.tokDark=SCK.tok().app;document.documentElement.dataset.theme='light';o.tokLight=SCK.tok().app;
          const bo=SCK.base({xAxis:{type:'category',axisLabel:{fontSize:9}},yAxis:{type:'value'},series:[{name:'नकद',type:'line',data:[1,2]},{name:'UPI',type:'bar',data:[1]},{type:'bar',itemStyle:{color:'#dc2626'},data:[1]}]});
          o.base=[bo.textStyle.fontSize,bo.xAxis.axisLabel.fontSize,bo.series[0].lineStyle.width,bo.series[0].lineStyle.color,bo.series[1].itemStyle.color,bo.series[2].itemStyle.color,bo.color.length];
          o.top=SCK.top([1,2,3,4,5,6,7,8].map(v=>({nm:'x'+v,v})),6).map(x=>x.nm);o.mean=SCK.mean('क');return o}""")
        print("किट",json.dumps(z,ensure_ascii=False))
        L,D=z["pal"]
        assert z["kit"] and L[0]=="#1b3566" and L[1]=="#ef5a0a" and D[0]=="#7d9be8" and len(L)==6 and len(D)==6, z
        assert z["ck"][0]=="#1b3566|#ef5a0a" and z["ck"][1].startswith("#7d9be8"), z["ck"]
        assert z["tokLight"]=="#1b3566" and z["tokDark"]=="#7d9be8", z
        b0=z["base"]; assert b0[0]==13 and b0[1]>=12 and b0[2]==2 and b0[3]=="#ef5a0a" and b0[4]=="#1b3566" and b0[5]=="#c42f28" and b0[6]==7, b0
        assert z["top"]==["x1","x2","x3","x4","x5","अन्य"], z["top"]
        assert "इसका मतलब" in z["mean"]
        # 1) साझा se-gtk.js का गल्ला-पहरा चार्ट — किट से (रंग, 13px), एक ही y-अक्ष, 360px से चौड़ा नहीं
        g=await pg.evaluate("""async()=>{const el=document.createElement('div');el.style.cssText='width:340px;height:240px';document.body.appendChild(el);
          const h=new Date().getHours();const rows=[{h:Math.max(0,h-2),st:'ok',cnt:{amt:1500},delay:6,snz:0,nores:0},{h:Math.max(0,h-1),st:'late',cnt:{amt:900},delay:22,snz:1,nores:0},{h,st:'miss',delay:0,snz:2,nores:1}];
          await GTK.draw(el,rows,true);const c=window.echarts&&echarts.getInstanceByDom(el);if(!c)return {err:el.innerHTML};const o=c.getOption();
          const r={ya:o.yAxis.length,fs:o.textStyle.fontSize,c0:o.color[0],w:document.documentElement.scrollWidth,series:o.series.map(s=>s.name)};c.dispose();el.remove();return r}""")
        print("गल्ला-चार्ट",json.dumps(g,ensure_ascii=False))
        assert not g.get("err"), g
        assert g["ya"]==1 and g["fs"]==13 and g["c0"]=="#1b3566" and g["w"]<=360, g
        assert "गिना ₹" not in g["series"], g
        await pg.screenshot(path=f"{SHOTS}/ck-360.png")
        bad=[e for e in errs if "Firebase" not in e]
        assert not bad, bad
        print("✅ चार्ट-किट: रंग, थीम, गल्ला-चार्ट सब ठीक")
    srv.shutdown()

asyncio.run(main())
