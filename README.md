# Convivo

Plataforma web **instalable** (PWA) para encontrar habitación, ofrecer la tuya o formar un grupo para alquilar en España. RoomMatch (swipe con algoritmo de compatibilidad), feed, mapa, chat 1 a 1 y de grupo, notificaciones y panel de administración. Gratis.

> El nombre «Convivo» es provisional (ver `docs/INFORME.md`, apartado de marca). El estado del proyecto, lo pendiente, la competencia y las mejoras propuestas están en **[`docs/INFORME.md`](docs/INFORME.md)**.

## Arquitectura

```
Navegador (React + Vite, PWA)
   │  cookie de sesión httpOnly · mismo origen
   ▼
/api  ── Vercel Functions (Hono, Node.js)          server/
   │      · autenticación propia (scrypt, sesiones, MFA TOTP, captcha PoW)
   │      · validación (zod), límites de peticiones, auditoría
   │      · consultas como rol app_user con RLS activo
   ▼
Postgres (Supabase, solo como base de datos)       db/migrations/
   · lógica de negocio en SQL (límites, matches, bloqueos, moderación)
   · RLS en todas las tablas · triggers de señales en tiempo real

Supabase Storage (fotos públicas · chat y documentos privados con URL firmada)
Supabase Realtime (solo "señales" sin contenido; respaldo por sondeo)
```

- **Sin SDK de terceros en el navegador**: el cliente solo habla con `/api` (y, opcionalmente, con el WebSocket de Realtime para recibir avisos sin datos).
- **Sin servicios externos obligatorios**: login, registro, verificación en dos pasos, captcha, correo (SMTP propio), geocodificación (proxy con caché) y QR se resuelven dentro del proyecto. Solo Vercel, Supabase y GitHub.
- **Instalable** en Windows, macOS, Linux, Android, iPhone e iPad desde el navegador.

## Estructura

| Carpeta | Contenido |
|---|---|
| `api/` | Punto de entrada de Vercel Functions (`/api/*`). |
| `server/` | API: `app.ts` (middleware), `routes/` (auth, perfil, chat, datos, rpc, admin, cron, ficheros), `security/` (cripto, sesiones, límites, auditoría), `storage.ts`, `smtp.ts`. |
| `db/migrations/` | Esquema consolidado y migraciones numeradas (se aplican una vez). |
| `scripts/` | `migrate.ts` (migraciones + buckets) y `seed-admin.ts` (alta de administrador). |
| `src/` | Frontend React: `pages/`, `components/` (ui, chat, auth, layout…), `services/` (llamadas a la API), `lib/` (api, realtime, pwa, pow…), `locales/` (11 idiomas). |
| `tests/` | Integración de la API contra Postgres real (auth, permisos, chat, RGPD, barrido de funciones SQL). |
| `public/` | Service worker, manifest, iconos, páginas legales estáticas. |
| `docs/` | Informe, despliegue, seguridad y documentación histórica (`docs/archivo/`). |

## Desarrollo local

Requisitos: Node 20+ y Postgres 15+ en local (o una base de Supabase de pruebas).

```bash
npm install
```

```bash
cp .env.example .env
```

Rellena `DATABASE_URL` y `APP_SECRET` en `.env`, y luego:

```bash
npm run db:migrate
```

```bash
ADMIN_EMAIL=tu@email.com ADMIN_PASSWORD=temporal123 npm run db:seed-admin
```

En dos terminales:

```bash
npm run dev:api
```

```bash
npm run dev
```

Abre http://localhost:5173. Sin variables de Supabase, los archivos se guardan en `.data/uploads` y el chat funciona por sondeo.

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` / `dev:api` | Web (Vite) y API (Hono) en local. |
| `npm run build` | Comprobación de tipos + build de producción. |
| `npm run typecheck` | Tipos de frontend, servidor, scripts y tests. |
| `npm test` | Tests (necesita `DATABASE_URL` con las migraciones aplicadas). |
| `npm run db:migrate` | Aplica migraciones pendientes y crea los buckets de Storage. |
| `npm run db:seed-admin` | Crea o restablece un administrador (contraseña temporal obligatoria de cambiar). |

## Despliegue y seguridad

- Paso a paso en Supabase + Vercel + GitHub: [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md).
- Modelo de seguridad y controles aplicados: [`docs/SEGURIDAD.md`](docs/SEGURIDAD.md).
- CI en cada push (`.github/workflows/ci.yml`): tipos, migraciones, tests contra Postgres, build y auditoría de dependencias.
