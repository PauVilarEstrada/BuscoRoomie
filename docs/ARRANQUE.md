# Guía de arranque · Servicios externos

**Proyecto:** Convivo (nombre provisional)  
**Fecha:** 1 de diciembre de 2026  
**Autor:** Pau Vilar — Auxiliar Técnico Informático · Responsable de IA, Brontobyte Cloud

Esta guía explica, paso a paso y en orden, cómo poner Convivo en marcha desde cero con las únicas plataformas que usa: **GitHub**, **Supabase** y **Vercel**. Al final se describen los complementos opcionales (correo, notificaciones push, videollamada, escaneo de seguridad, tiendas de apps y anuncios).

Tiempo estimado para tenerlo en producción: **1–2 horas** la primera vez (sin contar la espera de DNS ni las altas en las tiendas).

---

## Índice

1. [Qué necesitas antes de empezar](#1-qué-necesitas-antes-de-empezar)
2. [Mapa de servicios y variables](#2-mapa-de-servicios-y-variables)
3. [GitHub](#3-github)
4. [Supabase](#4-supabase)
5. [Base de datos y cuenta de administración](#5-base-de-datos-y-cuenta-de-administración)
6. [Vercel](#6-vercel)
7. [Dominio](#7-dominio)
8. [Correo (SMTP)](#8-correo-smtp)
9. [Notificaciones push (VAPID)](#9-notificaciones-push-vapid)
10. [Videollamada (STUN/TURN)](#10-videollamada-stunturn)
11. [Escaneo de seguridad DAST (HawkScan)](#11-escaneo-de-seguridad-dast-hawkscan)
12. [Apps en tiendas y escritorio](#12-apps-en-tiendas-y-escritorio)
13. [Anuncios (cuando se activen)](#13-anuncios-cuando-se-activen)
14. [Lista de comprobación final](#14-lista-de-comprobación-final)
15. [Costes y límites de los planes gratuitos](#15-costes-y-límites-de-los-planes-gratuitos)
16. [Mantenimiento y pruebas](#16-mantenimiento-y-pruebas)
17. [Solución de problemas](#17-solución-de-problemas)

---

## 1. Qué necesitas antes de empezar

| Requisito | Para qué | Obligatorio |
|---|---|---|
| Cuenta de **GitHub** con acceso al repositorio | Código, CI y builds de escritorio | Sí |
| Cuenta de **Supabase** | Base de datos Postgres, ficheros y tiempo real | Sí |
| Cuenta de **Vercel** (vinculada a GitHub) | Web y API | Sí |
| **Node.js 22** y `npm` en tu ordenador | Migraciones y alta del administrador | Sí |
| **Dominio** propio | URL definitiva, correo y apps de tienda | Recomendado (se puede empezar con `*.vercel.app`) |
| Buzón SMTP del dominio (Microsoft 365, Zoho Mail…) | Verificación de email, recuperación y avisos | Recomendado |
| Cuenta de **StackHawk** (gratuita) | Escaneo DAST semanal | Opcional |
| Cuentas de **Google Play Console** y **Apple Developer** | Publicar en tiendas | Opcional |

> **Regla de oro:** ninguna clave ni contraseña se guarda en el repositorio (es público). Todas van en variables de entorno de Vercel, en secretos de GitHub o en tu `.env` local, que está en `.gitignore`.

---

## 2. Mapa de servicios y variables

```
 Navegador / PWA / app de tienda
          │  HTTPS (misma URL: web + /api)
          ▼
 ┌──────────────────────┐        ┌──────────────────────────────┐
 │ Vercel               │  SQL   │ Supabase                     │
 │  · Web (Vite/React)  │───────▶│  · Postgres (datos + RLS)    │
 │  · API (Hono)        │  HTTP  │  · Storage (fotos, chat, DNI)│
 │  · Cron diario       │───────▶│  · Realtime (solo señales)   │
 └──────────────────────┘        └──────────────────────────────┘
          │ SMTP (opcional)               ▲ WebSocket (señales sin contenido)
          ▼                               │
     Tu buzón de correo            Navegador del usuario
```

Variables de entorno del servidor (todas en Vercel → *Settings → Environment Variables*):

| Variable | Obligatoria | Origen | Notas |
|---|---|---|---|
| `NODE_ENV` | No la definas | — | Vercel la pone en ejecución; si la defines, el build no instala Vite y falla |
| `DATABASE_URL` | Sí | Supabase | Cadena del *Transaction pooler* (puerto 6543) |
| `APP_SECRET` | Sí | Generada por ti | 32+ caracteres aleatorios. Si cambia, se cierran todas las sesiones |
| `APP_ORIGIN` | Sí en producción | Tu dominio | `https://tu-dominio` sin barra final |
| `SUPABASE_URL` | Sí | Supabase | *Project Settings → API → Project URL* |
| `SUPABASE_ANON_KEY` | Sí | Supabase | Clave pública; solo se usa para escuchar señales |
| `SUPABASE_SERVICE_ROLE_KEY` | Sí | Supabase | **Secreta**; solo en el servidor (Storage) |
| `CRON_SECRET` | Sí | Generada por ti | Vercel la envía al cron diario |
| `SMTP_URL`, `MAIL_FROM` | Recomendada | Tu proveedor de correo | Ver apartado 8 |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Recomendada | Generadas por ti | Ver apartado 9 |
| `APP_SECRET_PREVIOUS` | No | — | Solo durante una rotación del secreto (ver `docs/SEGURIDAD.md`) |
| `STUN_URLS` | No | — | Por defecto `stun:stun.l.google.com:19302` |
| `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | No | Servidor TURN | Ver apartado 10 |
| `VITE_SITE_URL` | Sí (para compartir) | Tu dominio | `https://tu-dominio` sin barra final. Hace absolutas las URL de la imagen de vista previa, el *canonical* y los datos estructurados. Sin ella, WhatsApp/X/LinkedIn no muestran la imagen |
| `VITE_LEGAL_NAME`, `VITE_LEGAL_ID`, `VITE_LEGAL_ADDRESS` | Sí antes de lanzar | Tus datos | Titular, NIF/CIF y domicilio del Aviso legal (obligatorio por la LSSI). Mientras falten, la página muestra «pendiente de completar» |
| `VITE_CONTACT_EMAIL` | Recomendada | Tu buzón | Correo de contacto y de derechos RGPD que ven los usuarios. Por defecto, el del administrador |
| `VITE_ADSENSE_*` | No | Google AdSense | Desactivado mientras estén vacías |

Para generar secretos aleatorios:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

---

## 3. GitHub

1. **Rama principal protegida.** *Settings → Branches → Add branch ruleset* sobre `main`:
   - Exigir pull request antes de fusionar.
   - Exigir que pasen los checks `check` y `e2e` del workflow **CI**.
   - Bloquear *force push* y borrado.
2. **Seguridad del código.** *Settings → Code security*: activar **Dependabot alerts**, **Dependabot security updates** y **Secret scanning** (con *push protection*).
3. **Workflows incluidos** (`.github/workflows/`):

| Workflow | Cuándo se ejecuta | Qué hace |
|---|---|---|
| `ci.yml` | Cada push y PR | Tipos, migraciones, tests de API contra Postgres (incluida la comprobación de traducciones), build, auditoría de dependencias, E2E y accesibilidad con Playwright (escritorio, móvil y modo oscuro) y Lighthouse con presupuesto de rendimiento |
| `dast.yml` | Lunes 04:17 UTC y bajo demanda | Escaneo DAST con HawkScan (si existen los secretos) |
| `desktop.yml` | Bajo demanda | Instaladores de Windows, macOS y Linux (Tauri) |

4. **Secretos y variables del repositorio** (*Settings → Secrets and variables → Actions*):

| Tipo | Nombre | Para |
|---|---|---|
| Secret | `HAWK_API_KEY` | HawkScan (apartado 11) |
| Secret | `HAWK_APP_ID` | HawkScan (apartado 11) |
| Variable | `APP_ORIGIN` | Builds de escritorio (apartado 12) |

---

## 4. Supabase

Supabase se usa **solo** como Postgres, almacenamiento de ficheros y canal de señales en tiempo real. El inicio de sesión es propio de la app, así que hay que desactivar lo que no usamos para que nadie pueda saltarse la API.

1. **Crear el proyecto.** *New project* → región de la **UE** (p. ej. *West EU (Ireland)* o *Central EU (Frankfurt)*). Guarda la contraseña de la base de datos en tu gestor de contraseñas.
2. **Desactivar Supabase Auth.** *Authentication → Sign In / Providers*: desactiva **Email**, **Phone** y cualquier proveedor social. *Authentication → Settings*: desactiva *Allow new users to sign up*.
3. **Desactivar la Data API pública.** *Project Settings → Data API*: desactívala o quita `public` de *Exposed schemas*. Las migraciones ya revocan los permisos a los roles `anon` y `authenticated`; esto es una segunda barrera.
4. **Realtime.** *Realtime → Settings*: deja permitidos los canales públicos. Los temas son secretos por usuario (`u:<clave aleatoria>`) y las señales no llevan contenido: solo avisan al navegador de que pida datos nuevos a la API.
5. **Copiar credenciales:**
   - *Project Settings → Database → Connection string → Transaction pooler* → `DATABASE_URL`. Sustituye `[YOUR-PASSWORD]` por la contraseña del paso 1.
   - *Project Settings → API → Project URL* → `SUPABASE_URL`.
   - *Project Settings → API → anon / publishable key* → `SUPABASE_ANON_KEY`.
   - *Project Settings → API → service_role / secret key* → `SUPABASE_SERVICE_ROLE_KEY`.
6. **Copias de seguridad.** En el plan gratuito no hay restauración a un punto en el tiempo. Programa un `pg_dump` periódico (ver apartado 16) o pasa al plan Pro antes de tener usuarios reales.

> Los **buckets** de Storage (`photos` público; `chat` y `documents` privados) los crea automáticamente el despliegue (o `npm run db:migrate`) si encuentra `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`. No hay que crearlos a mano.

---

## 5. Base de datos y cuenta de administración

No hay que hacer nada desde tu ordenador: cada despliegue de **producción** en Vercel, tras compilar, aplica las migraciones pendientes, crea los buckets y, si todavía no hay ningún administrador, lo crea. Los despliegues de Preview no tocan la base de datos.

Para crear el primer administrador, añade en Vercel (solo **Production**):

| Variable | Valor |
|---|---|
| `ADMIN_EMAIL` | Tu correo |
| `ADMIN_PASSWORD` | Contraseña **temporal**, mínimo 8 caracteres. La web es pública: que sea larga y aleatoria |

Después de desplegar, entra, cambia la contraseña, activa la verificación en dos pasos (obligatoria para administradores) y **borra las dos variables** de Vercel. No escribas la contraseña en ningún fichero del repositorio.

El despliegue nunca modifica una cuenta existente. Si ya hay una cuenta registrada con ese correo, o si se pierde la contraseña del administrador, recupérala desde tu ordenador (con `.env` de producción, que debes borrar al terminar):

```bash
ADMIN_EMAIL=tu-email@dominio ADMIN_PASSWORD='contraseña-temporal' npm run db:seed-admin
```

Si las migraciones fallan, el despliegue falla y sigue publicada la versión anterior; el motivo sale en el *Build Log*.

---

## 6. Vercel

1. *Add New → Project* → importa el repositorio de GitHub. Vercel detecta Vite; `vercel.json` ya define el build, las rutas (`/api/*`, páginas SEO, `sitemap.xml`), las cabeceras de seguridad (CSP, HSTS…) y el cron diario.
2. *Settings → Environment Variables*: añade las variables del apartado 2 para **Production** (y para **Preview** si vas a usar despliegues de prueba; idealmente con otra base de datos).
3. *Settings → Functions → Function Region*: la más cercana a la base de datos (**fra1** si Supabase está en Frankfurt, **dub1** si está en Irlanda). La latencia API ↔ base de datos es lo que más influye en la velocidad.
4. *Deployments → Redeploy* para que tome las variables.
5. Comprueba:
   - `https://tu-dominio/api/health` → `{"ok":true}`
   - `https://tu-dominio/habitaciones/barcelona` → página pública de la ciudad
   - `https://tu-dominio/sitemap.xml` → listado de URLs
6. **Cron.** *Settings → Cron Jobs* debe mostrar `/api/cron/daily` (07:07 UTC). Hace: purga de datos caducados, recordatorios de visitas, entrega de notificaciones pendientes y, los lunes, resumen semanal por correo y limpieza de ficheros huérfanos.

> **Plan de Vercel:** el plan Hobby es para uso personal y no comercial. En cuanto haya anuncios o ingresos, hay que pasar a **Pro** según sus condiciones de uso. Revisa las condiciones vigentes antes de lanzar.

---

## 7. Dominio

1. Vercel → *Settings → Domains* → añade `tu-dominio` y `www.tu-dominio` (redirige uno al otro).
2. En tu proveedor DNS, crea los registros que indique Vercel (normalmente `A` para el dominio raíz y `CNAME` para `www`).
3. Actualiza `APP_ORIGIN` en Vercel con el dominio definitivo y vuelve a desplegar.
4. HSTS ya está activado en `vercel.json`. Cuando todo funcione, puedes solicitar la inclusión en la lista de precarga HSTS de los navegadores.

### 7.1 Google Search Console (indexación)

1. Entra en Google Search Console → *Añadir propiedad* → **Dominio** → escribe `tu-dominio` (sin https).
2. Google te da un registro **TXT** (`google-site-verification=…`). Créalo en el DNS del dominio y pulsa *Verificar* (puede tardar unos minutos). Con la verificación por DNS no hay que tocar el código.
3. *Sitemaps* → añade `https://tu-dominio/sitemap.xml` → *Enviar*. Incluye las páginas de ciudad, barrio y universidad (`/habitaciones/...`).
4. `https://tu-dominio/robots.txt` se genera solo con la URL correcta del sitemap.
5. Comprueba los datos estructurados con *Inspección de URLs* o con la Prueba de resultados enriquecidos de Google sobre `https://tu-dominio/habitaciones/barcelona`.
6. Repite el alta en **Bing Webmaster Tools** (permite importar la propiedad desde Search Console).

### 7.2 Textos legales y datos del titular

Los cuatro textos (Aviso legal, Privacidad, Cookies y Términos) están en castellano, catalán, inglés, francés e italiano en `src/pages/legal/docs/`. Antes de lanzar:

1. Define en Vercel `VITE_LEGAL_NAME`, `VITE_LEGAL_ID`, `VITE_LEGAL_ADDRESS` y `VITE_CONTACT_EMAIL` (ver §2) y vuelve a desplegar. No hay datos inventados: sin ellos aparece «pendiente de completar por el titular».
2. Pide a un profesional que revise los textos: están redactados según lo que la app hace de verdad (cookie de sesión, almacenamiento local, analítica propia, Vercel y Supabase como encargados, plazos de conservación) pero **no son asesoramiento jurídico**. Revisa en especial la base legal, los plazos y, si cambias de proveedor de correo, la lista de encargados.
3. Si cambias algo, actualiza `LEGAL_UPDATED` en `src/pages/legal/docs/types.ts`.
4. Las traducciones al catalán, francés e italiano conviene que las repase una persona nativa.

El banner de cookies aparece a todos los visitantes en su primera visita. La elección se guarda en `localStorage` (`br-consent`) y controla la analítica propia y, si algún día se activan, los anuncios personalizados. La política de retención que promete el texto (registros de seguridad 12 meses, errores resueltos 6 meses) la aplica el cron diario.

### 7.3 Ficha de Google (Google Business Profile)

La ficha con tu nombre, logo y contacto no se puede crear desde el código: es una cuenta tuya. Pasos: [business.google.com](https://business.google.com) → crear perfil de empresa → tipo «empresa sin local» (servicio en línea) → categoría «Servicio de alquiler de habitaciones» o similar → web `https://tu-dominio` → verificación (correo o llamada). Después, en *Search Console*, la propiedad ya enviada (§7.1) ayuda a que Google asocie web y ficha. Los datos estructurados `Organization` y `WebSite` ya están en `index.html`.

> Las páginas para compartir (`/s/:id`) llevan `noindex`: sirven para la vista previa en WhatsApp, Instagram o Telegram y redirigen al perfil, pero no compiten en buscadores con las páginas de ciudad.

---

## 8. Correo (SMTP)

Sin correo configurado la app funciona: los correos se escriben en el log de Vercel y el administrador puede generar enlaces de recuperación desde el panel. Para producción conviene configurarlo.

1. Crea un buzón de envío, p. ej. `no-reply@tu-dominio`, en tu proveedor (Microsoft 365, Zoho Mail o el del dominio).
2. Comprueba que el proveedor permite **SMTP autenticado con TLS implícito en el puerto 465**. En Microsoft 365, activa *Authenticated SMTP* para ese buzón (está desactivado por defecto).
3. Variables en Vercel:

```
SMTP_URL=smtps://no-reply%40tu-dominio:CONTRASEÑA@smtp.proveedor.com:465
MAIL_FROM=Convivo <no-reply@tu-dominio>
```

   Codifica en la URL los caracteres especiales del usuario y la contraseña (`@` → `%40`, `:` → `%3A`, `/` → `%2F`).
4. **Entregabilidad** (evita que acaben en spam), en el DNS del dominio:
   - **SPF:** incluye al proveedor (`v=spf1 include:… -all`).
   - **DKIM:** activa la firma en el proveedor y publica los registros que te dé.
   - **DMARC:** empieza con `v=DMARC1; p=none; rua=mailto:dmarc@tu-dominio` y, tras unas semanas sin incidencias, sube a `p=quarantine`.
5. Prueba: regístrate con un correo real y comprueba que llega el de verificación.

Correos que envía la app: verificación de email, recuperación de contraseña, aviso de inicio de sesión desde un dispositivo nuevo, recordatorios de visita y resumen semanal.

---

## 9. Notificaciones push (VAPID)

Web Push estándar enviado desde nuestra API, sin intermediarios propios. Funciona en Chrome, Edge y Firefox (escritorio y Android) y en Safari para iPhone/iPad **cuando la app está instalada en la pantalla de inicio** (iOS 16.4 o superior).

1. Genera el par de claves (una sola vez):

```bash
npx web-push generate-vapid-keys
```

2. Variables en Vercel:

```
VAPID_PUBLIC_KEY=<clave pública>
VAPID_PRIVATE_KEY=<clave privada>
VAPID_SUBJECT=mailto:soporte@tu-dominio
```

3. Vuelve a desplegar. En la app: *Perfil → Avisos → Activar*.

> No cambies las claves después del lanzamiento: las suscripciones existentes dejarían de funcionar y cada usuario tendría que volver a activar los avisos.

---

## 10. Videollamada (STUN/TURN)

La videollamada del chat es **WebRTC entre los dos navegadores**: el audio y el vídeo no pasan por nuestros servidores. Para que los dos dispositivos se encuentren se usa un servidor **STUN** (por defecto, el público de Google).

- **Sin configurar nada** funciona en la mayoría de redes domésticas y móviles.
- En redes restrictivas (empresas, algunas universidades, ciertos operadores) hace falta un servidor **TURN** que retransmita el tráfico. Opciones:
  - Autoalojar **coturn** en un VPS pequeño en la UE (recomendado para mantener el control).
  - Un servicio TURN gestionado (es otro proveedor externo; valorar antes).

Variables (solo si hay TURN):

```
STUN_URLS=stun:stun.l.google.com:19302
TURN_URL=turns:turn.tu-dominio:5349
TURN_USERNAME=usuario
TURN_CREDENTIAL=clave
```

Si prefieres no depender del STUN de Google, cambia `STUN_URLS` por el de tu coturn (`stun:turn.tu-dominio:3478`).

---

## 11. Escaneo de seguridad DAST (HawkScan)

El workflow `dast.yml` levanta la app completa en GitHub Actions y la ataca con **HawkScan** (StackHawk) buscando vulnerabilidades en ejecución (inyecciones, XSS, cabeceras, cookies…). Configuración en `stackhawk.yml`.

1. Crea una cuenta gratuita en StackHawk.
2. *Settings → API Keys* → genera una clave → secreto de GitHub `HAWK_API_KEY`.
3. *Applications → Add application* (tipo web, entorno `CI`) → copia el **Application ID** → secreto de GitHub `HAWK_APP_ID`.
4. GitHub → *Actions → DAST (HawkScan) → Run workflow* para la primera ejecución. Después corre cada lunes.
5. Revisa los hallazgos en el panel de StackHawk. El workflow falla si encuentra algo de severidad **alta**.

### 11.1 Otras herramientas de seguridad

| Herramienta | Qué hace | Estado |
|---|---|---|
| **Gitleaks** | Busca secretos (claves, tokens, contraseñas) en el código y el historial. Configuración en `.gitleaks.toml` | En la CI (`security.yml`): push, PR y lunes. Último resultado: sin hallazgos |
| **Semgrep** | Análisis estático (SAST): inyección SQL, XSS, comandos, JWT, GitHub Actions… | En la CI (`security.yml`). Último resultado: 0 hallazgos; se fijaron por SHA todas las acciones de GitHub |
| **Strix** | Agente de pentest con IA que ataca la app | Preparado en `pentest-ia.yml`, **manual**. Necesita los secretos `STRIX_LLM` (modelo) y `LLM_API_KEY` (clave de un proveedor de LLM). No se ha ejecutado: no hay clave |
| **Shannon** | Pentest autónomo con IA (white-box) | **Sin configurar**: exige repositorio privado, una URL de *staging* y clave de un LLM. Ejecútalo contra staging, nunca contra producción |

> El escaneo corre contra un servidor de prueba con base de datos efímera, nunca contra producción. Antes de crecer, conviene complementarlo con un **pentest externo** (ver `docs/SEGURIDAD.md`).

---

## 12. Apps en tiendas y escritorio

Todo está en la carpeta `native/` (ver `native/README.md`). La app nativa abre la web de producción (`APP_ORIGIN`): mismo código, mismas cookies y actualizaciones inmediatas sin pasar por revisión. Si no hay conexión, muestra una pantalla propia.

### 12.1 Antes de nada: la PWA

Sin tiendas, la app ya se instala desde el navegador:
- **Android / Chrome / Edge:** botón *Instalar app* o menú → *Instalar*.
- **iPhone / iPad:** Safari → *Compartir* → *Añadir a pantalla de inicio*.
- **Windows / macOS:** Chrome o Edge → icono de instalar en la barra de direcciones.

### 12.2 Google Play (Android)

1. Alta en **Google Play Console** (pago único de registro).
2. En un ordenador con **Android Studio**:

```bash
cd native && npm ci
```

```bash
APP_ORIGIN=https://tu-dominio npx cap sync android
```

```bash
npx cap open android
```

3. *Build → Generate Signed App Bundle* (crea y **guarda a buen recaudo** el keystore de firma).
4. Sube el `.aab` a Play Console, completa la ficha (capturas, textos, política de privacidad: `https://tu-dominio/legal/privacidad`) y el cuestionario de seguridad de datos.

### 12.3 App Store (iPhone / iPad)

1. Alta en el **Apple Developer Program** (cuota anual). Necesitas un **Mac con Xcode**.

```bash
cd native && npm ci
```

```bash
APP_ORIGIN=https://tu-dominio npx cap sync ios
```

```bash
npx cap open ios
```

2. En Xcode: equipo de firma, `Info.plist` → `WKAppBoundDomains` con tu dominio, iconos (`npx @capacitor/assets generate`).
3. *Product → Archive → Distribute App* → App Store Connect.
4. **Riesgo de rechazo (guideline 4.2):** Apple puede rechazar apps que solo envuelven una web. Para reducirlo, antes de enviarla conviene añadir funciones nativas (push nativo, compartir nativo, cámara).

### 12.4 Escritorio (Windows, macOS, Linux)

1. Define la variable de repositorio `APP_ORIGIN` (apartado 3).
2. GitHub → *Actions → App de escritorio (Tauri) → Run workflow*.
3. Descarga los instaladores (`.msi`, `.exe`, `.dmg`, `.deb`, `.AppImage`) de los artefactos del workflow.
4. Sin certificados de firma (de pago) funcionan, pero Windows y macOS muestran un aviso al instalar.

### 12.5 Push en las apps de tienda

El WebView de Android e iOS **no admite Web Push**. Para avisos dentro de la app de tienda haría falta push nativo: Firebase Cloud Messaging (Android) y APNs (iOS). Es un servicio externo adicional; queda pendiente de decisión. La PWA instalada sí recibe push sin nada más.

---

## 13. Anuncios (cuando se activen)

Infraestructura preparada y **apagada**. Para activarla:

1. Alta en Google AdSense con el dominio definitivo y aprobación del sitio.
2. Variables en Vercel: `VITE_ADSENSE_CLIENT`, `VITE_ADSENSE_SLOT_SIDEBAR`, `VITE_ADSENSE_SLOT_BANNER`, `VITE_ADSENSE_SLOT_FEED`.
3. Ampliar la CSP de `vercel.json` con los dominios de Google (`pagead2.googlesyndication.com`, `googleads.g.doubleclick.net`, `tpc.googlesyndication.com`) en `script-src`, `img-src`, `frame-src` y `connect-src`.
4. El banner de consentimiento de cookies aparece solo cuando hay anuncios. Para el EEE, Google exige una plataforma de gestión del consentimiento certificada (CMP); revisa el requisito vigente al activarlos.
5. Recomendación: anuncios solo en Explorar y en la barra lateral de escritorio; nunca en el chat ni en el onboarding.

---

## 14. Lista de comprobación final

| # | Comprobación | Hecho |
|---|---|---|
| 1 | `main` protegida, Dependabot y secret scanning activos | ☐ |
| 2 | Supabase en la UE; Auth y Data API desactivados | ☐ |
| 3 | Migraciones aplicadas y buckets creados | ☐ |
| 4 | Administrador creado; contraseña temporal cambiada; MFA activado | ☐ |
| 5 | Variables de Vercel completas; región de funciones junto a la BD | ☐ |
| 6 | `/api/health` responde `{"ok":true}` | ☐ |
| 7 | Dominio con HTTPS y `APP_ORIGIN` actualizado | ☐ |
| 8 | Correo de verificación recibido (SPF, DKIM y DMARC publicados) | ☐ |
| 9 | Push activado y recibido en Android y en iPhone (app instalada) | ☐ |
| 10 | Dos cuentas: match, chat en tiempo real, foto, videollamada | ☐ |
| 11 | Página `/habitaciones/barcelona` y `sitemap.xml` accesibles; dominio verificado y sitemap enviado a Google Search Console (§7.1) | ☐ |
| 12 | Cron diario visible en Vercel | ☐ |
| 13 | Copia de seguridad de la base de datos programada | ☐ |
| 14 | Textos legales revisados (§7.2) con titular, NIF, domicilio y dominio definitivos; `VITE_SITE_URL` definida | ☐ |
| 15 | Primer escaneo HawkScan sin hallazgos altos | ☐ |
| 16 | Formulario de `/contacto` probado: llega a *Admin → Soporte* y el remitente recibe el acuse | ☐ |
| 17 | Ficha de Google Business Profile creada (§7.3) | ☐ |

---

## 15. Costes y límites de los planes gratuitos

Para empezar se puede funcionar **sin coste de infraestructura**. Los límites exactos de cada plan cambian; consúltalos en la web de cada servicio antes de lanzar.

| Servicio | Plan para empezar | A vigilar |
|---|---|---|
| GitHub | Free | Minutos de Actions en repos privados (en públicos son gratuitos) |
| Supabase | Free | Tamaño de la base de datos y del Storage, transferencia, conexiones Realtime simultáneas. Los proyectos gratuitos se **pausan tras un periodo de inactividad** y no tienen copias restaurables a un punto en el tiempo |
| Vercel | Hobby | Uso **no comercial**; invocaciones y tiempo de funciones; 1 cron diario en Hobby |
| StackHawk | Gratuito | Número de aplicaciones y escaneos |
| Google Play | Pago único de registro | — |
| Apple Developer | Cuota anual | Necesita Mac para compilar |
| Dominio | Anual | — |

Recomendación: pasar a **Supabase Pro** y **Vercel Pro** antes de abrir al público (copias de seguridad, sin pausas, uso comercial y margen de recursos).

---

## 16. Mantenimiento y pruebas

| Tarea | Cómo |
|---|---|
| Ver rendimiento real por endpoint | *Admin → Rendimiento* (latencia media, p50, p95 y errores por ruta) |
| Ver errores de la app y de la CSP | *Admin → Errores* |
| Revisar fotos copiadas y precios sospechosos | *Admin → Antifraude* |
| Avisar a una ciudad nueva | *Admin → Conexiones → Lista de espera → Avisar apertura* (hazlo cuando la ciudad esté abierta en el código) |
| Prueba de carga antes de una campaña | `LOAD_URL=https://tu-entorno-de-pruebas LOAD_USERS=40 LOAD_SECONDS=60 npm run load-test` (se niega a ejecutarse contra producción; borra después los usuarios `@load.test`) |
| Añadir un texto nuevo a la interfaz | Escríbelo en castellano dentro de `tx("…")` y añade su traducción en `src/locales/ui/{ca,en,fr,it}.json`. La CI falla si falta alguna. |
| Ver visitas a la web | *Admin → Visitas web* (páginas, procedencia, dispositivo e idioma; sin cookies ni IP) |
| Responder mensajes del formulario de contacto | *Admin → Soporte* (los del formulario público aparecen sin cuenta) |
| Regenerar imagen para compartir, `favicon.ico` y WebP | `npx tsx scripts/build-assets.ts` |
| Medir rendimiento móvil (4G lento, CPU ×4) | `npx vite build && npx lhci autorun --config=lighthouserc.mobile.json` (presupuesto: LCP < 3 s) |
| Rotar `APP_SECRET` | `docs/SEGURIDAD.md` → «Rotación de APP_SECRET» |
| Añadir o corregir una pregunta del chatbot | Edita `public/faq/qa.<idioma>.txt` (formato en la cabecera de cada archivo: `[id]`, `P:` preguntas, `K:` palabras clave, `R:` respuesta). Usa el **mismo id en los 5 idiomas**. `{{email}}` se sustituye por el correo de contacto. `npx vitest run tests/faq.test.ts` comprueba volumen (≥ 1.000 preguntas), ids iguales, que cada pregunta recupere su entrada y que lo ajeno al producto no reciba respuesta. |
| Ver qué preguntas no sabe contestar el chatbot | *Admin → Soporte* → «preguntas sin respuesta». Añade una entrada a los 5 archivos con las variantes que hayan escrito los usuarios |

## 17. Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `/api/health` da 500 | Falta una variable o `APP_SECRET` < 32 caracteres | Revisa *Vercel → Logs*; el arranque indica qué variable falla |
| «Origen no permitido» al iniciar sesión | `APP_ORIGIN` no coincide con la URL usada | Pon exactamente `https://tu-dominio` (sin barra) y vuelve a desplegar |
| Las fotos no se suben | Buckets no creados o clave `service_role` incorrecta | Ejecuta `npm run db:migrate` con las variables de Supabase |
| El chat tarda unos segundos | Realtime no configurado | Revisa `SUPABASE_URL` y `SUPABASE_ANON_KEY`; mientras tanto funciona por sondeo |
| No llegan correos | SMTP mal configurado o puerto 587 | Usa `smtps://…:465`; mira el log de Vercel; en M365 activa *Authenticated SMTP* |
| No llegan push en iPhone | La app no está instalada en la pantalla de inicio | Instálala desde Safari y activa los avisos desde la app instalada |
| La videollamada no conecta en algunas redes | Falta servidor TURN | Apartado 10 |
| El proyecto de Supabase está pausado | Inactividad en plan gratuito | Reanúdalo desde el panel; plantéate el plan Pro |

**Copia de seguridad manual** de la base de datos (desde tu ordenador, con `DATABASE_URL` de la conexión directa, puerto 5432):

```bash
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="convivo-$(date +%F).dump"
```
