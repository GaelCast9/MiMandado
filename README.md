# MiMandado — Lista de Súper Offline-First (PWA)

Monorepo full-stack (**Express.js + MySQL 8 + React Vite PWA**) diseñado para gestionar listas de supermercado agrupadas por pasillo/categoría, funcionando **100% sin conexión** cuando falla la señal en el supermercado y sincronizando automáticamente al recuperar internet.

---

## Arquitectura del Monorepo

```text
MiMandado/
├── backend/              # API REST en Express.js (JWT, RBAC, Zod, MySQL2, batch sync)
├── frontend/             # React 19 + Vite PWA (sw.js, manifest.webmanifest, IndexedDB)
├── nginx-proxy-ref/      # Configuración HTTPS de referencia para el proxy inverso en EC2
├── docker-compose.yml        # Compose oficial para EC2 (red externa parametrizable via ENV_DOCKER_NETWORK)
├── docker-compose.local.yml  # Compose autocontenido para desarrollo local con MySQL 8
├── Jenkinsfile.prod          # Pipeline de despliegue PROD (credencial mimandado-prod-env)
├── Jenkinsfile.test          # Pipeline CI + despliegue TEST (credencial mimandado-test-env)
├── .env.example          # Variables de entorno generales
├── .env.prod.example     # Plantilla para credencial de Jenkins (prod)
└── .env.test.example     # Plantilla para credencial de Jenkins (test)
```

---

## Seguridad y Roles

- **Autenticación JWT** con contraseñas cifradas (`bcryptjs`), validación estricta de entrada (`zod`), cabeceras de seguridad (`helmet`), CORS configurable y `express-rate-limit` en login/registro.
- **Rol `USER` (Comprador)**:
  - Múltiples listas de súper, agregar productos con autocompletado del catálogo o personalizados, editar, marcar como comprados en 1 toque, agrupar por categoría/pasillo, limpiar comprados.
  - **Modo Offline-First**: todos los cambios se guardan en `IndexedDB` + cola de sincronización y se sincronizan automáticamente mediante `POST /api/lists/sync`.
- **Rol `SUPERADMIN`**:
  - Acceso a todas las funciones de usuario + panel de administración con 3 CRUDs maestros:
    1. **Categorías y Pasillos** (`/admin/categorias`)
    2. **Catálogo Maestro de Productos** (`/admin/catalogo`)
    3. **Usuarios y Roles** (`/admin/usuarios`)

### Cuentas iniciales (seed automático al arrancar)
| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| `SUPERADMIN` | `admin@mimandado.com` | `Admin1234!` |
| `USER` (demo con lista de ejemplo) | `demo@mimandado.com` | `Demo1234!` |

---

## Ejecución local

### Opción A: Todo con Docker Compose local (incluye MySQL 8)
```bash
docker compose -f docker-compose.local.yml up --build -d
```
- Frontend PWA: `http://localhost:5174`
- Backend API: `http://localhost:8091/api/health`

### Opción B: Desarrollo directo con Node.js (sin Docker)
1. Asegúrate de tener MySQL 8 corriendo y crea un `.env` a partir de `.env.example` con tus credenciales locales.
2. Backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
3. Frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## Flujo de Git y Pipelines en Jenkins (EC2)

### Flujo de ramas requerido
```text
main (subida inicial) -> develop ---[PR]---> test ---[PR]---> prod
```

### Configuración en Jenkins
1. En **Manage Jenkins -> Credentials -> System -> Global credentials**, crea dos credenciales de tipo **Secret file**:
   - ID `mimandado-test-env` (basado en `.env.test.example`, puertos `3006`/`8086`, `/test/pro-2/`)
   - ID `mimandado-prod-env` (basado en `.env.prod.example`, puertos `3002`/`8082`, `/pro-2/`)
2. Crea dos jobs de tipo **Pipeline** conectados al webhook de GitHub:
   - **`mimandado-test`**: rama `*/test`, Script Path `Jenkinsfile.test` (pruebas CI + despliegue ambiente de pruebas)
   - **`mimandado-prod`**: rama `*/prod`, Script Path `Jenkinsfile.prod` (despliegue Docker en producción)
3. Agrega los bloques de [nginx-proxy-ref/default.conf](nginx-proxy-ref/default.conf) al proxy inverso HTTPS del EC2 y recarga Nginx:
   ```bash
   docker exec nginx nginx -t && docker exec nginx nginx -s reload
   ```

### URLs bajo HTTPS (DuckDNS + Certbot del EC2 del equipo)
- **Producción**: `https://victorbrito.duckdns.org/pro-2/` (API: `https://victorbrito.duckdns.org/pro-2-api/`, health: `/pro-2-api/health`)
- **Pruebas (Test)**: `https://victorbrito.duckdns.org/test/pro-2/` (API: `https://victorbrito.duckdns.org/test/pro-2-api/`, health: `/test/pro-2-api/health`)
