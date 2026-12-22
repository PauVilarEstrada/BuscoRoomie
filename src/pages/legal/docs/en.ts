import type { LegalSet } from "./types";

// Placeholders: {holder} {holderId} {address} {email} {domain}. Not legal advice: have a professional review these before publishing.
export const en: LegalSet = {
  notice: {
    title: "Legal notice",
    intro: "General information about this website and its owner, as required by Article 10 of Spanish Law 34/2002 on Information Society Services and Electronic Commerce (LSSI-CE).",
    sections: [
      { h: "1. Site owner", p: ["Owner: {holder}.", "Tax ID (NIF/CIF): {holderId}.", "Address: {address}.", "Contact email: {email}.", "Website: {domain}."] },
      { h: "2. Activity", p: ["Convivo is a free platform that connects people looking for a room, offering a room, or wanting to form a group to rent a flat. Convivo is not an estate agency, takes no part in rental contracts and charges no commission on them."] },
      { h: "3. Conditions of use", p: ["Accessing and using the site makes you a user and means you accept this Legal notice, the Terms of use and the Privacy policy. You agree to use the site in line with the law, good faith and public order."] },
      { h: "4. Intellectual and industrial property", p: ["The design, code, texts, logos and other elements of the site belong to the owner or are used under licence, and are protected by intellectual and industrial property law. They may not be reproduced, distributed or modified without express permission.", "Content that users publish (photos, texts, messages) remains theirs; by publishing it they grant Convivo the limited licence described in the Terms of use."] },
      { h: "5. Liability", p: ["The owner does not guarantee the accuracy of listings or profiles published by users, nor is it responsible for the agreements they reach with each other. It applies verification and moderation measures but cannot control all information.", "The owner is not liable for service interruptions caused by technical issues or for links to third-party sites, whose content it does not control."] },
      { h: "6. Reporting unlawful content", p: ["If you find content that breaks the law or your rights, use the report button in the app or write to {email} stating the content and the reason. We will review it as quickly as possible."] },
      { h: "7. Governing law and jurisdiction", p: ["This Legal notice is governed by Spanish law. For any dispute, and if you are a consumer, you may go to the courts of your place of residence in accordance with consumer protection rules."] },
    ],
  },
  privacy: {
    title: "Privacy policy",
    intro: "Here we explain, with no small print, what data we process, why, who we share it with and what rights you have under Regulation (EU) 2016/679 (GDPR) and Spanish Organic Law 3/2018.",
    sections: [
      { h: "1. Data controller", p: ["{holder}, Tax ID {holderId}, based at {address}. Contact for any privacy matter: {email}."] },
      { h: "2. What data we process", p: [
        "Account: email address and password (stored only as an irreversible encrypted hash), and account security data (two-step verification, passkeys, open sessions).",
        "Profile you fill in: name, date of birth, location, gender, occupation, description, living preferences, photos and, if you add them, Instagram, phone and intro video.",
        "Room listings: approximate address, price, features, photos and availability.",
        "Optional verifications: ID document (kept in a private space that only the review team can see) and, to verify a flat, a photo taken there with its location, used once to check the address.",
        "Platform use: likes, matches, messages, voice notes and photos sent in chat, room requests, visits, reviews, favourites, saved searches, blocks and reports.",
        "Technical data: IP address, browser type and a random device identifier (stored only as an encrypted hash) for account security, to warn you of sign-ins from new devices and to detect fraud and duplicate accounts. Application error logs.",
        "Aggregated, anonymous usage statistics (page views and events), with no cookies or personal identifiers.",
      ] },
      { h: "3. Why and on what legal basis", p: [
        "Providing the service (creating your account, showing compatible profiles, enabling chat, requests and visits): performance of a contract (Art. 6.1.b GDPR).",
        "Security, fraud and scam prevention, abuse detection, moderation and anti-spam limits: legitimate interest (Art. 6.1.f).",
        "Verifying your identity or flat, sending push notifications and using your location when you allow it: consent (Art. 6.1.a), which you can withdraw at any time without affecting what happened before.",
        "Service emails (email confirmation, password recovery, security alerts, visit reminders): performance of a contract and security obligations. You can turn off the weekly summary and optional alerts in Settings.",
        "Answering your contact and support enquiries: legitimate interest and pre-contractual measures.",
        "Complying with legal obligations and requests from authorities: Art. 6.1.c.",
      ] },
      { h: "4. Automated decisions", p: ["The compatibility percentage and the order of profiles are calculated automatically from the preferences you give; the suspicious-message detector only shows a warning. None of these has legal effects on you. Verification, blocking or removal decisions are made by a person."] },
      { h: "5. Who else accesses your data", p: [
        "Your profile, photos and listing are seen by other users of the platform as the service works. Chat messages are seen only by the participants.",
        "Processors: Supabase (database, file storage and real-time notices, in the European Union), Vercel (hosting of the website and API) and the email provider the owner uses to send service messages. A data processing agreement under Art. 28 GDPR is in place with them.",
        "In a video call, audio and video go directly between the two devices; a STUN server, which sees your IP address, is used to connect them. The map uses OpenStreetMap/CARTO tiles and address search goes through our server, which does not reveal your IP.",
        "We do not sell your data or use it for personalised advertising without your consent. If ads are turned on, they will be shown with your prior consent (see the Cookie policy).",
      ] },
      { h: "6. International transfers", p: ["Some providers (for example, hosting) may process data outside the European Economic Area. In that case they rely on GDPR safeguards: an adequacy decision, the EU-US Data Privacy Framework or standard contractual clauses."] },
      { h: "7. How long we keep it", p: [
        "While you keep your account. If you delete it in Settings, we erase your profile, photos, messages, matches, notifications and private files.",
        "Security logs (sign-ins, audit, devices): 12 months. Resolved error logs: 6 months. Aggregated statistics: no personal data.",
        "After deletion we may keep blocked the data strictly needed to handle claims during legal limitation periods, and the fingerprint of an expelled identity to stop it registering again.",
      ] },
      { h: "8. Your rights", p: [
        "You can exercise your rights of access, rectification, erasure, objection, restriction and portability, and withdraw your consent, by writing to {email}. In Settings you can also edit your profile, download all your data as a JSON file and delete your account.",
        "We will reply within one month. If you believe we have not handled your data properly, you can complain to the Spanish Data Protection Agency (www.aepd.es) or to your local data protection authority.",
      ] },
      { h: "9. Minors", p: ["Convivo is only for people aged 16 or over. If we detect an underage account, we will delete it."] },
      { h: "10. Security", p: ["Encryption in transit (HTTPS), passwords stored with key-derivation algorithms, sessions with protected cookies, optional two-step verification and passkeys, isolation of each user's data in the database, and private files with temporary links. If a breach occurred that put you at risk, we would tell you as the law requires."] },
      { h: "11. Changes to this policy", p: ["If we change it significantly, we will let you know in the app or by email. The date of the last review is shown at the top."] },
    ],
  },
  cookies: {
    title: "Cookie and storage policy",
    intro: "Convivo only uses the storage that is essential for the app to work and to remember your preferences. We do not use tracking or personalised advertising cookies without your consent.",
    sections: [
      { h: "1. What this is and what we use", p: ["Cookies and similar technologies (the browser's local storage, the app cache) save information on your device. Below is everything we use."] },
      { h: "2. Strictly necessary (no consent required)", p: [
        "__Host-cv_sid · cookie · 30 days · Keeps you signed in. It is secure (HTTPS only) and not readable by scripts.",
        "cv-device · local storage · until you delete it · Random device identifier for account security and new sign-in alerts.",
        "br-consent · local storage · until you change it · Remembers your cookie choice.",
        "App cache (service worker) · until updated · Lets you install the app and open it quickly.",
      ] },
      { h: "3. Preferences (set when you use them)", p: [
        "br-lang · local storage · Chosen language.",
        "br-theme · local storage · Light or dark theme.",
        "cv-first-steps-dismissed, br-onboarding, cv-contract-* · local storage · Remember that you closed the first-steps guide, your sign-up progress and contract drafts.",
        "br-ref, br-join-token, br-pair-token, cv-login-logged · session storage · Only during the visit: apply invitations and avoid logging the same connection several times.",
      ] },
      { h: "4. Analytics", p: ["We measure visits and use with our own system, without cookies, without identifiers and without storing your IP: only aggregated counters (page, date, device type, language and referring site). If you choose “Essential only” or your browser sends the Do Not Track (DNT) or Global Privacy Control signal, we stop counting your visit."] },
      { h: "5. Third parties", p: [
        "By default we load no third-party advertising or analytics.",
        "Map: map images are served by OpenStreetMap and CARTO, which receive your IP when you view them.",
        "Listing intro videos (YouTube in enhanced privacy mode or Vimeo): loaded only when you open a listing that includes one, and they may set their own cookies.",
        "Advertising (Google AdSense): if turned on, it will only load if you choose “Accept all”; with “Essential only”, non-personalised ads may be shown.",
      ] },
      { h: "6. How to change your choice or clear the data", p: ["You can change your choice with the button below at any time, and clear storage from your browser settings (you will be signed out)."] },
    ],
  },
  terms: {
    title: "Terms of use",
    intro: "These terms govern the use of Convivo. By creating an account or using the platform you accept them. Please read them: they are short and clear.",
    sections: [
      { h: "1. What Convivo is", p: ["A free platform to find a room, offer a room or form a group to rent. Convivo only connects people: it is not a party to the agreements between them, it is not an estate agency, it does not handle payments, deposits or contracts, and it does not guarantee that a room is available or that a user does what they say."] },
      { h: "2. Your account", p: ["You must be 16 or over and give truthful information. You are responsible for your password and for what happens in your account; we recommend turning on two-step verification. Only one account per person is allowed."] },
      { h: "3. Rules of conduct", p: [
        "Not allowed: posting fake or misleading listings or flats you cannot offer; asking for money, deposits or reservations before the flat has been seen and a contract signed; impersonating someone; discriminating against, harassing or threatening others, or sending offensive, sexual or illegal content; spamming, using bots or collecting other users' data; trying to bypass the service's security or limits.",
        "Listings must not include discriminatory conditions on grounds protected by law.",
      ] },
      { h: "4. Verifications and badges", p: ["Badges (email, phone, identity, verified flat, reviews) show that certain checks were made, but they are not a guarantee about the person or the flat. Always visit the flat before paying anything."] },
      { h: "5. Your content", p: ["Content you publish is yours. You grant us a free, non-exclusive, limited licence to host it, show it to other users as the service works and adapt it technically (for example, compressing photos). You guarantee you have the right to publish it and that it does not infringe third-party rights."] },
      { h: "6. Moderation and reports", p: ["You can report and block any user. We review reports and may remove content, limit features, suspend or expel accounts that break these terms, telling you where possible. An expelled account may be blocked from registering again."] },
      { h: "7. Availability and changes", p: ["We work to keep the service running continuously, but there may be interruptions or changes. We may modify or remove features; if we make significant changes to these terms, we will let you know."] },
      { h: "8. Liability", p: ["Convivo is offered “as is” and free of charge. Except where the law does not allow exclusion (in particular liability for wilful misconduct or gross negligence, and consumers' non-waivable rights), we are not liable for damage arising from agreements between users, from information they publish or from service interruptions."] },
      { h: "9. Closing your account", p: ["You can delete your account at any time in Settings. Your data will be erased as set out in the Privacy policy."] },
      { h: "10. Governing law and contact", p: ["These terms are governed by Spanish law. If you are a consumer, you keep the rights granted by the rules of your place of residence. For any question or claim, write to {email}."] },
    ],
  },
};
