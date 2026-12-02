# Convivo

Plataforma web **instalable** (PWA) para encontrar habitación, ofrecer la tuya o formar un grupo para alquilar en España. RoomMatch (swipe con algoritmo de compatibilidad), feed, mapa, chat 1 a 1 y de grupo, notificaciones y panel de administración. Gratis.

> El nombre «Convivo» es provisional (ver `docs/INFORME.md`, apartado de marca). El estado del proyecto, lo pendiente, la competencia y las mejoras propuestas están en **[`docs/INFORME-3.md`](docs/INFORME-3.md)** (último), [`docs/INFORME-2.md`](docs/INFORME-2.md) y [`docs/INFORME.md`](docs/INFORME.md) (primera fase). Para ponerlo en marcha: **[`docs/ARRANQUE.md`](docs/ARRANQUE.md)**.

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
- **Instalable** en Windows, macOS, Linux, Android, iPhone e iPad desde el navegador, y empaquetable para App Store, Google Play y escritorio (`native/`).

## Estructura

| Carpeta | Contenido |
|---|---|
| `api/` | Punto de entrada de Vercel Functions (`/api/*`). |
| `server/` | API: `app.ts` (middleware), `routes/` (auth, passkeys, perfil, chat, datos, rpc, verificación, admin, cron, SEO, ficheros), `security/` (cripto, sesiones, dispositivos, límites, auditoría), `storage.ts`, `notify.ts` (push y correo), `safety.ts` (detector de estafas), `errors.ts`. |
| `db/migrations/` | Esquema consolidado y migraciones numeradas (se aplican una vez). |
| `scripts/` | `migrate.ts` (migraciones + buckets) y `seed-admin.ts` (alta de administrador). |
| `src/` | Frontend React: `pages/`, `components/` (ui, chat, auth, layout…), `services/` (llamadas a la API), `lib/` (api, realtime, pwa, pow…), `locales/` (castellano, catalán, inglés, francés e italiano; `locales/ui/` traduce los textos `tx("…")`). |
| `tests/` | Integración de la API contra Postgres real (auth, permisos, chat, RGPD, barrido de funciones SQL). |
| `e2e/` | Pruebas de extremo a extremo con Playwright (escritorio y móvil). |
| `shared/` | Código común a web y API (ciudades y barrios de lanzamiento). |
| `native/` | Capacitor (Android/iOS) y Tauri (escritorio). Ver `native/README.md`. |
| `public/` | Service worker, manifest, iconos, páginas legales estáticas. |
| `docs/` | Informe, despliegue, seguridad y documentación histórica (`docs/archivo/`). |

## Desarrollo local

Requisitos: Node 22 y Postgres 15+ en local (o una base de Supabase de pruebas).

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
ADMIN_EMAIL=tu@email.com ADMIN_PASSWORD='contraseña-temporal' npm run db:seed-admin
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
| `npm run lighthouse` | Build + Lighthouse con presupuesto de rendimiento. |
| `npm run load-test` | Prueba de carga de RoomMatch y chat contra un entorno local o de pruebas. |
| `npx tsx scripts/i18n-scan.ts` | Lista textos de interfaz sin traducir (`--write` los envuelve en `tx()`). |
| `npm run e2e` | E2E con Playwright (levanta API y web; necesita la base local migrada). |
| `npm run db:seed-admin` | Crea o restablece un administrador (contraseña temporal obligatoria de cambiar). |

## Despliegue y seguridad

- Puesta en marcha paso a paso (GitHub, Supabase, Vercel, correo, push, videollamada, HawkScan, tiendas): [`docs/ARRANQUE.md`](docs/ARRANQUE.md).
- Modelo de seguridad y controles aplicados: [`docs/SEGURIDAD.md`](docs/SEGURIDAD.md).
- CI en cada push (`.github/workflows/ci.yml`): tipos, migraciones, tests contra Postgres, build, auditoría de dependencias y E2E. DAST semanal con HawkScan (`dast.yml`).
