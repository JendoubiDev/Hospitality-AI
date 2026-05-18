export type NotificationChannel = "push" | "email";

export type NotificationCategory =
  | "new_booking"
  | "cancellation"
  | "check_in"
  | "check_out"
  | "guest_precheckin_complete"
  | "new_message"
  | "new_review"
  | "task_due"
  | "task_assigned"
  | "task_completed"
  | "payment_received"
  | "weekly_summary";

export type NotificationPreferences = Record<
  NotificationCategory,
  Record<NotificationChannel, boolean>
>;

export const DEFAULT_PREFERENCES: NotificationPreferences = {
  new_booking:               { push: true,  email: true },
  cancellation:              { push: true,  email: true },
  check_in:                  { push: true,  email: false },
  check_out:                 { push: true,  email: false },
  guest_precheckin_complete: { push: true,  email: false },
  new_message:               { push: true,  email: false },
  new_review:                { push: true,  email: true },
  task_due:                  { push: true,  email: false },
  task_assigned:             { push: true,  email: false },
  task_completed:            { push: true,  email: false },
  payment_received:          { push: false, email: true },
  weekly_summary:            { push: false, email: true },
};

export const CATEGORY_LABELS: Record<NotificationCategory, Record<string, string>> = {
  new_booking:               { en: "New booking", it: "Nuova prenotazione", de: "Neue Buchung", fr: "Nouvelle réservation" },
  cancellation:              { en: "Cancellation", it: "Cancellazione", de: "Stornierung", fr: "Annulation" },
  check_in:                  { en: "Check-in today", it: "Check-in oggi", de: "Check-in heute", fr: "Arrivée aujourd'hui" },
  check_out:                 { en: "Check-out today", it: "Check-out oggi", de: "Check-out heute", fr: "Départ aujourd'hui" },
  guest_precheckin_complete: { en: "Guest pre-check-in complete", it: "Pre-check-in completato", de: "Vor-Check-in abgeschlossen", fr: "Pré-enregistrement terminé" },
  new_message:               { en: "New message", it: "Nuovo messaggio", de: "Neue Nachricht", fr: "Nouveau message" },
  new_review:                { en: "New review", it: "Nuova recensione", de: "Neue Bewertung", fr: "Nouvel avis" },
  task_due:                  { en: "Task due", it: "Attività in scadenza", de: "Aufgabe fällig", fr: "Tâche due" },
  task_assigned:             { en: "Task assigned", it: "Attività assegnata", de: "Aufgabe zugewiesen", fr: "Tâche assignée" },
  task_completed:            { en: "Task completed", it: "Attività completata", de: "Aufgabe erledigt", fr: "Tâche terminée" },
  payment_received:          { en: "Payment received", it: "Pagamento ricevuto", de: "Zahlung erhalten", fr: "Paiement reçu" },
  weekly_summary:            { en: "Weekly summary", it: "Riepilogo settimanale", de: "Wochenbericht", fr: "Résumé hebdomadaire" },
};

export const CATEGORY_DESCRIPTIONS: Record<NotificationCategory, Record<string, string>> = {
  new_booking:               { en: "When a guest makes a new reservation", it: "Quando un ospite effettua una prenotazione", de: "Wenn ein Gast eine Buchung vornimmt", fr: "Quand un client réserve" },
  cancellation:              { en: "When a booking is cancelled", it: "Quando una prenotazione viene annullata", de: "Wenn eine Buchung storniert wird", fr: "Quand une réservation est annulée" },
  check_in:                  { en: "Reminder for today's arrivals", it: "Promemoria per gli arrivi di oggi", de: "Erinnerung für heutige Ankünfte", fr: "Rappel des arrivées du jour" },
  check_out:                 { en: "Reminder for today's departures", it: "Promemoria per le partenze di oggi", de: "Erinnerung für heutige Abreisen", fr: "Rappel des départs du jour" },
  guest_precheckin_complete: { en: "When a guest finishes online pre-check-in", it: "Quando un ospite completa il pre-check-in online", de: "Wenn ein Gast den Online-Vor-Check-in abschließt", fr: "Quand un client termine le pré-enregistrement en ligne" },
  new_message:               { en: "When a guest sends a message", it: "Quando un ospite invia un messaggio", de: "Wenn ein Gast eine Nachricht sendet", fr: "Quand un client envoie un message" },
  new_review:                { en: "When a guest leaves a review", it: "Quando un ospite lascia una recensione", de: "Wenn ein Gast eine Bewertung hinterlässt", fr: "Quand un client laisse un avis" },
  task_due:                  { en: "When a task is due or overdue", it: "Quando un'attività è in scadenza", de: "Wenn eine Aufgabe fällig ist", fr: "Quand une tâche est due" },
  task_assigned:             { en: "When a task is assigned to you", it: "Quando ti viene assegnata un'attività", de: "Wenn dir eine Aufgabe zugewiesen wird", fr: "Quand une tâche vous est assignée" },
  task_completed:            { en: "When a collaborator marks a task done", it: "Quando un collaboratore completa un'attività", de: "Wenn ein Mitarbeiter eine Aufgabe erledigt", fr: "Quand un collaborateur termine une tâche" },
  payment_received:          { en: "When a payment is processed", it: "Quando un pagamento è elaborato", de: "Wenn eine Zahlung eingeht", fr: "Quand un paiement est traité" },
  weekly_summary:            { en: "Weekly performance report", it: "Report settimanale", de: "Wöchentlicher Leistungsbericht", fr: "Rapport hebdomadaire" },
};

/**
 * Check if a notification should be sent for a given category and channel.
 * Reads from user metadata, falls back to defaults.
 */
export function shouldNotify(
  preferences: NotificationPreferences | undefined | null,
  category: NotificationCategory,
  channel: NotificationChannel
): boolean {
  if (!preferences) return DEFAULT_PREFERENCES[category]?.[channel] ?? false;
  return preferences[category]?.[channel] ?? DEFAULT_PREFERENCES[category]?.[channel] ?? false;
}
