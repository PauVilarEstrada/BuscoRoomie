# Seguridad

Resumen de los controles aplicados y de dónde están en el código.

## Identidad y sesiones (`server/routes/auth.ts`, `server/security/`)

| Control | Detalle |
|---|---|
| Contraseñas | scrypt (N=2¹⁶, r=8, p=1, sal de 16 bytes), comparación en tiempo constante, rehash automático si cambian los parámetros. Política NIST: ≥10 caracteres, lista de contraseñas comunes, sin incluir el email. |
| Sesiones | Token aleatorio de 256 bits en cookie `__Host-` httpOnly, Secure, SameSite=Lax. En BD solo se guarda SHA-256 del token. Caducidad deslizante de 30 días. Lista de sesiones abiertas y cierre remoto desde Ajustes. |
| Verificación en dos pasos | TOTP (RFC 6238) con 8 códigos de recuperación de un solo uso (hasheados). Desactivarla exige contraseña + código. |
| Fuerza bruta | Límite por IP y por email; bloqueo de 15 min tras 8 fallos; tiempo constante si el email no existe. |
| Bots | Captcha propio de prueba de trabajo (hashcash firmado con HMAC) en registro y recuperación. Sin terceros ni cookies. |
| Recuperación | Tokens de un solo uso, hasheados, 30 min; al restablecer se cierran todas las sesiones. Respuesta idéntica exista o no el email. |
| Contraseña temporal | `must_change_password`: hasta cambiarla, la API solo permite `/api/auth/*`. |
| Auditoría | `app.audit_log`: registros, logins (fallidos y bloqueos), cambios de contraseña, MFA, sesiones revocadas y acciones de admin. Consultable en `/api/admin/audit`. |

## Autorización y datos (`server/db.ts`, `db/migrations/`)

- La API ejecuta cada consulta de usuario dentro de una transacción con `SET ROLE app_user` y `app.user_id` = usuario de la sesión. **El RLS de Postgres se aplica siempre**: un fallo en la API no permite leer datos ajenos.
- `anon` y `authenticated` (roles de Supabase) no tienen ningún permiso sobre las tablas: la Data API de Supabase no sirve de puerta trasera.
- **Corregida una escalada de privilegios** del esquema anterior: cualquier usuario podía ponerse `is_admin = true` o plan Pro editando su fila de `profiles`. Ahora un trigger protege las columnas sensibles y la API solo acepta una lista blanca de campos editables.
- **Corregida una fuga de datos**: los perfiles ajenos se servían con todas las columnas (teléfono, ruta del documento de identidad, preferencias internas). Ahora `profile_card()` elimina los campos privados.
- `/api/rpc/:fn` solo admite funciones de una lista blanca, valida nombres de argumentos contra el catálogo de Postgres y parametriza todos los valores. Las funciones de admin exigen `is_admin` además de su propio `assert_admin`.

## Ficheros (`server/storage.ts`)

- El navegador nunca sube a Storage directamente ni conoce la clave de servicio.
- Tipo real detectado por firma binaria (no por extensión ni `Content-Type`); límites de tamaño por tipo; nombres aleatorios.
- Imágenes y audios de chat y documentos de identidad en **buckets privados**: solo participantes (o admins) obtienen una URL firmada de corta duración tras comprobar permisos.

## Web (`vercel.json`, `server/app.ts`)

- CSP estricta (`script-src 'self'`, sin scripts en línea, `frame-ancestors 'none'`, `object-src 'none'`), HSTS con preload, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP.
- CSRF: toda petición que modifica datos debe llevar `Origin` igual al de la app, además de SameSite=Lax.
- Sin `dangerouslySetInnerHTML` con contenido variable; el QR de MFA se genera como imagen en el navegador.
- El service worker no cachea nunca `/api/*` (antes cacheaba respuestas privadas).
- Geocodificación a través de la API (con caché): el navegador del usuario no contacta con terceros.

## Verificación continua

- `tests/api.test.ts`: autenticación, CSRF, escalada de privilegios, privacidad de perfiles, acceso a conversaciones ajenas, ficheros falsificados, borrado RGPD.
- `tests/rpc.test.ts`: barrido de todas las funciones SQL expuestas (ninguna puede devolver 500).
- CI con `npm audit --omit=dev --audit-level=high`.

## Pendiente (ver `docs/INFORME.md`)

Passkeys (WebAuthn), aviso de inicio de sesión desde dispositivo nuevo por correo, rotación periódica de `APP_SECRET`, pruebas de penetración externas y escaneo DAST en CI (HawkScan necesita `HAWK_API_KEY`).

## Rotación de `APP_SECRET`

`APP_SECRET` firma los enlaces temporales de ficheros privados, los retos anti-bots y la huella de dispositivo. Las sesiones no dependen de él (se guardan como hash del token), así que rotarlo **no cierra sesiones**.

1. Genera un secreto nuevo: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
2. En Vercel, copia el valor actual de `APP_SECRET` a `APP_SECRET_PREVIOUS` y pon el nuevo en `APP_SECRET`. Vuelve a desplegar.
3. Durante la transición se firman las cosas con el nuevo y se aceptan las firmadas con cualquiera de los dos. Los dispositivos conocidos se migran al nuevo hash en su siguiente inicio de sesión (sin avisos falsos de «dispositivo nuevo»).
4. Pasada una semana, borra `APP_SECRET_PREVIOUS` y vuelve a desplegar.

## Antifraude

- **Fotos copiadas:** cada foto subida recibe una huella perceptual (dHash de 64 bits, calculada en el servidor). Si coincide casi exactamente con una foto de otra cuenta, queda marcada en *Admin → Antifraude*.
- **Precio anómalo:** los anuncios por debajo del 60 % de la media de la zona (con muestra mínima) muestran un aviso a quien los ve y aparecen en *Admin → Antifraude*.
- **Cuentas sin email verificado:** máximo 30 mensajes al día hasta confirmar el email.
- **Detector de mensajes de estafa** en el chat (pago por adelantado, sacar la conversación fuera, enlaces).

## Informes de CSP

La política de seguridad de contenidos envía las violaciones a `/api/csp-report` (`report-uri` y `Reporting-Endpoints`). Se agrupan en *Admin → Errores* con el icono de escudo. Los informes causados por extensiones del navegador se descartan.

