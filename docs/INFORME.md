# Informe del proyecto · Convivo (antes BuscoRoomie)

**Fecha:** 1 de diciembre de 2026  
**Rama:** `pauvilar2/lucid-pasteur-byt4j8`  
**Autor:** Pau Vilar — Auxiliar Técnico Informático · Responsable de IA, Brontobyte Cloud

---

## 1. Resumen ejecutivo

El proyecto ha pasado de ser una app React que hablaba directamente con Supabase (Auth, base de datos, Storage, Realtime y Edge Functions con proveedores externos) a una plataforma con **backend propio**, **autenticación propia**, **seguridad reforzada**, **interfaz rediseñada** e **instalable como app** en móvil, tablet y ordenador.

Solo dependemos de tres plataformas: **Vercel** (web + API), **Supabase** (Postgres, ficheros y tiempo real) y **GitHub** (código y CI). Todo es **gratuito** para el usuario; los anuncios están preparados pero apagados.

| Indicador | Estado |
|---|---|
| Build de producción | Compila sin errores |
| Tipos (frontend, servidor, tests) | Sin errores |
| Tests de integración contra Postgres real | 101 / 101 |
| Vulnerabilidades altas en dependencias de producción | 0 |
| Violaciones de CSP en la build de producción | 0 (landing, acceso, RoomMatch, chat, bandeja, ajustes) |
| Fallos de seguridad graves corregidos | 4 (ver apartado 3) |

**Lo que falta para lanzar** es sobre todo configuración (crear el proyecto en Supabase/Vercel, dominio y correo) y una ronda de pruebas con usuarios reales. Detalle en el apartado 5.

---

## 2. Qué se ha hecho

### 2.1 Backend propio (`server/`, `api/`)

- API en **Hono** desplegada como **Vercel Functions** (Node.js). La misma app corre en local con `npm run dev:api`.
- **Postgres de Supabase usado solo como base de datos.** Cada consulta de usuario se ejecuta como rol `app_user` con su id fijado en la transacción: el RLS y toda la lógica SQL existente (límites diarios, matches, bloqueos, moderación) se siguen aplicando.
- **Esquema consolidado**: los 24 scripts sueltos (`schema.sql` … `schema_v23.sql`) se han convertido en migraciones numeradas (`db/migrations/0001…0004`) con un ejecutor propio (`npm run db:migrate`).
- Endpoints dedicados para perfil, fotos, candidatos, swipes, chat, grupos, notificaciones, favoritos, búsquedas, habitaciones, solicitudes, reseñas, denuncias, soporte, mapa, geocodificación y administración. Las funciones SQL restantes se llaman por `/api/rpc/:fn` con **lista blanca**.

### 2.2 Autenticación propia

| Función | Implementación |
|---|---|
| Registro e inicio de sesión | Email + contraseña (scrypt). Sin Google ni Supabase Auth. |
| Sesiones | Cookie httpOnly con token aleatorio; en BD solo su hash. Lista de dispositivos y cierre remoto. |
| Verificación en dos pasos | TOTP compatible con Google/Microsoft Authenticator y 1Password, con QR generado en el navegador y 8 códigos de recuperación. |
| Anti-bots | Captcha propio de prueba de trabajo, invisible para el usuario (~1 s). |
| Recuperación de contraseña | Enlace de un solo uso (30 min). Sin servidor de correo, el admin genera el enlace desde el panel. |
| Verificación de email | Enlace por correo (SMTP propio, opcional). |
| Contraseña temporal | Obligatorio cambiarla en el primer acceso (cuenta de admin inicial). |
| Bloqueo por fuerza bruta | Límites por IP y email; bloqueo de 15 min tras 8 fallos. |
| Auditoría | Registro de logins, fallos, cambios de contraseña, MFA, sesiones y acciones de admin. |

### 2.3 Interfaz

- **Sistema de diseño Convivo**: paleta índigo (confianza) + coral (acento), modo claro/oscuro con tokens semánticos, tipografía Inter alojada en la propia app, componentes base (botón, modal accesible, avatar, campos).
- **Navegación nueva**: barra lateral en tablet/escritorio, barra inferior en móvil, chat a pantalla completa en móvil.
- **Pantallas de acceso nuevas**: panel de marca en escritorio, medidor de robustez de contraseña, mostrar/ocultar contraseña, paso de MFA, mensajes de error accesibles.
- **Ajustes**: sección de seguridad (contraseña, MFA, sesiones abiertas, estado del email), tarjeta de instalación de la app, borrado de cuenta protegido con contraseña.
- **Landing**: cabecera y hero rediseñados; eliminadas las secciones de planes de pago e IA; FAQ actualizada en los 11 idiomas.
- **Panel de admin**: acciones de cuenta (enlace de recuperación, desbloqueo, cerrar todas las sesiones de un usuario).

