# Despliegue

La guía completa y actualizada está en **[ARRANQUE.md](ARRANQUE.md)**: GitHub, Supabase, Vercel, dominio, correo, push, videollamada, HawkScan, tiendas de apps y anuncios, con lista de comprobación final.

Resumen rápido para quien ya lo conoce:

```bash
npm ci
```

```bash
npm run db:migrate
```

```bash
ADMIN_EMAIL=tu-email@dominio ADMIN_PASSWORD='contraseña-temporal' npm run db:seed-admin
```

Después, importar el repositorio en Vercel con las variables de `docs/ARRANQUE.md §2` y comprobar `https://tu-dominio/api/health`.
