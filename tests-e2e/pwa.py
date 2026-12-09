import subprocess, time, os, json
from playwright.sync_api import sync_playwright
B = "http://127.0.0.1:3000"
env = dict(os.environ, FINANZAS_DB="/tmp/pwadata/f.db", FINANZAS_SINGLE_USER="1", FINANZAS_COOKIE_SECURE="0", FINANZAS_ALLOWED_ORIGINS=B)
os.system("rm -rf /tmp/pwadata && mkdir /tmp/pwadata")
nm = web = None
def arrancar():
    global nm, web
    nm = subprocess.Popen(["/tmp/v/.venv/bin/python", "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd="/tmp/v", env=env, stdout=open("/tmp/nm5.log", "a"), stderr=subprocess.STDOUT)
    web = subprocess.Popen(["node", "server.js"], cwd="/tmp/run", env=dict(os.environ, NUMMUS_URL="http://nummus:8000", PORT="3000", HOSTNAME="0.0.0.0"), stdout=open("/tmp/nx5.log", "a"), stderr=subprocess.STDOUT)
    time.sleep(6)
def parar():
    for p in (web, nm): p.terminate()
    for p in (web, nm): p.wait()
    time.sleep(1)
arrancar()
try:
    with sync_playwright() as p:
        br = p.chromium.launch(); c = br.new_context(viewport={"width": 1200, "height": 900}); pg = c.new_page()
        errores = []
        pg.on("pageerror", lambda e: errores.append(str(e)[:200]))
        pg.goto(B); pg.wait_for_selector("text=Crear tu cuenta", timeout=15000)
        pg.fill("input[placeholder='Usuario']", "shimmer"); pg.fill("input[type=password]", "clave-larga-123")
        pg.click("button:has-text('Crear y entrar')"); pg.wait_for_selector("text=Crear tu cuenta", state="detached", timeout=15000); time.sleep(2)
        listo = pg.evaluate("navigator.serviceWorker.ready.then(r => r.active && r.active.state)")
        print("1 service worker activo:", listo)
        pg.reload(); time.sleep(3)
        print("2 la página está controlada por el service worker:", pg.evaluate("!!navigator.serviceWorker.controller"))
        cdp = c.new_cdp_session(pg)
        cdp.send("Page.enable")
        print("3 errores de instalabilidad (Chrome):", cdp.send("Page.getInstallabilityErrors")["installabilityErrors"])
        m = cdp.send("Page.getAppManifest"); print("   manifiesto:", m["url"][-22:], "| errores:", m.get("errors"))
        iconos = json.loads(pg.evaluate("fetch('/manifest.webmanifest').then(r => r.text())"))["icons"]
        print("4 iconos del manifiesto:", [(i["src"], pg.request.get(B + i["src"]).status) for i in iconos])
        print("   cabecera de sw.js:", pg.request.get(B + "/sw.js").headers.get("cache-control"))
        # hábito para tener un cambio local y base sincronizada
        pg.click("[role=tab]:visible:has-text('Hábitos')"); time.sleep(1.5)
        botones = pg.locator("button[aria-label$=': sin marcar']"); print('   botones sin marcar disponibles:', botones.count(), botones.nth(0).get_attribute('aria-label'), '|', botones.nth(1).get_attribute('aria-label')); n1 = botones.nth(0).get_attribute('aria-label'); n2 = botones.nth(1).get_attribute('aria-label'); pg.click(f"button[aria-label='{n1}']"); time.sleep(2.5)
        # ---- se apagan Next y Nummus por completo
        parar()
        pg.reload(); time.sleep(4)
        cuerpo = pg.inner_text("body")
        print("5 servidor y web apagados, recargar: abre la app:", pg.locator("[role=tab]:visible").count() > 0, "| aviso sin conexión:", "Sin conexión" in cuerpo, "| pantalla de error:", "No hay conexión con el servidor" in cuerpo)
        pg.click("[role=tab]:visible:has-text('Hábitos')"); time.sleep(1.5)
        print("   conserva su dato:", pg.locator("button[aria-label='" + n1.replace('sin marcar','hecho') + "']").count() == 1)
        pg.click(f"button[aria-label='{n2}']"); time.sleep(1.5)
        pg.click("[role=tab]:visible:has-text('Préstamos')"); time.sleep(1)
        print("   otras pestañas funcionan sin servidor:", "Préstamos" in pg.inner_text("main"))
        # ---- vuelve todo
        arrancar(); time.sleep(20)
        d = pg.request.get(B + "/n/docs/habitos").json()
        logs = [l for l in (d["body"] or {}).get("habitosLogs", [])]
        print("6 servidor de vuelta: registros de hábitos =", len(logs), "(esperado 2: M y J) | versión", d["version"])
        br.close()
    print("ERRORES JS:", errores[:5])
finally:
    for p in (web, nm):
        try: p.terminate()
        except Exception: pass
