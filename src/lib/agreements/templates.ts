import type { Locale } from "@/lib/i18n/translations";

/** Standard "stay terms" clause block — hospitality service terms, NOT a
 *  "locazione" contract. Plain text, no interpolation. The host can override
 *  this block via property.settings.agreement_template. */
export const STAY_TERMS: Record<Locale, string> = {
  en: `STAY TERMS

1. The Guest agrees to comply with the house rules of the property.
2. The accommodation is provided in a clean and habitable condition. The Guest agrees to leave it in the same condition.
3. The Host is not responsible for loss of or damage to the Guest's personal belongings.
4. The Guest shall not sublet the accommodation nor allow more persons than agreed to stay.
5. Noise and disturbance to neighbours is not permitted, especially between 10:00 PM and 8:00 AM.
6. Smoking is not permitted inside the property unless otherwise stated.
7. The Guest is liable for any damage caused to the accommodation during the stay.`,

  it: `TERMINI DEL SOGGIORNO

1. L'Ospite si impegna a rispettare le regole della struttura.
2. L'alloggio viene consegnato in condizioni pulite e abitabili. L'Ospite si impegna a restituirlo nelle stesse condizioni.
3. L'Ospitante non è responsabile per perdita o danni agli effetti personali dell'Ospite.
4. L'Ospite non può subaffittare l'alloggio né permettere la permanenza di persone in numero superiore a quello concordato.
5. Non sono consentiti rumori e disturbi al vicinato, in particolare tra le 22:00 e le 8:00.
6. È vietato fumare all'interno della struttura, salvo diversa indicazione.
7. L'Ospite è responsabile per eventuali danni causati all'alloggio durante il soggiorno.`,

  de: `AUFENTHALTSBEDINGUNGEN

1. Der Gast verpflichtet sich, die Hausordnung der Unterkunft einzuhalten.
2. Die Unterkunft wird in sauberem und bewohnbarem Zustand übergeben. Der Gast verpflichtet sich, sie im gleichen Zustand zu hinterlassen.
3. Der Gastgeber haftet nicht für den Verlust oder die Beschädigung persönlicher Gegenstände des Gastes.
4. Der Gast darf die Unterkunft nicht untervermieten oder mehr Personen als vereinbart beherbergen.
5. Lärm und Störungen der Nachbarn sind nicht gestattet, insbesondere zwischen 22:00 und 8:00 Uhr.
6. Das Rauchen innerhalb der Unterkunft ist nicht gestattet, sofern nicht anders angegeben.
7. Der Gast haftet für alle während des Aufenthalts an der Unterkunft verursachten Schäden.`,

  fr: `CONDITIONS DU SÉJOUR

1. Le Client s'engage à respecter le règlement intérieur de la propriété.
2. Le logement est remis en état propre et habitable. Le Client s'engage à le restituer dans le même état.
3. L'Hôte n'est pas responsable de la perte ou des dommages aux effets personnels du Client.
4. Le Client ne peut sous-louer le logement ni permettre le séjour de personnes en nombre supérieur à celui convenu.
5. Les nuisances sonores et les troubles du voisinage sont interdits, en particulier entre 22h00 et 8h00.
6. Il est interdit de fumer à l'intérieur de la propriété, sauf indication contraire.
7. Le Client est responsable de tout dommage causé au logement pendant le séjour.`,
};

/** Localized section headers for the appended house-rules / cancellation blocks. */
export const STAY_TERMS_LABELS: Record<Locale, { houseRules: string; cancellation: string }> = {
  en: { houseRules: "HOUSE RULES", cancellation: "CANCELLATION POLICY" },
  it: { houseRules: "REGOLE DELLA CASA", cancellation: "POLITICA DI CANCELLAZIONE" },
  de: { houseRules: "HAUSORDNUNG", cancellation: "STORNIERUNGSBEDINGUNGEN" },
  fr: { houseRules: "RÈGLEMENT INTÉRIEUR", cancellation: "POLITIQUE D'ANNULATION" },
};

