# Inteligencia artificial en BuscoRoomie — puesta en marcha

Dos funciones, con filosofías muy distintas a propósito:

| | Asistente de perfil | Chatbot de soporte |
|---|---|---|
| **Quién lo usa** | Solo planes **Plus** y **Pro** | Todo el mundo |
| **Cómo funciona** | Modelo de lenguaje por API | Busca en un `.txt` de preguntas y respuestas |
| **Coste** | Céntimos al mes (o **0 €** con capa gratuita) | **0 €**, siempre |
| **Necesita internet a un tercero** | Sí | No |
| **Si se cae el proveedor** | Genera con plantillas locales | No le afecta |

---

## 1. Chatbot de soporte (no necesita configuración)

**Ya funciona.** No hay nada que instalar ni ninguna clave que pedir.

### Cómo funciona

1. El usuario abre la burbuja de ayuda (abajo a la derecha, en la web y dentro de la app).
2. El navegador descarga `public/faq/qa.<idioma>.txt` una sola vez y lo deja en caché.
3. Cuando el usuario escribe, el motor (`src/lib/faqBot.ts`) compara su pregunta con todas las de la base usando tres señales combinadas: solape de palabras ponderado por rareza, similitud de caracteres (tolera erratas) y parecido con cada pregunta concreta.
4. Si la mejor coincidencia supera el umbral de confianza, responde. Si no, dice con educación que no tiene esa información y ofrece el botón de escribir a `searchroomie@gmail.com`.

No hay IA generativa: **nunca se inventa nada**. Solo devuelve respuestas que tú has escrito.

### La base de conocimiento

`public/faq/qa.es.txt` y `public/faq/qa.en.txt`, con **137 entradas** y más de 290 formas distintas de preguntar. El formato es deliberadamente simple:

```
[id-unico]
P: ¿Es gratis?
P: ¿Tengo que pagar?
K: gratis, coste, precio
R: Sí, puedes usarla gratis y sin tarjeta...
```

- `P:` — cada forma de preguntar lo mismo. **Cuantas más pongas, mejor acierta.**
- `K:` — palabras clave sueltas (opcional).
- `R:` — la respuesta. Puede ocupar varias líneas.
- Las líneas con `#` son comentarios.

**Editar el chatbot es editar un `.txt`.** No hace falta tocar código ni volver a desplegar nada más que los archivos estáticos.

### Idiomas

Hay archivo propio para castellano e inglés. Los demás idiomas se resuelven así:

- Catalán, gallego y euskera → usan el archivo en castellano (proximidad léxica, funciona bien).
- Francés, alemán, italiano, árabe y chino → usan el inglés.

Los textos de la interfaz del chat (saludo, "no lo sé", botones) **sí están en los 10 idiomas**. Para tener también las respuestas en otro idioma, copia `qa.en.txt` como `qa.fr.txt`, tradúcelo y añade el código a `AVAILABLE` en `src/lib/faqBot.ts`. Nada más.

### Cómo mejora solo con el tiempo

Cada pregunta que el bot **no** sabe responder se guarda (sin identificar a nadie) en `faq_misses`. En el panel de administración → **Soporte** → *Preguntas sin respuesta* las ves agrupadas por frecuencia. Copias las que más se repiten al `.txt`, y el bot mejora. Coste: 0 €.

### Calidad medida

Sobre 45 preguntas de prueba:

- **45/45** preguntas sobre la app respondidas correctamente.
- **9/10** preguntas fuera de tema correctamente rechazadas con el mensaje de "no tengo esa información".

---

## 2. Asistente de perfil (necesita una clave)

Convierte cuatro ideas sueltas en tres propuestas de biografía, una nota de perfil de 0 a 100 y consejos concretos, todo en el idioma del usuario.

### Puesta en marcha con Groq (3 pasos)

Groq viene **configurado por defecto**: la URL y el modelo ya apuntan a él, así que lo único que falta es tu clave.

```bash
# 1. Ejecuta el SQL
#    Supabase → SQL Editor → pega y ejecuta supabase/schema_v15.sql

# 2. Pega tu clave de Groq (la que empieza por gsk_)
supabase secrets set AI_API_KEY=gsk_tu_clave_aqui

# 3. Despliega la función
supabase functions deploy profile-assistant
```

**Ya está.** No hace falta configurar nada más.

#### Cómo sacar la clave de Groq

1. Entra en **https://console.groq.com** y crea la cuenta (es gratis, sin tarjeta).
2. Ve a **API Keys → Create API Key**, ponle un nombre (`buscoroomie`).
3. **Cópiala en ese momento**: solo se muestra una vez. Empieza por `gsk_`.
4. Pégala en el comando del paso 2.

> ⚠️ La clave va **solo** como secreto de Supabase. Nunca la pongas en un archivo del proyecto, en el `.env` del frontend ni en GitHub: cualquiera que la vea puede gastar tu cuota.

