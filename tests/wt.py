"""⚖️ वज़न-गलती पहरा (15-12-2026, 177 का SWT सब्ज़ी के हिसाब से): भारी/महँगी पंक्ति पर पीली चेतावनी, "250 ग्राम करें" बटन,
दूसरी दबाई पर जुड़ जाए (रोक नहीं); बिल बनाते समय 20 किलो+ पर एक बार याद।
उपयोग: python3 tests/wt.py <www फ़ोल्डर> [shots]"""
import asyncio, os, sys, threading, http.server, functools
from playwright.async_api import async_playwright

WWW = os.path.abspath(sys.argv[1]); SHOTS = sys.argv[2] if len(sys.argv) > 2 else "/tmp"
os.makedirs(SHOTS, exist_ok=True)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8773), functools.partial(http.server.SimpleHTTPRequestHandler, directory=WWW))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await (await b.new_context(viewport={"width": 360, "height": 780}, service_workers="block")).new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("**/config.js", lambda r: r.fulfill(body="window.SE_CONFIG={};", content_type="application/javascript"))
        await pg.goto("http://127.0.0.1:8773/index.html"); await pg.wait_for_timeout(1500)
        vis = "(()=>{const w=document.getElementById('qWarn');return w&&!w.hidden?w.textContent:''})()"
        # 1) "250" लिखा = 250 किलो → पीली चेतावनी + "250 ग्राम करें"
        await pg.evaluate("S.mode='walk';S.cart=[];openQty(item('tamatar'))"); await pg.wait_for_selector("#qIn")
        await pg.fill("#qIn", "250"); await pg.wait_for_timeout(100)
        w = await pg.evaluate(vis); assert "ग्राम करें" in w and "फिर से दबाएँ" in w, w
        await pg.screenshot(path=f"{SHOTS}/wt-1-warn-360.png")
        await pg.click("[data-qg]"); await pg.wait_for_timeout(100)
        assert await pg.input_value("#qIn") == "0.25" and await pg.evaluate(vis) == "", "gram fix"
        await pg.click("[data-add]"); await pg.wait_for_timeout(200)
        c = await pg.evaluate("S.cart.map(l=>[l.id,l.qty])"); assert c == [["tamatar", 0.25]], c
        # 2) 12 किलो सच में: पहली दबाई = चेतावनी (बिल में नहीं), दूसरी = जुड़ गया
        await pg.evaluate("S.cart=[];openQty(item('tamatar'))"); await pg.wait_for_selector("#qIn")
        await pg.fill("#qIn", "12"); await pg.click("[data-add]"); await pg.wait_for_timeout(150)
        assert await pg.query_selector("#qIn") and await pg.evaluate("S.cart.length") == 0, "first press only warns"
        await pg.screenshot(path=f"{SHOTS}/wt-2-again-360.png")
        await pg.click("[data-add]"); await pg.wait_for_timeout(200)
        c = await pg.evaluate("S.cart.map(l=>[l.id,l.qty])"); assert c == [["tamatar", 12]], c
        # 3) छोटी मात्रा पर कोई चेतावनी नहीं, एक दबाई
        await pg.evaluate("S.cart=[];openQty(item('aloo'))"); await pg.wait_for_selector("#qIn")
        await pg.fill("#qIn", "2"); assert await pg.evaluate(vis) == ""; await pg.click("[data-add]"); await pg.wait_for_timeout(150)
        assert await pg.evaluate("S.cart.length") == 1, "normal add one press"
        # 4) संस्था के बिल में 30 किलो = चेतावनी नहीं
        await pg.evaluate("S.cart=[];S.mode='inst';openQty(item('pyaj'))"); await pg.wait_for_selector("#qIn")
        await pg.fill("#qIn", "30"); assert await pg.evaluate(vis) == "", "inst big ok"
        await pg.evaluate("closeSheet();S.mode='walk'")
        # 5) बिल बनाते समय 20 किलो+ = एक बार याद (रुकता नहीं, 8 सेकंड में फिर दबाएँ)
        r = await pg.evaluate("""async()=>{S.cart=[{key:'k',id:'tamatar',name:'टमाटर',unit:'kg',qty:25,rate:30,board:30,amt:750}];S._wtOk=null;await saveBill();return [S._wtOk&&S._wtOk.k,S.saving]}""")
        assert r[0] == "tamatar:25" and not r[1], r
        await pg.evaluate("S.cart=[];S._wtOk=null")
        assert not errs, errs
        print("✅ वज़न-पहरा टेस्ट पास")
        await b.close()

asyncio.run(main())
