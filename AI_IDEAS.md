# Inteligencia Artificial en BuscoRoomie — análisis y hoja de ruta

Documento de decisión: qué IA tiene sentido meter, cuánto cuesta, dónde vive (local, cloud o navegador), qué gana el usuario y qué ganas tú.

---

## 0. La conclusión primero

**No hagas un modelo propio.** Entrenar machine learning o deep learning desde cero necesita algo que hoy no tienes: **datos**. Un modelo de recomendación necesita decenas de miles de swipes para superar a las reglas que ya has programado. Sin usuarios no hay datos, sin datos no hay modelo.

**Empieza por API.** Llamas a un modelo que ya existe, pagas por uso, y con 3-4 funciones bien elegidas la app parece muchísimo más lista de lo que es. Coste inicial: prácticamente cero.

**Guarda los datos desde el día uno** para que dentro de 12-18 meses sí puedas entrenar algo propio que sea una ventaja competitiva real.

Orden recomendado:

| Fase | Cuándo | Qué |
|---|---|---|
| **1** | Ahora, antes de lanzar | Asistente de perfil, resumen de compatibilidad, moderación de texto |
| **2** | 1-3 meses | Chatbot de soporte con RAG, buscador en lenguaje natural |
| **3** | 3-6 meses | Detección de estafas, resumen de conversación, sugerencias de precio |
| **4** | 12+ meses, con datos | Modelo de recomendación propio entrenado con tus swipes |

---

## 1. Las tres formas de meter IA

### A) API de un proveedor (recomendado para empezar)

Llamas a OpenAI, Anthropic, Google o Mistral desde una Edge Function de Supabase. El modelo vive en su servidor.

- **Ventajas:** cero infraestructura, calidad altísima desde el minuto uno, multiidioma nativo (crítico con tus 10 idiomas), lo montas en horas.
- **Inconvenientes:** pagas por uso, dependes de un tercero, los datos salen de tu servidor (importante para el RGPD — ver sección 6).
- **Coste real:** con modelos pequeños (GPT-4o mini, Claude Haiku, Gemini Flash) hablamos de **0,10-0,50 € por cada 1.000 llamadas**. Con 1.000 usuarios activos generando 5 llamadas al mes: **~3-8 €/mes**. Nada.

### B) Modelo pequeño en el navegador del usuario

Se ejecuta con `transformers.js` o WebGPU en el propio móvil del usuario. Sirve para tareas pequeñas: clasificar texto, calcular *embeddings*, detectar idioma.

- **Ventajas:** **coste 0 €** por uso, funciona sin conexión, los datos nunca salen del dispositivo (regalo para la privacidad y el RGPD).
- **Inconvenientes:** descarga inicial de 5-50 MB, lento en móviles antiguos, solo tareas simples.
- **Dónde encaja aquí:** ya lo estás haciendo sin darte cuenta — el hash perceptual de fotos para detectar duplicados es exactamente esta filosofía.

### C) Modelo propio alojado por ti (evitar de momento)

Un Llama o Mistral en un servidor con GPU, o un modelo de recomendación entrenado por ti.

- **Coste:** una GPU en la nube son **150-400 €/mes** encendida 24/7. Serverless (Replicate, Modal) baja a decenas de euros pero con arranque en frío de segundos.
- **Veredicto:** no tiene ningún sentido hasta que el gasto en APIs supere los 300 €/mes, cosa que con tu volumen tardará mucho.

---

## 2. Ideas concretas, ordenadas por relación valor/esfuerzo

### 🥇 1. Asistente de perfil ("hazme el perfil bonito")

El mayor problema real de estas apps: la gente escribe bios de tres palabras y no consigue matches.

El usuario escribe cuatro cosas sueltas o responde tres preguntas, y la IA le devuelve **dos o tres propuestas de bio** con su tono, en su idioma. También le da una **nota de perfil** con consejos concretos: "te faltan fotos con luz natural", "no dices nada de tus horarios, y es lo que más miran".