export const DEFAULT_TEMPLATES: Record<string, string> = {
  en: `RENTAL AGREEMENT

This agreement is entered into between {{property_name}} ("Host"), located at {{property_address}}, and {{guest_name}} ("Guest").

BOOKING DETAILS
Room: {{room_name}}
Check-in: {{check_in}} (from 3:00 PM)
Check-out: {{check_out}} (before 11:00 AM)
Duration: {{nights}} night(s)
Total Price: €{{total}}
Booking Reference: #{{booking_ref}}

TERMS AND CONDITIONS
1. The Guest agrees to comply with the house rules of the property.
2. Payment is due at the time of booking via the online payment system.
3. The property is provided in a clean and habitable condition. The Guest agrees to leave it in the same condition.
4. The Host is not responsible for loss or damage to the Guest's personal belongings.
5. The Guest shall not sublet the accommodation or allow more persons than agreed to stay.
6. Noise and disturbance to neighbors is not permitted, especially between 10:00 PM and 8:00 AM.
7. Smoking is not permitted inside the property unless otherwise stated.

CANCELLATION POLICY
{{cancellation_policy}}

HOUSE RULES
{{house_rules}}

This agreement is governed by the laws of the country where the property is located.

Date: {{date_today}}
Booking Reference: #{{booking_ref}}`,

  it: `CONTRATTO DI LOCAZIONE TURISTICA

Il presente contratto è stipulato tra {{property_name}} ("Ospitante"), con sede in {{property_address}}, e {{guest_name}} ("Ospite").

DETTAGLI DELLA PRENOTAZIONE
Camera: {{room_name}}
Check-in: {{check_in}} (dalle ore 15:00)
Check-out: {{check_out}} (entro le ore 11:00)
Durata: {{nights}} notte/i
Prezzo totale: €{{total}}
Riferimento prenotazione: #{{booking_ref}}

TERMINI E CONDIZIONI
1. L'Ospite si impegna a rispettare le regole della struttura.
2. Il pagamento è dovuto al momento della prenotazione tramite il sistema di pagamento online.
3. L'alloggio viene consegnato in condizioni pulite e abitabili. L'Ospite si impegna a restituirlo nelle stesse condizioni.
4. L'Ospitante non è responsabile per perdita o danni agli effetti personali dell'Ospite.
5. L'Ospite non può subaffittare l'alloggio né permettere la permanenza di persone in numero superiore a quello concordato.
6. Non sono consentiti rumori e disturbi al vicinato, in particolare tra le 22:00 e le 8:00.
7. È vietato fumare all'interno della struttura, salvo diversa indicazione.

POLITICA DI CANCELLAZIONE
{{cancellation_policy}}

REGOLE DELLA CASA
{{house_rules}}

Il presente contratto è regolato dalla legge italiana.

Data: {{date_today}}
Riferimento prenotazione: #{{booking_ref}}`,

  de: `BEHERBERGUNGSVERTRAG

Dieser Vertrag wird geschlossen zwischen {{property_name}} ("Gastgeber"), ansässig in {{property_address}}, und {{guest_name}} ("Gast").

BUCHUNGSDETAILS
Zimmer: {{room_name}}
Check-in: {{check_in}} (ab 15:00 Uhr)
Check-out: {{check_out}} (bis 11:00 Uhr)
Dauer: {{nights}} Nacht/Nächte
Gesamtpreis: €{{total}}
Buchungsreferenz: #{{booking_ref}}

ALLGEMEINE GESCHÄFTSBEDINGUNGEN
1. Der Gast verpflichtet sich, die Hausordnung der Unterkunft einzuhalten.
2. Die Zahlung ist zum Zeitpunkt der Buchung über das Online-Zahlungssystem fällig.
3. Die Unterkunft wird in sauberem und bewohnbarem Zustand übergeben. Der Gast verpflichtet sich, sie im gleichen Zustand zu hinterlassen.
4. Der Gastgeber haftet nicht für den Verlust oder die Beschädigung persönlicher Gegenstände des Gastes.
5. Der Gast darf die Unterkunft nicht untervermieten oder mehr Personen als vereinbart beherbergen.
6. Lärm und Störungen der Nachbarn sind nicht gestattet, insbesondere zwischen 22:00 und 8:00 Uhr.
7. Das Rauchen innerhalb der Unterkunft ist nicht gestattet, sofern nicht anders angegeben.

STORNIERUNGSBEDINGUNGEN
{{cancellation_policy}}

HAUSORDNUNG
{{house_rules}}

Dieser Vertrag unterliegt dem Recht des Landes, in dem sich die Unterkunft befindet.

Datum: {{date_today}}
Buchungsreferenz: #{{booking_ref}}`,

  fr: `CONTRAT DE LOCATION SAISONNIÈRE

Le présent contrat est conclu entre {{property_name}} ("Hôte"), situé à {{property_address}}, et {{guest_name}} ("Client").

DÉTAILS DE LA RÉSERVATION
Chambre : {{room_name}}
Arrivée : {{check_in}} (à partir de 15h00)
Départ : {{check_out}} (avant 11h00)
Durée : {{nights}} nuit(s)
Prix total : €{{total}}
Référence de réservation : #{{booking_ref}}

CONDITIONS GÉNÉRALES
1. Le Client s'engage à respecter le règlement intérieur de la propriété.
2. Le paiement est dû au moment de la réservation via le système de paiement en ligne.
3. Le logement est remis en état propre et habitable. Le Client s'engage à le restituer dans le même état.
4. L'Hôte n'est pas responsable de la perte ou des dommages aux effets personnels du Client.
5. Le Client ne peut sous-louer le logement ni permettre le séjour de personnes en nombre supérieur à celui convenu.
6. Les nuisances sonores et les troubles du voisinage sont interdits, en particulier entre 22h00 et 8h00.
7. Il est interdit de fumer à l'intérieur de la propriété, sauf indication contraire.

POLITIQUE D'ANNULATION
{{cancellation_policy}}

RÈGLEMENT INTÉRIEUR
{{house_rules}}

Le présent contrat est régi par le droit du pays où se situe la propriété.

Date : {{date_today}}
Référence de réservation : #{{booking_ref}}`,
};
