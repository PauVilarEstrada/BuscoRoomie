# BuscoRoomie — Futuras implementaciones (bloque diferido)

Cosas que quedaron a medias o pendientes de un rediseño más grande. Para darle caña otro día.

## 1. Match entre grupos completos en RoomMatch
Hoy el matching es persona a persona (y los grupos se ven entre sí como personas). Falta que un **grupo entero** funcione como una unidad que hace match con otro grupo o con quien busca habitación.

- Requiere tratar el grupo como "entidad candidata": una tarjeta de grupo con sus miembros, presupuesto combinado y zonas comunes.
- Nuevo tipo de swipe/decisión a nivel de grupo (¿quién decide en nombre del grupo? ¿mayoría, owner?).
- Match de grupo → chat que une a los dos grupos.
- Cambio de modelo mediano: tabla de "candidaturas de grupo" y lógica de consenso.

## 2. Modo pareja: integración profunda
El emparejamiento ya funciona (invitar/aceptar/deshacer, se ve en Configuración y hay tabla `couples`). Falta la parte "aparecer como una sola unidad":

- **Aparecer los dos juntos en RoomMatch** (una tarjeta de pareja).
- **Crear anuncios conjuntos** (si ambos ofrecen, o buscan juntos).
- **Compartir los chats** de la pareja (bandeja común).
- Decidir cómo cuentan los límites (¿compartidos o individuales?).
- Es un cambio parecido al de grupos: la pareja como entidad en el matching y en el chat.

## 3. Traducción de la landing al inglés
La app ya es bilingüe (ES/EN) y las **páginas legales** ya están en los dos idiomas. Falta pasar por `react-i18next` toda la **landing nueva** (hero, modalidades, planes, FAQ, etc.), que ahora está en español fijo. Es trabajo de extraer strings, no de lógica.

## 4. Modelo de negocio: NO gestionamos alquileres ni cobros entre usuarios
**Aclaración importante:** BuscoRoomie **solo pone en contacto a las personas**. No tenemos habitaciones, pisos ni casas, no cobramos fianzas ni primeros meses, y no somos parte de ningún contrato de alquiler. **El único cobro es la suscripción** (Plus/Pro) para tener más ventajas y conocer a más gente.

Por tanto, el "pago del primer mes / contrato en la app" que aparecía aquí **queda descartado**. Lo que sí tiene sentido a futuro, siempre en la línea de "solo conectamos":

- **Solicitudes formales** (ya implementado): el interesado se presenta y adjunta documentación; el anunciante acepta/rechaza. El acuerdo y el pago los cierran ellos **fuera** de la app.
- Opcional y sin tocar dinero: enlaces a recursos de terceros (modelos de contrato, seguros de impago) sin que la plataforma intermedie en el pago.

## 5. Integraciones externas — estado actual
- ✅ **Traducción de mensajes**: funciona **sin clave** usando LibreTranslate como fallback; si pones `DEEPL_API_KEY` usa DeepL (mejor calidad). Solo texto escrito.
- ✅ **Detección de fotos duplicadas**: hash perceptual (average hash) calculado en el cliente y guardado en `photos.ahash`; detecta la misma foto en otra cuenta y el panel admin lista duplicados. ⏳ La búsqueda inversa "en internet" sigue necesitando un tercero (TinEye/Google Vision).
- ✅ **Verificación de identidad (DNI)**: flujo completo — el usuario sube el documento a un bucket privado y el admin aprueba/rechaza desde `/admin`. ⏳ Automatizarlo con Veriff/Onfido queda pendiente.
- ✅ **Gustos musicales**: campo manual que desbloquea la insignia Melómano. ⏳ OAuth real de **Spotify** pendiente. **Instagram**: su API está tan restringida que lo sustituimos por subida manual de fotos (no se hará).
- ✅ **Moderación de imágenes**: Edge Function con **Sightengine** ya integrada (solo hay que poner `SIGHTENGINE_USER`/`SIGHTENGINE_SECRET`); sin claves, deja pasar.
- ✅ **Filtro "cerca de universidad"** (3 km) con selector y capa de universidades en el mapa. ⏳ **Isócronas reales** de transporte ("30 min en bus") siguen necesitando una API de rutas (OpenRouteService/Mapbox).

## 6. Pendientes menores — resueltos
- ✅ **Calendario de disponibilidad** visual con días libres/ocupados en la ficha del anuncio.
- ✅ **Tour virtual embebido**: se incrusta el reproductor (YouTube, Vimeo, Matterport, Kuula).
- ✅ **Insignias**: sistema completo de 10 insignias mostradas en tarjetas y en "Mis insignias".
- ⏳ **Capas de transporte reales** (metro/bus) en el mapa: falta una fuente de datos (GTFS/Overpass). Las universidades ya están.

Todo lo anterior está verificado compilando pero **no probado con datos reales**. El siguiente paso natural es montar Supabase, probar el flujo completo (ver `STARTUP.md`) y priorizar de esta lista según lo que pidan los primeros usuarios.