### 2.4 Chat (rehecho)

| Antes | Ahora |
|---|---|
| Lista simple, 500 mensajes de golpe | Paginación infinita hacia arriba (40 en 40) |
| Sin respuestas ni reacciones | Responder citando, reacciones rápidas, saltar al mensaje citado |
| No se podía editar ni borrar | Editar (15 min) y borrar para todos |
| Visto básico | Enviado / leído con hora de lectura |
| Envío bloqueante | Envío optimista con estado y reintento |
| Imágenes y audios en bucket público | Bucket privado con URL firmada solo para participantes |
| Bandeja separada | Bandeja de dos paneles en escritorio, búsqueda y filtros (Todos, Matches, Directos, Grupos) |
| Separadores, avatares, vista previa | Separadores por día, agrupación de mensajes, cabecera con estado y "escribiendo…" |

Tiempo real: la base de datos emite **señales sin contenido** a un tema secreto por usuario (Supabase Realtime); la app pide los datos a la API. Si no hay WebSocket, sondeo cada 5 s.

### 2.5 App instalable (PWA)

- Manifest completo (iconos normales y *maskable*, capturas, accesos directos a RoomMatch, Mensajes y Mapa; orientación libre para iPad).
- Service worker nuevo: la app abre sin conexión, los recursos se cachean y **nunca** se cachean datos privados de `/api`.
- Botón **Instalar** (Chrome, Edge, Android) e instrucciones para iPhone/iPad (Safari → Añadir a pantalla de inicio) y Mac.

### 2.6 Calidad

- Tests de integración (`tests/`) contra Postgres real: autenticación, CSRF, escalada de privilegios, privacidad, chat, adjuntos, RGPD y barrido de las 82 funciones SQL expuestas.
- CI en GitHub Actions en cada push: tipos, migraciones, tests, build y auditoría de dependencias.
- zod actualizado a v4 (cerraba una vulnerabilidad alta).

---

## 3. Seguridad: fallos corregidos

| # | Problema en la versión anterior | Impacto | Solución |
|---|---|---|---|
| 1 | Cualquier usuario podía hacer `update profiles set is_admin = true, plan = 'pro'` desde el navegador | **Crítico**: cualquiera podía ser administrador | Trigger que protege las columnas sensibles + lista blanca de campos en la API |
| 2 | Los perfiles ajenos se servían con todas las columnas (teléfono, ruta del DNI, preferencias internas) | **Alto**: fuga de datos personales | Función `profile_card()` que elimina campos privados |
| 3 | Fotos y audios de chats en un bucket público | **Medio**: cualquiera con el enlace podía verlos | Bucket privado + URL firmada tras comprobar que eres participante |
| 4 | El service worker cacheaba todas las respuestas GET, incluidos datos privados | **Medio**: datos visibles tras cerrar sesión en dispositivos compartidos | `/api` excluido de la caché |

Además: CSP estricta, HSTS, protección CSRF por origen, validación del tipo real de los ficheros, geocodificación sin exponer la IP del usuario a terceros y revocación de permisos a los roles públicos de Supabase. Detalle en [`SEGURIDAD.md`](SEGURIDAD.md).

---

## 4. Decisiones tomadas

| Decisión | Motivo |
|---|---|
| "Opción B" interpretada como **backend y auth propios sobre Postgres de Supabase** | Pediste control total pero solo Vercel + Supabase + GitHub; Supabase queda como base de datos, ficheros y canal de tiempo real. |
| Se mantiene la lógica de negocio en SQL | Son ~120 funciones probadas; reescribirlas no aportaba y añadía riesgo. La API las protege con lista blanca y RLS. |
| Todo gratis | Los planes de pago siguen en el modelo de datos, pero todos los usuarios tienen todas las funciones. Se reactivan cambiando una función SQL (`effective_plan`). Los límites diarios (100 likes, 30 chats, 5 super likes) quedan como anti-spam. |
| Anuncios apagados | `AdSlot` no pinta nada hasta configurar AdSense; el banner de cookies solo aparece cuando haya anuncios. |
| Contraseña del admin fuera del repositorio | El repositorio es **público**. El admin se crea con `npm run db:seed-admin` pasando email y contraseña por variables de entorno. |

