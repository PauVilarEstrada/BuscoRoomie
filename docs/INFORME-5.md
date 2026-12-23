# Informe 5 — Chatbot de soporte

## 1. Qué se ha hecho

Asistente de ayuda en los 5 idiomas de la app (castellano, catalán, inglés, francés e italiano), disponible en cualquier pantalla (botón flotante en escritorio; icono de ayuda en la cabecera en móvil).

- **Base de conocimiento**: 229 entradas y **1.097 preguntas por idioma** (5.485 en total). Los ids son idénticos en los 5 idiomas, de modo que cada pregunta tiene su equivalente en todos. Sustituye a la anterior (142 entradas), que aún hablaba de planes Lite/Plus/Pro que ya no existen.
- **Cobertura**: qué es Convivo, ciudades y lista de espera, registro y cuenta (contraseña, doble factor, passkeys, sesiones, pausa y borrado), perfil y verificaciones, RoomMatch (límites, Super Like, Boost, Passport, modo pareja/amigos/Erasmus), Explorar y mapa, publicar y gestionar anuncios (caducidad de 14 días, solicitudes, pis verificado), chat y videollamada, embajadores y referidos, seguridad y estafas, privacidad y RGPD, instalación en iPhone/Android/ordenador, problemas técnicos, contacto y consejos de convivencia.
- **Verificadas contra el código**: los números de las respuestas (100 likes, 30 chats directos, 5 Super Likes, reinicio a las 11:00 de Madrid, Boost de 30 min, código SMS de 6 caracteres que caduca en 15 min, sesión de 30 días, invitaciones de 7 días, caducidad de anuncios cada 14 días y ocultación a los 3 días, aviso de precio por debajo del 60 % de la media, retención de 12 y 6 meses…). Se retiraron funciones que no existen (silenciar un chat concreto, borrar una conversación entera, traducir mensajes) y las respuestas indican lo que sí se puede hacer.
- **Motor**: `src/lib/faqBot.ts`, sin IA ni servicios externos; lee `public/faq/qa.<idioma>.txt` en el navegador y puntúa por palabras (con peso por rareza), bigramas de caracteres y similitud. Cualquier idioma que no sea de los 5 cae en inglés. Si nada se parece lo suficiente, el bot lo dice y ofrece el correo de contacto; esas preguntas se registran para el administrador.
- **Interfaz**: sugerencias iniciales actualizadas (`es-gratis`, `como-empiezo`, `verificacion-niveles`, `seguridad-quedadas`, `contacto`).

## 2. Por qué sin modelo de lenguaje

El plan previsto en el informe 2 usaba `pgvector` y un modelo de lenguaje externo. Se ha descartado porque contradice dos condiciones acordadas: **solo Vercel, Supabase y GitHub** y **todo gratuito**. Un modelo de lenguaje sería un tercer proveedor con coste por uso y enviaría preguntas de usuarios a un tercero. El motor actual cuesta 0 €, responde al instante, no envía datos a nadie y, al contestar solo con respuestas redactadas por nosotros, no puede inventar información (algo importante en temas legales y de seguridad). Su límite es que solo entiende lo que está escrito: una pregunta muy distinta a las recogidas obtiene el mensaje de «no lo sé».

## 3. Pruebas

`tests/faq.test.ts` (33 pruebas), dentro de la suite de la CI:

- ≥ 1.000 preguntas por idioma, ids sin repetir e idénticos entre idiomas, `{{email}}` resuelto en «contacto».
- Ninguna mención a planes de pago inexistentes.
- **Recuperación**: cada pregunta del archivo devuelve su propia entrada en primer lugar. Medido: es 99,9 %, ca 100 %, en 99,5 %, fr 99,9 %, it 100 % (el test exige ≥ 98 %). Esta prueba confirma que el motor encuentra lo que está escrito; no mide cómo redactarán los usuarios reales.
- 8 preguntas redactadas a mano, distintas de las del archivo, en los 5 idiomas, que deben dar la entrada correcta.
- Consultas ajenas al producto («quién ganó el mundial», «receta de paella», «capital de Australia»…): ninguna recibe respuesta.

Suite completa: **207 pruebas de API y unitarias pasan**; `tsc` y el build de producción, correctos. Comprobado en navegador (Chromium) que el widget abre y responde en los 5 idiomas.

Otros cambios en esta tanda:
- `tests/fraud.test.ts`: la prueba de fotos copiadas dependía de que la base no tuviera fotos idénticas de ejecuciones anteriores y fallaba al repetirla; ahora comprueba la distancia mínima registrada, sin depender de qué foto concreta coincide.
- `loadQa` recibe el correo de contacto como parámetro (el motor ya no importa `site.ts`, así se puede probar en la CI del servidor).

## 4. Qué falta y limitaciones

1. **Revisión nativa** de las respuestas en catalán, francés e italiano, igual que el resto de textos.
2. **Mejorar con uso real**: tras unas semanas, revisar *Admin → Soporte → preguntas sin respuesta* y añadir las variantes que escriban los usuarios en los 5 archivos.
3. Las respuestas sobre normativa (contratos de habitación, fianza, empadronamiento, reclamaciones ante autoridades de protección de datos) son orientativas y están formuladas como tales; conviene una revisión jurídica junto a los textos legales.
4. El motor no conversa: cada pregunta se responde de forma independiente y no recuerda el contexto de la anterior.
