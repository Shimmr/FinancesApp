import subprocess, time, os
from playwright.sync_api import sync_playwright
B = "http://127.0.0.1:3000"
env = dict(os.environ, FINANZAS_DB="/tmp/offdata/f.db", FINANZAS_SINGLE_USER="1", FINANZAS_COOKIE_SECURE="0", FINANZAS_ALLOWED_ORIGINS=B)
os.system("rm -rf /tmp/offdata && mkdir /tmp/offdata")
nm = None
def arrancar():
    global nm
    nm = subprocess.Popen(["/tmp/v/.venv/bin/python", "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd="/tmp/v", env=env, stdout=open("/tmp/nm3.log", "a"), stderr=subprocess.STDOUT)
    time.sleep(3.5)
def parar():
    nm.terminate(); nm.wait(); time.sleep(1)
arrancar()
web = subprocess.Popen(["node", "server.js"], cwd="/tmp/run", env=dict(os.environ, NUMMUS_URL="http://nummus:8000", PORT="3000", HOSTNAME="0.0.0.0"), stdout=open("/tmp/nx3.log", "w"), stderr=subprocess.STDOUT)
time.sleep(5)
NOMBRES = []
def hechos(pg): return [n for n in NOMBRES if pg.locator(f"button[aria-label='{n}: hecho']").count()]
def habitos(pg):
    pg.click("nav >> text=Hábitos >> nth=0") if pg.locator("nav >> text=Hábitos").count() else pg.click("text=Hábitos >> nth=0"); time.sleep(1.5)
def pastilla(pg): return "Sin conexión" in pg.inner_text("body")
def servidor(pg):
    d = pg.request.get(B + "/n/docs/habitos").json()
    return sorted({l["fecha"] for l in (d["body"] or {}).get("habitosLogs", []) if l["habitoId"] and l["valor"]}) and d["version"]
def logs(pg):
    d = pg.request.get(B + "/n/docs/habitos").json()
    return d["version"], len((d["body"] or {}).get("habitosLogs", []))
def entrar(br, crear):
    c = br.new_context(viewport={"width": 1200, "height": 900}); pg = c.new_page()
    pg.goto(B)
    if crear:
        pg.wait_for_selector("text=Crear tu cuenta", timeout=15000); pg.fill("input[placeholder='Usuario']", "shimmer"); pg.fill("input[type=password]", "clave-larga-123"); pg.click("button:has-text('Crear y entrar')")
        pg.wait_for_selector("text=Crear tu cuenta", state="detached", timeout=15000)
    else:
        pg.wait_for_selector("text=Iniciar sesión", timeout=15000); pg.fill("input[placeholder='Usuario']", "shimmer"); pg.fill("input[type=password]", "clave-larga-123"); pg.click("button:has-text('Entrar')")
        pg.wait_for_selector("text=Iniciar sesión", state="detached", timeout=15000)
    time.sleep(2); return c, pg
try:
    with sync_playwright() as p:
        br = p.chromium.launch()
        cA, A = entrar(br, True); habitos(A)
        bot = A.locator("button[aria-label$=': sin marcar']")
        n0, n1, n2 = (bot.nth(i).get_attribute("aria-label").replace(": sin marcar", "") for i in range(3))
        NOMBRES.extend([n0, n1, n2])
        A.click(f"button[aria-label='{n0}: sin marcar']"); time.sleep(2.5)
        cB, Bp = entrar(br, False); habitos(Bp)
        print("0 A y B conectados. A:", hechos(A), "B:", hechos(Bp), "| servidor (versión, registros):", logs(A))
        base_regs = logs(A)[1]
        parar()
        A.click(f"button[aria-label='{n1}: sin marcar']"); Bp.click(f"button[aria-label='{n2}: sin marcar']"); time.sleep(2.5)
        print("1 caído: A", hechos(A), "| B", hechos(Bp), "| aviso en A:", pastilla(A), "| aviso en B:", pastilla(Bp))
        A.reload(); time.sleep(4); habitos(A)
        print("2 A recargó con servidor caído: abre la app:", A.locator("text=Hábitos").count() > 0, "| conserva su cambio:", hechos(A), "| aviso:", pastilla(A))
        arrancar(); time.sleep(20)
        print("3 servidor de vuelta (~24 s): (versión, registros) =", logs(A), "(antes:", base_regs, ")")
        A.reload(); time.sleep(3); habitos(A); Bp.reload(); time.sleep(3); habitos(Bp)
        print("4 tras recargar, A ve", hechos(A), "| B ve", hechos(Bp), " (esperado ambos: los 3)")
        parar()
        A.click(f"button[aria-label='{n0}: hecho']"); time.sleep(1.5)
        cA.clear_cookies(); arrancar(); time.sleep(20)
        print("5 sesión caducada: A muestra el login:", A.locator("text=Iniciar sesión").count() > 0, "| mensaje:", "sesión expiró" in A.inner_text("body"))
        A.fill("input[placeholder='Usuario']", "shimmer"); A.fill("input[type=password]", "clave-larga-123"); A.click("button:has-text('Entrar')"); time.sleep(5)
        habitos(A); Bp.reload(); time.sleep(3); habitos(Bp)
        print("6 tras iniciar sesión: A ve", hechos(A), "| B (recargado) ve", hechos(Bp), "(esperado: los otros dos, sin", n0, ")")
        br.close()
finally:
    nm.terminate(); web.terminate()
