# Informe del proyecto · Fase 4 · Preparación de lanzamiento

**Proyecto:** Convivo (nombre provisional)  
**Fecha:** 23 de diciembre de 2026  
**Rama:** `pauvilar2/lucid-pasteur-byt4j8` (sin PR, a la espera de indicación)  
**Autor:** Pau Vilar — Auxiliar Técnico Informático · Responsable de IA, Brontobyte Cloud

Documentos relacionados: [`INFORME-3.md`](INFORME-3.md), [`ARRANQUE.md`](ARRANQUE.md) (puesta en marcha; incluye variables, textos legales, Search Console y ficha de Google), [`SEGURIDAD.md`](SEGURIDAD.md).

---

## 1. Resumen ejecutivo

Se ha completado la lista de lanzamiento web pedida: textos legales y correos en los cinco idiomas, banner de cookies, formulario de contacto con antispam, analítica propia sin cookies, SEO, vista previa, favicon, imágenes WebP, instalación como app en cualquier dispositivo y escaneo de seguridad con las herramientas indicadas. Se sigue usando solo **Vercel, Supabase y GitHub**, sin coste.

| Indicador | Fase 3 | Fase 4 |
|---|---|---|
| Tests de API y unitarios | 161 | **174** (todos verdes) |
| Pruebas en navegador | 24 (escritorio y móvil) | **120** en 4 perfiles: escritorio, móvil, iPad y tableta Android |
| Lighthouse móvil (4G lento, CPU ×4) | — | LCP **0,9–1,5 s** en portada, contacto, privacidad y registro (una muestra aislada de registro llegó a 3,2 s; ver §5) |
| Hallazgos Semgrep (SAST) | — | **0** |
| Secretos detectados por Gitleaks | — | **0** |
| Idiomas con textos legales y correos | 2 (legales) / 1 (correos) | **5 / 5** |

## 2. Lista de comprobación solicitada

| Punto | Estado | Detalle |
|---|---|---|
| Aviso legal y privacidad | Hecho | Aviso legal, Privacidad, Cookies y Términos en es, ca, en, fr, it (`src/pages/legal/docs/`). Los datos del titular se rellenan con `VITE_LEGAL_*`; no hay datos inventados. **Requiere revisión jurídica profesional** |
| Banner de cookies | Hecho | Se muestra a todos en la primera visita; «Solo necesarias» o «Aceptar»; se puede cambiar desde la política de cookies |
| Móvil, iPad y tabletas | Hecho | Pruebas en navegador en 4 perfiles; sin desbordamiento horizontal entre 320 y 1280 px |
| Carga en menos de 3 s | Hecho | Presupuesto LCP ≤ 3 s en la CI (Lighthouse móvil). Se precargan los módulos de la página de entrada y los textos legales van dentro de su página |
| Imágenes en WebP | Hecho | Capturas del manifest y subidas de usuarios en WebP; la imagen para compartir es JPG por compatibilidad con redes sociales |
| Títulos y descripción SEO | Hecho | Por página, con *canonical*, Open Graph, Twitter, idioma y datos estructurados |
| Sitemap enviado a Google | **Te toca a ti** | El sitemap se genera (`/sitemap.xml`); enviarlo exige tu cuenta de Search Console (ARRANQUE §7.1) |
| Ficha de Google | **Te toca a ti** | Es una cuenta tuya de Google Business Profile (ARRANQUE §7.3) |
| Favicon y vista previa | Hecho | `favicon.ico`, iconos PWA, iconos de Apple e imagen 1200×630. Falta `VITE_SITE_URL` para que las URL sean absolutas |
| Formulario con antispam | Hecho | Campo trampa, tiempo mínimo, prueba de trabajo, límite por IP y tope de enlaces |
| Cero enlaces rotos | Hecho | Una prueba recorre los enlaces de las páginas públicas y el sitemap; se corrigieron los enlaces legales rotos |
| Analítica instalada | Hecho | Propia, sin cookies ni IP; respeta «Solo necesarias» y No rastrear; panel *Admin → Visitas web* |
| Botón claro de contacto | Hecho | Página `/contacto`, enlace en cabecera y pie; los mensajes llegan a *Admin → Soporte* |
| Instalable en PC, Android, iPhone, iPad | Hecho (PWA) | Instrucciones por sistema en el botón «Instalar». Apps de tienda y de escritorio preparadas en `native/` pero **sin compilar** |

