# BuscoRoomie — Futuras implementaciones

Estado: app muy completa (auth, 3 modalidades, RoomMatch con algoritmo, Feed, Mapa, chat 1-a-1 y grupal, notificaciones, planes con límites, favoritos, verificación, No molestar, presencia). Faltan sobre todo cosas que necesitan despliegue con claves y algunas mejoras de producto.

Ordenado por prioridad práctica.

## 🚀 Para lanzar de verdad

- **Conectar Stripe y cobrar** siguiendo `STRIPE_SETUP.md` (productos, secretos, webhook, tarjetas de prueba → producción).
- **Desplegar las Edge Functions** de push, emails, SMS y recordatorios (13:00 y 21:00) — ver `supabase/functions/README.md`.
- **Activar captcha anti-bots** (hCaptcha/Turnstile) en el registro.
- **Conectar la moderación de imágenes** a un proveedor real (Sightengine, Rekognition…).
- **Probar el flujo completo con datos reales** (ver `TESTING.md`) y corregir lo que salga.
- **Desplegar** en Vercel/Netlify + dominio buscoroomie.com.

## 💳 Suscripciones (siguiente iteración)

- **Portal de cliente de Stripe** para cambiar/cancelar plan desde la app.
- **Gestión de renovaciones y bajadas de plan** (evento `customer.subscription.updated`).
- **Prueba gratis** de X días para Plus/Pro.
- **Recuperar carritos**: recordar a quien empezó a pagar y no terminó.

## 👥 Grupos (mejoras sobre lo ya hecho)

- **Roles en el grupo** (admin/expulsar miembros, renombrar, cerrar grupo).
- **Match entre grupos completos** en RoomMatch (no solo persona a persona).
- **Notificaciones de grupo** (nuevo miembro, nuevo mensaje) y no leídos por grupo.
- **Límite de tamaño** y aprobación del owner al unirse.

## 🔔 Notificaciones y retención

- **Alertas de búsquedas guardadas**: reusar el cron para avisar cuando aparece algo que encaja.
- **Resumen semanal por email** ("5 nuevos perfiles en tu zona").
- **Ajuste fino de No molestar**: franja horaria recurrente (p. ej. 23:00–8:00) además del silencio manual/snooze.
- **Preferencias por tipo**: elegir qué notificaciones recibir (likes sí, recordatorios no…).

## 🛡️ Confianza y seguridad

- **Verificación con selfie** además del teléfono, con insignia reforzada.
- **Reportar también desde RoomMatch** (ahora está en el Feed y el bloqueo en el chat).
- **Detección de duplicados/fraude** (mismo teléfono o foto en varias cuentas).
- **Auditoría de accesibilidad** (teclado, contraste, lectores de pantalla).

## 💬 Chat y matching

- **"Escribiendo…" y doble check de leído** visual.
- **Reacciones a mensajes** y responder citando.
- **Compartir un piso/perfil dentro del chat** (tarjeta enriquecida).
- **Afinar el algoritmo con datos reales**: aprender de qué matches acaban en conversación.
- **Deshacer ilimitado / Boost** como extras de pago.

## 🌍 Alcance

- **Traducir la landing y las páginas legales al inglés** (la app ya es bilingüe).
- **Detección de ciudad** para arrancar mapa y filtros en la zona del usuario.
- **App nativa** (Capacitor sobre la PWA) para estar en las stores.

## ⚙️ Técnico

- **Code-splitting** del bundle (~950 KB): separar Leaflet y vistas con imports dinámicos.
- **Tests**: unitarios del algoritmo de compatibilidad y del generador de códigos; E2E del flujo crítico con Playwright.
- **CI/CD** con build en cada push y **Sentry** para errores en producción.
- **Analítica de embudo** respetuosa con la privacidad (Plausible/PostHog): registro → perfil → primer match → conversación.
- **Optimizar Storage**: limpieza de fotos huérfanas y CDN.

## ✨ Ideas a largo plazo

- **Reseñas/referencias** entre ex-roomies.
- **Programa de invitaciones** con recompensas (crecimiento orgánico).
- **Visitas al piso**: proponer y confirmar desde el chat con calendario.
- **Onboarding que guarda el progreso** si se deja a medias.
- **Modo "pareja"**: dos personas que buscan habitación juntas como unidad.

---

### Orden sugerido para las próximas semanas
1. Stripe + Edge Functions (push/emails) + captcha → poder cobrar y retener.
2. Probar todo con usuarios reales y pulir bugs.
3. Portal de cliente de Stripe + alertas de búsquedas guardadas.
4. Mejoras de grupos (roles, match entre grupos).
5. Traducción de la landing + code-splitting + analítica.
