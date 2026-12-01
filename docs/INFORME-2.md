# Informe del proyecto · Fase 2

**Proyecto:** Convivo (nombre provisional; antes BuscoRoomie)  
**Fecha:** 1 de diciembre de 2026  
**Rama:** `pauvilar2/lucid-pasteur-byt4j8` (sin PR, a la espera de indicación)  
**Autor:** Pau Vilar — Auxiliar Técnico Informático · Responsable de IA, Brontobyte Cloud

Documentos relacionados: [`INFORME.md`](INFORME.md) (fase 1), [`ARRANQUE.md`](ARRANQUE.md) (puesta en marcha de servicios externos), [`SEGURIDAD.md`](SEGURIDAD.md) y [`../native/README.md`](../native/README.md).

---

## 1. Resumen ejecutivo

En esta fase se han implementado **todas las mejoras acordadas** tras el primer informe (salvo el chatbot, que se deja para el final por decisión expresa) y se ha hecho una ronda de calidad: panel de administración y ajustes reorganizados, pruebas de extremo a extremo en la CI, escaneo DAST preparado, empaquetado para tiendas y escritorio, y repaso visual en móvil.

Siguen sin usarse servicios externos aparte de **Vercel, Supabase y GitHub**. La app sigue siendo **100 % gratuita**; los anuncios están preparados y apagados.

| Indicador | Fase 1 | Fase 2 |
|---|---|---|
| Tests de integración de la API (Postgres real) | 101 | **130** (todos en verde) |
| Pruebas E2E (navegador real, escritorio + móvil) | 0 | **10** (todas en verde) |
| Migraciones de base de datos | 4 | **8** |
| JavaScript inicial (sin comprimir) | 516 KB | **209 KB** (58 KB con gzip) |
| Idiomas | 11 en el paquete inicial | 11, **cargados bajo demanda** |
| Vulnerabilidades altas en dependencias de producción | 0 | 0 |
| Plataformas | Web + PWA | Web + PWA + **Android, iOS, Windows, macOS y Linux** (proyectos preparados) |
| Errores críticos encontrados en esta fase | — | **1** (la app no arrancaba; corregido, ver 4.1) |

---

## 2. Qué se ha hecho en esta fase

### 2.1 Producto

| Mejora | Estado | Dónde verlo |
|---|---|---|
| Solicitudes formales de habitación con estados (pendiente, aceptada, rechazada, retirada) | Hecho | *Perfil → Actividad → Solicitudes* |
| Verificación del piso (foto geolocalizada comparada con la dirección, o videollamada) con insignia «Piso verificado» | Hecho | Anunciante: *Estadísticas*; admin: *Verificaciones* |
| Alertas de búsqueda por email y push | Hecho | *Perfil → Avisos → Búsquedas guardadas* |
| Estadísticas para anunciantes (visitas, likes, solicitudes, precio frente a la media de la zona) | Hecho | *Perfil → Actividad → Estadísticas* |
| Perfiles Erasmus y por semestre (fechas de estancia) | Hecho | Onboarding y preferencias |
| Contrato modelo de habitación y checklist de entrada imprimibles | Hecho | Chat → menú → *Contrato y entrada* |
| Reseñas verificadas: solo tras una conversación real | Hecho | Base de datos (`can_review`) |
| Modo pareja y modo amigos (hasta 3 personas) con enlace de invitación | Hecho | *Perfil → Actividad* |
| Programa de invitaciones con recompensa visible (Boost extra) | Hecho | *Perfil → Actividad* |
| «Quién ha visitado tu perfil» gratis para todos | Hecho (era de pago) | *Perfil → Actividad* |
| Foco en Barcelona, Madrid y Valencia (áreas metropolitanas) con sugerencias de barrios y aviso de lista de espera para el resto | Hecho | Onboarding, ajustes, Passport |

### 2.2 Experiencia de usuario

| Mejora | Estado |
|---|---|
| Onboarding que guarda el progreso en el servidor y permite saltar pasos opcionales (fotos, preguntas) | Hecho |
| Estados vacíos con acción clara en todas las listas y guía de primeros pasos compacta | Hecho |
| Ajustes reorganizados en 5 pestañas cortas (Perfil, Actividad, Avisos, Seguridad, App) | Hecho |
| Ayuda accesible desde la cabecera en móvil (el botón flotante tapaba botones) | Hecho |
| Sistema de diseño unificado: colores antiguos sustituidos por tokens (claro/oscuro coherentes) en 43 archivos | Hecho |
| Accesibilidad: sin botones dentro de enlaces (`ButtonLink`), pestañas con `aria-current`, avisos con `role="status"/"alert"` | Hecho |

