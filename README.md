# BuscoRoomie 🏠

Plataforma web **mobile-first** para encontrar habitación, ofrecer la tuya o formar un grupo para alquilar un piso desde cero. Gratis, en España, con modo claro/oscuro y preparada para español e inglés.

> 💰 Los costes actuales (0 €) y la ruta de escalado a Supabase Pro / AWS / Azure están en [`INFRA_COSTS.md`](./INFRA_COSTS.md).

## ¿Qué hace la web?

### Registro y onboarding
- Login con **email/contraseña o Google** (Supabase Auth).
- Onboarding en 4 pasos: datos personales (nombre, fecha de nacimiento con validación de +16 años, ubicación, sexo, ocupación, bio) → elección de situación con **modal de confirmación** → formulario específico → subida de fotos.
- Tres situaciones (roles):
  - **Busco habitación**: presupuesto, zonas, fecha de entrada, duración, requisitos (mascotas, baño privado, amueblada), preferencia de sexo, sliders de orden/vida social/horarios, fumador. 1-5 fotos.
  - **Ofrezco habitación**: ubicación (geocodificada para el mapa), precio, fianza, gastos, características del piso y la habitación, filtros sobre el candidato (edad, ocupación, parejas, mascotas, fumadores, sexo), sliders y bio del piso. 1-5 fotos personales + 3-10 del piso.
  - **Busco gente para alquilar juntos**: presupuesto por persona, zonas, fecha, tamaño de grupo, estado de la búsqueda, compatibilidad y reparto de gastos. 1-5 fotos.

### 🔥 RoomMatch (Tab 1) — swipe estilo Tinder
- Tarjetas deslizables con drag, rotación y sellos **LIKE/NOPE** (framer-motion).
- Emparejamiento por rol: quien ofrece ve a quien busca; los grupos se ven entre sí y a quienes buscan habitación.
- **Algoritmo en dos etapas, como Tinder**:
  1. *Filtros duros*: precio dentro de presupuesto, solape de zonas, filtros del anunciante (edad, ocupación, fumador), excluye ya-swipeados y bloqueados.
  2. *Ordenación ponderada*: sexo preferido **65%**, afinidad de estilo de vida 15%, encaje de presupuesto 10%, frescura del perfil 5%, calidad del perfil (bio+fotos) 5%, con un poco de aleatoriedad para variar el mazo.
- Like mutuo → **match automático** (trigger en BD) → modal "¡Es un match!" → chat.
- Anuncio a pantalla completa **cada 10 swipes**.

### 📋 Explorar (Tab 2) — feed tipo marketplace
- Los mismos perfiles en formato lista, con botón de **Like** y **Mensaje directo** (chat sin necesidad de match).
- Anuncio inyectado **cada 3 tarjetas**.

### 🗺️ Mapa (Tab 3)
- **Leaflet + OpenStreetMap** (gratis, sin API key), solo España.
- Pines con precio agrupados en **clusters**, popup con foto y datos, filtro por precio máximo.

### 💬 Mensajes (Tab 4)
- Bandeja dividida en **Matches** (RoomMatch) y **Directos** (Feed), con **badges de mensajes sin leer** por conversación y por pestaña.
- Chat en **tiempo real** con Supabase Realtime; las conversaciones se marcan como leídas automáticamente al abrirlas.
- **Bloqueo desde el chat** con motivo obligatorio (spam, acoso, perfil falso…): el motivo se guarda en BD como base para futuros **baneos** y estadísticas de moderación. El bloqueado desaparece de todas las vistas y no puede escribirte (bloqueado también a nivel de RLS).

### 🔔 Notificaciones
- Campana arriba a la derecha con contador de no leídas y panel desplegable en vivo (Realtime): *has recibido un like, nuevo match, te han escrito, chat directo abierto*.

