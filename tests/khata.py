"""सब्ज़ी एक्सप्रेस — 📒🏢 उधार·संस्था बिल-रजिस्टर (se-khata.js = SXK) · संस्था = खरीद भाव · साथी के बिल-चिप · ट्रे में नया ऊपर बड़ा (02-12-2026)
उपयोग: python3 tests/khata.py <www फ़ोल्डर> <स्क्रीनशॉट फ़ोल्डर>"""
import asyncio, os, sys, threading, http.server, functools
from playwright.async_api import async_playwright

WWW, SHOTS = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
os.makedirs(SHOTS, exist_ok=True)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8771), functools.partial(http.server.SimpleHTTPRequestHandler, directory=WWW))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []


def ok(c, m):
    if not c:
        print("❌", m); sys.exit(1)
    print("✓", m)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(viewport={"width": 400, "height": 860}, service_workers="block")).new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("**/config.js", lambda r: r.fulfill(body="window.SE_CONFIG={};", content_type="application/javascript"))
        await pg.goto("http://127.0.0.1:8771/index.html"); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("S.demo===true"), "डेमो चालू")
        # 🏢 संस्था मोड: चुनते समय भी खरीद भाव (ताज़ा खरीद)
        r = await pg.evaluate("""(()=>{const it=S.items.find(i=>i.active!==false&&i.unit==='kg'&&+i.sale>0);S.purchHist=[{id:'x',ts:Date.now()-864e5,date:'2026-11-30',lines:[{id:it.id,rate:+it.sale-7,qty:5}]}];
          const sale=priceOf(it);S.mode='inst';const inst=priceOf(it);S.mode='walk';return [it.id,+it.sale,sale,inst]})()""")
        ok(r[2] == r[1] and r[3] == r[1] - 7, "संस्था मोड में भाव = सबसे ताज़ा खरीद भाव " + str(r))
        # 🔝 ट्रे
        await pg.evaluate("""(()=>{S.tab='bill';showTab();const L=S.items.filter(i=>i.active!==false&&+i.sale>0).slice(0,2);window._t=L;quickAdd(L[0],1)})()"""); await pg.wait_for_timeout(250)
        await pg.evaluate("quickAdd(_t[1],1)"); await pg.wait_for_timeout(250)
        t = await pg.evaluate("[...document.querySelectorAll('#ctray .ctr')].map(x=>[x.classList.contains('ctbig'),S.cart[+x.dataset.cti].id])")
        ok(len(t) == 2 and t[0][0] and t[0][1] == await pg.evaluate("_t[1].id") and not t[1][0], "ट्रे: आख़िरी जोड़ा सबसे ऊपर बड़ा " + str(t))
        await pg.screenshot(path=os.path.join(SHOTS, "k-tray.png"))
        await pg.evaluate("S.cart=[];renderCart&&renderCart()")
        # 📒🏢 रजिस्टर
        await pg.evaluate("""(()=>{const t=today(),y=(()=>{const x=new Date();x.setDate(x.getDate()-1);return today(x)})();S.isOwner=true;S.billsDate=t;
          const ln=[{id:'tamatar',name:'टमाटर',qty:5,unit:'kg',rate:28,amt:140}];
          S.dayBills=[{no:'SE-1',ts:Date.now()-6e5,date:t,mode:'udhar',partyId:'p1',partyName:'रमेश जी',lines:ln,total:140,pay:{udhar:140},byName:'कमल भाई'},
            {no:'SE-2',ts:Date.now()-3e5,date:t,mode:'inst',partyName:'मारवाड़ रसोई (होटल)',lines:ln.concat([{id:'bhindi',name:'भिंडी',qty:3,unit:'kg',rate:40,amt:120}]),total:260,saleTotal:330,byName:'कमल भाई'},
            {no:'SE-3',ts:Date.now()-1e5,date:t,mode:'walk',partyName:'VIP',lines:ln,total:140,pay:{cash:140},byName:'कमल भाई'}];
          SXK.days[y]={t:Date.now(),b:[{no:'SE-0',ts:Date.now()-864e5,date:y,mode:'inst',partyName:'मारवाड़ रसोई (होटल)',lines:ln,total:140,byName:'कमल भाई'}]};
          S.parties=[{id:'p1',name:'रमेश जी',phone:'9999999999'}];
          S.ledger=[{id:'SE-1',ts:Date.now()-6e5,date:t,partyId:'p1',partyName:'रमेश जी',type:'udhar',amt:140,billNo:'SE-1',byName:'कमल भाई'},{id:'j1',ts:Date.now()-2e5,date:t,partyId:'p1',partyName:'रमेश जी',type:'jama',amt:100,mode:'cash',byName:'कमल भाई'}];
          SXK.f={from:y,to:t,kind:'all',q:'',who:''};SXK.seg='reg';S.tab='udhar';showTab()})()"""); await pg.wait_for_timeout(400)
        tx = await pg.inner_text("#p-udhar")
        ok(await pg.locator("#p-udhar .sxk-r").count() == 4 and "SE-3" not in tx and "भिंडी" in tx, "रजिस्टर: 2 दिन — उधार + संस्था + जमा, सब्ज़ियाँ दिखें, नकद बिल नहीं")
        ok("संस्था-वार" in tx and "₹400" in tx, "🏢 संस्था-वार जोड़ (खरीद भाव पर) — मारवाड़ रसोई ₹400")
        await pg.screenshot(path=os.path.join(SHOTS, "k-register.png"), full_page=True)
        await pg.click('[data-sxkp="मारवाड़ रसोई (होटल)"]'); await pg.wait_for_timeout(250)
        ok(await pg.locator("#p-udhar .sxk-r").count() == 2, "संस्था का चिप = उसी के बिल (दोनों दिन)")
        await pg.click('#p-udhar .sxk-r[data-sxob="SE-2"]'); await pg.wait_for_timeout(400)
        st = await pg.inner_text("#sheet")
        ok("भिंडी" in st and "SE-2" in st, "बिल टैप = पूरा बिल खुला")
        await pg.screenshot(path=os.path.join(SHOTS, "k-open.png"))
        await pg.evaluate("closeSheet();SXK.f.q='';SXK.f.kind='jama';SXK.render()"); await pg.wait_for_timeout(200)
        ok(await pg.locator("#p-udhar .sxk-r.jama").count() == 1, "💰 जमा/पेमेंट")
        await pg.evaluate("closeSheet();openParty('p1')"); await pg.wait_for_timeout(300)
        await pg.click('#sheet [data-sxob="SE-1"]'); await pg.wait_for_timeout(400)
        ok("SE-1" in await pg.inner_text("#sheet"), "खाते की 'उधार · बिल' पंक्ति → बिल खुला")
        await pg.evaluate("closeSheet()")
        h = await pg.evaluate("SXK.todayHTML()")
        ok("SE-1" in h and "SE-2" in h and "SE-3" not in h, "रिपोर्ट: आज के उधार/संस्था बिल")
        # 👷 साथी: बिल टैब में 🏢 संस्था चिप, रजिस्टर में कुल नहीं
        await pg.evaluate("S.isOwner=false;S.staff='कमल भाई';S.tab='bills';showTab()"); await pg.wait_for_timeout(250)
        await pg.click('[data-sxkbf="inst"]'); await pg.wait_for_timeout(200)
        n = await pg.locator("#p-bills [data-bill]").count()
        ok(n == 1 and await pg.locator('#p-bills [data-bill="SE-2"]').count() == 1, "साथी: बिल टैब 🏢 संस्था फ़िल्टर")
        await pg.screenshot(path=os.path.join(SHOTS, "k-staff-bills.png"))
        await pg.evaluate("SXK.bf='all';SXK.f.kind='all';SXK.seg='reg';S.tab='udhar';showTab()"); await pg.wait_for_timeout(250)
        ok(await pg.locator("#p-udhar .sxk-r").count() >= 3 and await pg.locator("#p-udhar .kpis").count() == 0, "साथी: रजिस्टर दिखे, कुल रकम नहीं")
        await pg.evaluate("SXK.seg='khata';renderUdhar()")
        ok(await pg.locator("#p-udhar [data-party]").count() >= 1, "👥 पुराना खाता-दृश्य वैसा ही")
        ok(not errs, "JS error नहीं " + str(errs[:2]))
    print("✅ पूरा टेस्ट पास (उधार·संस्था रजिस्टर)")

asyncio.run(main())
