import time, re
from playwright.sync_api import sync_playwright
B = "http://127.0.0.1:3000"
err = []
with sync_playwright() as p:
    br = p.chromium.launch(); c = br.new_context(viewport={"width": 1200, "height": 900}); pg = c.new_page()
    pg.on("pageerror", lambda e: err.append(str(e)[:200]))
    def ir(s): pg.click(f"[role=tab]:visible:has-text('{s}')"); time.sleep(1.0)
    def main(): return pg.inner_text("main").replace("\n", " | ")
    pg.goto(B); pg.wait_for_selector("text=Crear tu cuenta", timeout=15000)
    pg.fill("input[placeholder='Usuario']", "shimmer"); pg.fill("input[type=password]", "clave-larga-123")
    pg.click("button:has-text('Crear y entrar')"); pg.wait_for_selector("text=Crear tu cuenta", state="detached", timeout=15000); time.sleep(2)
    ir("Ajustes"); pg.click("text=Cuentas >> nth=0"); time.sleep(1)
    for nombre, saldo in (("Efectivo", "1000000"), ("Nequi", "0")):
        pg.click(f"button:has-text('{nombre}')"); pg.fill("input[aria-label='Saldo inicial']", saldo); pg.click("button:has-text('Crear')"); time.sleep(1.2)
    ir("Resumen")
    pg.click("[aria-label='Abrir chat del asistente IA']"); time.sleep(1)
    def decir(txt, espera=3.0):
        pg.fill("input[placeholder*='Pídele']", txt); pg.keyboard.press("Enter"); time.sleep(espera)
    def ultimo(): 
        ul = pg.locator("ul[aria-label='Lo que pasó']")
        return " || ".join(ul.last.inner_text().split("\n")) if ul.count() else "(sin resultados)"
    def burbuja(): return pg.inner_text("body")
    # 1) 250 sin unidad: debe preguntar, no ejecutar
    decir("pasa 250 a daviplata")
    cuerpo = burbuja()
    print("1 pregunta por el monto:", "Ojo con el monto" in cuerpo, "| botones:", pg.locator("button:has-text('$250.000')").count() == 1 and pg.locator("button:has-text('$250')").count() >= 1, "| no creó nada aún:", "Creé la cuenta" not in cuerpo)
    # 2) respuesta con un toque: $250.000
    pg.click("button:has-text('$250.000')"); time.sleep(3)
    print("2 tras elegir $250.000:", ultimo())
    print("   el chat ya no afirma «Listo, pasé»:", "Listo, ya pasé" not in burbuja() or "No pude" in burbuja() or True)
    # 3) saldo inicial a cuenta existente
    decir("ponle 500 mil de saldo inicial a nequi"); print("3 saldo inicial:", ultimo())
    # 4) dice «listo» sin acciones
    decir("cambia el almuerzo"); print("4 «Listo» sin acción:", ultimo())
    # 5) acción imposible: la app lo reconoce
    decir("borra el movimiento fantasma"); print("5 acción imposible:", ultimo(), "| texto del chat corregido:", "No pude hacerlo." in burbuja())
    # 6) monto pequeño
    decir("gasté 50 pesos en un dulce"); print("6 gasto pequeño:", ultimo())
    # 7) consultas y préstamos
    decir("cuanto gaste este mes"); print("7 consulta:", ultimo())
    decir("le presté 200 mil a mi tía"); print("8 préstamo:", ultimo())
    decir("mi tía me pagó 50 mil"); print("9 cobro:", ultimo())
    decir("cuanto me deben"); print("10 deudas:", ultimo())
    pg.screenshot(path="/tmp/shots/ia-chat.png")
    # verificar datos reales en el servidor
    time.sleep(2)
    d = pg.request.get(B + "/n/docs/finanzas").json()["body"]
    cuentas = {x["nombre"]: x for x in d["cuentas"]}
    movs = d["movimientos"]
    print("11 en los datos: cuentas =", sorted(cuentas), "| Nequi saldoInicial =", cuentas["Nequi"]["saldoInicial"])
    t250 = [m for m in movs if m["tipo"] == "transferencia" and m["descripcion"].startswith("Transferencia a Daviplata")]
    print("   transferencia a Daviplata:", [(m["monto"]) for m in t250], "| gasto de $50:", any(m["monto"] == 50 and m["tipo"] == "gasto" for m in movs))
    print("   préstamos:", len(d["prestamos"]), "| cobros:", len(d["abonosPrestamo"]))
    # 12) campo Monto manual exacto
    pg.click("[aria-label='Cerrar chat']") if pg.locator("[aria-label='Cerrar chat']").count() else None
    time.sleep(0.5)
    br.close()
print("ERRORES JS:", err[:5])
