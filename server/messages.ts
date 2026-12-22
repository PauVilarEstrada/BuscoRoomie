/**
 * Textos de correos y avisos del servidor en los 5 idiomas de la app.
 * Cada mensaje es {es, ca, en, fr, it}; las variables van como {{nombre}}.
 * Si falta un idioma, se usa el castellano.
 */
export const LANGS = ["es", "ca", "en", "fr", "it"] as const;
export type Lang = (typeof LANGS)[number];

type Msg = Record<Lang, string>;

export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);

/** Elige el idioma a partir de la cabecera Accept-Language (p. ej. "ca-ES,ca;q=0.9,en;q=0.8"). */
export function negotiate(header: string | undefined | null): Lang {
  const wanted = (header ?? "").split(",").map((p) => p.trim().split(";")[0]?.split("-")[0]?.toLowerCase() ?? "");
  return wanted.find(isLang) ?? "es";
}

// Marcadores de variables: "{{url}}" sí; "{url}" no.
// https://regex101.com/?flavor=javascript&regex=%5C%7B%5C%7B(%5Cw%2B)%5C%7D%5C%7D&flags=g&testString=Abre%20%7B%7Burl%7D%7D
const VARS = /\{\{(\w+)\}\}/g;

export function render(msg: Msg, lang: Lang, vars: Record<string, string | number> = {}): string {
  return (msg[lang] ?? msg.es).replace(VARS, (_, k: string) => String(vars[k] ?? ""));
}

/** Pie común de los correos transaccionales. */
export const FOOTER: Msg = {
  es: "Este mensaje es del servicio Convivo. Si no esperabas este correo, puedes ignorarlo.",
  ca: "Aquest missatge és del servei Convivo. Si no esperaves aquest correu, pots ignorar-lo.",
  en: "This message is from the Convivo service. If you weren't expecting it, you can ignore it.",
  fr: "Ce message provient du service Convivo. Si tu ne l'attendais pas, tu peux l'ignorer.",
  it: "Questo messaggio proviene dal servizio Convivo. Se non te lo aspettavi, puoi ignorarlo.",
};

