# BuscoRoomie — Estudio de mercado (julio 2026)

Análisis de la competencia en búsqueda de habitación y compañeros de piso, qué funciones tienen, dónde encaja BuscoRoomie y qué faltaría para estar entre las mejores.

---

## 1. La competencia

### Badi (el referente directo)
Nacida en Barcelona en 2015, +4 millones de usuarios. Es "el Tinder de los compañeros de piso": swipe, algoritmo de compatibilidad por edad, gustos, aficiones y estilo de vida, perfiles verificados, sistema de reseñas y **solicitud de alquiler** (el casero acepta/rechaza y entonces se abre el chat). Modelo **freemium**: buscar y crear perfil es gratis, pero **contactar está limitado**; **Badi Gold** amplía contactos, da más visibilidad y filtros avanzados. Mensajería interna sin intercambiar datos personales.

### Idealista / Fotocasa
Gigantes del alquiler. No están centrados en el *compañero*, sino en el *anuncio*: enorme volumen de habitaciones, fichas de piso muy completas (m², planta, gastos, certificado energético), mapa y alertas por email. Su punto débil es que no hay "match" de personas ni compatibilidad de convivencia.

### SpareRoom / Roomster / Roomgo / Piso Compartido
Portales clásicos de pisos compartidos. Fuertes en volumen y filtros (por zona, precio, tipo de gente), con test de compatibilidad más o menos profundo y foros/comunidad. UX más de "listado" que de app moderna.

### Resumen del mercado
- El que **empareja personas** con swipe y algoritmo es **Badi**.
- Los que tienen **volumen y fichas ricas** son **Idealista/Fotocasa**.
- Nadie destaca claramente en **grupos que se forman desde cero**, ni en experiencia realmente moderna + compatibilidad profunda + herramientas de convivencia.

---

## 2. Comparativa de funciones

| Función | Badi | Idealista | SpareRoom/Roomster | **BuscoRoomie** |
|---|---|---|---|---|
| Swipe estilo Tinder | ✅ | ❌ | ❌ | ✅ |
| Algoritmo de compatibilidad | ✅ (medio) | ❌ | ⚠️ básico | ✅ (por hábitos: tabaco, mascotas, orden, horarios, ocupación) |
| Buscar grupo desde cero | ❌ | ❌ | ⚠️ | ✅ (chat grupal + invitación por enlace) |
| Fichas de piso ricas (m², planta, cert. energético…) | ⚠️ | ✅ | ✅ | ✅ |
| Mapa con filtros / dibujar zona | ⚠️ | ✅ | ⚠️ | ✅ (ciudades, geolocalización, polígono) |
| Chat en tiempo real + imágenes | ✅ | ⚠️ | ✅ | ✅ (+ "escribiendo…", doble check) |
| Reseñas entre usuarios | ✅ | ❌ | ⚠️ | ✅ (1-5★, 150 car.) |
| Verificación | ✅ (varios métodos) | ⚠️ | ⚠️ | ✅ email + teléfono (opcional) |
| Solicitudes formales con documentación | ✅ | ⚠️ | ⚠️ | ✅ (mensaje + nómina/aval + aceptar/rechazar) |
| Freemium con límites | ✅ | ✅ | ✅ | ✅ (Free/Plus/Pro con límites diarios) |
| Passport (otra ciudad) / Boost / Top Picks | ⚠️ | ❌ | ❌ | ✅ |
| Modo pareja | ❌ | ❌ | ❌ | ✅ (base) |
| Calculadora de gastos, reglas de casa, housewarming | ❌ | ❌ | ⚠️ | ✅ |
| Alertas de búsqueda (push + email) | ⚠️ | ✅ (email) | ✅ | ✅ |
| Pago del alquiler / contrato en la app | ❌ | ❌ | ❌ | ❌ (fuera de alcance: solo conectamos) |
| Grupos abiertos descubribles | ❌ | ❌ | ⚠️ | ✅ |
| Ficha de anuncio rica (estilo Idealista) | ⚠️ | ✅ | ✅ | ✅ (minimalista) |
| Mapa con capa de universidades | ❌ | ⚠️ | ❌ | ✅ |

✅ completo · ⚠️ parcial/limitado · ❌ no · ⏳ en BuscoRoomie: pendiente

---