### ⚙️ Configuración (Tab 5)
- **Gestión de fotos**: añadir, borrar y elegir **foto de perfil (avatar)** con la estrella — es la que aparece en chats, bandeja y en la celebración de match. La primera foto subida se convierte en avatar automáticamente (trigger en BD).
- Edición de perfil (cambio de nombre limitado a **1 vez cada 14 días**, regla aplicada en la BD), contactos extra (Instagram, teléfono).
- **Cambiar situación** con aviso de borrado de los datos del rol anterior.
- Tema claro/oscuro e idioma (ES/EN).
- **Eliminar cuenta** (RGPD): borra perfil, fotos, matches, mensajes y usuario de auth en cascada.

### ✨ Detalles premium
- Transiciones animadas entre páginas, micro-interacciones en botones y entradas escalonadas en listas.
- Celebración de match con lluvia de corazones y avatares de ambos usuarios.
- Anuncios laterales fijos en pantallas anchas (landing y app), interstitial cada 10 swipes y banner cada 3 cards — todos placeholders listos para AdSense.
- Límite anti-spam de **100 swipes/día** en BD (y gancho para un futuro plan premium "swipes ilimitados").

### 📱 PWA y notificaciones del sistema
- Instalable como app en el móvil (manifest + service worker con caché offline del shell).
- Notificaciones del navegador para likes, matches y mensajes cuando la pestaña no está visible (se activan desde Configuración). El siguiente paso natural es push real con FCM/OneSignal.

### 🛡️ Panel de administración (`/admin`)
- Solo para perfiles con `is_admin`. Métricas en vivo (usuarios por rol, swipes de hoy, matches, mensajes, denuncias) y ranking de usuarios más denunciados con detalle de cada denuncia y botón de **banear/desbanear** — todo protegido por RPCs `security definer` que verifican el rol de admin en el servidor.

### 👑 Premium (preparado, sin pagos aún)
- Límite gratis de 100 swipes/día; los `is_premium` no tienen límite (aplicado en BD).
- Contador de swipes restantes en RoomMatch y paywall con beneficios al agotarlos.
- Activación manual vía `admin_set_premium` hasta integrar Stripe.

### 🎯 Algoritmo RoomMatch v2
- Filtros duros ampliados: además de precio y zona, descarta conflictos irreconciliables (fumador ↔ no acepta fumadores, mascota ↔ no acepta mascotas, en ambas direcciones).
- Afinidad por patrones de los formularios: fumadores puntúan con fumadores, mascoteros con pet-friendly, misma ocupación (estudiantes con estudiantes) y edad cercana suman.
- Si tu preferencia de sexo es "indiferente", su 65% de peso se redistribuye y los patrones de convivencia pasan a dominar la ordenación.

### 🔐 Privacidad, cookies y legal
- **Banner de consentimiento de cookies** (aceptar todas / solo esenciales), recordado en `br-consent`.
- Páginas legales completas en **español e inglés**: `/legal/privacy`, `/legal/cookies`, `/legal/terms` (RGPD: responsable, bases legales, derechos, terceros, menores). Personaliza el contacto en `src/pages/legal/content.ts`.
- Aceptación de términos visible en el registro y enlaces legales en el footer.

## Stack

React 18 + TypeScript + Vite · TailwindCSS v4 · Zustand · React Router · framer-motion · react-i18next · Leaflet · **Supabase** (PostgreSQL con RLS estricto, Auth, Storage, Realtime).

