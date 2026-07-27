# Despliegue en producción — BuscoRoomie

Guía de principio a fin: dominio propio → Vercel → Supabase → Google OAuth → AdSense.
Actualizado: 2026-07-27.

**Punto de partida:** la app ya está en producción en `busco-roomie.vercel.app`.
Lo que falta es dominio propio y anuncios reales.

---

## Cómo funciona la app (mapa mental)

```
Navegador (React + Vite)          ← lo sirve Vercel desde /dist
   │
   ├─ Supabase Auth ............. login email/contraseña y Google (OAuth)
   ├─ Supabase PostgreSQL ....... perfiles, swipes, matches, mensajes (RLS estricto)
   ├─ Supabase Realtime ......... chat y notificaciones en vivo
   ├─ Supabase Storage .......... fotos de perfil y de piso
   ├─ Supabase Edge Functions ... IA (Groq) y push — aquí viven los secretos
   ├─ OpenStreetMap / Leaflet ... mapa (sin API key, sin coste)
   └─ Google AdSense ............ anuncios (solo tras consentimiento de cookies)
```

**Todo lo que llega al navegador es público.** Por eso las únicas claves en el
frontend son la URL de Supabase y la clave *publishable*: lo que realmente
protege los datos son las políticas **RLS** de la base de datos. Los secretos de
verdad (Groq, VAPID privada, service_role) viven en Edge Functions, nunca en el bundle.

**Flujo de despliegue:** `git push` a `main` → Vercel compila (`npm run build`) →
publica `dist/`. Vercel no ve tu `.env` local, por eso las variables se
duplican en su panel.

---

## Paso 1 · Comprar el dominio

El código ya asume **`buscoroomie.com`** (`index.html`, `robots.txt`,
`sitemap.xml`). Si eliges otro, hay que cambiarlo en esos tres sitios.

**Dónde comprarlo** (cualquiera vale; precios orientativos del primer año):

| Registrador | Notas |
|---|---|
| **Cloudflare Registrar** | Vende a precio de coste, sin sobreprecio en la renovación. Requiere mover los nameservers a Cloudflare. Lo más barato a largo plazo. |
| **Namecheap / Porkbun** | Baratos, con WHOIS privado incluido. Buen equilibrio. |
| **Vercel Domains** | Se compra desde el propio panel y queda configurado solo. Más caro, cero fricción. |
| **DonDominio / Nominalia** | Españoles, útiles si quieres `.es` con soporte en castellano. |

**Consejos:**

- Coge el `.com` y, si el presupuesto lo permite, también el `.es` y redirígelo al `.com`.
- Activa la **renovación automática** y la **privacidad WHOIS** (evita spam y expone menos datos).
- Revisa el precio de **renovación**, no solo el de la promoción del primer año.
- Verifica el email de contacto del dominio cuando te lo pidan: si no, el registrador puede suspenderlo.

> ⚠️ AdSense no aprueba subdominios gratuitos tipo `*.vercel.app`. **El dominio es
> requisito previo** para monetizar, así que este paso va primero.

---

## Paso 2 · Conectar el dominio a Vercel

