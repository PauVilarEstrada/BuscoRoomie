# Panel de administración — BuscoRoomie

## 1. Crear la cuenta de administrador (una sola vez)

> ⚠️ **Seguridad:** la contraseña **no** se guarda en el código ni en los SQL de este repositorio. Se crea en Supabase Auth, que la almacena cifrada (hash). Nunca la escribas en un archivo del proyecto ni la subas a GitHub.

1. Supabase → **Authentication → Users → Add user**.
2. Email: `pvilardev@gmail.com` · Contraseña: la que acordamos (`WaterPoloCNB11`).
   Marca **Auto Confirm User** para que quede verificada.
3. Entra una vez en la app con esa cuenta y completa el onboarding (para que exista su fila en `profiles`). Puedes poner `Pauvilar_` como nombre.
4. Ejecuta `supabase/schema_v14.sql`. Su `UPDATE` final marca a ese email como **admin raíz**.

Si prefieres otro email, cámbialo en esa línea del SQL antes de ejecutarlo.

**Recomendación:** cambia la contraseña tras el primer acceso (Supabase → Users → Reset password) y activa 2FA en tu cuenta de Supabase. Quien tenga esa contraseña ve datos personales de todos los usuarios.

## 2. Cómo se entra

Al iniciar sesión con esa cuenta, aparece una **pestaña extra "Admin"** en la navegación (abajo en móvil, en la barra lateral en escritorio). Los usuarios normales no la ven, y la ruta `/admin` está protegida: si alguien la escribe a mano sin ser admin, se le redirige a la app.

## 3. Qué puedes hacer desde el panel

**Resumen** — usuarios totales, activos 24 h / 7 días, de pago, anuncios, visitas a anuncios, matches, mensajes de hoy, grupos, reseñas, denuncias abiertas y baneados. Gráfica de líneas con 30 días de actividad (altas, matches, mensajes, likes) y tres gráficas de distribución (planes, verificación, modalidades).

**Usuarios** — reparto por modalidad, ranking de usuarios más denunciados con su detalle, y lista de **identidades bloqueadas permanentemente** con botón para desbloquear.

**Verificaciones** — solicitudes de DNI pendientes, con **visor del documento dentro de la app** (enlace firmado temporal de 5 minutos) y botones de aprobar/rechazar. Aprobar otorga la insignia verde de identidad verificada.

**Denuncias (ticketing)** — cada denuncia es un ticket con estado (abierta, en revisión, resuelta, descartada) y notas internas. Al abrir un ticket ves nombre, apellidos, email, teléfono y si tiene DNI subido (con acceso al documento), además del total de denuncias acumuladas. Desde ahí puedes **bloquear la identidad permanentemente**.

**Ingresos** — usuarios de pago, MRR y ARR estimados, tasa de conversión y desglose por tipo de suscripción. Es una estimación a partir de los planes activos; los cobros reales aparecerán en Stripe cuando lo conectes.

**Actividad** — swipes de hoy, likes por origen (Match vs Feed), sesiones de 7 días y tabla de eventos/clicks registrados.

**Conexiones** — desde qué ciudades se conecta la gente (gráfica + tabla con sesiones y usuarios únicos).

**Soporte** — tickets escalados desde el chatbot (con estado, notas internas y respuesta directa por correo) y, debajo, las **preguntas que el chatbot no supo responder** agrupadas por frecuencia. Esa segunda tabla es la más útil del panel a medio plazo: te dice exactamente qué añadir a `public/faq/qa.*.txt` para que el bot conteste solo cada vez más y tú recibas menos correos. Ver `AI_SETUP.md`.

**Administradores** — lista de quién tiene acceso al panel. **Solo el admin raíz** puede dar o quitar acceso a otros usuarios (por email). Nadie puede retirarle el acceso al admin raíz.

## 4. Bloqueo permanente de identidad

Al bloquear a alguien se guarda su **email, teléfono, ruta del DNI y nombre completo** en `banned_identities`. Un trigger impide que esa persona vuelva a registrarse o use la app con el mismo email o teléfono. El bloqueo dura **hasta que tú lo levantes** desde Usuarios → Identidades bloqueadas.

## 5. Analítica propia

No usamos terceros: la app registra una **conexión por sesión** (con la ciudad declarada del perfil y, si el usuario ya había concedido permiso de ubicación, coordenadas aproximadas) y **eventos/clicks** mediante `trackEvent()`. Ambas tablas solo son legibles por administradores.

## 6. Privacidad y responsabilidad

El panel muestra datos personales (email, teléfono, documentos de identidad). Úsalo solo para moderación. Según el RGPD debes: limitar el acceso al mínimo de personas necesarias, no descargar documentos fuera del sistema, y borrarlos cuando ya no sean necesarios. Cada acceso a un documento genera un enlace temporal que caduca en 5 minutos.
