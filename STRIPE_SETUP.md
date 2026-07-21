# Cobrar de verdad con Stripe — guía paso a paso

La app ya está preparada para cobrar: la página de precios llama a `startCheckout()`, que invoca la Edge Function `stripe-checkout`, redirige a la pasarela de Stripe y, al pagar, el webhook activa el plan del usuario. Solo falta conectarlo con tu cuenta de Stripe. Esto se hace **una vez**.

## 0. Antes de empezar

Necesitas: cuenta en [stripe.com](https://stripe.com) (gratis) y la CLI de Supabase instalada (`npm i -g supabase`). Trabaja primero en **modo test** (datos y tarjetas de prueba) y pasa a producción cuando todo funcione.

## 1. Crea los productos y precios en Stripe

En el dashboard de Stripe → **Productos** → crea dos productos con dos precios recurrentes cada uno:

| Producto | Precio mensual | Precio anual |
|---|---|---|
| BuscoRoomie Plus | 2,99 € / mes | 29,99 € / año |
| BuscoRoomie Pro | 4,99 € / mes | 49,99 € / año |

Copia los 4 **Price IDs** (empiezan por `price_...`).

## 2. Guarda los secretos en Supabase

```bash
supabase secrets set \
  STRIPE_SECRET_KEY=sk_test_xxx \
  STRIPE_WEBHOOK_SECRET=whsec_xxx \
  STRIPE_PRICE_PLUS_MONTHLY=price_xxx \
  STRIPE_PRICE_PLUS_ANNUAL=price_xxx \
  STRIPE_PRICE_PRO_MONTHLY=price_xxx \
  STRIPE_PRICE_PRO_ANNUAL=price_xxx \
  SUPABASE_URL=https://TU-PROYECTO.supabase.co \
  SUPABASE_ANON_KEY=tu-anon-key \
  SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
```

(`STRIPE_WEBHOOK_SECRET` lo obtienes en el paso 4.)

## 3. Despliega las funciones

```bash
supabase functions deploy stripe-checkout
supabase functions deploy stripe-webhook --no-verify-jwt
```

El `--no-verify-jwt` del webhook es necesario porque quien llama es Stripe, no un usuario.

## 4. Registra el webhook en Stripe

En Stripe → **Desarrolladores → Webhooks → Add endpoint**:

- URL: `https://TU-PROYECTO.functions.supabase.co/stripe-webhook`
- Eventos: `checkout.session.completed` y `customer.subscription.deleted`

Copia el **Signing secret** (`whsec_...`) y guárdalo como `STRIPE_WEBHOOK_SECRET` (repite el paso 2 con ese valor).

## 5. Configura el frontend

No hace falta ninguna clave de Stripe en el frontend (todo pasa por la Edge Function). Solo asegúrate de que el `.env` tiene bien `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

## 6. Probar el cobro (modo test)

1. `npm run dev`, entra con un usuario y ve a `/pricing`.
2. Elige Plus o Pro → te lleva a Stripe Checkout.
3. Paga con una **tarjeta de prueba**: `4242 4242 4242 4242`, fecha futura, CVC cualquiera, código postal cualquiera.
4. Al volver, el webhook habrá puesto `profiles.plan = 'plus' | 'pro'`. Verás los nuevos límites y sin anuncios.

Otras tarjetas de prueba útiles: `4000 0025 0000 3155` (pide autenticación 3D Secure), `4000 0000 0000 9995` (pago rechazado).

## 7. Pasar a producción

1. Cambia las claves `sk_test_...`/`whsec_...` por las `sk_live_...`/`whsec_live_...`.
2. Recrea los productos/precios en modo live y actualiza los `price_...`.
3. Activa tu cuenta de Stripe (datos fiscales y bancarios) para recibir el dinero.
4. Repite el despliegue de funciones.

## Cómo se activa el plan (resumen del flujo)

```
Usuario elige plan en /pricing
   -> startCheckout(plan, period)  [src/services/billingService.ts]
   -> Edge Function stripe-checkout  (crea la sesión con el price correcto)
   -> Redirección a Stripe Checkout (tarjeta real/de prueba)
   -> Stripe cobra y llama a stripe-webhook
   -> El webhook hace UPDATE profiles.plan = 'plus'|'pro'
   -> La app lee get_usage() y aplica los nuevos límites y sin anuncios
```

## Notas

- **Cancelaciones y renovaciones**: el webhook ya contempla `customer.subscription.deleted` para bajar a `free`. Para gestión avanzada (cambiar de plan, portal de cliente) añade el evento `customer.subscription.updated` y el Stripe Customer Portal.
- **Impuestos**: activa Stripe Tax si quieres que calcule el IVA automáticamente.
- **Mientras no despliegues Stripe**, puedes activar planes a mano desde el panel admin con `admin_set_premium`, o con SQL: `update profiles set plan='plus', is_premium=true where id='...';`