### 2.3 Chat

| Mejora | Estado |
|---|---|
| Videollamada WebRTC dentro del chat (audio y vídeo directos entre navegadores) con aviso de llamada entrante | Hecho |
| Compartir perfil o anuncio como tarjeta dentro del chat | Hecho |
| Detector de mensajes de estafa (pago por adelantado, sacar la conversación fuera, enlaces) con aviso al receptor | Hecho |
| Denunciar con un toque desde RoomMatch y desde el chat | Hecho |
| Calendario de visitas con recordatorios y exportación a calendario (`.ics`) | Hecho |

### 2.4 Seguridad

| Mejora | Estado |
|---|---|
| Passkeys (huella, Face ID, Windows Hello) | Hecho |
| Verificación en dos pasos opcional para usuarios y **obligatoria para administradores** | Hecho |
| Correo de aviso al iniciar sesión desde un dispositivo nuevo | Hecho |
| Detección de cuentas que comparten dispositivo (posibles duplicados tras un baneo) | Hecho; panel *Admin → Seguridad* |
| Registro de auditoría consultable desde el panel | Hecho |
| Exportación de datos personales en JSON (portabilidad, art. 20 RGPD) | Hecho; *Perfil → Seguridad → Descargar mis datos* |
| Escaneo DAST con HawkScan en CI | Configurado; **falta la clave de StackHawk** para ejecutarlo |
| Pentest externo | Pendiente (recomendado antes de crecer) |

### 2.5 Crecimiento y retención

| Mejora | Estado |
|---|---|
| Páginas públicas por ciudad y barrio (`/habitaciones/barcelona/gracia`) renderizadas en servidor + `sitemap.xml` dinámico | Hecho |
| Resumen semanal por correo | Hecho (lunes, cron diario) |
| Notificaciones push propias (Web Push estándar, sin intermediarios) | Hecho; requiere claves VAPID |

### 2.6 Técnico y calidad

| Mejora | Estado |
|---|---|
| Idiomas cargados bajo demanda | Hecho (−60 % de JavaScript inicial) |
| Monitorización de errores propia: errores de cliente y servidor agrupados por huella en la BD, con panel | Hecho; *Admin → Errores* |
| Imágenes convertidas a WebP en el servidor, sin metadatos EXIF (ubicación), y limpieza semanal de ficheros huérfanos | Hecho |
| `AdminPanel` (778 líneas) dividido en 10 secciones con carga independiente | Hecho (shell de 122 líneas) |
| `Settings` (618 líneas) dividido en 7 componentes | Hecho |
| Tests E2E con Playwright en la CI (registro, login, rutas privadas, SEO, cabeceras) en escritorio y móvil | Hecho |
| Empaquetado para tiendas: Capacitor 8 (Android e iOS) y Tauri 2 (escritorio) con workflow de compilación | Hecho; falta compilar y publicar con las cuentas de desarrollador |

### 2.7 Panel de administración

Nuevas secciones: **Errores** (abiertos/resueltos, traza y navegador), **Verificaciones de pisos** (foto con distancia a la dirección, aprobar/rechazar con motivo), **Seguridad** (dispositivos con varias cuentas y auditoría filtrable). Retirados los selectores de plan e ingresos (todo es gratis). La sección elegida se conserva en la URL (`/admin?s=errores`).

---

## 3. Decisiones y supuestos

| Tema | Decisión | Motivo |
|---|---|---|
| Ciudades de lanzamiento | Barcelona, Madrid y Valencia con sus áreas metropolitanas; el resto puede registrarse y ve aviso de lista de espera | Densidad de usuarios desde el primer día |
| Modo amigos | Hasta 3 personas por grupo | Caso habitual de piso de 3–4 habitaciones |
| Videollamada | STUN público de Google por defecto, configurable; TURN opcional (coturn propio) | Funciona sin servidores propios en la mayoría de redes |
| Apps de tienda | Contenedor de la web de producción | Un solo código; actualizaciones sin revisión de tienda |
| Push en apps de tienda | No incluido | Requiere Firebase/APNs (servicio externo) |
| Chatbot de soporte | Se hará al final con la base de más de 1.000 preguntas | Indicado por ti; es lo más costoso |
| Asistente de IA para la bio | Retirado | Indicado por ti |

