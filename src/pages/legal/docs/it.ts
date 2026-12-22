import type { LegalSet } from "./types";

// Segnaposto: {holder} {holderId} {address} {email} {domain}. Non costituisce consulenza legale: farlo rivedere da un professionista prima della pubblicazione.
export const it: LegalSet = {
  notice: {
    title: "Note legali",
    intro: "Informazioni generali sul sito e sul suo titolare, ai sensi dell'articolo 10 della legge spagnola 34/2002 sui servizi della società dell'informazione e il commercio elettronico (LSSI-CE).",
    sections: [
      { h: "1. Titolare del sito", p: ["Titolare: {holder}.", "Codice fiscale / partita IVA (NIF/CIF): {holderId}.", "Indirizzo: {address}.", "Email di contatto: {email}.", "Sito web: {domain}."] },
      { h: "2. Attività", p: ["Convivo è una piattaforma gratuita che mette in contatto persone che cercano una stanza, ne offrono una o vogliono formare un gruppo per affittare una casa. Convivo non è un'agenzia immobiliare, non interviene nei contratti di affitto e non riscuote commissioni su di essi."] },
      { h: "3. Condizioni di utilizzo", p: ["L'accesso e l'uso del sito attribuiscono la qualità di utente e comportano l'accettazione delle presenti Note legali, dei Termini d'uso e dell'Informativa sulla privacy. L'utente si impegna a usare il sito nel rispetto della legge, della buona fede e dell'ordine pubblico."] },
      { h: "4. Proprietà intellettuale e industriale", p: ["Il design, il codice, i testi, i loghi e gli altri elementi del sito appartengono al titolare o sono usati su licenza e sono tutelati dalla normativa sulla proprietà intellettuale e industriale. Non ne sono consentite la riproduzione, la distribuzione o la modifica senza autorizzazione espressa.", "I contenuti pubblicati dagli utenti (foto, testi, messaggi) restano loro; pubblicandoli concedono a Convivo la licenza limitata descritta nei Termini d'uso."] },
      { h: "5. Responsabilità", p: ["Il titolare non garantisce l'esattezza degli annunci né dei profili pubblicati dagli utenti, né risponde degli accordi che questi concludono tra loro. Applica misure di verifica e moderazione, ma non può controllare tutte le informazioni.", "Il titolare non risponde delle interruzioni del servizio per cause tecniche né dei link a siti di terzi, il cui contenuto non controlla."] },
      { h: "6. Segnalazione di contenuti illeciti", p: ["Se trovi contenuti che violano la legge o i tuoi diritti, usa il pulsante di segnalazione dell'app o scrivi a {email} indicando il contenuto e il motivo. Lo esamineremo il prima possibile."] },
      { h: "7. Legge applicabile e foro", p: ["Le presenti Note legali sono regolate dalla legge spagnola. Per qualsiasi controversia, se sei un consumatore, puoi rivolgerti ai giudici del tuo luogo di residenza secondo la normativa a tutela dei consumatori."] },
    ],
  },
  privacy: {
    title: "Informativa sulla privacy",
    intro: "Qui ti spieghiamo, senza clausole nascoste, quali dati trattiamo, perché, con chi li condividiamo e quali diritti hai ai sensi del Regolamento (UE) 2016/679 (GDPR) e della legge organica spagnola 3/2018.",
    sections: [
      { h: "1. Titolare del trattamento", p: ["{holder}, codice fiscale {holderId}, con sede in {address}. Contatto per qualsiasi questione di privacy: {email}."] },
      { h: "2. Quali dati trattiamo", p: [
        "Account: indirizzo email e password (conservata solo come impronta cifrata irreversibile) e dati di sicurezza dell'account (verifica in due passaggi, passkey, sessioni aperte).",
        "Profilo che compili tu: nome, data di nascita, posizione, genere, occupazione, descrizione, preferenze di convivenza, foto e, se li aggiungi, Instagram, telefono e video di presentazione.",
        "Annunci di stanze: indirizzo approssimativo, prezzo, caratteristiche, foto e disponibilità.",
        "Verifiche facoltative: documento d'identità (conservato in uno spazio privato visibile solo al team di verifica) e, per verificare una casa, una foto scattata sul posto con la sua posizione, usata una sola volta per controllare l'indirizzo.",
        "Uso della piattaforma: like, match, messaggi, note vocali e foto inviate in chat, richieste di stanza, visite, recensioni, preferiti, ricerche salvate, blocchi e segnalazioni.",
        "Dati tecnici: indirizzo IP, tipo di browser e identificativo casuale del dispositivo (conservato solo come impronta cifrata) per la sicurezza dell'account, per avvisarti di accessi da nuovi dispositivi e per rilevare frodi e account duplicati. Registri degli errori dell'applicazione.",
        "Statistiche d'uso aggregate e anonime (visualizzazioni di pagina ed eventi), senza cookie né identificativi personali.",
      ] },
      { h: "3. Perché e su quale base giuridica", p: [
        "Fornirti il servizio (creare il tuo account, mostrarti profili compatibili, consentire chat, richieste e visite): esecuzione del contratto (art. 6.1.b GDPR).",
        "Sicurezza, prevenzione di frodi e truffe, rilevamento degli abusi, moderazione e limiti anti-spam: legittimo interesse (art. 6.1.f).",
        "Verificare la tua identità o la tua casa, inviarti notifiche push e usare la tua posizione quando lo consenti: consenso (art. 6.1.a), che puoi revocare in qualsiasi momento senza pregiudicare quanto avvenuto prima.",
        "Email di servizio (conferma email, recupero password, avvisi di sicurezza, promemoria delle visite): esecuzione del contratto e obblighi di sicurezza. Puoi disattivare il riepilogo settimanale e gli avvisi facoltativi nelle Impostazioni.",
        "Rispondere alle tue richieste di contatto e assistenza: legittimo interesse e misure precontrattuali.",
        "Adempiere a obblighi di legge e rispondere a richieste delle autorità: art. 6.1.c.",
      ] },
      { h: "4. Decisioni automatizzate", p: ["La percentuale di compatibilità e l'ordine dei profili sono calcolati automaticamente in base alle preferenze che indichi; il rilevatore di messaggi sospetti mostra solo un avviso. Nessuna di queste funzioni produce effetti giuridici nei tuoi confronti. Le decisioni di verifica, blocco o espulsione sono prese da una persona."] },
      { h: "5. Chi altro accede ai tuoi dati", p: [
        "Il tuo profilo, le tue foto e il tuo annuncio sono visti da altri utenti della piattaforma secondo il funzionamento del servizio. I messaggi della chat sono visti solo dai partecipanti.",
        "Responsabili del trattamento: Supabase (database, archiviazione di file e avvisi in tempo reale, nell'Unione europea), Vercel (hosting del sito e dell'API) e il fornitore di posta usato dal titolare per inviare i messaggi di servizio. Con loro esiste un accordo di trattamento ai sensi dell'art. 28 GDPR.",
        "In una videochiamata audio e video passano direttamente tra i due dispositivi; per collegarli si usa un server STUN che conosce il tuo indirizzo IP. La mappa usa tessere di OpenStreetMap/CARTO e la ricerca degli indirizzi passa dal nostro server, che non rivela il tuo IP.",
        "Non vendiamo i tuoi dati né li usiamo per pubblicità personalizzata senza il tuo consenso. Se verranno attivati annunci pubblicitari, saranno mostrati con il tuo consenso preventivo (vedi la Cookie policy).",
      ] },
      { h: "6. Trasferimenti internazionali", p: ["Alcuni fornitori (ad esempio l'hosting) possono trattare dati fuori dallo Spazio economico europeo. In tal caso si basano sulle garanzie del GDPR: decisione di adeguatezza, Quadro per la protezione dei dati UE-USA o clausole contrattuali tipo."] },
      { h: "7. Per quanto tempo li conserviamo", p: [
        "Finché mantieni il tuo account. Se lo elimini dalle Impostazioni, cancelliamo profilo, foto, messaggi, match, notifiche e file privati.",
        "Registri di sicurezza (accessi, audit, dispositivi): 12 mesi. Registri di errori risolti: 6 mesi. Statistiche aggregate: nessun dato personale.",
        "Dopo la cancellazione possiamo conservare, in forma bloccata, i dati strettamente necessari per gestire eventuali reclami durante i termini di prescrizione, e l'impronta di un'identità espulsa per impedire una nuova registrazione.",
      ] },
      { h: "8. I tuoi diritti", p: [
        "Puoi esercitare i diritti di accesso, rettifica, cancellazione, opposizione, limitazione e portabilità, e revocare il consenso, scrivendo a {email}. Dalle Impostazioni puoi anche modificare il profilo, scaricare tutti i tuoi dati in un file JSON ed eliminare l'account.",
        "Risponderemo entro un mese. Se ritieni che i tuoi dati non siano stati trattati correttamente, puoi presentare reclamo all'Agenzia spagnola per la protezione dei dati (www.aepd.es) o al Garante per la protezione dei dati personali (www.garanteprivacy.it).",
      ] },
      { h: "9. Minori", p: ["Convivo è riservato a persone di 16 anni o più. Se rileviamo l'account di un minore, lo elimineremo."] },
      { h: "10. Sicurezza", p: ["Cifratura in transito (HTTPS), password protette con algoritmi di derivazione delle chiavi, sessioni con cookie protetti, verifica in due passaggi e passkey facoltative, isolamento dei dati di ciascun utente nel database e file privati con link temporanei. Se si verificasse una violazione che comporti un rischio per te, te lo comunicheremmo come previsto dalla legge."] },
      { h: "11. Modifiche a questa informativa", p: ["Se la modifichiamo in modo rilevante, ti avviseremo nell'app o via email. La data dell'ultima revisione è indicata in alto."] },
    ],
  },
  cookies: {
    title: "Cookie e archiviazione",
    intro: "Convivo usa solo l'archiviazione indispensabile al funzionamento dell'app e a ricordare le tue preferenze. Non usiamo cookie di tracciamento né di pubblicità personalizzata senza il tuo consenso.",
    sections: [
      { h: "1. Che cosa sono e che cosa usiamo", p: ["I cookie e le tecnologie simili (archiviazione locale del browser, cache dell'app) salvano informazioni sul tuo dispositivo. Qui sotto trovi tutto ciò che usiamo."] },
      { h: "2. Strettamente necessari (non richiedono consenso)", p: [
        "__Host-cv_sid · cookie · 30 giorni · Mantiene la tua sessione attiva. È sicuro (solo HTTPS) e non accessibile dagli script.",
        "cv-device · archiviazione locale · finché non lo cancelli · Identificativo casuale del dispositivo per la sicurezza dell'account e gli avvisi di nuovo accesso.",
        "br-consent · archiviazione locale · finché non lo cambi · Ricorda la tua scelta sui cookie.",
        "Cache dell'app (service worker) · fino all'aggiornamento · Permette di installarla e aprirla in fretta.",
      ] },
      { h: "3. Di preferenze (si attivano quando li usi)", p: [
        "br-lang · archiviazione locale · Lingua scelta.",
        "br-theme · archiviazione locale · Tema chiaro o scuro.",
        "cv-first-steps-dismissed, br-onboarding, cv-contract-* · archiviazione locale · Ricordano che hai chiuso la guida ai primi passi, l'avanzamento della registrazione e le bozze del contratto.",
        "br-ref, br-join-token, br-pair-token, cv-login-logged · archiviazione di sessione · Solo durante la visita: applicano gli inviti ed evitano di registrare più volte la stessa connessione.",
      ] },
      { h: "4. Statistiche", p: ["Misuriamo visite e utilizzo con un sistema proprio, senza cookie, senza identificativi e senza conservare il tuo IP: solo contatori aggregati (pagina, data, tipo di dispositivo, lingua e sito di provenienza). Se scegli «Solo necessari» o il tuo browser invia il segnale Do Not Track (DNT) o Global Privacy Control, non contiamo più la tua visita."] },
      { h: "5. Di terze parti", p: [
        "Per impostazione predefinita non carichiamo pubblicità né statistiche di terzi.",
        "Mappa: le immagini della mappa sono servite da OpenStreetMap e CARTO, che ricevono il tuo IP quando le visualizzi.",
        "Video di presentazione di un annuncio (YouTube in modalità privacy avanzata o Vimeo): caricati solo quando apri un annuncio che ne include uno; possono impostare propri cookie.",
        "Pubblicità (Google AdSense): se attivata, si caricherà solo se scegli «Accetta tutti»; con «Solo necessari» potranno essere mostrati annunci non personalizzati.",
      ] },
      { h: "6. Come cambiare la scelta o cancellare i dati", p: ["Puoi cambiare la tua scelta in qualsiasi momento con il pulsante qui sotto e cancellare l'archiviazione dalle impostazioni del browser (la sessione verrà chiusa)."] },
    ],
  },
  terms: {
    title: "Termini d'uso",
    intro: "Questi termini regolano l'uso di Convivo. Creando un account o usando la piattaforma li accetti. Leggili con calma: sono brevi e chiari.",
    sections: [
      { h: "1. Che cos'è Convivo", p: ["Una piattaforma gratuita per trovare una stanza, offrirne una o formare un gruppo per affittare. Convivo mette solo in contatto le persone: non è parte degli accordi tra loro, non è un'agenzia immobiliare, non gestisce pagamenti, cauzioni né contratti e non garantisce che una stanza sia disponibile né che un utente faccia ciò che dice."] },
      { h: "2. Il tuo account", p: ["Devi avere 16 anni o più e fornire dati veritieri. Sei responsabile della tua password e di ciò che accade nel tuo account; ti consigliamo di attivare la verifica in due passaggi. È consentito un solo account per persona."] },
      { h: "3. Regole di condotta", p: [
        "Non è consentito: pubblicare annunci falsi, ingannevoli o di case che non puoi offrire; chiedere denaro, cauzioni o prenotazioni prima che la casa sia stata vista e sia stato firmato un contratto; impersonare un'altra persona; discriminare, molestare, minacciare o inviare contenuti offensivi, sessuali o illegali; fare spam, usare bot o raccogliere dati di altri utenti; tentare di aggirare la sicurezza o i limiti del servizio.",
        "Gli annunci non possono contenere condizioni discriminatorie per motivi tutelati dalla legge.",
      ] },
      { h: "4. Verifiche e badge", p: ["I badge (email, telefono, identità, casa verificata, recensioni) indicano che sono stati fatti alcuni controlli, ma non sono una garanzia sulla persona né sulla casa. Visita sempre la casa prima di pagare qualsiasi cosa."] },
      { h: "5. I tuoi contenuti", p: ["I contenuti che pubblichi sono tuoi. Ci concedi una licenza gratuita, non esclusiva e limitata per ospitarli, mostrarli agli altri utenti secondo il funzionamento del servizio e adattarli tecnicamente (ad esempio, comprimere le foto). Garantisci di avere il diritto di pubblicarli e che non violano diritti di terzi."] },
      { h: "6. Moderazione e segnalazioni", p: ["Puoi segnalare e bloccare qualsiasi utente. Esaminiamo le segnalazioni e possiamo rimuovere contenuti, limitare funzioni, sospendere o espellere account che violano questi termini, avvisandoti quando possibile. Un account espulso può vedersi bloccare una nuova registrazione."] },
      { h: "7. Disponibilità e modifiche", p: ["Ci impegniamo perché il servizio funzioni in modo continuo, ma possono esserci interruzioni o cambiamenti. Possiamo modificare o ritirare funzioni; se apportiamo modifiche rilevanti a questi termini, te lo comunicheremo."] },
      { h: "8. Responsabilità", p: ["Convivo è offerto «così com'è» e gratuitamente. Salvo ciò che la legge non consente di escludere (in particolare la responsabilità per dolo o colpa grave e i diritti irrinunciabili dei consumatori), non rispondiamo dei danni derivanti dagli accordi tra utenti, dalle informazioni che questi pubblicano o dalle interruzioni del servizio."] },
      { h: "9. Chiusura dell'account", p: ["Puoi eliminare il tuo account in qualsiasi momento dalle Impostazioni. I tuoi dati verranno cancellati secondo l'Informativa sulla privacy."] },
      { h: "10. Legge applicabile e contatto", p: ["Questi termini sono regolati dalla legge spagnola. Se sei un consumatore, conservi i diritti riconosciuti dalla normativa del tuo luogo di residenza. Per qualsiasi dubbio o reclamo scrivi a {email}."] },
    ],
  },
};
