import time
from playwright.sync_api import sync_playwright
B = "http://127.0.0.1:3000"
errores = []

def crear_cuenta(pg):
    pg.click("nav >> text=Ajustes >> nth=0"); time.sleep(1); pg.click("text=Cuentas >> nth=0"); time.sleep(1)
    pg.click("button:has-text('Efectivo')"); pg.click("button:has-text('Crear')"); time.sleep(2)
    pg.click("nav >> text=Resumen >> nth=0"); time.sleep(1)
def hay(pg):
    d = pg.request.get(B + "/n/docs/finanzas").json()
    if not d["body"]: return None, d["version"]
    return [m["descripcion"] for m in d["body"]["movimientos"] if m["descripcion"] == "Prueba IA"], d["version"]
with sync_playwright() as p:
    br = p.chromium.launch(); c = br.new_context(viewport={"width": 1200, "height": 900}); a = c.new_page()
    a.on("pageerror", lambda e: errores.append(str(e)))
    a.goto(B); a.wait_for_selector("text=Crear tu cuenta", timeout=15000)
    a.fill("input[placeholder='Usuario']", "shimmer"); a.fill("input[type=password]", "clave-larga-123")
    a.click("button:has-text('Crear y entrar')"); a.wait_for_selector("text=Crear tu cuenta", state="detached", timeout=15000); time.sleep(2)
    crear_cuenta(a)
    a.click("[aria-label='Abrir chat del asistente IA']"); time.sleep(1)
    a.fill("input[placeholder*='Pídele']", "anota un gasto de 50000"); a.keyboard.press("Enter"); time.sleep(3.5)
    print("1 la IA aplicó el gasto en el servidor:", hay(a))
    print("2 botón Deshacer visible:", a.locator("button:has-text('Deshacer')").count() == 1)
    a.screenshot(path="/tmp/shots/undo-antes.png")
    a.click("button:has-text('Deshacer')"); time.sleep(2.5)
    print("3 tras Deshacer, en el servidor:", hay(a))
    print("4 mensaje 'Cambios deshechos' visible:", "Cambios deshechos" in a.inner_text("body"), "| botón ya no está:", a.locator("button:has-text('Deshacer')").count() == 0)
    a.screenshot(path="/tmp/shots/undo-despues.png")
    br.close()
print("ERRORES:", errores)