### Funciones retiradas por depender de servicios externos

| Función | Antes usaba | Estado | Cómo recuperarla sin terceros |
|---|---|---|---|
| Login con Google | Supabase Auth + Google | Retirada | Passkeys (WebAuthn), mejor experiencia y más segura |
| Verificación por SMS | Twilio | Retirada | Verificación por email + DNI (ya existe) |
| Asistente de bio con IA | Groq | Sustituido por generador local de plantillas | LLM propio en un servidor de Brontobyte Cloud, si se quiere |
| Traducción de mensajes | Google Translate (endpoint no oficial) | Retirada | Modelo de traducción propio o LibreTranslate autoalojado |
| Pagos | Stripe | Retirado (todo gratis) | Volver a Stripe cuando haya planes |
| Moderación automática de fotos | Proveedor externo | No conectada | Detección de duplicados por hash (ya existe) + moderación manual |
| Notificaciones push reales | Edge Function + VAPID | Pendiente | Web Push estándar desde la API (sin proveedor) |

---

## 5. Qué falta para lanzar

Ordenado por prioridad. Las guías paso a paso están en [`DESPLIEGUE.md`](DESPLIEGUE.md).

| # | Tarea | Tipo | Esfuerzo |
|---|---|---|---|
| 1 | Crear el proyecto de Supabase (región UE), desactivar Auth y Data API, aplicar migraciones | Configuración | 30 min |
| 2 | Crear el admin con `db:seed-admin` y cambiar la contraseña temporal al entrar; activar MFA | Configuración | 5 min |
| 3 | Importar el repo en Vercel, variables de entorno y región de funciones cercana a la BD | Configuración | 20 min |
| 4 | Decidir **nombre y dominio** definitivos (ver riesgo de marca) | Negocio | — |
| 5 | Configurar correo SMTP del dominio para verificación y recuperación | Configuración | 20 min |
| 6 | Proteger `main` en GitHub exigiendo que pase la CI; activar Dependabot y secret scanning | Configuración | 10 min |
| 7 | Prueba completa con 5–10 personas reales (registro, onboarding, match, chat, fotos, mapa, instalación en iPhone y Android) | Pruebas | 1–2 días |
| 8 | Revisar textos legales (privacidad, cookies, términos) con el nombre nuevo y el modelo gratuito | Legal | medio día |
| 9 | Notificaciones push reales (Web Push desde la API) | Desarrollo | 1 día |
| 10 | Traducir al resto de idiomas los textos nuevos (hoy caen a inglés) | Contenido | medio día |

---

## 6. Competencia

### 6.1 Panorama en España

| Plataforma | Enfoque | Modelo | Puntos fuertes | Puntos débiles |
|---|---|---|---|---|
| **Badi** | App de habitaciones con perfiles y propuestas compatibles | Gratis con compras (Badi Plus/Gold, impulsos de visibilidad) | Marca conocida, enfoque social, presencia europea | Sin pagar, el alcance de contacto es reducido |
| **Roomgo** (antes EasyPiso) | Anuncios de habitaciones y de "busco compañero" | Gratis con opciones de pago | Simple, contacto directo | Sin matching real; experiencia de portal clásico |
| **Idealista** (compartir) | Portal inmobiliario con sección de habitaciones | Gratis para buscar; pago para anunciantes profesionales | Volumen enorme de anuncios | Enseña camas, no personas; sin compatibilidad |
| **Roomster** | App internacional de compañeros de piso | Suscripción | Alcance internacional | Reseñas de usuarios que denuncian bots |
| **Piso Compartido** | Anuncios clásicos | Gratis / destacados | Contacto directo | Sin matching ni verificación |
| **Spotahome / HousingAnywhere / Uniplaces** | Alquiler de medio plazo verificado (estudiantes, expatriados) | Comisión por reserva | Reserva online, verificación de inmuebles | No buscan compatibilidad entre personas; caros |

### 6.2 Dónde está Convivo frente a ellos

