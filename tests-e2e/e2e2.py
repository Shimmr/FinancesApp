import json, time
from playwright.sync_api import sync_playwright
B = "http://127.0.0.1:3000"
errores = []
CSV = "fecha;descripcion;valor;tipo\n03/11/2026;PAGO NOMINA XYZ;2.850.000,00;credito\n04/11/2026;COMPRA EXITO MEDELLIN;-172.400,50;debito\n04/11/2026;COMPRA EXITO MEDELLIN;-172.400,50;debito\n05/11/2026;NETFLIX;-26.900,00;debito\n"
open("/tmp/ext.csv", "w").write(CSV)


def crear_cuenta(pg):
    pg.click("nav >> text=Ajustes >> nth=0"); time.sleep(1); pg.click("text=Cuentas >> nth=0"); time.sleep(1)
    pg.click("button:has-text('Efectivo')"); pg.click("button:has-text('Crear')"); time.sleep(2)
    pg.click("nav >> text=Resumen >> nth=0"); time.sleep(1)
def importar(pg):
    pg.click("text=Importar >> nth=0"); time.sleep(1)
    pg.set_input_files("input[type=file]", "/tmp/ext.csv"); time.sleep(2)
    pg.click("text=/Guardar \\d+ movimientos/"); time.sleep(2)

with sync_playwright() as p:
    br = p.chromium.launch()
    A = br.new_context(viewport={"width": 1200, "height": 900}); a = A.new_page()
    a.on("console", lambda m: errores.append("A " + m.text) if m.type == "error" else None)
    a.on("pageerror", lambda e: errores.append("A PAGEERROR " + str(e)))
    a.goto(B); a.wait_for_selector("text=Crear tu cuenta", timeout=15000)
    a.fill("input[placeholder='Usuario']", "shimmer"); a.fill("input[type=password]", "clave-larga-123")
    a.click("button:has-text('Crear y entrar')"); a.wait_for_selector("text=Crear tu cuenta", state="detached", timeout=15000); time.sleep(2)
    crear_cuenta(a)
    # B: segundo dispositivo, inicia sesión (misma cuenta) ANTES de que A guarde nada
    Bc = br.new_context(viewport={"width": 1200, "height": 900}); b = Bc.new_page()
    b.on("pageerror", lambda e: errores.append("B PAGEERROR " + str(e)))
    b.goto(B); b.wait_for_selector("text=Iniciar sesión", timeout=15000)
    b.fill("input[placeholder='Usuario']", "shimmer"); b.fill("input[type=password]", "clave-larga-123")
    b.click("button:has-text('Entrar')"); b.wait_for_selector("text=Iniciar sesión", state="detached", timeout=15000); time.sleep(2)
    print("A y B dentro. Docs:", a.request.get(B + "/n/docs").json())
    importar(a)
    fin = a.request.get(B + "/n/docs/finanzas").json()
    movs = [m for m in fin["body"]["movimientos"] if m.get("fuente") == "importado"]
    print("A importó; versión finanzas =", fin["version"])
    for m in sorted(movs, key=lambda m: m["fecha"]): print("   ", m["fecha"], m["tipo"], m["monto"], m["descripcion"], "cat:", m.get("categoriaId"))
    # B (desactualizado) hace su propio cambio -> debe haber conflicto y recargar lo de A
    importar(b); time.sleep(1.5)
    cuerpo = b.inner_text("body")
    print("B: aviso de conflicto visible:", ("sincronizado" in cuerpo.lower() or "otro dispositivo" in cuerpo.lower()))
    fin2 = b.request.get(B + "/n/docs/finanzas").json()
    movsB = [m for m in fin2["body"]["movimientos"] if m.get("fuente") == "importado"]
    print("Servidor tras el intento de B: versión", fin2["version"], "| importados:", len(movsB), "(esperado 4: B no pisó a A)")
    # recarga en B: debe mostrar lo del servidor
    b.reload(); time.sleep(3)
    b.screenshot(path="/tmp/shots/B-tras-conflicto.png")
    # burbuja
    a.reload(); time.sleep(3)
    a.click("[aria-label='Abrir chat del asistente IA']"); time.sleep(1)
    a.fill("input[placeholder*='Pídele']", "hola"); a.keyboard.press("Enter"); time.sleep(3)
    a.screenshot(path="/tmp/shots/A-burbuja.png")
    print("Burbuja responde (simulador):", "Listo, anoté el gasto" in a.inner_text("body"))
    br.close()
print("ERRORES DE CONSOLA/PÁGINA:", errores[:8])