## Arrancar el proyecto

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # build de producción en /dist
```

Sin configurar Supabase la app arranca en modo demo (solo landing y navegación).

### 1. Crear el backend en Supabase (gratis, ~5 min)

1. Cuenta en [supabase.com](https://supabase.com) → **New project** (plan Free).
2. **SQL Editor → New query** → pega y ejecuta `supabase/schema.sql`.
3. Después ejecuta `supabase/schema_v2.sql` (notificaciones, bloqueos, chats directos).
4. Después ejecuta `supabase/schema_v3.sql` (avatares, no leídos, actividad, límites, baneos, borrado de cuenta).
5. Ejecuta `supabase/schema_v4.sql` (admin, premium, RPCs de moderación). Para nombrarte admin: `update profiles set is_admin = true where id = 'TU-UUID';`
6. Ejecuta `supabase/schema_v5.sql` (Super Like: 1 al día para todos, reset a las 11:00 hora de España).
7. Ejecuta `supabase/schema_v6.sql` (planes free/plus/pro, límites diarios, favoritos, códigos de verificación, imágenes en chat, quién te ha dado like, reportes, push).
8. Ejecuta `supabase/schema_v7.sql` (chat grupal + invitaciones por enlace, modo No molestar, estado de actividad).
9. Ejecuta `supabase/schema_v8.sql` (reseñas, alertas de búsquedas, roles de grupo + no leídos, referidos, modo pareja, perfil público, teléfono único).
10. Ejecuta `supabase/schema_v9.sql` (fichas de piso ricas, passport, boost, top picks, prompts, estadísticas del anunciante, reglas de grupo, solicitudes formales, premium temporal).
11. Ejecuta `supabase/schema_v10.sql` (pareja como unidad, calendario de disponibilidad, grupos abiertos).
12. Ejecuta `supabase/schema_v11.sql` (verificación por niveles, tiempo de respuesta, deal-breakers, filtros LGTBI/idioma/edad/pareja, agendar visita, quiz, modo Erasmus/temporada, precio medio de zona, alertas de bajada de precio).
13. Ejecuta `supabase/schema_v12.sql` (insignias, hash antifraude de fotos, verificación de identidad con revisión de admin, gustos musicales).
14. Ejecuta `supabase/schema_v13.sql` (Boost solo para planes de pago, reseñas solo con match/chat, aviso al solicitante, panel admin con gráficas y visor de documento).

15. Ejecuta `supabase/schema_v14.sql` (panel de administración: admin raíz, baneos permanentes, ticketing, analítica e ingresos). Antes crea la cuenta de admin — ver **`ADMIN.md`**.

🌍 **Idiomas (10):** inglés (principal), español, francés, alemán, árabe (con RTL), catalán, euskera, gallego, chino mandarín e italiano.

> **Modelo:** BuscoRoomie solo pone en contacto a las personas. No gestiona alquileres ni cobros entre usuarios; el único ingreso es la **suscripción** (Plus/Pro).

📄 Documentos: `STARTUP.md` (arranque y pruebas paso a paso), `MARKET_STUDY.md` (competencia), `FUTURE.md` (pendientes), `PLANNING.md`, `STRIPE_SETUP.md`, `INFRA_COSTS.md`.

Para cobrar de verdad con tarjeta, sigue `STRIPE_SETUP.md`. Para probar el proyecto paso a paso, mira `TESTING.md`.

Para los envíos reales (push, emails, SMS), el cobro (Stripe) y los recordatorios 13:00/21:00, despliega las **Edge Functions** de `supabase/functions/` (ver su README). Detalle completo de planes y features en `PLANNING.md`.
6. **Project Settings → API** → copia URL y anon key.
7. `cp .env.example .env`, rellena las dos variables y reinicia el dev server.

### 2. OAuth con Google (opcional, gratis)

1. [Google Cloud Console](https://console.cloud.google.com) → Credentials → **Create OAuth client ID** (Web).
2. Añade como redirect URI la que indica Supabase en **Authentication → Providers → Google**.
3. Pega Client ID y Secret en ese panel y activa el provider.

### 3. Desplegar (gratis)

Vercel, Netlify o Cloudflare Pages: conecta el repo, framework "Vite", añade las dos variables de entorno y listo. Único gasto real: el dominio (~10 €/año).

#### Vercel + Supabase (recomendado para testing con el equipo)

1. En Vercel: **Add New → Project** e importa el repo. Framework detectado: **Vite** (ya hay `vercel.json`, incluye el rewrite SPA para que refrescar en `/login` no dé 404).
2. **Integrations → Supabase**: conéctala. Inyecta automáticamente `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`, etc. **No hace falta renombrarlas** a `VITE_*`: `vite.config.ts` hace de puente y las reconoce (Vite solo expone al navegador las `VITE_*`, por eso mapeamos las de Supabase en el build).
   - Si prefieres definirlas a mano, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (o `VITE_SUPABASE_PUBLISHABLE_KEY`) en **Settings → Environment Variables**.
3. **Redeploy** después de conectar la integración o cambiar variables (Vercel las hornea en el build; un deploy antiguo no las tiene).
4. En Supabase → **Authentication → URL Configuration**: pon tu dominio de Vercel en **Site URL** y en **Redirect URLs** (necesario para el login por email y el OAuth de Google).

> La clave de **Groq** (`gsk_...`) es un secreto de servidor y va en las Edge Functions de Supabase, **nunca** en variables `VITE_*` (esas acaban en el JavaScript del navegador). Ver `AI_SETUP.md`.

## Estructura del código

```
supabase/
  schema.sql          Tablas, enums, RLS, Storage, triggers (match automático, límite de nombre)
  schema_v2.sql       Notificaciones, bloqueos, chat directo, RLS anti-bloqueados
  schema_v3.sql       Avatares, actividad real, leídos/no leídos, anti-spam, baneos, borrado de cuenta
  schema_v4.sql       Admin, premium (swipes ilimitados), RPCs de moderación y métricas
  schema_v5.sql       Super Like: 1/día para todos, reset 11:00 (Europe/Madrid)
  schema_v6.sql       Planes y límites diarios, favoritos, códigos verificación, chat imágenes, reportes, push
  schema_v7.sql       Chat grupal + invitaciones, modo No molestar, estado de actividad
  schema_v8.sql       Reseñas, alertas de búsqueda, roles de grupo + no leídos, referidos, modo pareja, perfil público
  schema_v9.sql       Fichas ricas, passport, boost, top picks, prompts, stats, reglas de grupo, solicitudes
  schema_v10.sql      Pareja como unidad, calendario de disponibilidad, grupos abiertos, universidades
  schema_v11.sql      Verificación por niveles, tiempo de respuesta, deal-breakers, filtros, visitas, quiz, erasmus, precio zona
  schema_v12.sql      Insignias (denormalizado), hash antifraude de fotos, verificación de identidad, gustos musicales
  functions/          Edge Functions: push, emails, SMS, Stripe, recordatorios, resumen semanal, moderación, translate