| Criterio | Convivo | Badi | Roomgo | Idealista |
|---|---|---|---|---|
| Matching por compatibilidad (hábitos, horarios, presupuesto) | Sí, con % y motivos | Sí | No | No |
| Gratis sin límites de contacto artificiales | Sí (solo anti-spam) | Limitado sin pagar | Parcial | Sí (buscar) |
| Grupos para alquilar un piso entero juntos | **Sí** | No | No | No |
| Chat con respuestas, reacciones, notas de voz, visitas | Sí | Chat básico | Mensajería | Mensajería |
| Verificación de identidad + insignias | Sí | Sí | Parcial | No |
| Mapa con clusters y zonas dibujadas | Sí | Sí | Parcial | Sí |
| App instalable sin tiendas | Sí (PWA) | App nativa | App nativa | App nativa |
| 11 idiomas | Sí | Varios | Varios | Varios |

**Ventajas diferenciales a explotar:** grupos para alquilar desde cero, compatibilidad explicada (por qué encajáis), gratuidad real y privacidad (sin terceros).

### 6.3 Ideas de la competencia que merece la pena implementar

| Idea | Visto en | Valor | Esfuerzo |
|---|---|---|---|
| Solicitud/reserva formal de habitación con estado (pendiente, aceptada, rechazada) desde el anuncio | Badi, Spotahome | Alto: convierte conversaciones en alquileres | Bajo (las solicitudes ya existen; falta el flujo visible) |
| Verificación del inmueble (fotos geolocalizadas o videollamada) con insignia | Spotahome, HousingAnywhere | Alto: confianza y menos estafas | Medio |
| Alertas de búsqueda por email/push al aparecer algo que encaja | Idealista | Alto: retención | Bajo (el trigger SQL ya existe; falta el envío) |
| Estadísticas para quien anuncia (visitas, likes, posición) | Idealista, Badi | Medio | Bajo (ya hay `provider_stats`) |
| Contrato de alquiler de habitación modelo y checklist de entrada | Portales de alquiler | Medio: profesionaliza | Bajo |
| Perfiles de estudiante Erasmus y estancias por semestres | Uniplaces, HousingAnywhere | Medio: nicho grande en Barcelona, Madrid, Valencia | Bajo (campos ya existen) |
| Reseñas de ex-compañeros verificadas (solo tras conversación real) | Roomster, Airbnb | Alto: confianza | Bajo (reseñas ya existen; falta la verificación) |

---

## 7. Mejoras propuestas

Prioridad: **A** (antes o justo después del lanzamiento), **B** (primeros 3 meses), **C** (más adelante).

### 7.1 Producto y experiencia

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | Onboarding que guarda el progreso y permite saltar pasos opcionales | Reduce abandono en el registro |
| A | Notificaciones push reales (Web Push propio) | Sin push, una app de citas/chat pierde la mitad de las respuestas |
| A | Estados vacíos y primeros pasos guiados (perfil incompleto, sin matches) | La primera sesión decide si vuelven |
| B | Videollamada de visita virtual dentro del chat (WebRTC entre los dos navegadores) | Ahorra desplazamientos; sin terceros si se usa STUN propio |
| B | Compartir perfil/anuncio dentro del chat como tarjeta | Facilita recomendar pisos a amigos |
| B | Modo "pareja" que busca como unidad | Caso de uso frecuente no cubierto bien por nadie |
| C | Calendario de visitas con recordatorios | Organización |

### 7.2 Confianza y seguridad

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | Passkeys (WebAuthn) como alternativa a la contraseña | Más seguro y más cómodo; sustituye al login con Google sin terceros |
| A | Aviso por correo de inicio de sesión desde un dispositivo nuevo | Detecta cuentas robadas |
| A | Detector de mensajes de estafa típicos (pedir fianza por adelantado, enlaces de pago) con aviso en el chat | Las estafas de alquiler son el mayor riesgo reputacional |
| B | Denunciar desde RoomMatch y desde el chat con un toque | Hoy está en Feed y en bloqueo |
| B | Escaneo DAST en CI (HawkScan) y pentest externo antes de crecer | Verificación independiente |
| C | Detección de cuentas duplicadas por huella de dispositivo | Baneos efectivos |

### 7.3 Crecimiento y retención

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | SEO: páginas públicas por ciudad y barrio ("habitaciones en Gràcia") generadas desde los anuncios | Tráfico gratuito; es como crecen Idealista y Badi |
| A | Arranque por ciudad (lanzar en una o dos ciudades y concentrar usuarios) | Un marketplace vacío no retiene; mejor denso que disperso |
| B | Programa de invitaciones (ya existe el código de referido) con recompensa visible | Crecimiento orgánico |
| B | Resumen semanal por correo ("5 perfiles nuevos en tu zona") | Retención |
| B | Alianzas con universidades y residencias para Erasmus | Picos de demanda en septiembre y febrero |