- **Para el usuario:** deja de estar en blanco delante de un formulario. Perfil mejor = más matches.
- **Para ti:** perfiles completos hacen que *todo* el algoritmo funcione mejor. Es la mejora de calidad de datos más barata que puedes comprar. Además es un momento "wow" en el onboarding, que es donde más gente abandona.
- **Coste:** ~0,0005 € por generación. 10.000 usuarios nuevos = **5 €**.
- **Esfuerzo:** bajo. Una Edge Function y un botón en el onboarding.
- **Riesgo:** que todas las bios suenen igual. Se arregla pidiendo variedad de tono y dejando que el usuario edite siempre.

### 🥇 2. Compatibilidad explicada en lenguaje natural

Ya calculas un porcentaje. La IA lo convierte en una frase humana:

> "Encajáis mucho en horarios y ambos sois de tener la casa recogida. Ojo: ella tiene gato y tú pusiste que prefieres pisos sin mascotas."

- **Para el usuario:** entiende *por qué* le enseñas a esa persona. Confianza en el algoritmo.
- **Para ti:** es tu mayor diferencia frente a Idealista y Badi. Es lo que te hace parecer inteligente.
- **Truco importante:** **no llames a la IA en cada tarjeta**. Genera la frase solo cuando el usuario abre el perfil completo, y guárdala en la base de datos (`profile_a + profile_b`). Así se paga una vez.
- **Coste:** ~0,0003 € por par. Perfectamente asumible.
- **Alternativa a coste cero:** plantillas de texto rellenadas con los datos. Queda un 80% igual de bien. Empieza por aquí y sube a IA si ves que aporta.

### 🥈 3. Chatbot de soporte con RAG

Un chat de ayuda que responde sobre *tu* app: cómo cancelar la suscripción, por qué no le salen perfiles, cómo funciona el modo pareja. RAG significa que le das tu documentación como contexto, así que no se inventa respuestas.

- **Para el usuario:** respuesta al instante a las 3 de la mañana, en su idioma.
- **Para ti:** **esto es lo que más te ahorra a ti personalmente.** Si estás solo, contestar `searchroomie@gmail.com` te va a comer las tardes. El bot filtra el 70-80% de las preguntas repetidas y solo te escalan las de verdad.
- **Coste:** ~0,001 € por conversación. Con 2.000 conversaciones al mes: **2 €**.
- **Esfuerzo:** medio. Necesitas una tabla con `pgvector` (Supabase lo trae) con tu documentación troceada, y un widget de chat.
- **Regla de oro:** el bot debe poder decir "esto no lo sé, te paso con el equipo" y abrir un ticket automáticamente en tu panel. Un bot que no sabe rendirse enfada más de lo que ayuda.

### 🥈 4. Búsqueda en lenguaje natural

En vez de tocar ocho filtros: *"habitación en Gracia por menos de 500, con gente tranquila, que admitan gatos, a partir de septiembre"* → la IA lo convierte en el JSON de filtros que tu buscador ya entiende.

- **Para el usuario:** en móvil, escribir una frase es infinitamente más cómodo que quince toques.
- **Para ti:** dato buenísimo — verás **qué busca la gente de verdad**, incluido lo que tu app aún no ofrece. Eso es tu hoja de ruta de producto gratis.
- **Coste:** ~0,0002 € por búsqueda.
- **Esfuerzo:** bajo-medio. Es traducción de texto a JSON, la tarea donde los modelos pequeños casi no fallan.

### 🥉 5. Detección de estafas y perfiles falsos

Un modelo que analiza el texto de bios y mensajes buscando los patrones clásicos: pedir dinero por adelantado, sacar la conversación fuera de la app enseguida, "estoy en el extranjero, te envío las llaves por mensajería", enlaces raros.

- **Para el usuario:** es literalmente protegerle el dinero. Las estafas de alquiler son *el* problema del sector.
- **Para ti:** menos denuncias que gestionar a mano y, sobre todo, protección reputacional. Una estafa sonada en prensa hunde una app joven.
- **Coste:** aquí conviene el **modelo pequeño local o un clasificador propio**, porque analizar todos los mensajes por API sí sale caro. Empieza con reglas y palabras clave (coste 0), y sube a IA solo los casos dudosos.
- **Nota legal:** anúncialo en la política de privacidad. Analizar mensajes para seguridad es legítimo, pero hay que declararlo.