src/
  components/
    layout/           AppLayout (nav adaptativa), Guards (auth + perfil completo)
    match/            ProfileCard (compartida por swipe y feed)
    notifications/    NotificationBell (campana + panel realtime)
    ui/               Button, Modal, forms (inputs/sliders/chips), ImageUploader, Logo, AdPlaceholder
  lib/                supabase.ts, i18n.ts, labels.ts (enums→ES), geocode.ts (Nominatim)
  pages/
    onboarding/       Onboarding (4 pasos) + roleForms (3 formularios)
    app/              RoomMatch, Feed, MapView, Messages, Chat, Settings
  services/           matchService (algoritmo), chatService, notificationService, profileService
  stores/             authStore, profileStore, themeStore (Zustand)
public/               logo.svg (logo completo), favicon.svg (marca)
```

## Monetización preparada

Placeholders de AdSense ya colocados: laterales de la landing, interstitial cada 10 swipes y banner cada 3 tarjetas del feed. Cuando tengas dominio y tráfico, solicita AdSense y sustituye `AdPlaceholder` por el bloque `adsbygoogle`.

## Moderación y datos que guardamos

Cada bloqueo guarda **quién, a quién, motivo y explicación**. Con la service role key puedes ver los usuarios más denunciados para banearlos:

```sql
select blocked_id, count(*) as denuncias, array_agg(distinct reason)
from blocks group by blocked_id order by denuncias desc;
```

La tabla `swipes` guarda el origen (`match`/`feed`) para estadísticas de uso de cada vista. Para banear: `update profiles set is_banned = true where id = '...'` — el usuario desaparece de la app para todos.

## Logo

Logos oficiales en `public/logo.png` (completo, usado en cabeceras) y `public/favicon.png` (marca cuadrada, usada como favicon). La paleta de la app (`--color-brand-*` en `src/index.css`) está alineada con el rosa del logo. Los `.svg` antiguos quedan como respaldo y se pueden borrar.
