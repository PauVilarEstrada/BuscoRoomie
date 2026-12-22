import type { LegalSet } from "./types";

// Marcadores: {holder} {holderId} {address} {email} {domain}. No constituyen asesoramiento jurídico: revísalos con un profesional antes de publicar.
export const es: LegalSet = {
  notice: {
    title: "Aviso legal",
    intro: "Información general del sitio web y de su titular, conforme al artículo 10 de la Ley 34/2002 de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE).",
    sections: [
      { h: "1. Titular del sitio", p: ["Titular: {holder}.", "NIF/CIF: {holderId}.", "Domicilio: {address}.", "Correo electrónico de contacto: {email}.", "Sitio web: {domain}."] },
      { h: "2. Actividad", p: ["Convivo es una plataforma gratuita que pone en contacto a personas que buscan habitación, ofrecen una habitación o quieren formar un grupo para alquilar un piso. Convivo no es una agencia inmobiliaria, no interviene en los contratos de alquiler ni cobra comisiones por ellos."] },
      { h: "3. Condiciones de uso", p: ["El acceso y uso del sitio atribuye la condición de usuario e implica la aceptación de este Aviso legal, de los Términos de uso y de la Política de privacidad. El usuario se compromete a usar el sitio conforme a la ley, la buena fe y el orden público."] },
      { h: "4. Propiedad intelectual e industrial", p: ["El diseño, el código, los textos, los logotipos y demás elementos del sitio son del titular o se usan con licencia, y están protegidos por la normativa de propiedad intelectual e industrial. No se permite su reproducción, distribución o transformación sin autorización expresa.", "Los contenidos que publican los usuarios (fotos, textos, mensajes) siguen siendo suyos; al publicarlos conceden a Convivo la licencia limitada que se describe en los Términos de uso."] },
      { h: "5. Responsabilidad", p: ["El titular no garantiza la exactitud de los anuncios ni de los perfiles publicados por los usuarios, ni responde de los acuerdos que estos alcancen entre sí. Aplica medidas de verificación y moderación, pero no puede controlar toda la información.", "El titular no responde de interrupciones del servicio por causas técnicas ni de enlaces a sitios de terceros, cuyo contenido no controla."] },
      { h: "6. Notificación de contenidos ilícitos", p: ["Si detectas contenido que vulnere la ley o tus derechos, usa el botón de denunciar de la aplicación o escribe a {email} indicando el contenido y el motivo. Lo revisaremos con la mayor brevedad."] },
      { h: "7. Legislación y jurisdicción", p: ["Este Aviso legal se rige por la legislación española. Para cualquier controversia, y si eres consumidor, podrás acudir a los juzgados que correspondan a tu domicilio conforme a la normativa de consumidores y usuarios."] },
    ],
  },
  privacy: {
    title: "Política de privacidad",
    intro: "Aquí te explicamos, sin letra pequeña, qué datos tratamos, para qué, con quién los compartimos y qué derechos tienes según el Reglamento (UE) 2016/679 (RGPD) y la Ley Orgánica 3/2018 (LOPDGDD).",
    sections: [
      { h: "1. Responsable del tratamiento", p: ["{holder}, NIF/CIF {holderId}, con domicilio en {address}. Contacto para cualquier cuestión de privacidad: {email}."] },
      { h: "2. Qué datos tratamos", p: [
        "Cuenta: correo electrónico y contraseña (guardada solo como huella cifrada irreversible), y los datos de seguridad de la cuenta (verificación en dos pasos, llaves de acceso/passkeys, sesiones abiertas).",
        "Perfil que tú rellenas: nombre, fecha de nacimiento, ubicación, género, ocupación, descripción, preferencias de convivencia, fotos y, si los añades, Instagram, teléfono y vídeo de presentación.",
        "Anuncios de habitaciones: dirección aproximada, precio, características, fotos y disponibilidad.",
        "Verificaciones opcionales: documento de identidad (se guarda en un espacio privado y solo lo ve el equipo de revisión) y, para verificar un piso, una foto hecha desde allí con su ubicación, que se usa una sola vez para comprobar la dirección.",
        "Uso de la plataforma: likes, matches, mensajes, notas de voz y fotos enviadas en el chat, solicitudes de habitación, visitas, reseñas, favoritos, búsquedas guardadas, bloqueos y denuncias.",
        "Datos técnicos: dirección IP, tipo de navegador y un identificador aleatorio del dispositivo (guardado solo como huella cifrada) para la seguridad de la cuenta, avisarte de inicios de sesión desde dispositivos nuevos y detectar fraudes y cuentas duplicadas. Registros de errores de la aplicación.",
        "Estadísticas de uso agregadas y anónimas (visitas a páginas y eventos), sin cookies ni identificadores personales.",
      ] },
      { h: "3. Para qué y con qué base legal", p: [
        "Prestarte el servicio (crear tu cuenta, mostrarte perfiles compatibles, permitir el chat, las solicitudes y las visitas): ejecución del contrato (art. 6.1.b RGPD).",
        "Seguridad, prevención del fraude y de las estafas, detección de abusos, moderación y cumplimiento de límites anti-spam: interés legítimo (art. 6.1.f).",
        "Verificar tu identidad o tu piso, enviarte avisos push y usar tu ubicación cuando lo permites: consentimiento (art. 6.1.a), que puedes retirar en cualquier momento sin que afecte a lo anterior.",
        "Correos del servicio (confirmación de email, recuperación de contraseña, avisos de seguridad, recordatorios de visitas): ejecución del contrato y obligaciones de seguridad. El resumen semanal y los avisos opcionales los puedes desactivar en Ajustes.",
        "Responder a tus consultas de contacto y soporte: interés legítimo y ejecución de medidas precontractuales.",
        "Cumplir obligaciones legales y atender requerimientos de autoridades: art. 6.1.c.",
      ] },
      { h: "4. Decisiones automatizadas", p: ["El porcentaje de compatibilidad y el orden de los perfiles se calculan automáticamente a partir de las preferencias que indicas; el detector de mensajes sospechosos solo muestra un aviso. Ninguna de estas funciones produce efectos jurídicos sobre ti. Las decisiones de verificación, bloqueo o expulsión las toma una persona."] },
      { h: "5. Quién más accede a tus datos", p: [
        "Tu perfil, tus fotos y tu anuncio los ven otros usuarios de la plataforma según el funcionamiento del servicio. Los mensajes del chat solo los ven los participantes.",
        "Encargados del tratamiento: Supabase (base de datos, almacenamiento de archivos y avisos en tiempo real, en la Unión Europea), Vercel (alojamiento de la web y de la API) y el proveedor de correo que usa el titular para enviar los mensajes del servicio. Con ellos existe un contrato de encargo conforme al art. 28 RGPD.",
        "Cuando hacemos una videollamada, el audio y el vídeo van directamente entre los dos dispositivos; para conectarlos se usa un servidor STUN que conoce tu dirección IP. El mapa usa teselas de OpenStreetMap/CARTO y la búsqueda de direcciones pasa por nuestro servidor, que no revela tu IP.",
        "No vendemos tus datos ni los usamos para publicidad personalizada sin tu consentimiento. Si se activan anuncios, se mostrarán con tu consentimiento previo (ver Política de cookies).",
      ] },
      { h: "6. Transferencias internacionales", p: ["Algunos proveedores (por ejemplo, el alojamiento) pueden tratar datos fuera del Espacio Económico Europeo. En ese caso se apoyan en las garantías del RGPD: decisión de adecuación, Marco de Privacidad de Datos UE-EE. UU. o cláusulas contractuales tipo."] },
      { h: "7. Cuánto tiempo los conservamos", p: [
        "Mientras mantengas tu cuenta. Si la eliminas desde Ajustes, borramos tu perfil, fotos, mensajes, matches y notificaciones, y los archivos privados.",
        "Registros de seguridad (inicios de sesión, auditoría, dispositivos): 12 meses. Registros de errores resueltos: 6 meses. Estadísticas agregadas: sin datos personales.",
        "Tras el borrado podemos conservar bloqueados los datos imprescindibles para atender reclamaciones durante los plazos de prescripción legales, y la huella de una identidad expulsada para impedir que vuelva a registrarse.",
      ] },
      { h: "8. Tus derechos", p: [
        "Puedes ejercer los derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad, y retirar tu consentimiento, escribiendo a {email}. Desde Ajustes puedes además editar tu perfil, descargar todos tus datos en un archivo JSON y eliminar tu cuenta.",
        "Responderemos en el plazo de un mes. Si crees que no hemos tratado bien tus datos, puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).",
      ] },
      { h: "9. Menores", p: ["Convivo es solo para personas de 16 años o más. Si detectamos una cuenta de una persona menor, la eliminaremos."] },
      { h: "10. Seguridad", p: ["Cifrado en tránsito (HTTPS), contraseñas con algoritmos de derivación de claves, sesiones con cookies protegidas, verificación en dos pasos y llaves de acceso opcionales, aislamiento de los datos de cada usuario en la base de datos y archivos privados con enlaces temporales. Si ocurriera una brecha que suponga un riesgo para ti, te lo comunicaremos conforme a la ley."] },
      { h: "11. Cambios en esta política", p: ["Si la modificamos de forma relevante, te avisaremos en la aplicación o por correo. La fecha de la última revisión figura en la cabecera."] },
    ],
  },
  cookies: {
    title: "Política de cookies y almacenamiento",
    intro: "Convivo usa solo el almacenamiento imprescindible para que la aplicación funcione y para recordar tus preferencias. No usamos cookies de seguimiento ni de publicidad personalizada sin tu consentimiento.",
    sections: [
      { h: "1. Qué es y qué usamos", p: ["Las cookies y tecnologías similares (almacenamiento local del navegador, caché de la aplicación) guardan información en tu dispositivo. A continuación tienes todo lo que usamos."] },
      { h: "2. Estrictamente necesarias (no requieren consentimiento)", p: [
        "__Host-cv_sid · cookie · 30 días · Mantiene tu sesión iniciada. Es segura (solo HTTPS) y no accesible desde scripts.",
        "cv-device · almacenamiento local · hasta que lo borres · Identificador aleatorio del dispositivo para la seguridad de tu cuenta y los avisos de inicios de sesión nuevos.",
        "br-consent · almacenamiento local · hasta que lo cambies · Recuerda tu elección sobre cookies.",
        "Caché de la aplicación (service worker) · hasta que se actualice · Permite instalarla y abrirla rápido.",
      ] },
      { h: "3. De preferencias (se activan al usarlas)", p: [
        "br-lang · almacenamiento local · Idioma elegido.",
        "br-theme · almacenamiento local · Tema claro u oscuro.",
        "cv-first-steps-dismissed, br-onboarding, cv-contract-* · almacenamiento local · Recuerdan que has cerrado la guía de primeros pasos, el progreso del alta y los borradores del contrato.",
        "br-ref, br-join-token, br-pair-token, cv-login-logged · almacenamiento de sesión · Solo durante la visita: aplican invitaciones y evitan registrar la misma conexión varias veces.",
      ] },
      { h: "4. Analítica", p: ["Medimos visitas y uso con un sistema propio, sin cookies, sin identificadores y sin guardar tu IP: solo contadores agregados (página, fecha, tipo de dispositivo, idioma y sitio de procedencia). Si eliges «Solo necesarias» o tu navegador envía la señal «No rastrear» (DNT) o Global Privacy Control, dejamos de contar tu visita."] },
      { h: "5. De terceros", p: [
        "Por defecto no cargamos publicidad ni analítica de terceros.",
        "Mapa: las imágenes del mapa las sirven OpenStreetMap y CARTO, que reciben tu IP al verlas.",
        "Vídeos de presentación de un anuncio (YouTube en modo de privacidad mejorada o Vimeo): solo se cargan cuando abres un anuncio que los incluye, y pueden guardar sus propias cookies.",
        "Publicidad (Google AdSense): si se activa, solo se cargará si aceptas «Aceptar todas»; con «Solo necesarias» se mostrarán, en su caso, anuncios no personalizados.",
      ] },
      { h: "6. Cómo cambiar tu elección o borrar los datos", p: ["Puedes cambiar tu elección con el botón de abajo en cualquier momento, y borrar el almacenamiento desde los ajustes de tu navegador (la sesión se cerrará)."] },
    ],
  },
  terms: {
    title: "Términos de uso",
    intro: "Estas condiciones regulan el uso de Convivo. Al crear una cuenta o usar la plataforma las aceptas. Léelas con calma: son cortas y claras.",
    sections: [
      { h: "1. Qué es Convivo", p: ["Una plataforma gratuita para encontrar habitación, ofrecer una habitación o formar un grupo para alquilar. Convivo solo pone en contacto a las personas: no es parte de los acuerdos entre ellas, no es una inmobiliaria, no gestiona pagos, fianzas ni contratos y no garantiza que una habitación esté disponible ni que un usuario cumpla lo que dice."] },
      { h: "2. Tu cuenta", p: ["Debes tener 16 años o más y facilitar datos veraces. Eres responsable de tu contraseña y de lo que ocurra en tu cuenta; te recomendamos activar la verificación en dos pasos. Solo se permite una cuenta por persona."] },
      { h: "3. Reglas de conducta", p: [
        "No está permitido: publicar anuncios falsos, engañosos o de pisos que no puedes ofrecer; pedir dinero, fianzas o reservas antes de que se vea el piso y se firme un contrato; suplantar a otra persona; discriminar, acosar, amenazar o enviar contenido ofensivo, sexual o ilegal; hacer spam, usar bots o recopilar datos de otros usuarios; intentar eludir la seguridad o los límites del servicio.",
        "Los anuncios no pueden contener condiciones discriminatorias por motivos protegidos por la ley.",
      ] },
      { h: "4. Verificaciones e insignias", p: ["Las insignias (email, teléfono, identidad, piso verificado, reseñas) indican que se han hecho ciertas comprobaciones, pero no son una garantía sobre la persona ni sobre el piso. Visita siempre el piso antes de pagar nada."] },
      { h: "5. Tus contenidos", p: ["Los contenidos que publiques son tuyos. Nos concedes una licencia gratuita, no exclusiva y limitada para alojarlos, mostrarlos a otros usuarios según el funcionamiento del servicio y adaptarlos técnicamente (por ejemplo, comprimir las fotos). Garantizas que tienes derecho a publicarlos y que no vulneran derechos de terceros."] },
      { h: "6. Moderación y denuncias", p: ["Puedes denunciar y bloquear a cualquier usuario. Revisamos las denuncias y podemos retirar contenidos, limitar funciones, suspender o expulsar cuentas que incumplan estas condiciones, avisándote cuando sea posible. Una cuenta expulsada puede tener bloqueado su registro de nuevo."] },
      { h: "7. Disponibilidad y cambios", p: ["Trabajamos para que el servicio funcione de forma continua, pero puede haber interrupciones o cambios. Podemos modificar o retirar funciones; si hacemos cambios relevantes en estas condiciones, te lo comunicaremos."] },
      { h: "8. Responsabilidad", p: ["Convivo se ofrece «tal cual» y sin coste. Salvo en lo que la ley no permita excluir (en especial, la responsabilidad por dolo o negligencia grave y los derechos irrenunciables de los consumidores), no respondemos de los daños derivados de los acuerdos entre usuarios, de la información que estos publiquen ni de las interrupciones del servicio."] },
      { h: "9. Baja de la cuenta", p: ["Puedes eliminar tu cuenta cuando quieras desde Ajustes. Se borrarán tus datos según la Política de privacidad."] },
      { h: "10. Ley aplicable y contacto", p: ["Estas condiciones se rigen por la ley española. Si eres consumidor, conservas los derechos que te reconoce la normativa de tu lugar de residencia. Para cualquier duda o reclamación escribe a {email}."] },
    ],
  },
};
