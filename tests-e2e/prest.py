import time, re
from datetime import date, timedelta
from playwright.sync_api import sync_playwright
B = "http://127.0.0.1:3000"
err = []
ayer = (date.today() - timedelta(days=1)).isoformat()
def ir(pg, sec):
    pg.click(f"[role=tab]:visible:has-text('{sec}')"); time.sleep(1.2)
def texto(pg): return pg.inner_text("main").replace("\n", " | ")
def num(s): return int(re.sub(r"[^\d]", "", s) or 0)
with sync_playwright() as p:
    br = p.chromium.launch(); c = br.new_context(viewport={"width": 1200, "height": 900}); pg = c.new_page()
    pg.on("pageerror", lambda e: err.append("PAGEERROR " + str(e)[:200]))
    pg.on("console", lambda m: err.append("consola: " + m.text[:160]) if m.type == "error" else None)
    pg.goto(B); pg.wait_for_selector("text=Crear tu cuenta", timeout=15000)
    pg.fill("input[placeholder='Usuario']", "shimmer"); pg.fill("input[type=password]", "clave-larga-123")
    pg.click("button:has-text('Crear y entrar')"); pg.wait_for_selector("text=Crear tu cuenta", state="detached", timeout=15000); time.sleep(2)
    # cuenta con saldo 1.000.000
    ir(pg, "Ajustes"); pg.click("text=Cuentas >> nth=0"); time.sleep(1)
    pg.click("button:has-text('Efectivo')"); pg.fill("input[aria-label='Saldo inicial']", "1000000"); pg.click("button:has-text('Crear')"); time.sleep(1.5)
    ir(pg, "Resumen"); r0 = texto(pg)
    print("0 Resumen inicial:", re.findall(r"PATRIMONIO[\s|]*\$\s*([\d.]+)", r0), "| gastos del mes:", re.findall(r"GASTOS DEL MES[\s|]*\$\s*([\d.]+)", r0))
    # pestaña vacía
    ir(pg, "Préstamos"); print("1 vacío:", texto(pg)[:160])
    pg.screenshot(path="/tmp/shots/p-vacio.png")
    # nuevo préstamo con interés y límite vencido
    pg.click("button:has-text('Registrar el primero')"); time.sleep(0.8)
    pg.fill("input[aria-label='Persona a la que le prestas']", "Tía Marta")
    pg.fill("input[aria-label='Monto prestado']", "500000")
    pg.click("button:has-text('Con interés')"); pg.fill("input[aria-label='Interés pactado']", "50000")
    pg.locator("input[type=date]").nth(1).fill(ayer)
    pg.fill("input[placeholder='Para el arriendo']", "Para el arriendo")
    pg.screenshot(path="/tmp/shots/p-nuevo.png")
    pg.click("button:has-text('Guardar préstamo')"); time.sleep(1.5)
    t = texto(pg)
    print("2 tras prestar:", "Tía Marta" in t, "| te debe $ 550.000:", "550.000" in t, "| vencido:", "ncido" in t)
    pg.screenshot(path="/tmp/shots/p-ficha.png")
    ir(pg, "Resumen"); r1 = texto(pg)
    print("3 Resumen: patrimonio", re.findall(r"PATRIMONIO[\s|]*\$\s*([\d.]+)", r1), "(debe seguir 1.000.000) | gastos:", re.findall(r"GASTOS DEL MES[\s|]*\$\s*([\d.]+)", r1), "| ingresos:", re.findall(r"INGRESOS DEL MES[\s|]*\$\s*([\d.]+)", r1), "| chip Préstamos:", "Préstamos" in r1)
    pg.screenshot(path="/tmp/shots/p-resumen.png")
    # cobro 100.000 -> 50k interés + 50k capital
    ir(pg, "Préstamos"); pg.click("button:has-text('Registrar cobro')"); time.sleep(0.8)
    pg.fill("input[aria-label='Monto recibido']", "100000"); time.sleep(0.5)
    cap = pg.input_value("input[aria-label='Parte que va al capital']"); inte = pg.input_value("input[aria-label='Parte que es interés']")
    print("4 reparto sugerido de 100.000 -> capital", cap, "| interés", inte)
    pg.screenshot(path="/tmp/shots/p-cobro.png")
    pg.click("button:has-text('Registrar cobro') >> nth=-1"); time.sleep(1.5)
    t = texto(pg); print("5 tras cobrar: te debe 450.000:", "450.000" in t)
    ir(pg, "Resumen"); r2 = texto(pg)
    print("6 Resumen: patrimonio", re.findall(r"PATRIMONIO[\s|]*\$\s*([\d.]+)", r2), "(esperado 1.050.000) | ingresos del mes", re.findall(r"INGRESOS DEL MES[\s|]*\$\s*([\d.]+)", r2), "(esperado solo 50.000 de interés) | gastos", re.findall(r"GASTOS DEL MES[\s|]*\$\s*([\d.]+)", r2))
    # movimientos vinculados: no se editan a mano
    ir(pg, "Movimientos"); time.sleep(0.5)
    pg.locator("main >> text=Préstamo a Tía Marta").first.click(); time.sleep(1)
    print("7 editar mov. de préstamo:", "Movimiento de un préstamo" in pg.inner_text("body"))
    pg.click("button:has-text('Entendido')"); time.sleep(0.6)
    # persistencia en servidor
    time.sleep(1.5)
    d = pg.request.get(B + "/n/docs/finanzas").json()["body"]
    print("8 en el servidor:", len(d["prestamos"]), "préstamo(s),", len(d["abonosPrestamo"]), "cobro(s), cuenta interna:", any(x["id"] == "prestamos" for x in d["cuentas"]))
    # recarga: todo sigue
    pg.reload(); time.sleep(3); ir(pg, "Préstamos"); print("9 tras recargar:", "450.000" in texto(pg))
    # deshacer cobro
    pg.click("button:has-text('Deshacer el cobro'), [aria-label^='Deshacer el cobro']"); pg.click("button:has-text('Sí, deshacer')"); time.sleep(1)
    print("10 tras deshacer el cobro: te debe 550.000:", "550.000" in texto(pg))
    # borrar préstamo
    pg.click("button:has-text('Borrar') >> nth=0"); pg.click("button:has-text('Sí, borrar con sus cobros')"); time.sleep(1.2)
    print("11 tras borrar: vacío:", "Aún no has prestado nada" in texto(pg))
    ir(pg, "Resumen"); r3 = texto(pg); print("12 patrimonio final", re.findall(r"PATRIMONIO[\s|]*\$\s*([\d.]+)", r3), "(esperado 1.000.000) | ingresos", re.findall(r"INGRESOS DEL MES[\s|]*\$\s*([\d.]+)", r3))
    br.close()
print("ERRORES:", err[:8])