## 3. Dónde gana BuscoRoomie hoy
- **Experiencia moderna** (swipe muy fluido, Super Like, Boost, Top Picks) al nivel de Badi, con **compatibilidad más explícita** (chips de "no fuma", "misma zona", % de match).
- **Grupos**: nadie los cubre bien; el chat grupal con invitación por enlace y herramientas de convivencia (reglas, housewarming, calculadora) es un diferenciador claro.
- **Herramientas de convivencia** que los portales no tienen: calculadora de gastos, reglas de la casa, comparador de habitaciones, reseñas.
- **Modelo de planes** claro y con extras tipo Tinder (Passport, Boost) que Badi solo cubre a medias.
- **Gratis de verdad lo esencial** (Badi limita el contacto en gratis; BuscoRoomie da likes/chats diarios).

## 4. Dónde nos llevan ventaja (a cerrar)
- **Volumen de anuncios**: Idealista/Badi tienen inventario enorme. Sin usuarios, el mejor producto no sirve → prioridad #1 es **captación** (SEO, referidos, acuerdos con universidades/colivings).
- **Confianza/verificación**: Badi verifica por varios canales y lleva años de reputación. Reforzar verificación (documento, y a futuro selfie si se decide) y moderación.
- **Cierre de la transacción**: ninguno cierra el alquiler dentro de la app; quien lo consiga primero (contrato + pago + fianza) se lleva el negocio. Es nuestra mayor oportunidad (ver `FUTURE.md`).

## 5. Qué implementar para estar entre las mejores (priorizado)

**Corto plazo (diferenciación + captación):**
1. **SEO de anuncios**: páginas públicas indexables de cada habitación/ciudad (Idealista vive de esto). Ya hay perfil público `/u/:id`; faltan landing por ciudad.
2. **Programa de referidos con recompensa real** (ya implementado: días premium) + campañas en universidades.
3. **Test de compatibilidad más profundo** (cuestionario ampliado) y mostrar el "por qué encajáis" con más detalle.
4. **Verificación reforzada** (insignia destacada, y opcionalmente documento).

**Medio plazo:**
5. **Match entre grupos completos** y **modo pareja profundo** (ver `FUTURE.md`).
6. **Calendario de disponibilidad** real y **tour virtual** embebido (ya iniciados).
7. Reforzar el **algoritmo** con datos de qué matches acaban en conversación real.

> Nota de modelo: BuscoRoomie **solo conecta personas**. No gestiona alquileres ni cobros entre usuarios; el único ingreso es la **suscripción**. Por eso no perseguimos "pago/contrato en la app" (a diferencia de lo que podría hacer una inmobiliaria): nuestro foco es ser el mejor sitio para *encontrar* con quién vivir, no para firmar el alquiler.

**Largo plazo (foso competitivo):**
8. **Reputación y reseñas verificadas** de ex-roomies (confianza = retención).
9. **Integraciones**: seguros de impago, suministros (luz/internet) con comisión, mudanzas.
10. **Datos y recomendación**: mejorar el algoritmo con lo que de verdad acaba en convivencia (no solo en match).

---

## 6. Conclusión
BuscoRoomie ya iguala o supera a Badi en **experiencia y herramientas de convivencia**, y añade cosas que **nadie** cubre bien (grupos, modo pareja, calculadora/reglas). Las dos batallas que definen quién gana este mercado son **captación de usuarios** (volumen) y **cerrar la transacción dentro de la app** (contrato + pago). Si BuscoRoomie ejecuta esas dos, tiene argumentos de sobra para estar entre las mejores.

---

Sources:
- [Las 5 mejores apps para encontrar compañero de piso en España (Ranking 2026) — BeRoomie](https://beroomie.app/es/blog/las-5-mejores-apps-encontrar-companero-piso-espana-2026)
- [Idealista, Fotocasa, Badi… ¿Cuál es la mejor app? — BeRoomie](https://beroomie.app/es/blog/idealista-fotocasa-badi-mejor-app-encontrar-habitacion-espana)
- [Mejores apps para buscar compañeros de piso — OCU](https://www.ocu.org/vivienda-y-energia/comprar-vender-alquilar/consejos/apps-para-buscar-companeros-piso)
- [Badi: an app to list your spare room or find your perfect roommate — Newline](https://newline.tech/badi-an-app-to-list-your-spare-room-or-find-your-perfect-roommate/)
- [Find your next roommate with Badi — ShBarcelona](https://www.shbarcelona.com/blog/en/badi/)
