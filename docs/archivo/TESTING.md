# Cómo probar BuscoRoomie

Guía práctica para verificar que todo funciona, de lo más básico a lo que necesita servicios externos.

## 0. Arranque

```bash
npm install
npm run dev        # http://localhost:5173
```

Sin `.env` la app arranca en modo demo (solo landing y navegación). Para probar de verdad necesitas Supabase.

## 1. Montar Supabase (una vez)

1. Crea proyecto en [supabase.com](https://supabase.com) (plan Free).
2. **SQL Editor** → ejecuta EN ORDEN: `schema.sql`, `schema_v2.sql`, `schema_v3.sql`, `schema_v4.sql`, `schema_v5.sql`, `schema_v6.sql`, `schema_v7.sql`.
3. **Project Settings → API** → copia URL y anon key a `.env` (usa `.env.example` de plantilla).
4. Reinicia `npm run dev`.

Para probar el login con Google, configura el proveedor (ver README). Con email/contraseña funciona sin nada extra, aunque Supabase puede pedir confirmación por correo (desactívala en Authentication → Providers → Email si quieres ir más rápido en pruebas).

## 2. Crear usuarios de prueba

Crea **3 cuentas** (usa 3 navegadores o ventanas de incógnito para tenerlas a la vez):

- **Ana** — "Ofrezco habitación" (rellena piso, precio, sube 1 foto persona + 3 del piso).
- **Bruno** — "Busco habitación" (presupuesto y zona que encajen con el piso de Ana).
- **Carla** — "Busco grupo para alquilar".

Consejo: pon a Ana y Bruno la **misma zona** y un precio dentro del presupuesto de Bruno, para que se vean en RoomMatch.

## 3. Flujo principal (gratis)

| Qué probar | Cómo | Resultado esperado |
|---|---|---|
| Onboarding | Registro → 4 pasos → fotos | Entras en la app; sin rol te manda al onboarding |
| Galería | En RoomMatch, toca los lados de la foto | Pasan las fotos con barras de progreso |
| Compatibilidad | Mira la tarjeta | Anillo con % y chips ("Misma zona", "No fuma"…) |
| Swipe | Arrastra o usa ← → ↑ (super) ↓ (deshacer) | La carta vuela; like mutuo = "¡Es un match!" |
| Límite de likes | Da 10 likes con la cuenta Free | Al 11º aparece el paywall de planes |
| Super Like | Úsalo 1 vez | Botón se apaga; 2º intento → aviso "vuelve a las 11:00" |
| Chat | Desde un match, escribe | Mensajes en tiempo real (míralo en las 2 ventanas) |
| Imagen en chat | Botón de imagen | Se sube comprimida y se ve |
| Bloqueo/Reporte | En chat (bloquear) y en tarjeta del Feed (reportar) | Desaparece / se registra la denuncia |
| Favoritos | Marcador en las tarjetas del Feed | Aparecen en Configuración → Favoritos |
| Mapa | Tab Mapa | Pines con precio; busca una ciudad y filtra |
| Notificaciones | Campana arriba a la derecha | Llegan like/match/mensaje en vivo |
| Presencia | Abre un chat | "Activo ahora" bajo el nombre |
| No molestar | Configuración → No molestar | Se silencian los avisos del sistema |

## 4. Chat grupal + invitación por enlace

1. Con **Carla**: Mensajes → pestaña **Grupos** → **Crear grupo** (p. ej. "Piso Valencia").
2. Dentro del grupo, toca el icono de **invitar** (👤+) → **Copiar** el enlace.
3. Pega el enlace en otra ventana con **Bruno** (o pégalo sin sesión: te pedirá registrarte y luego te une automáticamente).
4. Ambos deberíais ver los mensajes del grupo en tiempo real, con el nombre de cada emisor.

## 5. Panel de administración

1. En el SQL Editor: `update profiles set is_admin = true where id = 'TU-UUID';` (el UUID está en Authentication → Users).
2. Entra en `/admin`: métricas, denuncias y baneos.
3. Para simular premium sin pagar: `update profiles set plan='plus', is_premium=true where id='...';` → verás 20 likes, sin anuncios, "ver quién te ha dado like" con identidad.

## 6. Verificación de código (SMS/email)

- El generador está en `src/lib/verificationCode.ts` y en SQL `gen_code()`. Formato: **5 números + 1 letra**, orden aleatorio, sin 0/O/Ñ/Ç, caduca a los **15 min**.
- Pruébalo en la consola del navegador: `import('/src/lib/verificationCode.ts').then(m => console.log(m.generateCode()))`.
- El envío real por SMS necesita Twilio (Edge Function `send-sms`, ver `supabase/functions/README.md`).

## 7. Lo que necesita despliegue (no va en local)

Estas cosas requieren claves y desplegar Edge Functions; en local se comportan como "preparadas pero inactivas":

- **Cobro con tarjeta** → `STRIPE_SETUP.md` (incluye tarjetas de prueba `4242 4242 4242 4242`).
- **Push real / emails / SMS / recordatorios 13:00 y 21:00** → `supabase/functions/README.md`.
- **Moderación de imágenes y captcha anti-bots** → mismo README.

## 8. Comprobar el build de producción

```bash
npm run build       # tsc + vite; debe terminar en "✓ built"
npm run preview     # sirve /dist para probar la versión final (incluida la PWA)
```

## Problemas típicos

- **No aparecen perfiles en RoomMatch**: revisa que las cuentas tengan zonas/precios compatibles y que hayas ejecutado todos los SQL.
- **El chat no actualiza en vivo**: comprueba que Realtime está activo (los `alter publication ... add table` de las migraciones lo hacen).
- **"limite diario…"**: es el comportamiento correcto de los límites por plan; se reinician a las 11:00 (hora de España).