---

## 4. Incidencias encontradas y corregidas

### 4.1 La app no arrancaba (crítico)

Al cargar los idiomas bajo demanda, el idioma activo no se conoce hasta que termina la inicialización; una función que fija la dirección del texto (izquierda/derecha) lo leía antes y lanzaba un error que dejaba **la página en blanco**. Lo detectaron las pruebas E2E nuevas en su primera ejecución. Corregido y cubierto por las propias E2E.

### 4.2 Otras

| Incidencia | Corrección |
|---|---|
| Botones dentro de enlaces en 20 sitios (mal para teclado y lectores de pantalla) | Componente `ButtonLink` |
| Restos de planes de pago: «Hazte Pro», visitantes bloqueados, ciudades de Passport fuera del foco | Eliminados |
| Cabecera de la portada desbordada en móvil | Corregida |
| Botón de ayuda flotante tapando el botón principal en móvil | Movido a la cabecera |

---

## 5. Qué falta para lanzar

| # | Tarea | Tipo | Esfuerzo | Guía |
|---|---|---|---|---|
| 1 | Crear Supabase (UE) y Vercel, variables, migraciones y administrador con MFA | Configuración | 1 h | `ARRANQUE.md` §3–6 |
| 2 | **Nombre y dominio definitivos** (convivo .com/.es/.app/.io están ocupados) | Negocio | — | — |
| 3 | Correo SMTP del dominio con SPF, DKIM y DMARC | Configuración | 30 min | §8 |
| 4 | Claves VAPID para push | Configuración | 5 min | §9 |
| 5 | Cuenta de StackHawk y primer escaneo DAST | Configuración | 20 min | §11 |
| 6 | **Traducir los textos nuevos**: las pantallas añadidas en esta fase están solo en español (el resto de idiomas muestra español en esas pantallas) | Contenido | 1 día | — |
| 7 | Revisar textos legales (nombre, dominio, nuevas funciones: videollamada, verificación por geolocalización, exportación de datos) | Legal | medio día | — |
| 8 | Prueba cerrada con 10–20 personas en una ciudad | Pruebas | 1 semana | — |
| 9 | Pasar a planes de pago de Supabase y Vercel antes de abrir al público (copias de seguridad, uso comercial) | Negocio | — | §15 |
| 10 | Pentest externo | Seguridad | — | `SEGURIDAD.md` |
| 11 | Chatbot de soporte con las 1.000+ preguntas | Desarrollo | 3–5 días | Ver 7 |
| 12 | Compilar y publicar en Google Play y App Store | Publicación | 2–3 días + revisión | §12 |

---

## 6. Nuevas mejoras propuestas

Prioridad: **A** (antes o justo después del lanzamiento), **B** (primeros 3 meses), **C** (más adelante). Todas se pueden hacer sin servicios externos salvo que se indique.

### 6.1 Calidad del inventario (lo que más retiene en un marketplace)

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | **Caducidad de anuncios**: preguntar cada 14 días al anunciante «¿sigue disponible?» y ocultar los que no respondan | Los anuncios fantasma son la queja nº 1 en este sector |
| A | **Lista de espera real por ciudad**: guardar el email de quien se registra fuera de BCN/MAD/VLC y avisar al abrir su ciudad | Hoy solo se muestra el aviso; se pierde la demanda |
| B | Perfil en pausa / modo vacaciones | Evita matches con gente que ya no busca |
| B | Respuestas rápidas para anunciantes (plantillas) | Anunciantes con muchos mensajes responden antes |

### 6.2 Confianza y antifraude

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | **Alerta de precio anómalo** (muy por debajo de la media de la zona, que ya calculamos) | Señal clásica de estafa |
| A | **Huella perceptual de fotos** (pHash con `sharp`) para detectar fotos copiadas de otros anuncios | Las estafas reutilizan fotos de portales |
| B | Límite de mensajes para cuentas nuevas sin email verificado | Frena spam masivo sin molestar al usuario real |
| B | Informes de violación de CSP enviados a nuestro registro de errores | Detecta intentos de inyección en producción |
| C | Rotación de `APP_SECRET` sin cerrar sesiones (dos claves activas) | Higiene de secretos |

