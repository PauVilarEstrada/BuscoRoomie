# Infraestructura y costes — BuscoRoomie

## Fase actual: Supabase Free Tier (0 €/mes)

Límites aproximados del plan Free (verifica en [supabase.com/pricing](https://supabase.com/pricing), cambian de vez en cuando):

| Recurso | Free | Suficiente para |
|---|---|---|
| Base de datos PostgreSQL | ~500 MB | Decenas de miles de perfiles y mensajes |
| Storage (fotos) | ~1 GB | ~2.000–5.000 fotos comprimidas (comprime en cliente antes de subir) |
| Transferencia | ~5 GB/mes | Primeros cientos de usuarios activos |
| Auth | ~50.000 MAU | De sobra |
| Realtime | Conexiones concurrentes limitadas | Chat de una comunidad pequeña |
| ⚠️ Pausa | El proyecto se pausa tras ~1 semana sin actividad | Basta con entrar al dashboard o tener tráfico |

**Frontend:** Vercel / Netlify / Cloudflare Pages, plan gratuito. Coste total: **0 €/mes** + dominio (~10 €/año).

## Primer escalón de pago

Cuando el Free Tier se quede corto (fotos y transferencia serán lo primero):

- **Supabase Pro: ~25 $/mes** — 8 GB DB, 100 GB storage, 250 GB transferencia, sin pausas, backups diarios. Es el paso natural y aguanta hasta decenas de miles de usuarios. No migres a AWS/Azure antes de agotar esto.

## Migración futura a AWS (solo con ingresos reales)

Arquitectura equivalente y estimación mensual (eu-west/eu-south, precios orientativos):

| Componente | Servicio | Estimación |
|---|---|---|
| API/backend (reemplaza PostgREST + Auth) | ECS Fargate o EC2 t3.small + Node/Supabase self-hosted | 15–30 $ |
| PostgreSQL | RDS db.t4g.micro → small | 13–30 $ |
| Fotos | S3 + CloudFront | 1–10 $ |
| Balanceador | ALB | ~16 $ |
| **Total** | | **~50–90 $/mes** |

Alternativa Azure: App Service B1 (~13 $) + Azure Database for PostgreSQL Flexible B1ms (~15 $) + Blob Storage + CDN → rango similar.

**Notas de migración:**

1. Supabase es Postgres estándar: se migra con `pg_dump`/`pg_restore` a RDS sin cambiar el esquema (RLS incluido).
2. Lo que sí habría que reemplazar: Auth (→ Cognito o Supabase self-hosted), Realtime (→ WebSockets propios o self-hosted) y Storage (→ S3, cambiando las URLs).
3. Opción intermedia barata: **Supabase self-hosted en un VPS** (Hetzner ~5–10 €/mes) — mismo código, sin reescribir nada.

**Conclusión:** 0 € hasta tener tracción → 25 $/mes con Supabase Pro → AWS/Azure solo si el proyecto genera ingresos que lo justifiquen.
