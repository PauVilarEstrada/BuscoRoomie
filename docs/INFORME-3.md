# Informe del proyecto · Fase 3

**Proyecto:** Convivo (nombre provisional)  
**Fecha:** 2 de diciembre de 2026  
**Rama:** `pauvilar2/lucid-pasteur-byt4j8` (sin PR, a la espera de indicación)  
**Autor:** Pau Vilar — Auxiliar Técnico Informático · Responsable de IA, Brontobyte Cloud

Documentos relacionados: [`INFORME-2.md`](INFORME-2.md) (fase 2), [`ARRANQUE.md`](ARRANQUE.md) (puesta en marcha), [`SEGURIDAD.md`](SEGURIDAD.md).

---

## 1. Resumen ejecutivo

Se han implementado **las 23 mejoras** elegidas del informe anterior. Siguen sin usarse servicios externos aparte de **Vercel, Supabase y GitHub**: el tiempo de trayecto, la huella de fotos, la imagen para compartir, las métricas de rendimiento y las pruebas de carga se han resuelto con código propio.

Además, durante el trabajo se han encontrado y corregido **cinco fallos** que ya estaban en el código (apartado 4). Dos eran graves: la versión de producción se quedaba en blanco en local y en la CI, y los anuncios ocultos seguían apareciendo.

| Indicador | Fase 2 | Fase 3 |
|---|---|---|
| Tests de API y unitarios | 130 | **161** |
| Pruebas E2E en navegador real | 10 | **24** (incluye accesibilidad en claro y oscuro) |
| Lighthouse (rendimiento · accesibilidad · buenas prácticas · SEO) | — | **100 · 100 · 100 · 100** en portada, registro y página de ciudad |
| Tiempo hasta el contenido principal (LCP, escritorio) | — | **0,2–0,7 s** |
| Prueba de carga local (40 usuarios, 30 s) | — | **434 peticiones/s, 0 errores, p95 ≤ 111 ms** |
| Idiomas | 11, con pantallas nuevas solo en castellano | **5, con toda la interfaz traducida** |
| Textos de interfaz traducidos por la comprobación automática | — | **1.022 × 4 idiomas** |
| React / React Router | 18 / 6 | **19 / 7** |
| Vulnerabilidades altas en dependencias de producción | 0 | 0 (se actualizaron `sharp` e `i18next` por avisos nuevos) |

---

## 2. Qué se ha hecho

### 2.1 Calidad de los anuncios

| Mejora | Cómo funciona |
|---|---|
| **Caducidad de anuncios** | Cada 14 días se pregunta al anunciante si la habitación sigue disponible (aviso en la app, push y email). Si no responde en 3 días, el anuncio se oculta. Editar el anuncio cuenta como confirmación. Un toque lo vuelve a publicar. |
| **Perfil en pausa / modo vacaciones** | *Perfil → Pausar mi perfil*, con reactivación automática opcional en una fecha. Mientras está en pausa no aparece en RoomMatch, Explorar, el mapa ni las páginas públicas. |
| **Respuestas rápidas** | Botón ⚡ en el chat: hasta 10 plantillas propias, con 4 sugeridas para empezar y opción de guardar lo que estás escribiendo. |
| **Alerta de precio anómalo** | Si un anuncio cuesta menos del 60 % de la media de su zona (con al menos 5 anuncios para comparar), quien lo ve recibe un aviso para no pagar nada por adelantado. También aparece en *Admin → Antifraude*. |

### 2.2 Antifraude y seguridad

| Mejora | Cómo funciona |
|---|---|
| **Huella perceptual de fotos** | Cada foto recibe una huella de 64 bits calculada en el servidor con `sharp`. Detecta la misma foto aunque se haya recomprimido o redimensionado. Las fotos casi idénticas entre cuentas distintas aparecen en *Admin → Antifraude*, lado a lado. |
| **Límite para cuentas sin email verificado** | Máximo 30 mensajes al día hasta confirmar el email, con un aviso claro en el chat y un enlace para confirmarlo. |
| **Informes de violación de CSP** | El navegador envía las violaciones de la política de seguridad a `/api/csp-report`. Se guardan en *Admin → Errores* agrupadas por directiva y dominio. Se descartan las causadas por extensiones del navegador. |
| **Rotación de `APP_SECRET` sin cerrar sesiones** | Variable `APP_SECRET_PREVIOUS`: durante la rotación se aceptan las firmas de los dos secretos. Las sesiones no dependen del secreto, así que nadie tiene que volver a entrar. Procedimiento en `SEGURIDAD.md`. |

### 2.3 Producto