### 6.3 Producto

| Prioridad | Mejora | Por qué |
|---|---|---|
| B | **«Por qué encajáis»**: 3 motivos concretos bajo el porcentaje de compatibilidad | Hace creíble el algoritmo y anima a escribir |
| B | Ficha de convivencia en PDF para presentar al casero (perfil, verificaciones, reseñas) | Ventaja frente a quien solo manda un mensaje |
| C | Tiempo de trayecto a trabajo o universidad | Muy pedido; necesita un motor de rutas (externo o autoalojado con datos de OpenStreetMap) |

### 6.4 Crecimiento

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | **Datos estructurados (schema.org)** en las páginas de ciudad y barrio | Mejora cómo aparecen en Google |
| A | Alta en Google Search Console y envío del sitemap | Indexación rápida |
| B | Páginas por universidad («habitaciones cerca de la UPF») | Captación Erasmus en septiembre y febrero |
| B | Imagen para compartir (Open Graph) generada por anuncio | Más clics al compartir por WhatsApp e Instagram |
| C | Programa de embajadores en universidades | Crecimiento local barato |

### 6.5 Técnico

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | Traducción de los textos nuevos (ver 5.6) y una prueba que detecte textos sin traducir | Coherencia en los 11 idiomas |
| A | Auditoría de accesibilidad automática (axe) dentro de las E2E | Cumplimiento WCAG 2.2 AA y Ley Europea de Accesibilidad |
| B | Lighthouse en la CI con presupuesto de rendimiento | Evita que la app se vuelva lenta con el tiempo |
| B | Prueba de carga del chat y RoomMatch | Saber cuántos usuarios aguanta el plan actual |
| B | Latencia por endpoint en el panel de administración | Detectar cuellos de botella sin terceros |
| C | Actualizar a React Router 7 y React 19 | Mantenimiento; hoy hay avisos de compatibilidad |

---

## 7. Chatbot de soporte (última fase)

Propuesta para cuando se aborde, coherente con trabajar con datos propios:

1. **Base de conocimiento**: las 1.000+ preguntas y respuestas en una tabla de Postgres.
2. **Búsqueda semántica en la propia base de datos** con `pgvector` (disponible en Supabase), sin otro proveedor de búsqueda.
3. **Modelo de lenguaje**: el único componente externo. Opciones: API de un proveedor (coste por uso, más calidad) o modelo privado/local en infraestructura propia (más control, más mantenimiento).
4. **Respuesta solo con la base de conocimiento** y derivación a ticket de soporte cuando no haya respuesta (el registro de «preguntas sin respuesta» ya existe en el panel).
5. Límites de uso por usuario para controlar el coste.

---

## 8. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Marca «Convivo» no registrable o dominios ocupados | Alta | Alto | Decidir nombre antes de invertir en SEO y tiendas; el nombre está centralizado |
| Arranque en frío | Alta | Alto | Foco en 3 ciudades, SEO por barrio, lista de espera |
| Rechazo de Apple por app «envoltorio» (4.2) | Media | Medio | Añadir funciones nativas antes de enviar; la PWA cubre iPhone mientras tanto |
| Plan Hobby de Vercel no admite uso comercial | Alta (al activar anuncios) | Medio | Pasar a Pro al monetizar |
| Videollamada que no conecta en redes restrictivas | Media | Bajo | Servidor TURN propio (coturn) |
| Textos solo en español en pantallas nuevas | Cierta | Medio | Traducción antes del lanzamiento |

---

## 9. Próximos pasos sugeridos

| Semana | Objetivo |
|---|---|
| 1 | Nombre y dominio; desplegar siguiendo `ARRANQUE.md`; SMTP, VAPID y primer HawkScan |
| 2 | Traducciones; textos legales; caducidad de anuncios y lista de espera por ciudad |
| 3 | Prueba cerrada en una ciudad; alertas de precio anómalo y fotos copiadas |
| 4 | Lanzamiento en Barcelona; Search Console; Google Play |
| 5+ | App Store, chatbot de soporte, anuncios |