1. Vercel → proyecto `busco-roomie` → **Settings → Domains → Add**.
2. Añade `buscoroomie.com` **y** `www.buscoroomie.com`.
3. Elige el modo de conexión que te ofrezca el panel:

   **Opción A — Nameservers (más simple).** En tu registrador, sustituye los
   nameservers por los que indique Vercel (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`).
   A partir de ahí Vercel gestiona todo el DNS.

   **Opción B — Registros DNS (si quieres mantener tu DNS actual, ej. Cloudflare).**
   En el panel de tu registrador crea:

   | Tipo | Nombre | Valor |
   |---|---|---|
   | A | `@` | `76.76.21.21` |
   | CNAME | `www` | el valor exacto que muestre Vercel para tu proyecto |

   Usa siempre los valores que aparezcan **en tu panel de Vercel**: son
   específicos del proyecto y pueden diferir del genérico.
   Si usas Cloudflare, pon los registros en modo **DNS only** (nube gris), no proxy.

4. Marca uno como principal y deja que el otro **redirija** (recomendado:
   `www` → apex, o al revés; da igual, pero elige uno solo para no duplicar SEO).
5. Espera la propagación (normalmente minutos; hasta 48 h en el peor caso).
   Vercel emite el certificado HTTPS solo automáticamente.

---

## Paso 3 · Actualizar Supabase y Google (¡crítico!)

Si te saltas esto, **el login con Google deja de funcionar en el dominio nuevo**.

**Supabase → Authentication → URL Configuration:**

```
Site URL:       https://buscoroomie.com
Redirect URLs:  https://buscoroomie.com/**
                https://www.buscoroomie.com/**
                https://busco-roomie.vercel.app/**   (déjalo mientras convives con los dos)
                http://localhost:5173/**             (para desarrollo)
```

**Google Cloud Console → APIs y servicios → Credenciales → cliente OAuth "Busco Roomie":**

```
Orígenes de JavaScript autorizados:
  https://buscoroomie.com
  https://www.buscoroomie.com
  https://busco-roomie.vercel.app
  http://localhost:5173

URIs de redireccionamiento autorizados:
  https://hbfqsugghfadxhmarybs.supabase.co/auth/v1/callback   ← NO cambia nunca
```

> El redirect apunta siempre al callback de **Supabase**, nunca al dominio propio.
> Ver `INFRA_HOSTING.md` para el detalle de por qué.

**Supabase → Storage / CORS:** no hay que tocar nada, la SDK usa el mismo endpoint.

---

## Paso 4 · Variables de entorno en Vercel

Vercel → Settings → Environment Variables (marcar **Production**):

```
VITE_SUPABASE_URL=https://hbfqsugghfadxhmarybs.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_VAPID_PUBLIC_KEY=...                (opcional, notificaciones push)

VITE_ADSENSE_CLIENT=                     (vacío hasta tener AdSense aprobado)
VITE_ADSENSE_SLOT_SIDEBAR=
VITE_ADSENSE_SLOT_BANNER=
VITE_ADSENSE_SLOT_FEED=
```

Tras cambiar variables: **Deployments → ⋯ → Redeploy** (sin caché). Vite las
incrusta en el bundle en tiempo de compilación, no se leen en caliente.

---

## Paso 5 · Google AdSense

### 5.1 Antes de solicitar

AdSense revisa el sitio a mano. Solicítalo cuando:

- [ ] El dominio propio esté funcionando con HTTPS.
- [ ] La landing tenga **contenido real y original** (no solo un formulario de registro).
      Añadir un blog o una sección de guías —"cómo buscar piso en Madrid",
      "contrato de alquiler de habitación"— sube muchísimo la probabilidad de aprobación.
- [ ] Sean accesibles **sin login**: privacidad, cookies, términos y una página
      de contacto/"sobre nosotros". Ya tienes las tres legales en `/legal/*`.
- [ ] La navegación funcione y no haya páginas en blanco o "próximamente".
- [ ] `sitemap.xml` esté enviado en Google Search Console.

Contenido prohibido: adulto, odio, violencia, copiado. Una app de perfiles con
fotos de usuarios es aceptable, pero conviene tener moderación visible —el panel
`/admin` con denuncias y baneos ya cumple ese papel.

### 5.2 Alta

1. Crea la cuenta en [adsense.google.com](https://adsense.google.com) con `buscoroomie.com`.
2. Verifica la propiedad (te dará un snippet o un registro DNS; el registro DNS
   en Vercel es lo más cómodo).
3. Espera la revisión: normalmente de días a un par de semanas.

### 5.3 Cuando te aprueben

1. **`ads.txt`** — obligatorio. Edita `public/ads.txt` y descomenta la línea con
   tu ID de editor:

   ```
   google.com, pub-TU_ID_AQUI, DIRECT, f08c47fec0942fa0
   ```

   Debe quedar visible en `https://buscoroomie.com/ads.txt`. Sin esto AdSense
   muestra el aviso "Ganancias en riesgo".

2. **Crea 3 bloques de anuncio** en AdSense → Anuncios → Por unidad de anuncio:

   | Bloque | Tipo | Dónde aparece |
   |---|---|---|
   | `sidebar` | Display, vertical | Columnas laterales de la landing y de la app |
   | `banner` | Display, horizontal | Banner del pie de la landing |
   | `feed` | Display / In-feed | Cada 3 tarjetas en Explorar |

3. **Pega los IDs en Vercel** (`VITE_ADSENSE_CLIENT` = `ca-pub-XXXX`, los slots
   son numéricos) y haz Redeploy.

Los huecos ya están en el código: mientras las variables estén vacías se pintan
como placeholder gris y **no se carga ningún script de Google**.

### 5.4 Consentimiento (RGPD) — importante

El banner de cookies actual ya distingue "aceptar todas" de "solo esenciales", y
`src/lib/ads.ts` pide **anuncios no personalizados** (`npa=1`) en el segundo caso.
Eso es lo correcto técnicamente, pero para servir anuncios a usuarios del EEE
Google exige además una **CMP certificada por IAB TCF**.

La vía gratuita: AdSense → **Privacidad y mensajes → Mensaje de consentimiento
del RGPD**, que activa la CMP de Google (Privacy & messaging). Cuando la actives,
desactiva el banner propio para no pedir consentimiento dos veces —o deja el tuyo
solo para las cookies funcionales de la app.

### 5.5 Qué NO hacer

- **No metas AdSense en la tarjeta interstitial de RoomMatch**
  (`AdSwipeCard.tsx`). Los anuncios superpuestos a pantalla completa que obligan
  a interactuar incumplen las políticas de Google y son causa habitual de baneo.
  Ese hueco es para **venta directa o afiliados** (mudanzas, seguros de hogar,
  colchones, internet…), que además paga mucho mejor que el CPM de display.
- No hagas clic en tus propios anuncios ni pidas que los hagan.
- No pongas anuncios en páginas sin contenido (pantallas de carga, errores, login).

---

## Paso 6 · Checklist de lanzamiento

**Técnico**

- [ ] `npm run build` sin errores en local.
- [ ] Probar en el dominio real: registro, login Google, subir foto, swipe, chat, mapa.
- [ ] Probar en móvil real (es una app mobile-first) e instalar la PWA.
- [ ] Comprobar que `/admin` es inaccesible para una cuenta normal.
- [ ] Revisar que Supabase tenga **RLS activo en todas las tablas**
      (Supabase → Table Editor: ninguna debe salir con el aviso "RLS disabled").
- [ ] Backups de Supabase: en el plan Free son de 7 días. Si vas en serio, exporta
      el esquema (`supabase/`) y considera el plan Pro antes de tener usuarios reales.

**Legal (España / RGPD)**

- [ ] Completar la identidad del responsable en `src/pages/legal/content.ts`.
      Ahora pone "BuscoRoomie (proyecto en fase inicial)" + email: el email está
      bien, pero el RGPD y la LSSI piden **nombre o razón social y NIF**
      identificables, sobre todo en cuanto haya ingresos publicitarios.
- [ ] Aviso legal con identificación del titular (obligatorio por la LSSI-CE
      en cualquier web española con actividad económica, incluida la publicitaria).
- [ ] Registrar la cuenta de correo de contacto para derechos RGPD y comprobar que llega.
- [ ] Si monetizas, revisar tu situación fiscal: los ingresos de AdSense son
      rendimientos que hay que declarar (esto no es asesoramiento fiscal;
      consúltalo con una gestoría antes de facturar).

**Crecimiento**

- [ ] Google Search Console: verificar el dominio y enviar `sitemap.xml`.
- [ ] Analítica respetuosa con la privacidad (Plausible, Umami) o GA4 tras consentimiento.
- [ ] Cuidado con el arranque en frío: una app de matching sin usuarios no sirve.
      Concentra el lanzamiento en **una ciudad** (p. ej. Barcelona en septiembre,
      temporada alta de búsqueda de piso) en vez de en toda España a la vez.

---

## Comandos útiles

```bash
npm run build      # compila a dist/ — lo mismo que hace Vercel
npm run preview    # sirve dist/ en local para probar el build de producción
npx vercel --prod  # despliegue manual sin pasar por git push
```

---

## Sources

- [Vercel · Setting up a custom domain](https://vercel.com/docs/domains/set-up-custom-domain)
- [Vercel · Managing DNS Records](https://vercel.com/docs/domains/managing-dns-records)
- [Vercel · Troubleshooting domains](https://vercel.com/docs/domains/troubleshooting)
- [Guía de Google AdSense paso a paso (2026)](https://www.marketingandweb.es/marketing/google-adsense/)
- [Cómo ser aprobado por Google AdSense (2026)](https://nichoseo.com/aceptado-por-google-adsense/)
