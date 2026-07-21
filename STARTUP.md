# BuscoRoomie — Guía de arranque y pruebas (de cero a funcionando)

Todo lo necesario para levantar el proyecto, montar la base de datos y probarlo. Sigue los pasos en orden.

---

## 1. Requisitos

- **Node.js 18+** y npm.
- Una cuenta gratis en **[supabase.com](https://supabase.com)**.
- (Opcional, para pruebas de pagos/push/SMS) la **CLI de Supabase**: `npm i -g supabase`.

## 2. Instalar y arrancar el frontend

```bash
npm install
npm run dev          # abre http://localhost:5173
```

Sin `.env` la app arranca en **modo demo** (solo landing y navegación; login/registro no funcionan). Para probar de verdad, sigue con Supabase.

## 3. Crear el proyecto en Supabase

1. Entra en supabase.com → **New project** (plan Free). Guarda la contraseña de la base de datos.
2. Espera 1-2 minutos a que se aprovisione.

## 4. Ejecutar los scripts SQL (¡en orden!)

En el dashboard de Supabase → **SQL Editor → New query**, pega y ejecuta **uno por uno y en este orden** los archivos de la carpeta `supabase/`:

1. `schema.sql` — tablas base, RLS, Storage, triggers (match automático, límite de nombre).
2. `schema_v2.sql` — notificaciones, bloqueos, chats directos.
3. `schema_v3.sql` — avatares, no leídos, actividad, límites, baneos, borrado de cuenta.
4. `schema_v4.sql` — admin, premium, RPCs de moderación.
5. `schema_v5.sql` — Super Like (1/día, reset 11:00).
6. `schema_v6.sql` — planes free/plus/pro, límites diarios, favoritos, códigos, chat imágenes, quién te ha dado like, reportes, push.
7. `schema_v7.sql` — chat grupal + invitaciones, No molestar, actividad.
8. `schema_v8.sql` — reseñas, alertas de búsqueda, roles de grupo + no leídos, referidos, modo pareja, perfil público, teléfono único.
9. `schema_v9.sql` — fichas de piso ricas, passport, boost, top picks, prompts, stats, reglas de grupo, solicitudes, premium temporal.
10. `schema_v10.sql` — pareja como unidad, disponibilidad, grupos abiertos, universidades.
11. `schema_v11.sql` — verificación por niveles, tiempo de respuesta, deal-breakers, filtros, visitas, quiz, erasmus, precio de zona.
12. `schema_v12.sql` — insignias, hash antifraude de fotos, verificación de identidad (admin), gustos musicales.
13. `schema_v13.sql` — Boost solo de pago, reseñas con match/chat, aviso de solicitud, gráficas de admin.
14. `schema_v14.sql` — panel de administración completo (crea antes la cuenta admin, ver `ADMIN.md`).
15. `schema_v15.sql` — asistente de perfil con IA (límites diarios) y chatbot de soporte (tickets + preguntas sin respuesta). Ver `AI_SETUP.md`.
16. `schema_v16.sql` — varias habitaciones por piso (precio y estado), disponibilidad del anuncio y "ya encontré roomie".
17. `schema_v17.sql` — inicios de chat con ventana rodante de 24 h.
18. `schema_v18.sql` — "quién ha visitado tu perfil" (exclusivo Pro).
19. `schema_v19.sql` — añade el plan **Lite** al enum (ejecútalo ANTES del v20).
20. `schema_v20.sql` — límites e ingresos del plan Lite.
21. `schema_v21.sql` — notas de voz (audios) en el chat.
22. `schema_v22.sql` — panel admin: buscador de usuarios, cambio de plan y estadísticas por usuario.

> Si algún script diera un error de "already exists", puedes ignorarlo: están escritos para ser reejecutables en su mayoría.

## 5. Conectar el frontend con Supabase

1. En Supabase → **Project Settings → API**: copia `Project URL` y `anon public key`.
2. En la raíz del proyecto: `cp .env.example .env` y rellena:
   ```
   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-anon-key
   ```
3. Reinicia `npm run dev`.

### Login con Google (opcional)
Supabase → **Authentication → Providers → Google**: sigue las instrucciones (crear OAuth client en Google Cloud y pegar Client ID/Secret). Con email/contraseña funciona sin esto.

> Consejo para pruebas rápidas: en **Authentication → Providers → Email**, desactiva "Confirm email" para no tener que confirmar el correo en cada registro de prueba.

## 6. Probar el flujo (con 3 cuentas)

Usa 3 ventanas de incógnito para tener 3 usuarios a la vez:

- **Ana** → "Ofrezco habitación" (rellena la ficha completa: precio, m², planta, fotos del piso).
- **Bruno** → "Busco habitación" (misma zona y presupuesto que encaje con Ana).
- **Carla** → "Busco grupo para alquilar".

Recorrido recomendado:

1. **Onboarding**: los 4 pasos, prompts, fotos. Fíjate en la barra de "perfil completo %".
2. **RoomMatch**: swipe/arrastre, LIKE/NOPE/Super Like, deshacer, atajos de teclado (← → ↑ ↓). Contador de likes, Passport, Boost.
3. **Match**: haz like mutuo entre Ana y Bruno → celebración → chat.
4. **Chat**: mensajes en tiempo real (míralo en las 2 ventanas), "escribiendo…", doble check azul al leer, enviar imagen.
5. **Feed (Explorar)**: filtros, guardar búsqueda, like, mensaje directo, favoritos, "Solicitar habitación" (Ana), reportar.
6. **Mapa**: ciudades grandes, "mi ubicación", dibujar zona (polígono), filtros.
7. **Grupos** (Carla): crear grupo → invitar por enlace → abrir el enlace con Bruno → chat grupal, reglas de la casa, housewarming, expulsar/renombrar (owner).
8. **Configuración**: editar preferencias, fotos, verificar teléfono, No molestar, preferencias de aviso, referidos, modo pareja, compartir perfil, calculadora de gastos, estadísticas (Ana), solicitudes (Ana), Top Picks, comparar favoritos.
9. **Reseñas**: abre el perfil público de alguien en `/u/ID` y deja una reseña (1-5★, 150 caracteres).

### Hacerte administrador
En el SQL Editor (el UUID está en **Authentication → Users**):
```sql
update profiles set is_admin = true where id = 'TU-UUID';
```
Entra en `/admin`: métricas, denuncias y baneos.

### Simular premium sin pagar
```sql
update profiles set plan='plus', is_premium=true where id='TU-UUID';
```
Verás 20 likes/día, sin anuncios, "ver quién te ha dado like" con identidad, Passport mensual, etc.

## 7. Comprobar el build de producción

```bash
npm run build        # tsc + vite; debe terminar en "✓ built"
npm run preview      # sirve /dist (incluye la PWA)
```

## 8. Lo que necesita despliegue con claves (no va en local)

Estas funciones están preparadas pero requieren secretos y desplegar Edge Functions (ver `supabase/functions/README.md` y `STRIPE_SETUP.md`):

- **Cobro con tarjeta** (Stripe) → `STRIPE_SETUP.md` (incluye tarjetas de prueba).
- **Push real, emails, SMS, recordatorios 13:00/21:00, resumen semanal** → `supabase/functions/`.
- **Moderación de imágenes** y **captcha anti-bots**.

## 9. Desplegar en producción

1. Sube el repo a GitHub.
2. Conéctalo a **Vercel** o **Netlify** (framework "Vite"), añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Añade tu dominio en Supabase → **Authentication → URL Configuration** (para que el login funcione en producción).

## Problemas típicos

- **No salen perfiles en RoomMatch**: revisa que las cuentas tengan zonas/precios compatibles y que ejecutaste TODOS los SQL.
- **El chat no actualiza en vivo**: comprueba que Realtime está activo (lo activan los `alter publication ... add table` de las migraciones).
- **"límite diario…"**: es el comportamiento correcto de los planes; se reinicia a las 11:00 (hora de España).
- **`tsc: not found` al hacer build**: te falta `npm install`.

---

Referencias: `README.md` (visión general), `PLANNING.md` (planes y features), `INFRA_COSTS.md` (costes), `STRIPE_SETUP.md` (cobro), `AI_SETUP.md` (asistente y chatbot), `AI_IDEAS.md` (hoja de ruta de IA), `FUTURE.md` (pendientes), `MARKET_STUDY.md` (competencia).

### Probar el chatbot de soporte
Funciona sin configurar nada: abre la burbuja de abajo a la derecha y pregunta "¿es gratis?", "¿cómo borro mi cuenta?" o algo fuera de tema para ver el mensaje de derivación al correo. Las respuestas salen de `public/faq/qa.es.txt` y `qa.en.txt`.

### Probar el asistente de perfil
Necesita plan de pago. Simula uno con `update profiles set plan='plus' where id='TU-UUID';` y entra en Configuración → Bio → "Escribir mi bio con IA". Sin clave de proveedor usará el generador local de plantillas; con clave, el modelo. Ver `AI_SETUP.md`.