| Mejora | Cómo funciona |
|---|---|
| **«Por qué encajáis»** | Bajo el porcentaje de compatibilidad aparecen 3 motivos concretos con datos reales: «Cuesta 520 €, dentro de tu presupuesto de 600 €», «Los dos buscáis en Gràcia», «Mismo nivel de orden (4/5)». |
| **Ficha de convivencia (PDF)** | *Perfil → Actividad → Ficha de convivencia*: una página con foto, datos, lo que buscas, hábitos, verificaciones, reseñas y un QR al perfil. Se guarda como PDF desde «Imprimir», sin librerías externas. |
| **Tiempo de trayecto sin servicios externos** | Distancia real entre los dos puntos × 1,35 (las calles no son rectas) y velocidades medias de ciudad: a pie, en bici y en transporte público. Incluye los 24 campus principales de Barcelona, Madrid y Valencia, o tu ubicación actual (por ejemplo, desde el trabajo). El destino es privado. Es una **estimación**: no conoce líneas ni horarios. |
| **Lista de espera real por ciudad** | Quien se registra fuera de las tres ciudades queda apuntado. *Admin → Conexiones* muestra cuántas personas esperan en cada ciudad (útil para decidir la siguiente) y un botón para avisarlas por push y email cuando abra. |
| **Programa de embajadores** | Página pública `/embajadores` con solicitud (universidad, motivación, Instagram). Se revisa en *Admin → Embajadores*. Al aprobar, la persona recibe la insignia «Embajador/a», 5 Boosts y un aviso, y ve su enlace con el número de registros. |

### 2.4 SEO

| Mejora | Cómo funciona |
|---|---|
| **Datos estructurados (schema.org)** | Las páginas de ciudad, barrio y universidad incluyen migas de pan y la lista de anuncios (`Accommodation` con precio mensual) en JSON-LD. |
| **Páginas por universidad** | `/habitaciones/barcelona/cerca-de/upf-ciutadella` y equivalentes para los 24 campus: anuncios a menos de 3,5 km con distancia y trayecto aproximado. Incluidas en el sitemap. |
| **Imagen para compartir por anuncio** | `/s/:id` genera la vista previa para WhatsApp, Instagram o Telegram, con título y precio, y una imagen de 1200×630 (foto del piso + logotipo) generada con `sharp`. Redirige al perfil y lleva `noindex`. Cualquier tarjeta tiene ahora «Compartir fuera de Convivo». |
| **Search Console** | Guía paso a paso (verificación por DNS, envío del sitemap, Bing) en `ARRANQUE.md §7.1`. `robots.txt` se genera con la URL correcta del sitemap en cualquier dominio. |

### 2.5 Idiomas

- Se mantienen **castellano, catalán, inglés, francés e italiano**. Se han eliminado alemán, árabe, euskera, gallego, portugués y chino.
- Toda la interfaz para usuarios está traducida, incluidas las pantallas de las fases 2 y 3.
- Cómo se mantiene a partir de ahora: el texto se escribe en castellano dentro de `tx("…")` y su traducción va en `src/locales/ui/<idioma>.json`, con el castellano como clave (legible para cualquier traductor).
- **Comprobación automática en la CI.** Falla si:
  - hay textos escritos a mano sin traducir;
  - falta una traducción, o sobra una que ya no se usa;
  - las variables no coinciden entre idiomas;
  - algún idioma tiene más claves que otro.
- Al cambiar de idioma la página se recarga, para que todos los textos salgan en el idioma nuevo.

### 2.6 Calidad técnica

| Mejora | Resultado |
|---|---|
| **React 19 y React Router 7** | Actualizados sin cambios visibles. El código de librerías que se descarga al abrir la app baja de 390 KB a 316 KB. |
| **Accesibilidad automática (axe)** | Pruebas WCAG 2.2 AA en 10 pantallas, en escritorio, móvil y modo oscuro. Corregidos: contraste del color de marca y del texto secundario, insignias, fondos blancos fijos que rompían el modo oscuro y el nombre accesible del botón de Super Like. |
| **Lighthouse en la CI** | La CI falla si rendimiento < 85, accesibilidad < 95, buenas prácticas o SEO < 90, LCP > 2,5 s, CLS > 0,1, TBT > 300 ms o JavaScript > 450 KB. Hoy: 100 en todo. |
| **Prueba de carga propia** | `npm run load-test`: usuarios de prueba que hacen RoomMatch y chatean, con percentiles por operación. Se niega a ejecutarse contra producción. |
| **Latencia por endpoint** | Cada petición se mide por patrón de ruta y se agrega por hora en Postgres. *Admin → Rendimiento* muestra peticiones, media, p50, p95, máximo y errores 5xx, de la última hora, 24 h o 7 días. |

---

## 3. Panel de administración

Secciones nuevas o ampliadas en esta fase:

| Sección | Para qué sirve |
|---|---|
| **Rendimiento** | Detectar endpoints lentos o con errores |
| **Antifraude** | Fotos copiadas entre cuentas y precios sospechosamente bajos |
| **Embajadores** | Aprobar o rechazar solicitudes y ver cuántas personas ha traído cada uno |
| **Conexiones → Lista de espera** | Demanda por ciudad y aviso de apertura |
| **Errores** | Ahora también recoge las violaciones de CSP |

---

## 4. Fallos encontrados y corregidos

| Fallo | Gravedad | Corrección |
|---|---|---|
| La versión de producción se quedaba en blanco al compilar en local o en la CI (mezcla del runtime JSX de desarrollo con React de producción). En Vercel no ocurría. | Alta | El build fuerza el modo producción. Lighthouse en la CI lo detectaría a partir de ahora. |
| Los anuncios marcados como «ya encontré roomie» seguían apareciendo en RoomMatch y Explorar. | Alta | Filtrado en el servidor, junto con los perfiles en pausa. |
| La campana de avisos podía fallar con avisos de visita, piso verificado o invitación (no tenían texto). | Media | Todos los tipos tienen texto, icono y destino. |
| Textos que quedaban de los planes de pago («Hazte Pro», «Mejora tu plan», «puja de pla» en catalán) y una ventaja de orden para perfiles «de pago». | Media | Eliminados. Todos los perfiles compiten en igualdad. |
| Las E2E podían fallar en la CI por el límite real de 5 registros por hora y por IP. | Baja | Cada test simula una IP distinta. |

---

## 5. Qué falta para lanzar

| # | Tarea | Tipo | Esfuerzo |
|---|---|---|---|
| 1 | Nombre y dominio definitivos | Negocio | — |
| 2 | Crear Supabase y Vercel, variables, migraciones (ya hay 10) y administrador con MFA | Configuración | 1 h (`ARRANQUE.md`) |
| 3 | SMTP con SPF, DKIM y DMARC; claves VAPID | Configuración | 45 min |
| 4 | Search Console y Bing con el dominio definitivo | Configuración | 20 min |
| 5 | Cuenta de StackHawk y primer escaneo DAST | Configuración | 20 min |
| 6 | **Textos legales en catalán, francés e italiano**: hoy los documentos legales están en castellano e inglés | Legal | 1–2 días |
| 7 | **Correos y avisos push del servidor en el idioma del usuario**: hoy salen en castellano | Desarrollo | 1 día |
| 8 | Revisión de las traducciones por una persona nativa de cada idioma: están hechas con cuidado, pero no las ha revisado nadie | Contenido | 1 día por idioma |
| 9 | Prueba cerrada con 10–20 personas en Barcelona | Pruebas | 1 semana |
| 10 | Planes de pago de Supabase y Vercel antes de abrir al público | Negocio | — |
| 11 | Pentest externo | Seguridad | — |
| 12 | Chatbot de soporte con las 1.000+ preguntas | Desarrollo | 3–5 días |
| 13 | Publicar en Google Play y App Store | Publicación | 2–3 días + revisión |

---

## 6. Próximas mejoras propuestas

| Prioridad | Mejora | Por qué |
|---|---|---|
| A | Idioma del usuario en correos, push y páginas públicas | Coherencia con la app traducida |
| A | Medir en la app lo que importa (registro completado, primer match, primer mensaje, anuncio publicado) en el propio panel | Saber dónde se pierden los usuarios sin herramientas de terceros |
| B | Moderación de fotos asistida: ordenar la cola de revisión por riesgo (foto repetida + precio anómalo + cuenta nueva) | Revisar antes lo más peligroso |
| B | Alertas automáticas al administrador por email cuando un endpoint supere su p95 habitual o aparezcan errores nuevos | Enterarse antes que los usuarios |
| B | Pruebas de regresión visual de las pantallas clave en la CI | Evitar cambios de diseño accidentales |
| C | Trayecto con datos abiertos de transporte (GTFS de TMB, EMT y Metrovalencia) procesados en nuestro servidor | Tiempos más precisos sin depender de un servicio externo |

---

## 7. Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Traducciones con matices poco naturales | Media | Bajo | Revisión nativa (punto 8) |
| Estimación de trayecto lejos de la realidad en trayectos con transbordos largos | Media | Bajo | Se presenta como aproximada; mejora C con datos GTFS |
| Falsos positivos en fotos repetidas (por ejemplo, la misma persona con dos cuentas legítimas) | Baja | Bajo | Solo se marca para revisión, no se bloquea nada automáticamente |
| Los límites de mensajes frenan a usuarios reales que no confirman el email | Baja | Medio | Aviso claro con enlace para confirmar; límite ajustable en `server/security/rateLimit.ts` |
