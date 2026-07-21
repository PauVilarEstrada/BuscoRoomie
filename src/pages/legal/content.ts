// Textos legales ES/EN. Revísalos y personalízalos (email de contacto,
// titular del sitio) antes de publicar. No constituyen asesoramiento jurídico.

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: { h: string; p: string[] }[];
}

export type DocKey = "privacy" | "cookies" | "terms";
export type Lang = "es" | "en";

const UPDATED = "18/07/2026";

export const LEGAL: Record<DocKey, Record<Lang, LegalDoc>> = {
  privacy: {
    es: {
      title: "Política de Privacidad",
      updated: UPDATED,
      intro:
        "En BuscoRoomie nos tomamos muy en serio tus datos. Aquí te explicamos, sin letra pequeña, qué recogemos, para qué y qué derechos tienes según el Reglamento General de Protección de Datos (RGPD) y la LOPDGDD.",
      sections: [
        {
          h: "1. Responsable del tratamiento",
          p: [
            "BuscoRoomie (proyecto en fase inicial). Contacto para cualquier cuestión de privacidad: pvilardev@gmail.com.",
          ],
        },
        {
          h: "2. Qué datos recogemos",
          p: [
            "Datos de cuenta: email y contraseña (cifrada), o tu identificador de Google si usas su login.",
            "Datos de perfil que tú nos das: nombre, fecha de nacimiento, ubicación, sexo, ocupación, bio, preferencias de convivencia, fotos y, si los añades, Instagram y teléfono.",
            "Datos de uso: likes y swipes, matches, mensajes de chat, notificaciones y bloqueos (incluido el motivo que indicas al bloquear).",
            "Datos técnicos mínimos: los necesarios para que la sesión funcione. No usamos rastreadores de terceros con fines publicitarios sin tu consentimiento.",
          ],
        },
        {
          h: "3. Para qué los usamos y con qué base legal",
          p: [
            "Prestarte el servicio (crear tu perfil, mostrarte candidatos compatibles, chat): ejecución del contrato (art. 6.1.b RGPD).",
            "Seguridad y moderación (bloqueos, detección de abusos, posibles expulsiones): interés legítimo (art. 6.1.f RGPD).",
            "Publicidad personalizada (si algún día se activa): solo con tu consentimiento (art. 6.1.a RGPD).",
          ],
        },
        {
          h: "4. Con quién compartimos datos",
          p: [
            "Supabase Inc. — aloja nuestra base de datos, autenticación y archivos. Actúa como encargado del tratamiento.",
            "Google — solo si eliges iniciar sesión con Google. OpenStreetMap/Nominatim — para convertir direcciones en coordenadas del mapa (solo se envía la dirección del piso, nunca tu identidad).",
            "Google AdSense — únicamente cuando activemos anuncios y solo si aceptas las cookies publicitarias.",
            "No vendemos tus datos a nadie. Nunca.",
          ],
        },
        {
          h: "5. Cuánto tiempo los guardamos",
          p: [
            "Mientras tengas cuenta. Si la eliminas desde Configuración, se borran tu perfil, fotos, matches, mensajes y notificaciones de forma inmediata e irreversible.",
            "Los registros de bloqueos pueden conservarse de forma agregada y anónima para estadísticas de seguridad.",
          ],
        },
        {
          h: "6. Tus derechos",
          p: [
            "Acceso, rectificación, supresión, oposición, limitación y portabilidad. Puedes ejercerlos escribiendo a pvilardev@gmail.com o directamente desde la app (editar perfil, eliminar cuenta).",
            "Si crees que no te hemos atendido bien, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).",
          ],
        },
        {
          h: "7. Menores",
          p: [
            "BuscoRoomie es para mayores de 16 años. Verificamos la fecha de nacimiento en el registro y la base de datos rechaza perfiles por debajo de esa edad.",
          ],
        },
        {
          h: "8. Seguridad",
          p: [
            "Toda la base de datos aplica Row Level Security: cada usuario solo puede leer y escribir lo que le corresponde, también a nivel de servidor. Las contraseñas nunca se guardan en claro y las conexiones van cifradas (HTTPS).",
          ],
        },
      ],
    },
    en: {
      title: "Privacy Policy",
      updated: UPDATED,
      intro:
        "At BuscoRoomie we take your data seriously. Here is — with no fine print — what we collect, why, and the rights you have under the GDPR.",
      sections: [
        {
          h: "1. Data controller",
          p: ["BuscoRoomie (early-stage project). Privacy contact: pvilardev@gmail.com."],
        },
        {
          h: "2. What we collect",
          p: [
            "Account data: email and (encrypted) password, or your Google identifier if you use Google login.",
            "Profile data you provide: name, date of birth, location, gender, occupation, bio, living preferences, photos and, optionally, Instagram and phone number.",
            "Usage data: likes and swipes, matches, chat messages, notifications and blocks (including the reason you give when blocking someone).",
            "Minimal technical data: what is required for your session to work. No third-party advertising trackers without your consent.",
          ],
        },
        {
          h: "3. Why we use it and legal basis",
          p: [
            "Providing the service (profile, compatible candidates, chat): performance of a contract (Art. 6.1.b GDPR).",
            "Safety and moderation (blocks, abuse detection, possible bans): legitimate interest (Art. 6.1.f GDPR).",
            "Personalised advertising (if ever enabled): only with your consent (Art. 6.1.a GDPR).",
          ],
        },
        {
          h: "4. Who we share data with",
          p: [
            "Supabase Inc. — hosts our database, authentication and files, acting as data processor.",
            "Google — only if you sign in with Google. OpenStreetMap/Nominatim — to turn flat addresses into map coordinates (only the address is sent, never your identity).",
            "Google AdSense — only once ads are enabled and only if you accept advertising cookies.",
            "We never sell your data. Ever.",
          ],
        },
        {
          h: "5. Retention",
          p: [
            "For as long as you keep your account. If you delete it from Settings, your profile, photos, matches, messages and notifications are removed immediately and irreversibly.",
            "Block records may be kept in aggregated, anonymised form for safety statistics.",
          ],
        },
        {
          h: "6. Your rights",
          p: [
            "Access, rectification, erasure, objection, restriction and portability. Exercise them by writing to pvilardev@gmail.com or directly in the app (edit profile, delete account).",
            "You may also lodge a complaint with the Spanish Data Protection Agency (aepd.es).",
          ],
        },
        {
          h: "7. Minors",
          p: [
            "BuscoRoomie is for people aged 16 or over. Date of birth is checked at sign-up and enforced at database level.",
          ],
        },
        {
          h: "8. Security",
          p: [
            "The whole database enforces Row Level Security: each user can only read and write what belongs to them, server-side. Passwords are never stored in plain text and all connections are encrypted (HTTPS).",
          ],
        },
      ],
    },
  },

  cookies: {
    es: {
      title: "Política de Cookies",
      updated: UPDATED,
      intro:
        "Usamos muy pocas cookies y almacenamiento local, y casi todas son imprescindibles para que la app funcione. Aquí tienes la lista completa.",
      sections: [
        {
          h: "1. ¿Qué son las cookies y el almacenamiento local?",
          p: [
            "Pequeños datos que tu navegador guarda para recordar cosas entre visitas: tu sesión, tu idioma, tu tema… Sin las esenciales, la app simplemente no funciona.",
          ],
        },
        {
          h: "2. Las que usamos (esenciales y de preferencias)",
          p: [
            "sb-*: tokens de sesión de Supabase para mantenerte conectado. Esencial.",
            "br-theme: recuerda si prefieres modo claro u oscuro. Preferencias.",
            "br-lang: recuerda tu idioma (ES/EN). Preferencias.",
            "br-consent: recuerda tu elección en el banner de cookies. Esencial.",
            "Ninguna de ellas te rastrea ni se comparte con terceros.",
          ],
        },
        {
          h: "3. Cookies publicitarias (Google AdSense)",
          p: [
            "Ahora mismo los espacios de anuncios son maquetas y NO cargan cookies de terceros.",
            "Cuando activemos AdSense, Google podrá usar cookies para mostrar anuncios (personalizados solo si aceptaste 'todas' en el banner). Si elegiste 'solo esenciales', se solicitarán anuncios no personalizados.",
          ],
        },
        {
          h: "4. Cómo gestionarlas",
          p: [
            "Puedes cambiar tu elección en cualquier momento con el botón de abajo, y borrar las cookies desde la configuración de tu navegador. Si borras las esenciales, tendrás que iniciar sesión de nuevo.",
          ],
        },
      ],
    },
    en: {
      title: "Cookie Policy",
      updated: UPDATED,
      intro:
        "We use very few cookies and local storage entries, and almost all of them are strictly necessary. Here is the full list.",
      sections: [
        {
          h: "1. What are cookies and local storage?",
          p: [
            "Small pieces of data your browser stores to remember things between visits: your session, language, theme… Without the essential ones the app simply doesn't work.",
          ],
        },
        {
          h: "2. The ones we use (essential & preferences)",
          p: [
            "sb-*: Supabase session tokens that keep you signed in. Essential.",
            "br-theme: remembers light/dark mode. Preferences.",
            "br-lang: remembers your language (ES/EN). Preferences.",
            "br-consent: remembers your cookie banner choice. Essential.",
            "None of them track you or are shared with third parties.",
          ],
        },
        {
          h: "3. Advertising cookies (Google AdSense)",
          p: [
            "Right now the ad slots are placeholders and do NOT load any third-party cookies.",
            "Once AdSense is enabled, Google may use cookies to serve ads (personalised only if you chose 'accept all'). If you chose 'essential only', non-personalised ads will be requested.",
          ],
        },
        {
          h: "4. Managing cookies",
          p: [
            "You can change your choice at any time with the button below, and clear cookies from your browser settings. Clearing essential ones will sign you out.",
          ],
        },
      ],
    },
  },

  terms: {
    es: {
      title: "Términos de Uso",
      updated: UPDATED,
      intro:
        "Estas son las reglas del juego para usar BuscoRoomie. Al registrarte, las aceptas.",
      sections: [
        {
          h: "1. Qué es BuscoRoomie",
          p: [
            "Una plataforma gratuita para poner en contacto a personas que buscan habitación, la ofrecen o quieren alquilar un piso en grupo. No somos agencia inmobiliaria ni parte de ningún contrato de alquiler entre usuarios.",
          ],
        },
        {
          h: "2. Tu cuenta",
          p: [
            "Debes tener al menos 16 años y dar información veraz. Eres responsable de tu contraseña y de lo que se haga con tu cuenta.",
            "El cambio de nombre está limitado a una vez cada 14 días para evitar suplantaciones.",
          ],
        },
        {
          h: "3. Normas de conducta",
          p: [
            "Prohibido: spam, acoso, contenido inapropiado u ofensivo, perfiles falsos, estafas y cualquier actividad ilegal.",
            "Los usuarios pueden bloquearte indicando el motivo. Acumulaciones de bloqueos justificados pueden acabar en la expulsión definitiva de la plataforma.",
          ],
        },
        {
          h: "4. Tu contenido",
          p: [
            "Las fotos y textos que subes siguen siendo tuyos. Nos das permiso solo para mostrarlos dentro de la app a otros usuarios, que es para lo que los subes.",
            "No subas fotos de terceros sin su permiso.",
          ],
        },
        {
          h: "5. Responsabilidad",
          p: [
            "Hacemos lo posible por mantener la plataforma segura, pero no podemos verificar cada perfil: queda con desconocidos en lugares públicos y desconfía de quien pida dinero por adelantado.",
            "El servicio se ofrece 'tal cual', sin garantía de disponibilidad continua.",
          ],
        },
        {
          h: "6. Cambios y ley aplicable",
          p: [
            "Podemos actualizar estos términos; si el cambio es relevante, lo avisaremos en la app. Legislación aplicable: española.",
          ],
        },
      ],
    },
    en: {
      title: "Terms of Use",
      updated: UPDATED,
      intro: "These are the rules for using BuscoRoomie. By signing up, you accept them.",
      sections: [
        {
          h: "1. What BuscoRoomie is",
          p: [
            "A free platform connecting people who look for a room, offer one, or want to rent a flat as a group. We are not a real-estate agency and we are not a party to any rental agreement between users.",
          ],
        },
        {
          h: "2. Your account",
          p: [
            "You must be at least 16 and provide truthful information. You are responsible for your password and for what happens with your account.",
            "Name changes are limited to once every 14 days to prevent impersonation.",
          ],
        },
        {
          h: "3. Code of conduct",
          p: [
            "Forbidden: spam, harassment, inappropriate or offensive content, fake profiles, scams and any illegal activity.",
            "Users can block you stating a reason. Repeated justified blocks may lead to a permanent ban.",
          ],
        },
        {
          h: "4. Your content",
          p: [
            "Your photos and texts remain yours. You grant us permission only to display them inside the app to other users — which is what you upload them for.",
            "Do not upload photos of other people without their permission.",
          ],
        },
        {
          h: "5. Liability",
          p: [
            "We do our best to keep the platform safe, but we cannot verify every profile: meet strangers in public places and beware of anyone asking for money up front.",
            "The service is provided 'as is', with no guarantee of continuous availability.",
          ],
        },
        {
          h: "6. Changes and governing law",
          p: [
            "We may update these terms; significant changes will be announced in the app. Governing law: Spain.",
          ],
        },
      ],
    },
  },
};
