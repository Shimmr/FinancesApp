import subprocess, time, os, sys
B = "http://127.0.0.1:3000"
def correr(script):
    os.system("rm -rf /tmp/vdata && mkdir /tmp/vdata")
    env = dict(os.environ, FINANZAS_DB="/tmp/vdata/finanzas.db", FINANZAS_SINGLE_USER="1", FINANZAS_COOKIE_SECURE="0", FINANZAS_ALLOWED_ORIGINS=B)
    procs = [subprocess.Popen(["python3", "/tmp/mock.py"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),
             subprocess.Popen(["/tmp/v/.venv/bin/python", "-m", "uvicorn", "app.main:app", "--port", "8000"], cwd="/tmp/v", env=env, stdout=open("/tmp/nm4.log", "w"), stderr=subprocess.STDOUT),
             subprocess.Popen(["node", "server.js"], cwd="/tmp/run", env=dict(os.environ, NUMMUS_URL="http://nummus:8000", ZAI_API_KEY="prueba", ZAI_BASE_URL="http://127.0.0.1:9999/v4", PORT="3000", HOSTNAME="0.0.0.0"), stdout=open("/tmp/nx4.log", "w"), stderr=subprocess.STDOUT)]
    time.sleep(7)
    try:
        r = subprocess.run(["python3", script], capture_output=True, text=True, timeout=120)
        print("=== " + script); print((r.stdout + r.stderr)[-1500:])
    finally:
        for p in procs: p.terminate()
        time.sleep(1)
for s in sys.argv[1:]: correr(s)
