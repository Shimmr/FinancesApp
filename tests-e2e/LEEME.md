# Pruebas de navegador (Playwright + Chromium)

Scripts sueltos que prueban la app completa (API + web + IA simulada). No son parte del build.

Preparación (rutas que asumen los scripts):
1. `/tmp/v` = clon de este repo con `python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`.
2. `cd web && npm ci --legacy-peer-deps --ignore-scripts && NUMMUS_URL=http://nummus:8000 npm run build`; copiar `.next/standalone/.` a `/tmp/run`, más `.next/static` → `/tmp/run/.next/static` y `public` → `/tmp/run/public`.
3. `echo "127.0.0.1 nummus" >> /etc/hosts` y `pip install playwright` (con Chromium).
4. `python3 regres.py ia.py` (o `prest.py`, `cuentas.py`, `e2e2.py`, `e2e3.py`): levanta API, web y el z.ai simulado (`mock.py`) y ejecuta el script.
   `off4.py` y `pwa.py` levantan sus propios procesos (caída del servidor, dos dispositivos, app instalable sin servidor).

Aviso: los procesos de fondo mueren al terminar cada comando de shell del sandbox; lanza todo en la misma llamada.
No uses `pkill -f` con un patrón que aparezca en tu propio comando (mata la shell).
