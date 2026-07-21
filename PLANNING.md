# BuscoRoomie — Planning: Suscripciones, límites y confianza

Este documento define los planes, los límites diarios, el sistema de notificaciones, la verificación y la seguridad. Marca qué se implementa en la app/BD ahora y qué necesita despliegue con claves (Stripe, push real, SMS, emails, cron).

---

## 1. Planes y precios

| | **Free** | **Plus** | **Pro** |
|---|---|---|---|
| Precio mensual | 0 € | **2,99 €** | **4,99 €** |
| Precio anual (con descuento) | 0 € | **29,99 €** (~2,50 €/mes) | **49,99 €** (~4,17 €/mes) |
| Anuncios | Sí | **No** | **No** |
| Likes/día en RoomMatch | 10 | 20 | 50 |
| Chats iniciados/día (listado y mapa) | 3 | 10 | 20 |
| Super Likes/día | 1 | 3 | 6 |
| Ver quién te ha dado like | Solo nº | **Sí, con identidad** | **Sí, con identidad** |
| Insignia de perfil verificado | Sí (si verifica) | Sí | Sí |

El ahorro anual se muestra en la UI (2 meses gratis aprox.). Todos los contadores se reinician **cada día a las 11:00 (hora de España)**, igual que el Super Like.

### Estado
- ✅ Modelo de datos y **límites reforzados en la BD** (triggers + RPC `get_usage`): un usuario no puede saltarse el límite ni manipulando el cliente.
- ✅ UI: contadores en RoomMatch, gating de chats en el Feed/Mapa, anuncios ocultos para Plus/Pro, página de precios.
- ⚙️ **Cobro con Stripe**: requiere claves y webhook (Edge Function incluida, hay que desplegarla). Mientras tanto el plan se puede activar desde el panel admin.

---

## 2. Límites diarios (cómo funcionan)

- **Likes RoomMatch**: cuenta los "me gusta" (swipe derecha + botón Like del Feed). Los "nope" son ilimitados.
- **Chats iniciados**: cuenta las conversaciones que TÚ abres desde el listado o el mapa (mensaje directo). Responder a un match no cuenta.
- **Super Likes**: contador propio, 1/3/6 según plan.
- **Ventana**: de 11:00 a 11:00 (Europe/Madrid). Al agotar un límite, se ofrece mejorar de plan.

---

## 3. Notificaciones y recordatorios

### Eventos (push + email transaccional)
- ❤️ "Alguien te ha dado like en RoomMatch — descubre quién" (identidad solo para Plus/Pro).
- ⭐ "¡Alguien te ha dado un SUPER like!"
- 🎉 "¡Nuevo match con X!"
- 💬 "Mensaje de X" / "X ha iniciado un chat contigo".
- 📈 "Tu anuncio lleva X likes" (para quien ofrece habitación).

### Recordatorios de uso (2 al día, a todos)
- **13:00** — p. ej. "Hay perfiles nuevos en tu zona 👀".
- **21:00** — p. ej. "¿Sigues buscando piso? Te esperan nuevos matches 🔥".

### Estado
- ✅ **Notificaciones dentro de la app** (campana + realtime) y **del navegador** cuando la pestaña no está visible.
- ✅ Cliente listo para **push real**: registro de suscripción (`push_subscriptions`) y service worker con handler `push`.
- ⚙️ **Envío real de push** (web-push + VAPID) y **emails** (Resend): Edge Functions incluidas en `supabase/functions/`, pendientes de desplegar con sus secretos.
- ⚙️ **Cron 13:00 y 21:00**: se programa con `pg_cron` o un scheduled trigger llamando a la función de recordatorios (SQL de ejemplo incluido).

---

## 4. Verificación y seguridad (confianza)

- **Verificar email**: nativo de Supabase Auth (confirmación por correo). Página de aviso incluida.
- **Recuperar contraseña**: flujo completo (solicitar enlace + fijar nueva contraseña).
- **Verificar teléfono por SMS**: código de un solo uso; requiere proveedor SMS (Twilio) vía Edge Function.
- **Código de verificación** (según especificación): 6 caracteres = **5 números + 1 letra** en orden aleatorio, **caduca a los 15 minutos**. Excluye letras confusas (O, Ñ, Ç) y el número 0. Implementado en `src/lib/verificationCode.ts` y como función SQL `gen_code()`.
- **Insignia de perfil verificado**: aparece en la tarjeta cuando el usuario ha verificado teléfono o email.
- **Reportar desde la tarjeta**: además del bloqueo en el chat, se puede denunciar un perfil directamente desde RoomMatch/Feed. Alimenta el panel admin.
- **Moderación automática de imágenes**: Edge Function que revisa cada foto subida (servicio de moderación) y marca/oculta las inapropiadas. Pendiente de conectar proveedor.
- **Anti-bots**: captcha en el registro (hCaptcha/Turnstile, soportado por Supabase Auth) + límites por IP. Documentado; el captcha se activa con la clave del proveedor.

---

## 5. Chat y matching

- ✅ **Imágenes en el chat** (subida comprimida + visualización).
- ✅ **Favoritos**: guardar perfiles para después.
- ✅ **Ver quién te ha dado like** (identidad para Plus/Pro; nº para Free).
- ✅ **Búsquedas guardadas** (se almacenan; las **alertas** por email/push usan el mismo cron que los recordatorios).
- ⚙️ **Chat grupal para la modalidad "Busco grupo"**: cambio de modelo mayor (conversaciones multi-persona). Planificado como siguiente iteración para no romper el 1-a-1 actual.

---

## 6. Rendimiento / storage

- ✅ **Compresión de imágenes en el cliente** antes de subir (redimensiona a ~1280px y comprime), clave para no agotar el Storage del plan gratis.
- ✅ **SEO/meta**: title, description, Open Graph y theme-color en la landing.

---

## 7. Qué necesita despliegue con claves (no funciona en local sin esto)

| Función | Servicio | Dónde |
|---|---|---|
| Cobro de suscripciones | Stripe (Checkout + webhook) | `supabase/functions/stripe-*` |
| Envío de push | web-push + VAPID | `supabase/functions/send-push` |
| Emails transaccionales | Resend / Postmark | `supabase/functions/send-email` |
| Verificación SMS | Twilio | `supabase/functions/send-sms` |
| Recordatorios 13:00 / 21:00 | pg_cron + función | `supabase/functions/daily-reminders` |
| Moderación de imágenes | proveedor de moderación | `supabase/functions/moderate-image` |
| Anti-bots | hCaptcha / Turnstile | config de Supabase Auth |

Cada función incluye comentarios de cómo configurarla. El resto (límites, planes, verificación de código, favoritos, compresión, etc.) ya funciona en cuanto ejecutes `schema_v6.sql`.