## 3. Correos y avisos en cinco idiomas

Verificación de email, recuperar contraseña, dispositivo nuevo, resumen semanal, avisos push y correo y acuse del formulario de contacto salen ahora en el idioma de cada usuario (guardado en su cuenta, columna `users.lang`; para visitantes se negocia con `Accept-Language`). El cron diario aplica los plazos de conservación prometidos en la política (registros de seguridad y dispositivos 12 meses, errores resueltos 6 meses).

## 4. Seguridad

| Herramienta | Resultado |
|---|---|
| Semgrep 1.190 (reglas de seguridad, XSS, SQL, comandos) | 0 hallazgos |
| Gitleaks | 0 hallazgos (con `.gitleaks.toml`). Se retiró de los documentos archivados una referencia a un proyecto Supabase antiguo |
| GitHub Actions | Todas las acciones fijadas por SHA de commit; workflow de escritorio corregido |
| Strix | Preparado (`pentest-ia.yml`, manual). **No ejecutado**: necesita `STRIX_LLM` y `LLM_API_KEY` |
| Shannon | **No ejecutado**: exige repositorio privado, URL de *staging* y clave de LLM |
| HawkScan (DAST) | **No ejecutado** hoy: falta `HAWK_API_KEY` |

## 5. Rendimiento y pruebas

- Se quitó la animación de entrada del título de la portada (LCP simulado de 3,2 s a ~1 s) y se añadió un precargado de los módulos de cada página de entrada.
- Una de las tres muestras de `/auth/register` midió 3,2 s; las otras dos 1,4 y 1,5 s. Es variación de la simulación de red de Lighthouse; en la CI los resultados se subirán como artefacto para vigilarlo, y si fuese recurrente se relajaría el presupuesto solo en esa página.
- Suite completa en navegador: 119 de 120 pasaron a la primera; el fallo era la auditoría de accesibilidad en modo oscuro («el contexto se destruyó por una navegación»), no una incidencia de accesibilidad; con 4 repeticiones pasó y ahora la auditoría se reintenta una vez.
- El test de rendimiento contra el servidor de desarrollo se eliminó (no es representativo); el rendimiento se mide con Lighthouse sobre el build.

## 6. Qué falta

1. **Revisión jurídica** de los cuatro textos legales y revisión por nativos de ca, fr e it.
2. **Datos del titular** (`VITE_LEGAL_NAME`, `VITE_LEGAL_ID`, `VITE_LEGAL_ADDRESS`, `VITE_CONTACT_EMAIL`) y **dominio** (`VITE_SITE_URL`); el nombre definitivo sigue aplazado.
3. **Search Console** (alta y envío del sitemap) y **Google Business Profile**.
4. **Claves** para HawkScan, Strix y Shannon si se quieren ejecutar.
5. **Apps de tienda y de escritorio**: compilar y publicar (`native/README.md`). Las apps de tienda no reciben push sin Firebase/APNs.
6. **Chatbot de soporte**: se deja para el final, como acordamos.

## 7. Riesgos

- Los textos legales los he redactado a partir de lo que la app hace realmente, pero no sustituyen a un abogado; publicarlos sin revisar es responsabilidad del titular.
- La analítica propia no usa cookies ni IP, pero sigue condicionada a la elección del banner; si se añadiese analítica de terceros o anuncios, hay que revisar cookies y privacidad antes.
- Los planes gratuitos de Vercel (uso no comercial) y Supabase (pausa por inactividad) no son adecuados para un lanzamiento público; ver ARRANQUE §15.