export const MAIL = {
  verifySubject: { es: "Confirma tu email en Convivo", ca: "Confirma el teu correu a Convivo", en: "Confirm your email on Convivo", fr: "Confirme ton e-mail sur Convivo", it: "Conferma la tua email su Convivo" },
  verifyBody: {
    es: "¡Hola!\n\nConfirma tu dirección de email abriendo este enlace:\n{{url}}\n\nSi no has creado una cuenta en Convivo, ignora este mensaje.",
    ca: "Hola!\n\nConfirma la teva adreça de correu obrint aquest enllaç:\n{{url}}\n\nSi no has creat un compte a Convivo, ignora aquest missatge.",
    en: "Hi!\n\nConfirm your email address by opening this link:\n{{url}}\n\nIf you didn't create a Convivo account, just ignore this message.",
    fr: "Salut !\n\nConfirme ton adresse e-mail en ouvrant ce lien :\n{{url}}\n\nSi tu n'as pas créé de compte Convivo, ignore ce message.",
    it: "Ciao!\n\nConferma il tuo indirizzo email aprendo questo link:\n{{url}}\n\nSe non hai creato un account Convivo, ignora questo messaggio.",
  },
  resetSubject: { es: "Restablece tu contraseña de Convivo", ca: "Restableix la teva contrasenya de Convivo", en: "Reset your Convivo password", fr: "Réinitialise ton mot de passe Convivo", it: "Reimposta la tua password di Convivo" },
  resetBody: {
    es: "Hemos recibido una solicitud para restablecer tu contraseña.\n\nÁbrelo en los próximos {{min}} minutos:\n{{url}}\n\nSi no has sido tú, ignora este correo: tu contraseña no cambiará.",
    ca: "Hem rebut una sol·licitud per restablir la teva contrasenya.\n\nObre-ho en els propers {{min}} minuts:\n{{url}}\n\nSi no has estat tu, ignora aquest correu: la teva contrasenya no canviarà.",
    en: "We received a request to reset your password.\n\nOpen this within the next {{min}} minutes:\n{{url}}\n\nIf it wasn't you, ignore this email: your password won't change.",
    fr: "Nous avons reçu une demande de réinitialisation de ton mot de passe.\n\nOuvre ce lien dans les {{min}} prochaines minutes :\n{{url}}\n\nSi ce n'était pas toi, ignore cet e-mail : ton mot de passe ne changera pas.",
    it: "Abbiamo ricevuto una richiesta di reimpostazione della tua password.\n\nApri il link entro {{min}} minuti:\n{{url}}\n\nSe non sei stato tu, ignora questa email: la tua password non cambierà.",
  },
  newDeviceSubject: { es: "Nuevo inicio de sesión en tu cuenta de Convivo", ca: "Nou inici de sessió al teu compte de Convivo", en: "New sign-in to your Convivo account", fr: "Nouvelle connexion à ton compte Convivo", it: "Nuovo accesso al tuo account Convivo" },
  newDeviceBody: {
    es: "Hemos detectado un inicio de sesión desde un dispositivo nuevo:\n\n{{label}}\nIP aproximada: {{ip}}\nFecha: {{date}}\n\nSi has sido tú, no tienes que hacer nada.\nSi no has sido tú, cambia tu contraseña y cierra las demás sesiones desde Ajustes → Seguridad:\n{{url}}",
    ca: "Hem detectat un inici de sessió des d'un dispositiu nou:\n\n{{label}}\nIP aproximada: {{ip}}\nData: {{date}}\n\nSi has estat tu, no cal que facis res.\nSi no has estat tu, canvia la contrasenya i tanca les altres sessions des de Configuració → Seguretat:\n{{url}}",
    en: "We detected a sign-in from a new device:\n\n{{label}}\nApproximate IP: {{ip}}\nDate: {{date}}\n\nIf it was you, you don't need to do anything.\nIf it wasn't, change your password and sign out the other sessions from Settings → Security:\n{{url}}",
    fr: "Nous avons détecté une connexion depuis un nouvel appareil :\n\n{{label}}\nIP approximative : {{ip}}\nDate : {{date}}\n\nSi c'était toi, rien à faire.\nSinon, change ton mot de passe et ferme les autres sessions depuis Paramètres → Sécurité :\n{{url}}",
    it: "Abbiamo rilevato un accesso da un nuovo dispositivo:\n\n{{label}}\nIP approssimativo: {{ip}}\nData: {{date}}\n\nSe sei stato tu, non devi fare nulla.\nSe non sei stato tu, cambia la password e chiudi le altre sessioni da Impostazioni → Sicurezza:\n{{url}}",
  },
  weeklySubject: {
    es: "{{n}} perfiles nuevos en {{city}} esta semana", ca: "{{n}} perfils nous a {{city}} aquesta setmana", en: "{{n}} new profiles in {{city}} this week",
    fr: "{{n}} nouveaux profils à {{city}} cette semaine", it: "{{n}} nuovi profili a {{city}} questa settimana",
  },
  weeklyBody: {
    es: "¡Hola, {{name}}!\n\nEsta semana se han unido {{n}} personas nuevas en {{city}} que podrían encajar contigo.\n\nÉchales un vistazo: {{url}}\n\nPuedes desactivar este resumen en Ajustes → Notificaciones.",
    ca: "Hola, {{name}}!\n\nAquesta setmana s'han unit {{n}} persones noves a {{city}} que podrien encaixar amb tu.\n\nDona-los un cop d'ull: {{url}}\n\nPots desactivar aquest resum a Configuració → Notificacions.",
    en: "Hi, {{name}}!\n\n{{n}} new people joined in {{city}} this week who might be a good fit.\n\nTake a look: {{url}}\n\nYou can turn this summary off in Settings → Notifications.",
    fr: "Salut, {{name}} !\n\nCette semaine, {{n}} nouvelles personnes ont rejoint {{city}} et pourraient te correspondre.\n\nJette-leur un œil : {{url}}\n\nTu peux désactiver ce récapitulatif dans Paramètres → Notifications.",
    it: "Ciao, {{name}}!\n\nQuesta settimana si sono iscritte {{n}} nuove persone a {{city}} che potrebbero fare al caso tuo.\n\nDai un'occhiata: {{url}}\n\nPuoi disattivare questo riepilogo in Impostazioni → Notifiche.",
  },
  notifyOpen: { es: "Ábrelo en Convivo: {{url}}", ca: "Obre-ho a Convivo: {{url}}", en: "Open it in Convivo: {{url}}", fr: "Ouvre-le dans Convivo : {{url}}", it: "Aprilo in Convivo: {{url}}" },
  notifyPrefs: {
    es: "Puedes elegir qué avisos recibir en Ajustes → Notificaciones.", ca: "Pots triar quins avisos rebre a Configuració → Notificacions.",
    en: "You can choose which alerts you get in Settings → Notifications.", fr: "Tu peux choisir les avis que tu reçois dans Paramètres → Notifications.",
    it: "Puoi scegliere quali avvisi ricevere in Impostazioni → Notifiche.",
  },
  contactAckSubject: { es: "Hemos recibido tu mensaje · Convivo", ca: "Hem rebut el teu missatge · Convivo", en: "We got your message · Convivo", fr: "Nous avons reçu ton message · Convivo", it: "Abbiamo ricevuto il tuo messaggio · Convivo" },
  contactAckBody: {
    es: "¡Hola, {{name}}!\n\nHemos recibido tu mensaje y te responderemos lo antes posible.\n\nTu mensaje:\n«{{message}}»",
    ca: "Hola, {{name}}!\n\nHem rebut el teu missatge i et respondrem el més aviat possible.\n\nEl teu missatge:\n«{{message}}»",
    en: "Hi {{name}},\n\nWe got your message and will reply as soon as we can.\n\nYour message:\n\"{{message}}\"",
    fr: "Salut {{name}},\n\nNous avons bien reçu ton message et te répondrons dès que possible.\n\nTon message :\n« {{message}} »",
    it: "Ciao {{name}},\n\nAbbiamo ricevuto il tuo messaggio e ti risponderemo il prima possibile.\n\nIl tuo messaggio:\n«{{message}}»",
  },
} satisfies Record<string, Msg>;