### 7.4 Técnico

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | Cargar los idiomas bajo demanda (hoy van los 11 en el paquete inicial, ~516 KB) | Carga inicial más rápida en móvil |
| A | Monitorización de errores propia (registro de errores del cliente en la BD + panel) | Ver fallos en producción sin terceros |
| B | Tests E2E del flujo crítico con Playwright en la CI | Evita romper registro/chat en cada cambio |
| B | Optimizar imágenes en el servidor (WebP, tamaños) y limpieza de ficheros huérfanos | Coste y velocidad |
| B | Dividir `AdminPanel` (760 líneas) y `Settings` en componentes | Mantenibilidad |
| C | App en las tiendas empaquetando la PWA (Capacitor para iOS/Android, Tauri para escritorio) | Visibilidad en App Store y Google Play |

### 7.5 Monetización (cuando se decida)

- **Anuncios**: preparados (`VITE_ADSENSE_*`). Recomendación: solo en Explorar y en la barra lateral de escritorio, nunca en el chat. Requiere banner de consentimiento (ya implementado) y ampliar la CSP (ver `DESPLIEGUE.md`).
- **Destacados para anunciantes** (no para quien busca): mantiene la app gratis para el 90 % y monetiza a quien gana dinero con la habitación.
- **Servicios de valor**: verificación exprés del inmueble, contrato modelo revisado, gestión de fianza con terceros regulados (más adelante).

---

## 8. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| **Marca "Convivo" ocupada**: convivo.com, .es, .app, .io, convivoapp.com y getconvivo.com no están disponibles | Alta | Alto (legal y SEO) | Consultar OEPM/EUIPO antes de invertir en marca; el nombre está centralizado y cambiarlo es barato |
| Arranque en frío (pocos usuarios por ciudad) | Alta | Alto | Lanzamiento por ciudades y SEO local |
| Estafas de alquiler | Media | Alto | Detector en el chat, verificación de inmueble, moderación activa |
| RGPD (documentos de identidad, ubicación) | Media | Alto | Ya hay borrado completo de cuenta y buckets privados; falta revisar textos legales y registro de actividades de tratamiento |
| Límites del plan gratuito de Supabase/Vercel al crecer | Media | Medio | Ficheros comprimidos en cliente; tiempo real por señales (poco tráfico); vigilar consumo |
| Correo sin configurar | Media | Medio | Enlaces de recuperación desde el panel de admin mientras tanto |

---

## 9. Próximos pasos sugeridos

| Semana | Objetivo |
|---|---|
| 1 | Desplegar (Supabase + Vercel + dominio provisional), crear admin con MFA, configurar SMTP y proteger `main` |
| 2 | Prueba cerrada con 10–20 personas en una ciudad; corregir lo que salga; push real |
| 3 | Decidir nombre y dominio definitivos; textos legales; SEO por ciudad/barrio |
| 4 | Lanzamiento en una ciudad; alertas de búsqueda; detector de estafas en el chat |

---

## Fuentes (competencia)

- [OCU · Apps para buscar compañeros de piso](https://www.ocu.org/vivienda-y-energia/comprar-vender-alquilar/consejos/apps-para-buscar-companeros-piso)
- [OCU · Apps para pisos compartidos](https://www.ocu.org/vivienda-y-energia/comprar-vender-alquilar/noticias/apps-para-pisos-compartidos)
- [Badi en App Store](https://apps.apple.com/es/app/badi/id1008653746?l=en)
- [Genbeta · Nueve aplicaciones y webs para encontrar compañero de piso](https://www.genbeta.com/a-fondo/nueve-aplicaciones-y-webs-para-encontrar-el-companero-de-piso-ideal)
- [Internet Paso a Paso · Webs para alquilar pisos para compartir (2026)](https://internetpasoapaso.com/mejores-paginas-webs-alquilar-casas-pisos/)
- [Andalucía Informa · Apps para buscar compañeros de piso](https://andaluciainforma.eldiario.es/?p=30343)

Precios y funciones de la competencia cambian a menudo: conviene revisarlos en sus webs antes de tomar decisiones comerciales.