### 🥉 6. Moderación de texto

Ya tienes moderación de imágenes. Faltan las bios y los mensajes: insultos, discriminación ("no extranjeros"), datos de contacto en bios para saltarse la app.

- **Coste:** la API de moderación de OpenAI es **gratuita**. Sin excusa.
- **Esfuerzo:** muy bajo. Una llamada antes de guardar una bio.

### 💡 7. Resumen de conversación

Después de 40 mensajes: *"Habéis quedado en visitar el piso el jueves a las 18:00. Queda por aclarar si la fianza es de uno o dos meses."*

- **Para el usuario:** cuando hablas con seis personas a la vez, se te olvida todo. Esto es muy útil de verdad.
- **Para ti:** **candidato ideal a función Pro.** Es visible, se percibe como cara y justifica la suscripción.
- **Cuidado:** leer conversaciones privadas es delicado. Que sea **opt-in explícito** y solo bajo petición del usuario, nunca automático.

### 💡 8. Precio sugerido para quien publica

Al publicar una habitación, la IA (o simplemente estadística sobre tus propios datos) le dice: *"Habitaciones parecidas en tu zona están entre 420 y 480 €. Has puesto 550, vas a recibir menos solicitudes."*

- **Para el usuario que publica:** alquila más rápido.
- **Para el que busca:** precios más realistas en toda la plataforma.
- **Para ti:** más anuncios que se cierran = más historias de éxito = mejor boca a boca.
- **Coste:** **0 €** al principio. Esto es media, mediana y desviación sobre tu tabla, no hace falta IA. Ya tienes `zone_avg_price()`.

### 💡 9. Fotos: descripción automática y verificación de coherencia

Un modelo de visión mira las fotos del piso y genera etiquetas ("cocina reformada", "mucha luz natural", "terraza") y comprueba que lo que se ve concuerda con lo que dice el anuncio.

- **Para el usuario:** accesibilidad (texto alternativo real) y búsqueda por características visuales.
- **Para ti:** anuncios más ricos sin pedirle nada al usuario, y mejor SEO.
- **Coste:** ~0,001-0,003 € por imagen. Con 10.000 fotos: **10-30 €**. Se hace una sola vez al subirla.

### 🔮 10. Recomendador propio (el largo plazo)

Aquí sí entra el machine learning de verdad: un modelo entrenado con tus swipes que aprende qué le gusta a cada usuario más allá de lo que declara en el formulario. Filtrado colaborativo, o *embeddings* de usuario y *two-tower model*.

- **Requisito:** mínimo **50.000-100.000 swipes** con resultado conocido. Antes de eso, tus reglas ponderadas rendirán igual o mejor.
- **Coste de entrenar:** sorprendentemente bajo, 10-50 € en GPU puntual. Lo caro es el tiempo de desarrollo.
- **Para ti:** **esta es la única IA de esta lista que nadie te puede copiar**, porque depende de tus datos. Es la ventaja competitiva de verdad.
- **Qué hacer hoy:** nada más que **guardar bien los datos**. Cada swipe con su contexto (qué se le mostró, en qué posición, qué puntuación tenía, qué hizo, si luego hubo conversación). Ese registro es tu activo. Si no lo guardas ahora, dentro de un año empezarás de cero.

---

## 3. Qué te recomiendo hacer

**Antes de lanzar** (coste ~5 €/mes, un fin de semana de trabajo):

1. Moderación de texto — es gratis, no hay razón para no tenerla.
2. Asistente de perfil — el que más impacto tiene en la calidad de tu app.
3. Compatibilidad explicada — empieza con plantillas, sube a IA después.
4. **Registro completo de swipes** — no es IA, pero es el cimiento de toda la IA futura.

**Al mes o dos, cuando tengas usuarios reales:**

