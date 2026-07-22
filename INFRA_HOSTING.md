# Infraestructura y alojamiento — BuscoRoomie

Referencia de dónde vive cada parte del proyecto y cómo se conectan. Actualizado: 2026-07-23.

---

## Resumen rápido

| Servicio | Qué aloja | Identificador principal | URL / Panel |
|---|---|---|---|
| **GitHub** | Código fuente | `PauVilarEstrada/BuscoRoomie` | https://github.com/PauVilarEstrada/BuscoRoomie |
| **Vercel** | Frontend (web app, Vite) | Proyecto `busco-roomie` | https://busco-roomie.vercel.app |
| **Supabase** | Base de datos + Auth + Storage | Ref `hbfqsugghfadxhmarybs` | https://hbfqsugghfadxhmarybs.supabase.co |
| **Google Cloud** | OAuth "Login con Google" | Proyecto `busco-roomie-503120` | https://console.cloud.google.com |

Flujo: **GitHub** (push a `main`) → **Vercel** compila y despliega → la app llama a **Supabase** → el login con Google pasa por **Google Cloud** y vuelve a Supabase.

---

## 1. GitHub

- **Repositorio:** `PauVilarEstrada/BuscoRoomie`
- Es la fuente de la que Vercel compila. Vercel **no** usa tu `.env` local (está en `.gitignore`), por eso las claves deben estar también en Vercel.

---

## 2. Vercel — Frontend

- **Cuenta / equipo:** `pauvilarestradas-projects` (plan Hobby)
- **Proyecto:** `busco-roomie`
- **Framework:** Vite · Build: `npm run build` · Output: `dist`
- **Rama de producción:** `main`
- **Dominio de producción:** `busco-roomie.vercel.app` (+2 dominios)
- **Panel de variables:** Project Settings → Environment Variables

### Variables de entorno necesarias (prefijo `VITE_`)

> Vite **solo** expone al navegador las variables que empiezan por `VITE_`. Las que crea la integración de Supabase (`SUPABASE_*`, `POSTGRES_*`, `NEXT_PUBLIC_*`) la app **no las lee**.

```
VITE_SUPABASE_URL=https://hbfqsugghfadxhmarybs.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_zX76j71Cb9MTUzPSGfAEgQ_aQW56Q8V
```

- Marcar para **Production** (mínimo). Preview/Development opcional.
- No hace falta marcarlas como "Sensitive" (son públicas por diseño; lo que protege los datos son las políticas RLS).
- Tras cambiar variables → **Deployments → ⋯ → Redeploy** (sin caché).

---

## 3. Supabase — Base de datos, Auth y Storage

- **Organización:** Pau (plan Free)
- **Proyecto:** Busco Roomie
- **Ref del proyecto:** `hbfqsugghfadxhmarybs`
- **URL:** `https://hbfqsugghfadxhmarybs.supabase.co`
- **Región / compute:** West EU (Ireland) · `eu-west-1` · `t3a.nano`
- **GitHub vinculado:** `PauVilarEstrada/BuscoRoomie`
- **Callback OAuth:** `https://hbfqsugghfadxhmarybs.supabase.co/auth/v1/callback`
- **Google provider:** Habilitado (Authentication → Sign In / Providers → Google)

### Configuración de URLs (Authentication → URL Configuration)
- **Site URL:** `https://busco-roomie.vercel.app`
- **Redirect URLs:** incluir `https://busco-roomie.vercel.app/**`

> ⚠️ **Proyecto antiguo — NO usar:** `obpuilcnclzlcggxrdgi.supabase.co`. Es otro proyecto Supabase que se copió al empezar; Google **no** está habilitado en él. Si algún error o URL muestra este ref, hay una referencia al proyecto equivocado.

---

## 4. Google Cloud Console — OAuth (Login con Google)

- **Proyecto:** `busco-roomie-503120` (nombre: Busco Roomie)
- **Panel:** APIs y servicios → Credenciales
- **Cliente OAuth 2.0 (Aplicación web):** "Busco Roomie" (creado 21 jul 2026)
- **Client ID:** `345372943934-f6u7srkmpnpckac0a3005q3c5f3hsfuf.apps.googleusercontent.com`
- **Client Secret:** guardado en Supabase (Google provider). No se guarda en el código ni en GitHub.

### Orígenes de JavaScript autorizados
```
http://localhost:5173
https://busco-roomie.vercel.app
```

### URIs de redireccionamiento autorizados
```
https://hbfqsugghfadxhmarybs.supabase.co/auth/v1/callback
```

> El redirect debe apuntar SIEMPRE al callback de Supabase del proyecto correcto (`hbfqsugghfadxhmarybs`), no al dominio de Vercel.

---

## Diagnóstico del fallo de login en producción (resuelto)

**Síntoma:** login con Google funcionaba en `localhost` pero no en `busco-roomie.vercel.app`
(`{"code":400,"error_code":"validation_failed","msg":"Unsupported provider: provider is not enabled"}`).

**Causa:** en Vercel no existían las variables `VITE_` → el build de producción no tenía la URL/clave de Supabase del proyecto correcto (apuntaba al proyecto viejo `obpuilcnclzlcggxrdgi`, donde Google no está habilitado). En localhost sí funcionaba porque usaba el `.env` local (que no llega a Vercel por estar en `.gitignore`).

**Solución:** crear en Vercel `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los valores del proyecto `hbfqsugghfadxhmarybs` y hacer Redeploy.
