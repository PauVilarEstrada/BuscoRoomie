# Despliegue (Supabase + Vercel + GitHub)

Tiempo estimado: 30–40 minutos la primera vez.

## 1. Supabase (base de datos, ficheros y tiempo real)

1. Crea un proyecto en Supabase (región UE, p. ej. `eu-west`).
2. **Desactiva lo que no usamos**, para que nadie pueda saltarse la API:
   - *Authentication → Sign In / Providers*: desactiva **Email** y el resto de proveedores (la app tiene su propio login).
   - *Project Settings → Data API*: desactiva la Data API o quita `public` de *Exposed schemas*. (Las migraciones ya revocan permisos a `anon` y `authenticated`; esto es una segunda barrera.)
3. Copia estos valores (*Project Settings*):
   - **Database → Connection string → Transaction pooler** (puerto 6543) → `DATABASE_URL`.
   - **API → Project URL** → `SUPABASE_URL`.
   - **API → anon / publishable key** → `SUPABASE_ANON_KEY` (pública; solo sirve para escuchar señales).
   - **API → service_role / secret key** → `SUPABASE_SERVICE_ROLE_KEY` (secreta; solo en el servidor).
4. *Realtime → Settings*: deja activados los canales públicos (los temas son secretos por usuario y las señales no llevan contenido).

## 2. Migraciones y administrador

Desde tu ordenador, con un `.env` apuntando a la base de Supabase:

```bash
npm run db:migrate
```

Crea la cuenta de administración. La contraseña es temporal: la app obliga a cambiarla en el primer inicio de sesión. No la guardes en el repositorio (es público).

```bash
ADMIN_EMAIL=tu@email.com ADMIN_PASSWORD=una-contraseña-temporal npm run db:seed-admin
```

El mismo comando sirve para restablecer el acceso si se pierde la contraseña.

## 3. Vercel (web + API)

1. *Add New → Project* e importa el repositorio de GitHub. Vercel detecta Vite; `vercel.json` ya define build, rutas, cabeceras de seguridad y cron.
2. *Settings → Environment Variables* (Production y Preview):

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | cadena del *Transaction pooler* |
| `APP_SECRET` | 32+ caracteres aleatorios (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`) |
| `APP_ORIGIN` | `https://tu-dominio` (sin barra final) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | de Supabase |
| `CRON_SECRET` | cadena aleatoria (Vercel la envía al cron de limpieza) |
| `SMTP_URL`, `MAIL_FROM` | opcionales (correo de verificación y recuperación) |

3. *Settings → Functions*: región **cdg1 (París)** o **fra1 (Fráncfort)**, la más cercana a la base de datos.
4. Despliega. Comprueba `https://tu-dominio/api/health` → `{"ok":true}`.
5. *Domains*: añade tu dominio. HSTS ya está activado en `vercel.json`.

## 4. GitHub

- El workflow `CI` se ejecuta en cada push: tipos, migraciones, tests contra Postgres, build y auditoría de dependencias.
- Recomendado: *Settings → Branches* → proteger `main` exigiendo que `CI` pase antes de fusionar.
- *Settings → Code security*: activar Dependabot alerts y secret scanning.

## 5. Comprobaciones tras desplegar

- Registro, inicio de sesión, cambio de contraseña del admin y activación de la verificación en dos pasos.
- Subir una foto (va a Supabase Storage, bucket `photos`).
- Enviar un mensaje con dos cuentas y ver que llega sin recargar (Realtime) o en ≤5 s (sondeo).
- Instalar la app desde Chrome/Edge (icono de instalar) y desde Safari en iPhone (Compartir → Añadir a pantalla de inicio).

## Correo sin proveedor

Sin `SMTP_URL`, los correos se escriben en el log de Vercel. Para recuperar una cuenta, el administrador genera un enlace de restablecimiento desde el panel (`POST /api/admin/users/:id/reset-link`). Para correo real basta con cualquier servidor SMTP con TLS en el puerto 465 (Zoho Mail, Microsoft 365, el del dominio…).

## Anuncios (cuando se activen)

Rellenar `VITE_ADSENSE_*` en Vercel y añadir a la CSP de `vercel.json` los dominios de Google (`pagead2.googlesyndication.com`, `googleads.g.doubleclick.net`, `tpc.googlesyndication.com`) en `script-src`, `img-src`, `frame-src` y `connect-src`. El banner de cookies aparece solo cuando hay anuncios.
