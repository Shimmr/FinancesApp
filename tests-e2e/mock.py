import json, http.server, re
def ultimo_usuario(body):
    contenido = body["messages"][-1]["content"]
    j = json.loads(contenido.split("\n", 1)[1])
    usuarios = [m["texto"] for m in j["mensajes"] if m["rol"] == "usuario"]
    return usuarios[-1] if usuarios else ""
def respuesta(t):
    t = t.lower()
    mov = lambda tipo, monto, desc, cuenta, **kw: {"tipo": "movimiento", "movimiento": {"tipo": tipo, "monto": monto, "descripcion": desc, "cuenta": cuenta, **kw}}
    if "250000 pesos" in t:   # ya aclarado: el modelo crea la cuenta que falta y transfiere
        return {"texto": "Listo, ya pasé los 250 mil a Daviplata.", "acciones": [
            {"tipo": "cuenta", "cuenta": {"nombre": "Daviplata", "tipo": "banco", "saldoInicial": 0}},
            mov("transferencia", 250000, "Transferencia a Daviplata", "Efectivo", destino="Daviplata")]}
    if "250 pesos" in t:
        return {"texto": "Va.", "acciones": [mov("transferencia", 250, "Transferencia a Daviplata", "Efectivo", destino="Daviplata")]}
    if "pasa 250" in t:       # el fallo real: propone 250 literal y dice que ya lo hizo
        return {"texto": "Listo, pasé 250 a Daviplata.", "acciones": [mov("transferencia", 250, "Transferencia a Daviplata", "Efectivo", destino="Daviplata")]}
    if "saldo inicial" in t:
        return {"texto": "Listo, quedó el saldo inicial.", "acciones": [{"tipo": "saldoCuenta", "cuenta": "Nequi", "saldo": 500000, "modo": "inicial"}]}
    if "cambia el almuerzo" in t:  # dice que hizo algo sin ninguna acción
        return {"texto": "Listo, ya lo cambié.", "acciones": []}
    if "borra el movimiento fantasma" in t:
        return {"texto": "Listo, borrado.", "acciones": [{"tipo": "borrarMovimiento", "ref": "fantasma-que-no-existe"}]}
    if "dulce" in t:
        return {"texto": "Anotado.", "acciones": [mov("gasto", 50, "Dulce", "Efectivo")]}
    if "cuanto gaste" in t:
        return {"texto": "Te lo calculo.", "acciones": [{"tipo": "consulta", "consulta": {"que": "gasto", "periodo": "mes"}}]}
    if "preste" in t:
        return {"texto": "Anotado.", "acciones": [{"tipo": "prestamo", "persona": "Tía Marta", "monto": 200000, "cuenta": "Efectivo"}]}
    if "me pago" in t:
        return {"texto": "Qué bien.", "acciones": [{"tipo": "cobro", "persona": "tia marta", "monto": 50000}]}
    if "cuanto me deben" in t:
        return {"texto": "Te lo calculo.", "acciones": [{"tipo": "consulta", "consulta": {"que": "deudas"}}]}
    return {"texto": "Aquí estoy.", "acciones": []}
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        t = ultimo_usuario(body)
        out = {"choices": [{"message": {"content": json.dumps(respuesta(t.lower().replace("é", "e").replace("ó", "o").replace("í", "i")), ensure_ascii=False)}}]}
        self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(json.dumps(out).encode())
    def log_message(self, *a): pass
http.server.HTTPServer(("127.0.0.1", 9999), H).serve_forever()
