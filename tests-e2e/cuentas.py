import time, re
from playwright.sync_api import sync_playwright
B = "http://127.0.0.1:3000"
err = []
with sync_playwright() as p:
    br = p.chromium.launch(); c = br.new_context(viewport={"width": 1200, "height": 900}); pg = c.new_page()
    pg.on("pageerror", lambda e: err.append(str(e)[:200]))
    pg.on("console", lambda m: err.append("consola: " + m.text[:160]) if m.type == "error" else None)
    def ir(s): pg.click(f"[role=tab]:visible:has-text('{s}')"); time.sleep(1.2)
    def main(): return pg.inner_text("main").replace("\n", " | ")
    pg.goto(B); pg.wait_for_selector("text=Crear tu cuenta", timeout=15000)
    pg.fill("input[placeholder='Usuario']", "shimmer"); pg.fill("input[type=password]", "clave-larga-123")
    pg.click("button:has-text('Crear y entrar')"); pg.wait_for_selector("text=Crear tu cuenta", state="detached", timeout=15000); time.sleep(2)
    print("0 sin cuentas:", "Aún no tienes cuentas" in main())
    pg.screenshot(path="/tmp/shots/c-vacio.png")
    pg.click("button:has-text('Ir a Ajustes')"); time.sleep(1.2); pg.click("text=Cuentas >> nth=0"); time.sleep(1)
    for nombre, saldo in (("Efectivo", "1000000"), ("Nequi", "200000")):
        pg.click(f"button:has-text('{nombre}')"); pg.fill("input[aria-label='Saldo inicial']", saldo); pg.click("button:has-text('Crear')"); time.sleep(1.2)
    ir("Resumen"); t = main()
    print("1 tarjeta Mis cuentas:", "Mis cuentas" in t, "| Efectivo 1.000.000:", "Efectivo" in t and "1.000.000" in t, "| Nequi 200.000:", "200.000" in t)
    # un préstamo para que haya movimientos y la cuenta «Lo que te deben»
    ir("Préstamos"); pg.click("button:has-text('Registrar el primero')"); time.sleep(0.8)
    pg.fill("input[aria-label='Persona a la que le prestas']", "Juan"); pg.fill("input[aria-label='Monto prestado']", "300000")
    pg.click("button:has-text('Guardar préstamo')"); time.sleep(1.5)
    ir("Resumen"); t = main()
    print("2 con préstamo:", "Lo que te deben" in t, "| Efectivo baja a 700.000:", "700.000" in t, "| total sigue 1.200.000:", "1.200.000" in t)
    pg.screenshot(path="/tmp/shots/c-resumen.png")
    # tocar Efectivo -> movimientos filtrados
    pg.click("button[title='Ver los movimientos de Efectivo']"); time.sleep(1.2)
    t = main(); print("3 tocar Efectivo -> abre Movimientos:", "Movimientos" in t[:30], "| ve el préstamo a Juan:", "Préstamo a Juan" in t)
    pg.screenshot(path="/tmp/shots/c-filtrado.png")
    ir("Resumen"); pg.click("button[title='Ver los movimientos de Nequi']"); time.sleep(1.2)
    print("4 tocar Nequi (sin movimientos):", "Ningún movimiento coincide" in main() or "Aún no" in main(), "| no muestra el de Efectivo:", "Préstamo a Juan" not in main())
    ir("Resumen"); pg.click("button[title='Ver los préstamos']"); time.sleep(1.2)
    print("5 tocar «Lo que te deben» -> Préstamos:", "Juan" in main() and "te debe" in main())
    ir("Movimientos"); print("6 al entrar por la pestaña el filtro se quita (ve Préstamo a Juan):", "Préstamo a Juan" in main())
    br.close()
print("ERRORES:", err[:6])
