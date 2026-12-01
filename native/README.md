# Convivo nativo (tiendas y escritorio)

La app nativa es un contenedor de la web de producción: abre `APP_ORIGIN` y
usa la misma API, cookies y actualizaciones. No hay código duplicado ni
segundo backend. Si no hay red al abrir, muestra `www/index.html`.

| Plataforma | Herramienta | Dónde se compila |
|---|---|---|
| Android (Google Play) | Capacitor 8 | Android Studio (cualquier SO) |
| iOS / iPadOS (App Store) | Capacitor 8 | Xcode (solo macOS) |
| Windows, macOS, Linux | Tauri 2 | GitHub Actions → workflow «App de escritorio» |

## Android

```bash
cd native && npm ci
APP_ORIGIN=https://tu-dominio npx cap sync android
npx cap open android
```

En Android Studio: *Build → Generate Signed Bundle (AAB)* y súbelo a Google Play Console.

## iOS

```bash
cd native && npm ci
APP_ORIGIN=https://tu-dominio npx cap sync ios
npx cap open ios
```

En Xcode: equipo de firma, *Product → Archive* y *Distribute App*. Iconos de iOS:
`npx @capacitor/assets generate --iconBackgroundColor '#5b4bdb'` con un `assets/icon.png` de 1024 px.

Añade tu dominio en `ios/App/App/Info.plist` → `WKAppBoundDomains` (requisito de
`limitsNavigationsToAppBoundDomains`).

## Escritorio

GitHub → *Actions → App de escritorio (Tauri) → Run workflow*. Requiere la
variable de repositorio `APP_ORIGIN`. Descarga los instaladores de los artefactos.
En local: `npm run desktop:dev` (carga `http://localhost:5173`).

## Limitaciones conocidas

- **Notificaciones push en la app de tienda**: el WebView de Android e iOS no
  soporta Web Push. Para push nativo haría falta `@capacitor/push-notifications`
  con Firebase (Android) y APNs (iOS): un servicio externo que de momento no usamos.
  La PWA instalada desde el navegador sí recibe push.
- **Revisión de Apple (4.2)**: Apple puede rechazar apps que solo envuelven una web.
  Para minimizarlo, añadir al menos push nativo, compartir nativo y cámara.
- Firmar instaladores de escritorio (Windows/macOS) requiere certificados de pago;
  sin firma funcionan, pero el sistema muestra un aviso al instalar.
