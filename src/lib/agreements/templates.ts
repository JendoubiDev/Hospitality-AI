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
