import type { LegalSet } from "./types";

// Marcadors: {holder} {holderId} {address} {email} {domain}. No constitueixen assessorament jurídic: revisa'ls amb un professional abans de publicar.
export const ca: LegalSet = {
  notice: {
    title: "Avís legal",
    intro: "Informació general del lloc web i del seu titular, d'acord amb l'article 10 de la Llei 34/2002 de Serveis de la Societat de la Informació i de Comerç Electrònic (LSSI-CE).",
    sections: [
      { h: "1. Titular del lloc", p: ["Titular: {holder}.", "NIF/CIF: {holderId}.", "Domicili: {address}.", "Correu electrònic de contacte: {email}.", "Lloc web: {domain}."] },
      { h: "2. Activitat", p: ["Convivo és una plataforma gratuïta que posa en contacte persones que busquen habitació, n'ofereixen una o volen formar un grup per llogar un pis. Convivo no és una agència immobiliària, no intervé en els contractes de lloguer ni en cobra comissions."] },
      { h: "3. Condicions d'ús", p: ["L'accés i l'ús del lloc atribueixen la condició d'usuari i impliquen l'acceptació d'aquest Avís legal, dels Termes d'ús i de la Política de privacitat. L'usuari es compromet a fer-ne un ús conforme a la llei, la bona fe i l'ordre públic."] },
      { h: "4. Propietat intel·lectual i industrial", p: ["El disseny, el codi, els textos, els logotips i la resta d'elements del lloc són del titular o s'usen amb llicència, i estan protegits per la normativa de propietat intel·lectual i industrial. No se'n permet la reproducció, distribució o transformació sense autorització expressa.", "Els continguts que publiquen els usuaris (fotos, textos, missatges) continuen sent seus; en publicar-los concedeixen a Convivo la llicència limitada que es descriu als Termes d'ús."] },
      { h: "5. Responsabilitat", p: ["El titular no garanteix l'exactitud dels anuncis ni dels perfils publicats pels usuaris, ni respon dels acords que aquests assoleixin entre ells. Aplica mesures de verificació i moderació, però no pot controlar tota la informació.", "El titular no respon de les interrupcions del servei per causes tècniques ni dels enllaços a llocs de tercers, el contingut dels quals no controla."] },
      { h: "6. Notificació de continguts il·lícits", p: ["Si detectes contingut que vulneri la llei o els teus drets, fes servir el botó de denunciar de l'aplicació o escriu a {email} indicant el contingut i el motiu. El revisarem amb la màxima brevetat."] },
      { h: "7. Legislació i jurisdicció", p: ["Aquest Avís legal es regeix per la legislació espanyola. Per a qualsevol controvèrsia, i si ets consumidor, podràs acudir als jutjats que corresponguin al teu domicili d'acord amb la normativa de consumidors i usuaris."] },
    ],
  },
  privacy: {
    title: "Política de privacitat",
    intro: "Aquí t'expliquem, sense lletra petita, quines dades tractem, per a què, amb qui les compartim i quins drets tens segons el Reglament (UE) 2016/679 (RGPD) i la Llei Orgànica 3/2018 (LOPDGDD).",
    sections: [
      { h: "1. Responsable del tractament", p: ["{holder}, NIF/CIF {holderId}, amb domicili a {address}. Contacte per a qualsevol qüestió de privacitat: {email}."] },
      { h: "2. Quines dades tractem", p: [
        "Compte: correu electrònic i contrasenya (guardada només com a empremta xifrada irreversible), i les dades de seguretat del compte (verificació en dos passos, claus d'accés/passkeys, sessions obertes).",
        "Perfil que omples tu: nom, data de naixement, ubicació, gènere, ocupació, descripció, preferències de convivència, fotos i, si els afegeixes, Instagram, telèfon i vídeo de presentació.",
        "Anuncis d'habitacions: adreça aproximada, preu, característiques, fotos i disponibilitat.",
        "Verificacions opcionals: document d'identitat (es guarda en un espai privat i només el veu l'equip de revisió) i, per verificar un pis, una foto feta des d'allà amb la seva ubicació, que s'utilitza una sola vegada per comprovar l'adreça.",
        "Ús de la plataforma: likes, matches, missatges, notes de veu i fotos enviades al xat, sol·licituds d'habitació, visites, ressenyes, preferits, cerques desades, bloquejos i denúncies.",
        "Dades tècniques: adreça IP, tipus de navegador i un identificador aleatori del dispositiu (guardat només com a empremta xifrada) per a la seguretat del compte, avisar-te d'inicis de sessió des de dispositius nous i detectar fraus i comptes duplicats. Registres d'errors de l'aplicació.",
        "Estadístiques d'ús agregades i anònimes (visites a pàgines i esdeveniments), sense galetes ni identificadors personals.",
      ] },
      { h: "3. Per a què i amb quina base legal", p: [
        "Prestar-te el servei (crear el teu compte, mostrar-te perfils compatibles, permetre el xat, les sol·licituds i les visites): execució del contracte (art. 6.1.b RGPD).",
        "Seguretat, prevenció del frau i de les estafes, detecció d'abusos, moderació i compliment de límits antispam: interès legítim (art. 6.1.f).",
        "Verificar la teva identitat o el teu pis, enviar-te avisos push i fer servir la teva ubicació quan ho permets: consentiment (art. 6.1.a), que pots retirar en qualsevol moment sense que afecti el que s'ha fet abans.",
        "Correus del servei (confirmació de correu, recuperació de contrasenya, avisos de seguretat, recordatoris de visites): execució del contracte i obligacions de seguretat. El resum setmanal i els avisos opcionals els pots desactivar a Configuració.",
        "Respondre les teves consultes de contacte i suport: interès legítim i execució de mesures precontractuals.",
        "Complir obligacions legals i atendre requeriments d'autoritats: art. 6.1.c.",
      ] },
      { h: "4. Decisions automatitzades", p: ["El percentatge de compatibilitat i l'ordre dels perfils es calculen automàticament a partir de les preferències que indiques; el detector de missatges sospitosos només mostra un avís. Cap d'aquestes funcions produeix efectes jurídics sobre tu. Les decisions de verificació, bloqueig o expulsió les pren una persona."] },
      { h: "5. Qui més accedeix a les teves dades", p: [
        "El teu perfil, les teves fotos i el teu anunci els veuen altres usuaris de la plataforma segons el funcionament del servei. Els missatges del xat només els veuen els participants.",
        "Encarregats del tractament: Supabase (base de dades, emmagatzematge d'arxius i avisos en temps real, a la Unió Europea), Vercel (allotjament del web i de l'API) i el proveïdor de correu que fa servir el titular per enviar els missatges del servei. Amb ells hi ha un contracte d'encàrrec conforme a l'art. 28 RGPD.",
        "Quan fem una videotrucada, l'àudio i el vídeo van directament entre els dos dispositius; per connectar-los s'usa un servidor STUN que coneix la teva adreça IP. El mapa fa servir tessel·les d'OpenStreetMap/CARTO i la cerca d'adreces passa pel nostre servidor, que no revela la teva IP.",
        "No venem les teves dades ni les fem servir per a publicitat personalitzada sense el teu consentiment. Si s'activen anuncis, es mostraran amb el teu consentiment previ (vegeu la Política de galetes).",
      ] },
      { h: "6. Transferències internacionals", p: ["Alguns proveïdors (per exemple, l'allotjament) poden tractar dades fora de l'Espai Econòmic Europeu. En aquest cas es basen en les garanties del RGPD: decisió d'adequació, Marc de Privacitat de Dades UE-EUA o clàusules contractuals tipus."] },
      { h: "7. Quant de temps les conservem", p: [
        "Mentre mantinguis el teu compte. Si l'elimines des de Configuració, esborrem el teu perfil, fotos, missatges, matches i notificacions, i els arxius privats.",
        "Registres de seguretat (inicis de sessió, auditoria, dispositius): 12 mesos. Registres d'errors resolts: 6 mesos. Estadístiques agregades: sense dades personals.",
        "Després de l'esborrat podem conservar bloquejades les dades imprescindibles per atendre reclamacions durant els terminis de prescripció legals, i l'empremta d'una identitat expulsada per impedir que torni a registrar-se.",
      ] },
      { h: "8. Els teus drets", p: [
        "Pots exercir els drets d'accés, rectificació, supressió, oposició, limitació i portabilitat, i retirar el teu consentiment, escrivint a {email}. Des de Configuració pots a més editar el teu perfil, descarregar totes les teves dades en un arxiu JSON i eliminar el teu compte.",
        "Respondrem en el termini d'un mes. Si creus que no hem tractat bé les teves dades, pots reclamar davant l'Agència Espanyola de Protecció de Dades (www.aepd.es) o l'Autoritat Catalana de Protecció de Dades (apdcat.gencat.cat).",
      ] },
      { h: "9. Menors", p: ["Convivo és només per a persones de 16 anys o més. Si detectem un compte d'una persona menor, l'eliminarem."] },
      { h: "10. Seguretat", p: ["Xifratge en trànsit (HTTPS), contrasenyes amb algoritmes de derivació de claus, sessions amb galetes protegides, verificació en dos passos i claus d'accés opcionals, aïllament de les dades de cada usuari a la base de dades i arxius privats amb enllaços temporals. Si es produís una bretxa que suposi un risc per a tu, te'l comunicarem d'acord amb la llei."] },
      { h: "11. Canvis en aquesta política", p: ["Si la modifiquem de manera rellevant, t'avisarem a l'aplicació o per correu. La data de l'última revisió figura a la capçalera."] },
    ],
  },
  cookies: {
    title: "Política de galetes i emmagatzematge",
    intro: "Convivo només fa servir l'emmagatzematge imprescindible perquè l'aplicació funcioni i per recordar les teves preferències. No fem servir galetes de seguiment ni de publicitat personalitzada sense el teu consentiment.",
    sections: [
      { h: "1. Què és i què fem servir", p: ["Les galetes i tecnologies similars (emmagatzematge local del navegador, memòria cau de l'aplicació) desen informació al teu dispositiu. A continuació tens tot el que fem servir."] },
      { h: "2. Estrictament necessàries (no requereixen consentiment)", p: [
        "__Host-cv_sid · galeta · 30 dies · Manté la teva sessió iniciada. És segura (només HTTPS) i no accessible des d'scripts.",
        "cv-device · emmagatzematge local · fins que l'esborris · Identificador aleatori del dispositiu per a la seguretat del compte i els avisos d'inicis de sessió nous.",
        "br-consent · emmagatzematge local · fins que el canviïs · Recorda la teva elecció sobre galetes.",
        "Memòria cau de l'aplicació (service worker) · fins que s'actualitzi · Permet instal·lar-la i obrir-la ràpid.",
      ] },
      { h: "3. De preferències (s'activen en usar-les)", p: [
        "br-lang · emmagatzematge local · Idioma triat.",
        "br-theme · emmagatzematge local · Tema clar o fosc.",
        "cv-first-steps-dismissed, br-onboarding, cv-contract-* · emmagatzematge local · Recorden que has tancat la guia de primers passos, el progrés de l'alta i els esborranys del contracte.",
        "br-ref, br-join-token, br-pair-token, cv-login-logged · emmagatzematge de sessió · Només durant la visita: apliquen invitacions i eviten registrar la mateixa connexió diverses vegades.",
      ] },
      { h: "4. Analítica", p: ["Mesurem visites i ús amb un sistema propi, sense galetes, sense identificadors i sense guardar la teva IP: només comptadors agregats (pàgina, data, tipus de dispositiu, idioma i lloc de procedència). Si tries «Només necessàries» o el teu navegador envia el senyal «No em rastregis» (DNT) o Global Privacy Control, deixem de comptar la teva visita."] },
      { h: "5. De tercers", p: [
        "Per defecte no carreguem publicitat ni analítica de tercers.",
        "Mapa: les imatges del mapa les serveixen OpenStreetMap i CARTO, que reben la teva IP en veure-les.",
        "Vídeos de presentació d'un anunci (YouTube en mode de privacitat millorada o Vimeo): només es carreguen quan obres un anunci que els inclou, i poden desar les seves pròpies galetes.",
        "Publicitat (Google AdSense): si s'activa, només es carregarà si acceptes «Acceptar totes»; amb «Només necessàries» es mostraran, si escau, anuncis no personalitzats.",
      ] },
      { h: "6. Com canviar la teva elecció o esborrar les dades", p: ["Pots canviar la teva elecció amb el botó d'aquí sota en qualsevol moment, i esborrar l'emmagatzematge des de la configuració del teu navegador (la sessió es tancarà)."] },
    ],
  },
  terms: {
    title: "Termes d'ús",
    intro: "Aquestes condicions regulen l'ús de Convivo. En crear un compte o fer servir la plataforma les acceptes. Llegeix-les amb calma: són curtes i clares.",
    sections: [
      { h: "1. Què és Convivo", p: ["Una plataforma gratuïta per trobar habitació, oferir una habitació o formar un grup per llogar. Convivo només posa en contacte les persones: no és part dels acords entre elles, no és una immobiliària, no gestiona pagaments, fiances ni contractes i no garanteix que una habitació estigui disponible ni que un usuari compleixi el que diu."] },
      { h: "2. El teu compte", p: ["Has de tenir 16 anys o més i facilitar dades veraces. Ets responsable de la teva contrasenya i del que passi al teu compte; et recomanem activar la verificació en dos passos. Només es permet un compte per persona."] },
      { h: "3. Normes de conducta", p: [
        "No està permès: publicar anuncis falsos, enganyosos o de pisos que no pots oferir; demanar diners, fiances o reserves abans que es vegi el pis i se signi un contracte; suplantar una altra persona; discriminar, assetjar, amenaçar o enviar contingut ofensiu, sexual o il·legal; fer spam, usar bots o recopilar dades d'altres usuaris; intentar eludir la seguretat o els límits del servei.",
        "Els anuncis no poden contenir condicions discriminatòries per motius protegits per la llei.",
      ] },
      { h: "4. Verificacions i insígnies", p: ["Les insígnies (correu, telèfon, identitat, pis verificat, ressenyes) indiquen que s'han fet certes comprovacions, però no són una garantia sobre la persona ni sobre el pis. Visita sempre el pis abans de pagar res."] },
      { h: "5. Els teus continguts", p: ["Els continguts que publiquis són teus. Ens concedeixes una llicència gratuïta, no exclusiva i limitada per allotjar-los, mostrar-los a altres usuaris segons el funcionament del servei i adaptar-los tècnicament (per exemple, comprimir les fotos). Garanteixes que tens dret a publicar-los i que no vulneren drets de tercers."] },
      { h: "6. Moderació i denúncies", p: ["Pots denunciar i bloquejar qualsevol usuari. Revisem les denúncies i podem retirar continguts, limitar funcions, suspendre o expulsar comptes que incompleixin aquestes condicions, avisant-te quan sigui possible. Un compte expulsat pot tenir bloquejat el registre de nou."] },
      { h: "7. Disponibilitat i canvis", p: ["Treballem perquè el servei funcioni de manera contínua, però pot haver-hi interrupcions o canvis. Podem modificar o retirar funcions; si fem canvis rellevants en aquestes condicions, te'ls comunicarem."] },
      { h: "8. Responsabilitat", p: ["Convivo s'ofereix «tal qual» i sense cost. Llevat del que la llei no permeti excloure (en especial, la responsabilitat per dol o negligència greu i els drets irrenunciables dels consumidors), no responem dels danys derivats dels acords entre usuaris, de la informació que aquests publiquin ni de les interrupcions del servei."] },
      { h: "9. Baixa del compte", p: ["Pots eliminar el teu compte quan vulguis des de Configuració. S'esborraran les teves dades segons la Política de privacitat."] },
      { h: "10. Llei aplicable i contacte", p: ["Aquestes condicions es regeixen per la llei espanyola. Si ets consumidor, conserves els drets que et reconeix la normativa del teu lloc de residència. Per a qualsevol dubte o reclamació escriu a {email}."] },
    ],
  },
};
