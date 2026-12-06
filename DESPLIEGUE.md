# Montar Nummus en el servidor

Dos contenedores: `nummus` (API, base SQLite, copias) y `nummus-web` (interfaz + asistente IA).
Solo la interfaz se publica, en `127.0.0.1:3000`.

1. **Copiar el proyecto**: `mkdir -p ~/docker && git clone nummus-mix.bundle ~/docker/nummus && cd ~/docker/nummus`
2. **Configurar**: `cp .env.example .env` y rellena `ZAI_API_KEY` (la clave de z.ai). `id -u` y `id -g` deben coincidir con `FINANZAS_UID` y `FINANZAS_GID`.
3. **Arrancar**: `mkdir -p data && docker compose up -d --build` (la primera vez tarda unos minutos). Crea `data` tú antes: si lo crea Docker, queda como propiedad de root y la API no puede escribir en él (error «unable to open database file»; se arregla con `sudo chown 1000:1000 data`).
4. **HTTPS por Tailscale** (el 443 es de Nextcloud, por eso el 8443):
   `sudo tailscale serve --bg --https=8443 http://127.0.0.1:3000` y `tailscale serve status` para ver la dirección.
   Esa dirección debe estar en `FINANZAS_ALLOWED_ORIGINS` (sin barra final); si la cambias, `docker compose up -d`.
   Necesita HTTPS activado en el panel de Tailscale. Alternativa sin HTTPS: `WEB_BIND=<ip-de-tailscale>` en `.env` y abrir `http://<ip>:3000`.
5. **Abrir la app** y crear tu usuario (la primera vez lo pide).
6. **Copias**: Nummus guarda copias automáticas en `data/backups/`. `./backup.sh` hace una a mano.

Actualizar: `git pull` (o clonar el bundle nuevo) y `docker compose up -d --build`.
Ver errores: `docker compose logs -f`. Estado: `docker compose ps`.
Si la IA falla, la app sigue con reglas locales; la causa suele estar en `docker compose logs web`.

Sin conexión: si el servidor se cae, la app sigue funcionando con la copia de ese dispositivo, avisa con «Sin conexión» y envía lo pendiente al volver (también si recargas o cierras). Si dos dispositivos cambiaron cosas distintas, se unen; si tocaron lo mismo, gana lo editado más tarde. Pruebas de la fusión: `cd web && npm test`.