5. Chatbot de soporte — cuando el correo empiece a doler.
6. Búsqueda en lenguaje natural.

**Cuando haya volumen:**

7. Antiestafas, resumen de conversación (como función Pro), etiquetado de fotos.

**A los 12-18 meses:** recomendador propio.

---

## 4. Costes en números

Escenario de 1.000 usuarios activos al mes, con modelos pequeños tipo GPT-4o mini o Gemini Flash:

| Función | Llamadas/mes | Coste/mes |
|---|---|---|
| Moderación de texto | 20.000 | **0 €** (gratis) |
| Asistente de perfil | 1.500 | ~1 € |
| Compatibilidad explicada (cacheada) | 8.000 | ~3 € |
| Chatbot de soporte | 2.000 | ~2 € |
| Búsqueda natural | 5.000 | ~1 € |
| Etiquetado de fotos | 3.000 | ~5 € |
| **Total** | | **~12 €/mes** |

Con 10.000 usuarios: **~100-120 €/mes**. Se cubre con **~35 suscripciones Pro**. Es sostenible.

**Cómo no llevarte un susto:**

- Pon un límite de gasto en el panel del proveedor. Innegociable.
- **Cachea todo lo que se pueda repetir** (compatibilidad, descripciones de fotos, respuestas frecuentes del bot).
- Límite por usuario y día en las funciones generativas, igual que con los likes.
- Reserva las funciones caras (resumen de conversación) para los planes de pago. Se paga sola y da valor a la suscripción.
- Usa siempre el modelo más pequeño que resuelva la tarea. Para convertir texto en JSON no necesitas el modelo grande.

---

## 5. Dónde vive cada cosa

**Nunca llames a la API desde el navegador.** Expondrías tu clave y cualquiera podría gastarte el saldo. Todo pasa por una **Edge Function de Supabase**, que ya tienes montadas: guarda la clave como secreto, comprueba quién es el usuario, aplica su límite y llama al proveedor.

```
Navegador → Edge Function (Deno) → API del modelo
              ↑ clave secreta, autenticación y límite por usuario
```

Para lo local en navegador (`transformers.js`), cárgalo siempre en diferido, nunca en el arranque, para no cargarte el rendimiento que tanto te ha costado optimizar.

---

## 6. RGPD — importante, estás en España

- **Encargado del tratamiento:** el proveedor de IA lo es. Necesitas firmar su DPA (todos los grandes lo ofrecen) y **nombrarlo en tu política de privacidad**.
- **Dónde se procesa:** elige región europea si el proveedor la ofrece. Simplifica mucho el papeleo.
- **Que no entrenen con tus datos:** todos los planes de pago para empresas lo garantizan por defecto. Verifícalo.
- **Decisiones automatizadas:** el artículo 22 del RGPD limita las decisiones puramente automáticas con efecto significativo. Recomendar perfiles no lo es. **Expulsar a alguien por lo que diga un modelo, sí lo puede ser** → toda decisión de baneo debe pasar por revisión humana. Tu panel ya funciona así, mantenlo.
- **Minimiza:** manda el texto justo. Para moderar una bio no hace falta enviar el nombre, el teléfono ni el email.
- **Reglamento de IA de la UE:** las funciones que planteas son de riesgo bajo. Solo exige **transparencia**: que el usuario sepa cuándo habla con una IA. Etiqueta el chatbot claramente y marca las bios generadas como sugerencias.

---

## 7. Mi apuesta si tuviera que elegir solo dos

1. **Asistente de perfil.** Ataca el problema número uno de la app (perfiles vacíos), se nota desde el primer minuto, cuesta calderilla y mejora todo lo demás en cascada.
2. **Chatbot de soporte.** No es el más vistoso, pero es el que te devuelve *tu* tiempo. Vas a estar tú solo contestando correos a las 24 horas los 7 días de la semana que acabas de prometer en la landing.

La compatibilidad explicada es la más llamativa para vender, pero puedes conseguir el 80% del efecto con plantillas y cero euros. Empieza por ahí y comprueba si la IA merece el salto.