#### Ajustes opcionales

```bash
supabase secrets set AI_MODEL=llama-3.1-8b-instant   # más rápido y barato
supabase secrets set AI_DAILY_LIMIT=15               # generaciones por usuario y día
```

### Cambiar de proveedor más adelante

El código no está atado a Groq: usa la API estándar de OpenAI, que casi todos implementan. Si algún día quieres moverte, son dos variables:

| Proveedor | `AI_BASE_URL` | `AI_MODEL` |
|---|---|---|
| **Groq** *(por defecto)* | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| OpenRouter | `https://openrouter.ai/api/v1` | `meta-llama/llama-3.3-70b-instruct:free` |
| DeepSeek | `https://api.deepseek.com` | `deepseek-chat` |
| Qwen (DashScope) | `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |

### Sin clave también funciona

Si no configuras nada, la Edge Function responde 503 y el cliente usa un **generador local de plantillas** (`localAssistant` en `src/services/aiService.ts`): monta la bio a partir de las ideas del usuario, calcula una nota heurística y da consejos. No es tan bueno como el modelo, pero funciona sin conexión, sin coste y sin dejar a nadie tirado. Lo mismo ocurre si el proveedor falla o se cae.

### Cómo está protegido

Esto importa, porque es lo único que cuesta dinero:

- **El plan se comprueba en el servidor**, con `effective_plan()` dentro de la Edge Function. Un usuario gratuito no puede llamarla ni manipulando el navegador.
- **El límite diario también es del servidor**: `consume_ai_credit()` es `SECURITY DEFINER`, así que el contador no se puede falsear desde el cliente.
- **La clave nunca sale del servidor.** Vive como secreto de Supabase, jamás en el bundle del navegador.
- **Datos mínimos**: se envía el texto que escribe el usuario y cuatro datos de contexto (edad, ciudad, ocupación, número de fotos). Nunca el correo, el teléfono ni el documento de identidad.

### Coste real

Con el modelo por defecto y 15 generaciones diarias por usuario de pago:

| Usuarios de pago | Generaciones/mes | Coste con Groq | Coste con DeepSeek |
|---|---|---|---|
| 50 | ~1.500 | 0 € (capa gratuita) | ~0,40 € |
| 500 | ~15.000 | 0 € o céntimos | ~4 € |
| 2.000 | ~60.000 | ~5-10 € | ~15 € |

En la práctica, cada generación son unos 1.500 tokens de entrada y salida. Groq aplica límites por minuto en su capa gratuita; si alguna vez se alcanzan, la función devuelve error y el cliente cae al generador local, así que el usuario nunca se queda sin respuesta.

Como solo lo usan quienes pagan, **la función se paga sola desde el primer suscriptor**.

### Salvaguardas de gasto

1. Pon un límite de gasto en el panel del proveedor. Esto es lo primero, antes que nada.
2. Baja `AI_DAILY_LIMIT` si ves consumo raro.
3. Vigila la sección **Actividad** del panel: los eventos te dicen cuánto se usa.

---

## 3. Qué ve el usuario al contratar un plan

En cuanto el plan pasa de gratuito a Plus o Pro, un trigger de la base de datos (`notify_plan_activated`, en `schema_v15.sql`) le crea automáticamente una notificación: **«¡Plan activado! Ya tienes el asistente de perfil con IA»**.

Al pulsarla llega a **`/app/ia`**, una pantalla que le explica el asistente en cinco pasos, le dice exactamente dónde está el botón (Perfil → Bio) y le lleva allí de un clic.

El trigger salta con cualquier vía de activación: Stripe, el panel de administración o un `UPDATE` manual. Y solo al **subir** desde gratuito, así que no molesta en cada renovación.

---

## 4. RGPD

- Nombra al proveedor de IA en la política de privacidad como encargado del tratamiento y firma su DPA.
- Elige región europea si el proveedor la ofrece.
- Comprueba que el proveedor **no entrena con tus datos** (Groq, DeepSeek y OpenRouter no lo hacen en sus condiciones de API).
- El chatbot va etiquetado como automático en su cabecera y en el pie del cuadro de texto: el usuario sabe en todo momento que no habla con una persona. Eso es lo que exige el reglamento europeo de IA para este tipo de sistemas.
- `faq_misses` guarda solo el texto de la pregunta y el idioma, sin vincularlo a ningún usuario.

---

## 4. Qué revisar cada cierto tiempo

- **Semanal**: panel → Soporte → *Preguntas sin respuesta*. Si algo se repite, al `.txt`.
- **Semanal**: panel → Soporte → tickets abiertos.
- **Mensual**: consumo en el panel del proveedor de IA.
- **Cuando cambies precios o funciones**: actualiza los `.txt`, o el bot dará información desfasada. Es el único mantenimiento serio que tiene.
