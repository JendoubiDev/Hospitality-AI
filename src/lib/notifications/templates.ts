import type { NotificationLang, RawTemplate, TemplateKey } from "./types";

export const DEFAULT_TEMPLATES: Record<
  TemplateKey,
  Record<NotificationLang, RawTemplate>
> = {
  // ─── booking_confirmation ────────────────────────────────────────────────
  booking_confirmation: {
    en: {
      subject: "Your booking at {{propertyName}} is confirmed — {{bookingRef}}",
      body: `Hi {{guestName}},

Your booking at {{propertyName}} is confirmed!

Booking: {{bookingRef}}
Check-in: {{checkIn}}
Check-out: {{checkOut}}
Nights: {{nights}}

Before you arrive, please fill in the check-in form:
{{manifestLink}}

See you soon!`,
    },
    it: {
      subject: "La tua prenotazione a {{propertyName}} è confermata — {{bookingRef}}",
      body: `Ciao {{guestName}},

La tua prenotazione a {{propertyName}} è confermata!

Prenotazione: {{bookingRef}}
Check-in: {{checkIn}}
Check-out: {{checkOut}}
Notti: {{nights}}

Prima di arrivare, compila il modulo di check-in:
{{manifestLink}}

A presto!`,
    },
    de: {
      subject: "Ihre Buchung bei {{propertyName}} ist bestätigt — {{bookingRef}}",
      body: `Guten Tag {{guestName}},

Ihre Buchung bei {{propertyName}} ist bestätigt!

Buchungsnummer: {{bookingRef}}
Check-in: {{checkIn}}
Check-out: {{checkOut}}
Nächte: {{nights}}

Bitte füllen Sie vor Ihrer Ankunft das Check-in-Formular aus:
{{manifestLink}}

Wir freuen uns auf Ihren Besuch!`,
    },
    fr: {
      subject: "Ta réservation chez {{propertyName}} est confirmée — {{bookingRef}}",
      body: `Salut {{guestName}},

Ta réservation chez {{propertyName}} est confirmée !

Réservation : {{bookingRef}}
Arrivée : {{checkIn}}
Départ : {{checkOut}}
Nuits : {{nights}}

Avant d'arriver, merci de remplir le formulaire d'enregistrement :
{{manifestLink}}

À très bientôt !`,
    },
    pt: {
      subject: "A sua reserva em {{propertyName}} está confirmada — {{bookingRef}}",
      body: `Olá {{guestName}},

A sua reserva em {{propertyName}} está confirmada!

Reserva: {{bookingRef}}
Check-in: {{checkIn}}
Check-out: {{checkOut}}
Noites: {{nights}}

Antes de chegar, por favor preencha o formulário de check-in:
{{manifestLink}}

Até breve!`,
    },
  },

  // ─── pre_arrival_t3 ──────────────────────────────────────────────────────
  pre_arrival_t3: {
    en: {
      subject: "Speed up your check-in — {{propertyName}}",
      body: `Hi {{guestName}},

Your stay at {{propertyName}} starts in 3 days ({{checkIn}}).

To make check-in faster, please fill in your details before arriving:
{{manifestLink}}

It takes 2 minutes and saves time on arrival. We can't wait to welcome you!`,
    },
    it: {
      subject: "Velocizza il tuo check-in — {{propertyName}}",
      body: `Ciao {{guestName}},

Il tuo soggiorno a {{propertyName}} inizia tra 3 giorni ({{checkIn}}).

Per rendere il check-in più veloce, compila i tuoi dati prima di arrivare:
{{manifestLink}}

Ci vogliono 2 minuti e ti fanno risparmiare tempo all'arrivo. Non vediamo l'ora di accoglierti!`,
    },
    de: {
      subject: "Beschleunigen Sie Ihren Check-in — {{propertyName}}",
      body: `Guten Tag {{guestName}},

Ihr Aufenthalt bei {{propertyName}} beginnt in 3 Tagen ({{checkIn}}).

Um den Check-in zu beschleunigen, füllen Sie bitte vor Ihrer Ankunft Ihre Daten aus:
{{manifestLink}}

Es dauert nur 2 Minuten und spart Zeit bei der Ankunft. Wir freuen uns auf Ihren Besuch!`,
    },
    fr: {
      subject: "Accélère ton check-in — {{propertyName}}",
      body: `Salut {{guestName}},

Ton séjour chez {{propertyName}} commence dans 3 jours ({{checkIn}}).

Pour accélérer le check-in, remplis tes informations avant d'arriver :
{{manifestLink}}

Cela prend 2 minutes et te fera gagner du temps à l'arrivée. On a hâte de t'accueillir !`,
    },
    pt: {
      subject: "Acelere o seu check-in — {{propertyName}}",
      body: `Olá {{guestName}},

A sua estadia em {{propertyName}} começa em 3 dias ({{checkIn}}).

Para tornar o check-in mais rápido, preencha os seus dados antes de chegar:
{{manifestLink}}

Demora 2 minutos e poupa tempo na chegada. Mal podemos esperar para recebê-lo!`,
    },
  },

  // ─── pre_arrival_t1 ──────────────────────────────────────────────────────
  pre_arrival_t1: {
    en: {
      subject: "Your check-in is tomorrow — {{propertyName}}",
      body: `Hi {{guestName}},

You check in at {{propertyName}} tomorrow ({{checkIn}}).

{{manifestLink}}Please complete your check-in form before arriving:
{{manifestLink}}

Your stay portal (Wi-Fi, house rules, local tips):
{{portalLink}}

See you tomorrow!`,
    },
    it: {
      subject: "Il tuo check-in è domani — {{propertyName}}",
      body: `Ciao {{guestName}},

Domani fai il check-in a {{propertyName}} ({{checkIn}}).

{{manifestLink}}Completa il modulo di check-in prima di arrivare:
{{manifestLink}}

Il tuo portale ospite (Wi-Fi, regole della casa, consigli locali):
{{portalLink}}

A domani!`,
    },
    de: {
      subject: "Ihr Check-in ist morgen — {{propertyName}}",
      body: `Guten Tag {{guestName}},

Morgen checken Sie bei {{propertyName}} ein ({{checkIn}}).

{{manifestLink}}Bitte füllen Sie das Check-in-Formular vor Ihrer Ankunft aus:
{{manifestLink}}

Ihr Aufenthaltsportal (WLAN, Hausregeln, lokale Tipps):
{{portalLink}}

Wir sehen uns morgen!`,
    },
    fr: {
      subject: "Ton check-in est demain — {{propertyName}}",
      body: `Salut {{guestName}},

Tu arrives chez {{propertyName}} demain ({{checkIn}}).

{{manifestLink}}Merci de compléter le formulaire d'enregistrement avant d'arriver :
{{manifestLink}}

Ton portail de séjour (Wi-Fi, règles de la maison, bons plans) :
{{portalLink}}

À demain !`,
    },
    pt: {
      subject: "O seu check-in é amanhã — {{propertyName}}",
      body: `Olá {{guestName}},

Amanhã faz check-in em {{propertyName}} ({{checkIn}}).

{{manifestLink}}Por favor complete o formulário de check-in antes de chegar:
{{manifestLink}}

O seu portal de estadia (Wi-Fi, regras da casa, dicas locais):
{{portalLink}}

Até amanhã!`,
    },
  },

  // ─── arrival_day ─────────────────────────────────────────────────────────
  arrival_day: {
    en: {
      subject: "Welcome! Everything is ready for your arrival — {{propertyName}}",
      body: `Hi {{guestName}},

Today is check-in day at {{propertyName}}!

Your access code: {{accessCode}}

{{accessInstructions}}

All the info you need for your stay:
{{portalLink}}

Enjoy your stay!`,
    },
    it: {
      subject: "Benvenuto! Tutto è pronto per il tuo arrivo — {{propertyName}}",
      body: `Ciao {{guestName}},

Oggi è il giorno del check-in a {{propertyName}}!

Il tuo codice di accesso: {{accessCode}}

{{accessInstructions}}

Tutte le informazioni di cui hai bisogno per il soggiorno:
{{portalLink}}

Buon soggiorno!`,
    },
    de: {
      subject: "Willkommen! Alles ist bereit für Ihre Ankunft — {{propertyName}}",
      body: `Guten Tag {{guestName}},

Heute ist Ihr Check-in-Tag bei {{propertyName}}!

Ihr Zugangscode: {{accessCode}}

{{accessInstructions}}

Alle Informationen für Ihren Aufenthalt:
{{portalLink}}

Wir wünschen Ihnen einen angenehmen Aufenthalt!`,
    },
    fr: {
      subject: "Bienvenue ! Tout est prêt pour ton arrivée — {{propertyName}}",
      body: `Salut {{guestName}},

C'est le jour de ton check-in chez {{propertyName}} !

Ton code d'accès : {{accessCode}}

{{accessInstructions}}

Toutes les infos pour ton séjour :
{{portalLink}}

Profite bien !`,
    },
    pt: {
      subject: "Bem-vindo! Tudo pronto para a sua chegada — {{propertyName}}",
      body: `Olá {{guestName}},

Hoje é o dia do check-in em {{propertyName}}!

O seu código de acesso: {{accessCode}}

{{accessInstructions}}

Todas as informações que precisa para a sua estadia:
{{portalLink}}

Boa estadia!`,
    },
  },

  // ─── access_info_release ─────────────────────────────────────────────────
  access_info_release: {
    en: {
      subject: "Your access info for {{propertyName}} — {{checkIn}}",
      body: `Hi {{guestName}},

Your stay at {{propertyName}} is coming up and your access info is ready.

Access code: {{accessCode}}

Check-in instructions:
{{accessInstructions}}

Your stay home (Wi-Fi, house rules, tips, AI concierge):
{{portalLink}}

We look forward to welcoming you on {{checkIn}}!`,
    },
    it: {
      subject: "Le tue istruzioni di accesso per {{propertyName}} — {{checkIn}}",
      body: `Ciao {{guestName}},

Il tuo soggiorno a {{propertyName}} si avvicina e le istruzioni di accesso sono pronte.

Codice di accesso: {{accessCode}}

Istruzioni per il check-in:
{{accessInstructions}}

Il tuo portale ospite (Wi-Fi, regole, consigli, assistente AI):
{{portalLink}}

Non vediamo l'ora di accoglierti il {{checkIn}}!`,
    },
    de: {
      subject: "Ihre Zugangsinformationen für {{propertyName}} — {{checkIn}}",
      body: `Guten Tag {{guestName}},

Ihr Aufenthalt bei {{propertyName}} rückt näher und Ihre Zugangsinformationen sind bereit.

Zugangscode: {{accessCode}}

Check-in-Anweisungen:
{{accessInstructions}}

Ihr Aufenthaltsportal (WLAN, Hausregeln, Tipps, KI-Concierge):
{{portalLink}}

Wir freuen uns darauf, Sie am {{checkIn}} zu empfangen!`,
    },
    fr: {
      subject: "Tes informations d'accès pour {{propertyName}} — {{checkIn}}",
      body: `Salut {{guestName}},

Ton séjour chez {{propertyName}} approche et tes informations d'accès sont prêtes.

Code d'accès : {{accessCode}}

Instructions pour le check-in :
{{accessInstructions}}

Ton portail de séjour (Wi-Fi, règles, bons plans, concierge AI) :
{{portalLink}}

On a hâte de t'accueillir le {{checkIn}} !`,
    },
    pt: {
      subject: "As suas informações de acesso para {{propertyName}} — {{checkIn}}",
      body: `Olá {{guestName}},

A sua estadia em {{propertyName}} está a aproximar-se e as informações de acesso estão prontas.

Código de acesso: {{accessCode}}

Instruções de check-in:
{{accessInstructions}}

O seu portal de estadia (Wi-Fi, regras, dicas, concierge AI):
{{portalLink}}

Aguardamos a sua chegada a {{checkIn}}!`,
    },
  },

  // ─── post_stay_review ────────────────────────────────────────────────────
  post_stay_review: {
    en: {
      subject: "How was your stay at {{propertyName}}?",
      body: `Hi {{guestName}},

Thank you for staying at {{propertyName}}! We hope you had a great time.

Would you mind leaving a quick review? It only takes a minute and means a lot to us:
{{reviewLink}}

We hope to welcome you back soon!`,
    },
    it: {
      subject: "Com'è stato il tuo soggiorno a {{propertyName}}?",
      body: `Ciao {{guestName}},

Grazie per aver soggiornato a {{propertyName}}! Speriamo tu ti sia trovato benissimo.

Ti andrebbe di lasciare una breve recensione? Ci vogliono solo un minuto e significa moltissimo per noi:
{{reviewLink}}

Speriamo di riavervi presto!`,
    },
    de: {
      subject: "Wie war Ihr Aufenthalt bei {{propertyName}}?",
      body: `Guten Tag {{guestName}},

Vielen Dank für Ihren Aufenthalt bei {{propertyName}}! Wir hoffen, Sie hatten eine schöne Zeit.

Würden Sie uns eine kurze Bewertung hinterlassen? Es dauert nur eine Minute und bedeutet uns sehr viel:
{{reviewLink}}

Wir hoffen, Sie bald wieder begrüßen zu dürfen!`,
    },
    fr: {
      subject: "Comment s'est passé ton séjour chez {{propertyName}} ?",
      body: `Salut {{guestName}},

Merci d'avoir séjourné chez {{propertyName}} ! Nous espérons que tu as passé un excellent moment.

Tu peux laisser un petit avis ? Ça prend une minute et c'est très important pour nous :
{{reviewLink}}

On espère te revoir bientôt !`,
    },
    pt: {
      subject: "Como foi a sua estadia em {{propertyName}}?",
      body: `Olá {{guestName}},

Obrigado por ter ficado em {{propertyName}}! Esperamos que tenha gostado muito.

Poderia deixar uma avaliação rápida? Demora apenas um minuto e significa muito para nós:
{{reviewLink}}

Esperamos recebê-lo novamente em breve!`,
    },
  },

  // ─── manifest_reminder ───────────────────────────────────────────────────
  manifest_reminder: {
    en: {
      subject: "Reminder: complete your check-in form — {{propertyName}}",
      body: `Hi {{guestName}},

Reminder: your check-in form for {{propertyName}} is still incomplete.

Please fill it in before your arrival on {{checkIn}} — it only takes 2 minutes:
{{manifestLink}}

If you have any questions, feel free to reply to this email.`,
    },
    it: {
      subject: "Promemoria: completa il modulo di check-in — {{propertyName}}",
      body: `Ciao {{guestName}},

Promemoria: il tuo modulo di check-in per {{propertyName}} è ancora incompleto.

Compilalo prima del tuo arrivo il {{checkIn}} — ci vogliono solo 2 minuti:
{{manifestLink}}

Per qualsiasi domanda, rispondi pure a questa email.`,
    },
    de: {
      subject: "Erinnerung: Check-in-Formular ausfüllen — {{propertyName}}",
      body: `Guten Tag {{guestName}},

Erinnerung: Ihr Check-in-Formular für {{propertyName}} ist noch nicht ausgefüllt.

Bitte füllen Sie es vor Ihrer Ankunft am {{checkIn}} aus — es dauert nur 2 Minuten:
{{manifestLink}}

Bei Fragen können Sie gerne auf diese E-Mail antworten.`,
    },
    fr: {
      subject: "Rappel : complète ton formulaire d'enregistrement — {{propertyName}}",
      body: `Salut {{guestName}},

Rappel : ton formulaire d'enregistrement pour {{propertyName}} n'est pas encore rempli.

Merci de le compléter avant ton arrivée le {{checkIn}} — cela prend seulement 2 minutes :
{{manifestLink}}

N'hésite pas à répondre à cet email si tu as des questions.`,
    },
    pt: {
      subject: "Lembrete: complete o seu formulário de check-in — {{propertyName}}",
      body: `Olá {{guestName}},

Lembrete: o seu formulário de check-in para {{propertyName}} ainda está incompleto.

Por favor preencha-o antes da sua chegada a {{checkIn}} — demora apenas 2 minutos:
{{manifestLink}}

Se tiver alguma dúvida, responda a este email.`,
    },
  },
};
