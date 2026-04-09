export type Locale = "en" | "it" | "de" | "fr";

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  fr: "Français",
};

const translations = {
  // Navigation
  "nav.home": { en: "Home", it: "Home", de: "Start", fr: "Accueil" },
  "nav.bookings": { en: "Bookings", it: "Prenotazioni", de: "Buchungen", fr: "Réservations" },
  "nav.guests": { en: "Guests", it: "Ospiti", de: "Gäste", fr: "Clients" },
  "nav.rooms": { en: "Rooms", it: "Camere", de: "Zimmer", fr: "Chambres" },
  "nav.extras": { en: "Extras", it: "Extra", de: "Extras", fr: "Extras" },
  "nav.calendar": { en: "Calendar", it: "Calendario", de: "Kalender", fr: "Calendrier" },
  "nav.inbox": { en: "Inbox", it: "Messaggi", de: "Posteingang", fr: "Messages" },
  "nav.stats": { en: "Stats", it: "Statistiche", de: "Statistiken", fr: "Statistiques" },
  "nav.tasks": { en: "Tasks", it: "Attività", de: "Aufgaben", fr: "Tâches" },
  "nav.settings": { en: "Settings", it: "Impostazioni", de: "Einstellungen", fr: "Paramètres" },
  "nav.signOut": { en: "Sign Out", it: "Esci", de: "Abmelden", fr: "Déconnexion" },

  // Home
  "home.welcome": { en: "Welcome back", it: "Bentornato", de: "Willkommen zurück", fr: "Bienvenue" },
  "home.subtitle": { en: "Here's what's happening today", it: "Ecco cosa succede oggi", de: "Das passiert heute", fr: "Voici ce qui se passe aujourd'hui" },
  "home.revenue": { en: "Revenue", it: "Ricavo", de: "Umsatz", fr: "Revenu" },
  "home.occupancy": { en: "Occupancy", it: "Occupazione", de: "Auslastung", fr: "Occupation" },
  "home.checkIns": { en: "Check-ins", it: "Arrivi", de: "Check-ins", fr: "Arrivées" },
  "home.checkOuts": { en: "Check-outs", it: "Partenze", de: "Check-outs", fr: "Départs" },
  "home.today": { en: "Today", it: "Oggi", de: "Heute", fr: "Aujourd'hui" },
  "home.todayActivity": { en: "Today's Activity", it: "Attività di oggi", de: "Heutige Aktivität", fr: "Activité du jour" },
  "home.roomStatus": { en: "Room Status", it: "Stato camere", de: "Zimmerstatus", fr: "État des chambres" },
  "home.tasks": { en: "Tasks", it: "Attività", de: "Aufgaben", fr: "Tâches" },
  "home.noActivity": { en: "No activity today yet", it: "Nessuna attività oggi", de: "Heute noch keine Aktivität", fr: "Aucune activité aujourd'hui" },
  "home.noTasks": { en: "No tasks yet", it: "Nessuna attività", de: "Noch keine Aufgaben", fr: "Aucune tâche" },

  // Bookings
  "bookings.title": { en: "Bookings", it: "Prenotazioni", de: "Buchungen", fr: "Réservations" },
  "bookings.new": { en: "New Booking", it: "Nuova prenotazione", de: "Neue Buchung", fr: "Nouvelle réservation" },
  "bookings.export": { en: "Export", it: "Esporta", de: "Exportieren", fr: "Exporter" },
  "bookings.noBookings": { en: "No bookings found", it: "Nessuna prenotazione", de: "Keine Buchungen", fr: "Aucune réservation" },
  "bookings.showing": { en: "Showing", it: "Mostrando", de: "Anzeige", fr: "Affichage" },
  "bookings.of": { en: "of", it: "di", de: "von", fr: "de" },
  "bookings.confirm": { en: "Confirm", it: "Conferma", de: "Bestätigen", fr: "Confirmer" },
  "bookings.checkIn": { en: "Check In", it: "Check-in", de: "Einchecken", fr: "Enregistrer" },
  "bookings.checkOut": { en: "Check Out", it: "Check-out", de: "Auschecken", fr: "Libérer" },
  "bookings.cancel": { en: "Cancel Booking", it: "Annulla prenotazione", de: "Buchung stornieren", fr: "Annuler" },

  // Filters
  "filter.all": { en: "All", it: "Tutte", de: "Alle", fr: "Toutes" },
  "filter.confirmed": { en: "Confirmed", it: "Confermate", de: "Bestätigt", fr: "Confirmées" },
  "filter.checkedIn": { en: "Checked-in", it: "In struttura", de: "Eingecheckt", fr: "Arrivé" },
  "filter.checkedOut": { en: "Checked-out", it: "Partiti", de: "Ausgecheckt", fr: "Parti" },
  "filter.pending": { en: "Pending", it: "In attesa", de: "Ausstehend", fr: "En attente" },
  "filter.cancelled": { en: "Cancelled", it: "Annullate", de: "Storniert", fr: "Annulées" },

  // Guests
  "guests.title": { en: "Guests", it: "Ospiti", de: "Gäste", fr: "Clients" },
  "guests.search": { en: "Search guests...", it: "Cerca ospiti...", de: "Gäste suchen...", fr: "Rechercher..." },

  // Rooms
  "rooms.title": { en: "Rooms", it: "Camere", de: "Zimmer", fr: "Chambres" },
  "rooms.addRoom": { en: "Add Room", it: "Aggiungi camera", de: "Zimmer hinzufügen", fr: "Ajouter chambre" },
  "rooms.night": { en: "night", it: "notte", de: "Nacht", fr: "nuit" },
  "rooms.nights": { en: "nights", it: "notti", de: "Nächte", fr: "nuits" },

  // Calendar
  "calendar.title": { en: "Calendar", it: "Calendario", de: "Kalender", fr: "Calendrier" },
  "calendar.week": { en: "Week", it: "Settimana", de: "Woche", fr: "Semaine" },
  "calendar.month": { en: "Month", it: "Mese", de: "Monat", fr: "Mois" },
  "calendar.booked": { en: "Booked", it: "Prenotato", de: "Gebucht", fr: "Réservé" },
  "calendar.available": { en: "Available", it: "Disponibile", de: "Verfügbar", fr: "Disponible" },

  // Inbox
  "inbox.title": { en: "Messages", it: "Messaggi", de: "Nachrichten", fr: "Messages" },
  "inbox.search": { en: "Search...", it: "Cerca...", de: "Suchen...", fr: "Rechercher..." },
  "inbox.unread": { en: "Unread", it: "Non letti", de: "Ungelesen", fr: "Non lus" },
  "inbox.noConversations": { en: "No conversations yet", it: "Nessuna conversazione", de: "Noch keine Gespräche", fr: "Aucune conversation" },
  "inbox.typeMessage": { en: "Type a message...", it: "Scrivi un messaggio...", de: "Nachricht eingeben...", fr: "Écrire un message..." },
  "inbox.selectConversation": { en: "Select a conversation to start messaging", it: "Seleziona una conversazione", de: "Wähle ein Gespräch aus", fr: "Sélectionner une conversation" },

  // Stats
  "stats.title": { en: "Statistics", it: "Statistiche", de: "Statistiken", fr: "Statistiques" },
  "stats.thisWeek": { en: "This Week", it: "Questa settimana", de: "Diese Woche", fr: "Cette semaine" },
  "stats.occupancyRate": { en: "Occupancy Rate", it: "Tasso di occupazione", de: "Auslastungsrate", fr: "Taux d'occupation" },
  "stats.channels": { en: "Booking Channels", it: "Canali prenotazione", de: "Buchungskanäle", fr: "Canaux de réservation" },
  "stats.topRooms": { en: "Top Rooms", it: "Camere top", de: "Top Zimmer", fr: "Meilleures chambres" },
  "stats.noData": { en: "No data yet", it: "Nessun dato", de: "Noch keine Daten", fr: "Pas de données" },

  // Settings
  "settings.title": { en: "Settings", it: "Impostazioni", de: "Einstellungen", fr: "Paramètres" },
  "settings.save": { en: "Save Changes", it: "Salva modifiche", de: "Änderungen speichern", fr: "Enregistrer" },
  "settings.language": { en: "Language", it: "Lingua", de: "Sprache", fr: "Langue" },

  // Extras
  "extras.title": { en: "Extras", it: "Extra", de: "Extras", fr: "Extras" },
  "extras.addExtra": { en: "Add Extra", it: "Aggiungi extra", de: "Extra hinzufügen", fr: "Ajouter extra" },

  // Notifications
  "notifications.title": { en: "Notifications", it: "Notifiche", de: "Benachrichtigungen", fr: "Notifications" },
  "notifications.noNew": { en: "No new notifications", it: "Nessuna nuova notifica", de: "Keine neuen Benachrichtigungen", fr: "Aucune nouvelle notification" },
  "notifications.newBooking": { en: "New booking", it: "Nuova prenotazione", de: "Neue Buchung", fr: "Nouvelle réservation" },
  "notifications.newMessage": { en: "New message", it: "Nuovo messaggio", de: "Neue Nachricht", fr: "Nouvelle message" },
  "notifications.checkInToday": { en: "Check-in today", it: "Arrivo oggi", de: "Check-in heute", fr: "Arrivée aujourd'hui" },
  "notifications.taskDue": { en: "Task due", it: "Attività in scadenza", de: "Aufgabe fällig", fr: "Tâche à faire" },

  // Search
  "search.placeholder": { en: "Search everything...", it: "Cerca tutto...", de: "Alles durchsuchen...", fr: "Rechercher partout..." },
  "search.noResults": { en: "No results found", it: "Nessun risultato", de: "Keine Ergebnisse", fr: "Aucun résultat" },
  "search.bookings": { en: "Bookings", it: "Prenotazioni", de: "Buchungen", fr: "Réservations" },
  "search.guests": { en: "Guests", it: "Ospiti", de: "Gäste", fr: "Clients" },
  "search.rooms": { en: "Rooms", it: "Camere", de: "Zimmer", fr: "Chambres" },

  // Common
  "common.loading": { en: "Loading...", it: "Caricamento...", de: "Laden...", fr: "Chargement..." },
  "common.error": { en: "Something went wrong", it: "Qualcosa è andato storto", de: "Etwas ist schiefgelaufen", fr: "Une erreur est survenue" },
  "common.save": { en: "Save", it: "Salva", de: "Speichern", fr: "Enregistrer" },
  "common.cancel": { en: "Cancel", it: "Annulla", de: "Abbrechen", fr: "Annuler" },
  "common.delete": { en: "Delete", it: "Elimina", de: "Löschen", fr: "Supprimer" },
  "common.edit": { en: "Edit", it: "Modifica", de: "Bearbeiten", fr: "Modifier" },
  "common.back": { en: "Back", it: "Indietro", de: "Zurück", fr: "Retour" },
  "common.guest": { en: "Guest", it: "Ospite", de: "Gast", fr: "Client" },
  "common.amount": { en: "Amount", it: "Importo", de: "Betrag", fr: "Montant" },
  "common.status": { en: "Status", it: "Stato", de: "Status", fr: "Statut" },
  "common.actions": { en: "Actions", it: "Azioni", de: "Aktionen", fr: "Actions" },
  "common.date": { en: "Date", it: "Data", de: "Datum", fr: "Date" },
  "common.channel": { en: "Channel", it: "Canale", de: "Kanal", fr: "Canal" },

  // Room statuses
  "roomStatus.occupied": { en: "Occupied", it: "Occupata", de: "Belegt", fr: "Occupée" },
  "roomStatus.available": { en: "Available", it: "Disponibile", de: "Verfügbar", fr: "Disponible" },
  "roomStatus.cleaning": { en: "Cleaning", it: "Pulizia", de: "Reinigung", fr: "Nettoyage" },
} as const;

export type TranslationKey = keyof typeof translations;

export function t(key: TranslationKey, locale: Locale): string {
  const entry = translations[key];
  if (!entry) return key;
  return entry[locale] || entry.en;
}

export default translations;
