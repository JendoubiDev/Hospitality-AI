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
  "nav.reviews": { en: "Reviews", it: "Recensioni", de: "Bewertungen", fr: "Avis" },
  "nav.settings": { en: "Settings", it: "Impostazioni", de: "Einstellungen", fr: "Paramètres" },
  "nav.signOut": { en: "Sign Out", it: "Esci", de: "Abmelden", fr: "Déconnexion" },

  // Home
  "home.welcome": { en: "Welcome back", it: "Bentornato", de: "Willkommen zur\u00fcck", fr: "Bienvenue" },
  "home.goodMorning": { en: "Good morning", it: "Buongiorno", de: "Guten Morgen", fr: "Bonjour" },
  "home.goodAfternoon": { en: "Good afternoon", it: "Buon pomeriggio", de: "Guten Nachmittag", fr: "Bon apr\u00e8s-midi" },
  "home.goodEvening": { en: "Good evening", it: "Buonasera", de: "Guten Abend", fr: "Bonsoir" },
  "home.getStarted": { en: "Get started", it: "Inizia", de: "Loslegen", fr: "Commencer" },
  "home.dismiss": { en: "Dismiss", it: "Chiudi", de: "Schlie\u00dfen", fr: "Fermer" },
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
  "home.messages": { en: "Messages", it: "Messaggi", de: "Nachrichten", fr: "Messages" },
  "home.arrivingToday": { en: "Arriving today", it: "Arrivi oggi", de: "Ankünfte heute", fr: "Arrivées aujourd'hui" },
  "home.departingToday": { en: "Departing today", it: "Partenze oggi", de: "Abreisen heute", fr: "Départs aujourd'hui" },
  "home.noArrivals": { en: "No arrivals or departures today", it: "Nessun arrivo o partenza oggi", de: "Keine An- oder Abreisen heute", fr: "Aucune arrivée ou départ aujourd'hui" },
  "home.allCaughtUp": { en: "All caught up! No tasks due today.", it: "Tutto in ordine! Nessuna attività per oggi.", de: "Alles erledigt! Keine Aufgaben heute.", fr: "Tout est à jour ! Aucune tâche pour aujourd'hui." },
  "home.viewAll": { en: "View all", it: "Vedi tutto", de: "Alle anzeigen", fr: "Voir tout" },
  "home.manage": { en: "Manage", it: "Gestisci", de: "Verwalten", fr: "Gérer" },
  "home.allTasks": { en: "All tasks", it: "Tutte le attività", de: "Alle Aufgaben", fr: "Toutes les tâches" },
  "home.andMore": { en: "and {count} more", it: "e altre {count}", de: "und {count} weitere", fr: "et {count} de plus" },
  "home.available": { en: "Available", it: "Disponibile", de: "Verfügbar", fr: "Disponible" },
  "home.occupied": { en: "Occupied", it: "Occupata", de: "Belegt", fr: "Occupée" },
  "home.cleaning": { en: "Cleaning", it: "Pulizia", de: "Reinigung", fr: "Ménage" },
  "home.overdue": { en: "Overdue", it: "Scaduta", de: "Überfällig", fr: "En retard" },
  "home.checkOut": { en: "Check out", it: "Check-out", de: "Abreise", fr: "Départ" },

  // Tasks sections
  "tasks.overdue": { en: "Overdue", it: "Scadute", de: "Überfällig", fr: "En retard" },
  "tasks.today": { en: "Today", it: "Oggi", de: "Heute", fr: "Aujourd'hui" },
  "tasks.upcoming": { en: "Upcoming", it: "In arrivo", de: "Bevorstehend", fr: "À venir" },
  "tasks.noDate": { en: "No date", it: "Senza data", de: "Ohne Datum", fr: "Sans date" },
  "tasks.completed": { en: "Completed", it: "Completate", de: "Erledigt", fr: "Terminées" },
  "tasks.show": { en: "Show", it: "Mostra", de: "Anzeigen", fr: "Afficher" },
  "tasks.hide": { en: "Hide", it: "Nascondi", de: "Ausblenden", fr: "Masquer" },
  "tasks.newTask": { en: "New Task", it: "Nuova attività", de: "Neue Aufgabe", fr: "Nouvelle tâche" },
  "tasks.editTask": { en: "Edit Task", it: "Modifica attività", de: "Aufgabe bearbeiten", fr: "Modifier la tâche" },
  "tasks.cleaning": { en: "Cleaning", it: "Pulizia", de: "Reinigung", fr: "Ménage" },
  "tasks.maintenance": { en: "Maintenance", it: "Manutenzione", de: "Wartung", fr: "Maintenance" },
  "tasks.supplies": { en: "Supplies", it: "Forniture", de: "Vorräte", fr: "Fournitures" },
  "tasks.guestRequest": { en: "Guest Request", it: "Richiesta ospite", de: "Gästeanfrage", fr: "Demande client" },
  "tasks.custom": { en: "Custom", it: "Personalizzato", de: "Benutzerdefiniert", fr: "Personnalisé" },
  "tasks.saving": { en: "Saving...", it: "Salvando...", de: "Speichern...", fr: "Enregistrement..." },

  // Account
  "account.planBilling": { en: "Plan & Billing", it: "Piano e Fatturazione", de: "Plan & Abrechnung", fr: "Plan & Facturation" },
  "account.twoFactor": { en: "Two-Factor Authentication", it: "Autenticazione a due fattori", de: "Zwei-Faktor-Authentifizierung", fr: "Authentification à deux facteurs" },
  "account.enabled": { en: "Enabled", it: "Attiva", de: "Aktiviert", fr: "Activée" },
  "account.disabled": { en: "Disabled", it: "Disattivata", de: "Deaktiviert", fr: "Désactivée" },
  "account.changeEmail": { en: "Change Email", it: "Cambia Email", de: "E-Mail ändern", fr: "Changer l'email" },
  "account.changePassword": { en: "Change Password", it: "Cambia Password", de: "Passwort ändern", fr: "Changer le mot de passe" },
  "account.updateEmail": { en: "Update Email", it: "Aggiorna Email", de: "E-Mail aktualisieren", fr: "Mettre à jour l'email" },
  "account.updatePassword": { en: "Update Password", it: "Aggiorna Password", de: "Passwort aktualisieren", fr: "Mot de passe mis à jour" },

  // Team
  "team.addMember": { en: "Add Member", it: "Aggiungi membro", de: "Mitglied hinzufügen", fr: "Ajouter membre" },
  "team.editMember": { en: "Edit Member", it: "Modifica membro", de: "Mitglied bearbeiten", fr: "Modifier membre" },

  // Inbox
  "inbox.translate": { en: "Translate", it: "Traduci", de: "Übersetzen", fr: "Traduire" },
  "inbox.translating": { en: "Translating...", it: "Traduzione...", de: "Übersetzung...", fr: "Traduction..." },
  "inbox.autoTranslate": { en: "Auto-translate", it: "Traduzione auto", de: "Auto-Übersetzung", fr: "Traduction auto" },
  "inbox.autoTranslateOn": { en: "Auto-translate ON", it: "Traduzione auto ON", de: "Auto-Übersetzung AN", fr: "Traduction auto ON" },
  "inbox.quickReplies": { en: "Quick replies", it: "Risposte rapide", de: "Schnellantworten", fr: "Réponses rapides" },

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
  "rooms.edit": { en: "Edit", it: "Modifica", de: "Bearbeiten", fr: "Modifier" },
  "rooms.active": { en: "Active", it: "Attiva", de: "Aktiv", fr: "Active" },
  "rooms.inactive": { en: "Inactive", it: "Inattiva", de: "Inaktiv", fr: "Inactive" },
  "rooms.allTypes": { en: "All types", it: "Tutti i tipi", de: "Alle Typen", fr: "Tous les types" },
  "rooms.search": { en: "Search...", it: "Cerca...", de: "Suche...", fr: "Recherche..." },
  "rooms.noMatch": { en: "No rooms match your filters", it: "Nessuna camera corrisponde ai filtri", de: "Keine Zimmer gefunden", fr: "Aucune chambre ne correspond" },

  // Toasts
  "toast.taskCompleted": { en: "Task completed", it: "Attivit\u00e0 completata", de: "Aufgabe erledigt", fr: "T\u00e2che termin\u00e9e" },
  "toast.taskReopened": { en: "Task reopened", it: "Attivit\u00e0 riaperta", de: "Aufgabe wieder ge\u00f6ffnet", fr: "T\u00e2che rouverte" },
  "toast.taskCreated": { en: "Task created", it: "Attivit\u00e0 creata", de: "Aufgabe erstellt", fr: "T\u00e2che cr\u00e9\u00e9e" },
  "toast.taskUpdated": { en: "Task updated", it: "Attivit\u00e0 aggiornata", de: "Aufgabe aktualisiert", fr: "T\u00e2che mise \u00e0 jour" },
  "toast.taskDeleted": { en: "Task deleted", it: "Attivit\u00e0 eliminata", de: "Aufgabe gel\u00f6scht", fr: "T\u00e2che supprim\u00e9e" },
  "toast.taskError": { en: "Could not update task. Please try again.", it: "Impossibile aggiornare l'attivit\u00e0. Riprova.", de: "Aufgabe konnte nicht aktualisiert werden.", fr: "Impossible de mettre \u00e0 jour la t\u00e2che." },
  "toast.settingsSaved": { en: "Settings saved", it: "Impostazioni salvate", de: "Einstellungen gespeichert", fr: "Param\u00e8tres enregistr\u00e9s" },
  "toast.roomCreated": { en: "Room created", it: "Camera creata", de: "Zimmer erstellt", fr: "Chambre cr\u00e9\u00e9e" },
  "toast.roomDeleted": { en: "Room deleted", it: "Camera eliminata", de: "Zimmer gel\u00f6scht", fr: "Chambre supprim\u00e9e" },
  "toast.extraCreated": { en: "Extra created", it: "Extra creato", de: "Extra erstellt", fr: "Extra cr\u00e9\u00e9" },
  "toast.extraUpdated": { en: "Extra updated", it: "Extra aggiornato", de: "Extra aktualisiert", fr: "Extra mis \u00e0 jour" },
  "toast.extraDeleted": { en: "Extra deleted", it: "Extra eliminato", de: "Extra gel\u00f6scht", fr: "Extra supprim\u00e9" },
  "toast.copied": { en: "Copied to clipboard", it: "Copiato negli appunti", de: "In Zwischenablage kopiert", fr: "Copi\u00e9 dans le presse-papiers" },
  "toast.logoUploaded": { en: "Logo uploaded", it: "Logo caricato", de: "Logo hochgeladen", fr: "Logo t\u00e9l\u00e9charg\u00e9" },
  "toast.uploadFailed": { en: "Upload failed. Please try again.", it: "Caricamento fallito. Riprova.", de: "Upload fehlgeschlagen. Bitte erneut versuchen.", fr: "\u00c9chec du t\u00e9l\u00e9chargement. R\u00e9essayez." },
  "toast.importSuccess": { en: "Imported {imported}, updated {updated}", it: "Importati {imported}, aggiornati {updated}", de: "{imported} importiert, {updated} aktualisiert", fr: "{imported} import\u00e9s, {updated} mis \u00e0 jour" },
  "toast.importFailed": { en: "Import failed. Check your CSV file.", it: "Importazione fallita. Controlla il file CSV.", de: "Import fehlgeschlagen. CSV-Datei pr\u00fcfen.", fr: "\u00c9chec de l'import. V\u00e9rifiez le fichier CSV." },
  "toast.messageFailed": { en: "Could not send message. Please try again.", it: "Impossibile inviare il messaggio. Riprova.", de: "Nachricht konnte nicht gesendet werden.", fr: "Impossible d'envoyer le message. R\u00e9essayez." },
  "toast.calendarError": { en: "Could not update booking. Please try again.", it: "Impossibile aggiornare la prenotazione. Riprova.", de: "Buchung konnte nicht aktualisiert werden.", fr: "Impossible de mettre \u00e0 jour la r\u00e9servation." },
  "toast.agreementGenerated": { en: "Agreement generated", it: "Contratto generato", de: "Vertrag erstellt", fr: "Contrat g\u00e9n\u00e9r\u00e9" },
  "toast.preferencesSaved": { en: "Preferences saved", it: "Preferenze salvate", de: "Einstellungen gespeichert", fr: "Pr\u00e9f\u00e9rences enregistr\u00e9es" },
  "toast.memberCreated": { en: "Member invited — email sent", it: "Membro invitato — email inviata", de: "Mitglied eingeladen — E-Mail gesendet", fr: "Membre invit\u00e9 — email envoy\u00e9" },
  "toast.memberUpdated": { en: "Member updated", it: "Membro aggiornato", de: "Mitglied aktualisiert", fr: "Membre mis \u00e0 jour" },
  "toast.memberDeactivated": { en: "Member deactivated", it: "Membro disattivato", de: "Mitglied deaktiviert", fr: "Membre d\u00e9sactiv\u00e9" },
  "toast.memberDeleted": { en: "Member removed", it: "Membro rimosso", de: "Mitglied entfernt", fr: "Membre supprim\u00e9" },
  "toast.passwordUpdated": { en: "Password updated", it: "Password aggiornata", de: "Passwort aktualisiert", fr: "Mot de passe mis \u00e0 jour" },
  "toast.2faEnabled": { en: "Two-factor authentication enabled", it: "Autenticazione a due fattori attivata", de: "Zwei-Faktor-Authentifizierung aktiviert", fr: "Authentification \u00e0 deux facteurs activ\u00e9e" },
  "toast.2faDisabled": { en: "Two-factor authentication disabled", it: "Autenticazione a due fattori disattivata", de: "Zwei-Faktor-Authentifizierung deaktiviert", fr: "Authentification \u00e0 deux facteurs d\u00e9sactiv\u00e9e" },
  "toast.fileTooLarge": { en: "File too large (max 5MB)", it: "File troppo grande (max 5MB)", de: "Datei zu gro\u00df (max 5MB)", fr: "Fichier trop volumineux (max 5 Mo)" },
  "alert.error": { en: "Error", it: "Errore", de: "Fehler", fr: "Erreur" },
  "alert.emailSent": { en: "Confirmation email sent. Check your inbox.", it: "Email di conferma inviata. Controlla la tua casella.", de: "Best\u00e4tigungs-E-Mail gesendet. Pr\u00fcfen Sie Ihren Posteingang.", fr: "Email de confirmation envoy\u00e9. V\u00e9rifiez votre bo\u00eete de r\u00e9ception." },
  "alert.importTip": { en: "Import in this order: 1) Rooms, 2) Guests, 3) Bookings. Bookings need existing guests and rooms to link to.", it: "Importa in questo ordine: 1) Camere, 2) Ospiti, 3) Prenotazioni.", de: "Importreihenfolge: 1) Zimmer, 2) G\u00e4ste, 3) Buchungen.", fr: "Importez dans cet ordre : 1) Chambres, 2) Clients, 3) R\u00e9servations." },

  // Calendar
  "calendar.title": { en: "Calendar", it: "Calendario", de: "Kalender", fr: "Calendrier" },
  "calendar.week": { en: "Week", it: "Settimana", de: "Woche", fr: "Semaine" },
  "calendar.month": { en: "Month", it: "Mese", de: "Monat", fr: "Mois" },
  "calendar.booked": { en: "Booked", it: "Prenotato", de: "Gebucht", fr: "R\u00e9serv\u00e9" },
  "calendar.available": { en: "Available", it: "Disponibile", de: "Verf\u00fcgbar", fr: "Disponible" },
  "calendar.today": { en: "Today", it: "Oggi", de: "Heute", fr: "Aujourd\u2019hui" },
  "calendar.viewDetails": { en: "View details", it: "Vedi dettagli", de: "Details anzeigen", fr: "Voir d\u00e9tails" },
  "calendar.night": { en: "night", it: "notte", de: "Nacht", fr: "nuit" },
  "calendar.nights": { en: "nights", it: "notti", de: "N\u00e4chte", fr: "nuits" },
  "calendar.extend": { en: "Extend stay", it: "Estendi soggiorno", de: "Aufenthalt verl\u00e4ngern", fr: "\u00c9tendre le s\u00e9jour" },
  "calendar.shorten": { en: "Shorten stay", it: "Accorcia soggiorno", de: "Aufenthalt verk\u00fcrzen", fr: "R\u00e9duire le s\u00e9jour" },
  "calendar.paidInPerson": { en: "Paid in person", it: "Pagato di persona", de: "Vor Ort bezahlt", fr: "Pay\u00e9 en personne" },
  "calendar.paymentLink": { en: "Payment link", it: "Link di pagamento", de: "Zahlungslink", fr: "Lien de paiement" },
  "calendar.courtesy": { en: "Courtesy", it: "Cortesia", de: "Kulanz", fr: "Courtoisie" },
  "calendar.confirmChange": { en: "Confirm change", it: "Conferma modifica", de: "\u00c4nderung best\u00e4tigen", fr: "Confirmer la modification" },
  "calendar.weekDays": { en: "Mon,Tue,Wed,Thu,Fri,Sat,Sun", it: "Lun,Mar,Mer,Gio,Ven,Sab,Dom", de: "Mo,Di,Mi,Do,Fr,Sa,So", fr: "Lun,Mar,Mer,Jeu,Ven,Sam,Dim" },
  "calendar.noRooms": { en: "No rooms added yet", it: "Nessuna camera aggiunta", de: "Noch keine Zimmer", fr: "Aucune chambre ajout\u00e9e" },
  "calendar.noRoomsDesc": { en: "Add rooms to see the calendar.", it: "Aggiungi camere per vedere il calendario.", de: "Zimmer hinzuf\u00fcgen, um den Kalender zu sehen.", fr: "Ajoutez des chambres pour voir le calendrier." },
  "calendar.current": { en: "Current", it: "Attuale", de: "Aktuell", fr: "Actuel" },
  "calendar.new": { en: "New", it: "Nuovo", de: "Neu", fr: "Nouveau" },
  "calendar.extraCost": { en: "Extra cost", it: "Costo aggiuntivo", de: "Zusatzkosten", fr: "Co\u00fbt suppl\u00e9mentaire" },
  "calendar.refundAmount": { en: "Refund amount", it: "Importo rimborso", de: "Erstattungsbetrag", fr: "Montant du remboursement" },
  "calendar.payment": { en: "Payment", it: "Pagamento", de: "Zahlung", fr: "Paiement" },
  "calendar.sendPaymentLink": { en: "Send payment link", it: "Invia link di pagamento", de: "Zahlungslink senden", fr: "Envoyer lien de paiement" },
  "calendar.guestPaysOnline": { en: "Guest pays online (Stripe)", it: "L'ospite paga online (Stripe)", de: "Gast zahlt online (Stripe)", fr: "Le client paie en ligne (Stripe)" },
  "calendar.paidInPersonDesc": { en: "Cash or card at property", it: "Contanti o carta alla struttura", de: "Bar oder Karte vor Ort", fr: "Esp\u00e8ces ou carte sur place" },
  "calendar.courtesyFree": { en: "Courtesy (free)", it: "Cortesia (gratuito)", de: "Kulanz (kostenlos)", fr: "Courtoisie (gratuit)" },
  "calendar.courtesyDesc": { en: "No charge for this extension", it: "Nessun costo per questa estensione", de: "Keine Kosten f\u00fcr diese Verl\u00e4ngerung", fr: "Aucun frais pour cette extension" },
  "calendar.confirmExtension": { en: "Confirm extension", it: "Conferma estensione", de: "Verl\u00e4ngerung best\u00e4tigen", fr: "Confirmer l'extension" },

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
  "extras.perPersonNight": { en: "Per person / night", it: "Per persona / notte", de: "Pro Person / Nacht", fr: "Par personne / nuit" },
  "extras.perNight": { en: "Per night", it: "Per notte", de: "Pro Nacht", fr: "Par nuit" },
  "extras.oneWay": { en: "One-way", it: "Solo andata", de: "Einfach", fr: "Aller simple" },
  "extras.flatFee": { en: "Flat fee", it: "Tariffa fissa", de: "Pauschal", fr: "Forfait" },
  "extras.noExtras": { en: "No extras yet", it: "Nessun extra", de: "Noch keine Extras", fr: "Aucun extra" },
  "extras.noExtrasDesc": { en: "Add extras like breakfast, parking, or airport transfer.", it: "Aggiungi extra come colazione, parcheggio o trasferimento aeroporto.", de: "F\u00fcgen Sie Extras wie Fr\u00fchst\u00fcck, Parken oder Flughafentransfer hinzu.", fr: "Ajoutez des extras comme le petit-d\u00e9jeuner, le parking ou le transfert a\u00e9roport." },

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

  // Booking detail
  "bookingDetail.booking": { en: "Booking", it: "Prenotazione", de: "Buchung", fr: "Réservation" },
  "bookingDetail.backToBookings": { en: "Back to Bookings", it: "Torna alle prenotazioni", de: "Zurück zu Buchungen", fr: "Retour aux réservations" },
  "bookingDetail.checkInGuest": { en: "Check In Guest", it: "Registra arrivo", de: "Gast einchecken", fr: "Enregistrer l'arrivée" },
  "bookingDetail.checkOutGuest": { en: "Check Out Guest", it: "Registra partenza", de: "Gast auschecken", fr: "Enregistrer le départ" },
  "bookingDetail.cancelBooking": { en: "Cancel Booking", it: "Annulla prenotazione", de: "Buchung stornieren", fr: "Annuler la réservation" },
  "bookingDetail.extras": { en: "Extras", it: "Extra", de: "Extras", fr: "Extras" },
  "bookingDetail.checkIn": { en: "Check-in", it: "Arrivo", de: "Check-in", fr: "Arrivée" },
  "bookingDetail.checkOut": { en: "Check-out", it: "Partenza", de: "Check-out", fr: "Départ" },
  "bookingDetail.idVerification": { en: "ID Verification", it: "Verifica identità", de: "Ausweiskontrolle", fr: "Vérification d'identité" },
  "bookingDetail.sendVerification": { en: "Send verification link", it: "Invia link verifica", de: "Verifizierungslink senden", fr: "Envoyer le lien de vérification" },
  "bookingDetail.paid": { en: "Paid", it: "Pagato", de: "Bezahlt", fr: "Payé" },
  "bookingDetail.cancelConfirm": { en: "Cancel this booking?", it: "Annullare questa prenotazione?", de: "Diese Buchung stornieren?", fr: "Annuler cette réservation?" },
  "bookingDetail.cancelDesc": { en: "This action cannot be undone. The room will become available for other guests.", it: "Questa azione non può essere annullata. La camera sarà disponibile per altri ospiti.", de: "Diese Aktion kann nicht rückgängig gemacht werden.", fr: "Cette action est irréversible." },
  "bookingDetail.keepBooking": { en: "Keep booking", it: "Mantieni prenotazione", de: "Buchung behalten", fr: "Garder la réservation" },

  // New booking
  "newBooking.title": { en: "New Booking", it: "Nuova prenotazione", de: "Neue Buchung", fr: "Nouvelle réservation" },
  "newBooking.details": { en: "Booking Details", it: "Dettagli prenotazione", de: "Buchungsdetails", fr: "Détails de la réservation" },
  "newBooking.room": { en: "Room", it: "Camera", de: "Zimmer", fr: "Chambre" },
  "newBooking.selectRoom": { en: "Select a room", it: "Seleziona una camera", de: "Zimmer auswählen", fr: "Choisir une chambre" },
  "newBooking.guestName": { en: "Guest Name", it: "Nome ospite", de: "Name des Gastes", fr: "Nom du client" },
  "newBooking.email": { en: "Email", it: "Email", de: "E-Mail", fr: "Email" },
  "newBooking.phone": { en: "Phone (optional)", it: "Telefono (opzionale)", de: "Telefon (optional)", fr: "Téléphone (optionnel)" },
  "newBooking.channel": { en: "Channel", it: "Canale", de: "Kanal", fr: "Canal" },
  "newBooking.total": { en: "Total (€)", it: "Totale (€)", de: "Gesamt (€)", fr: "Total (€)" },
  "newBooking.notes": { en: "Notes (optional)", it: "Note (opzionale)", de: "Notizen (optional)", fr: "Notes (optionnel)" },
  "newBooking.create": { en: "Create Booking", it: "Crea prenotazione", de: "Buchung erstellen", fr: "Créer la réservation" },

  // Edit room
  "editRoom.title": { en: "Edit Room", it: "Modifica camera", de: "Zimmer bearbeiten", fr: "Modifier la chambre" },
  "editRoom.backToRooms": { en: "Back to Rooms", it: "Torna alle camere", de: "Zurück zu Zimmern", fr: "Retour aux chambres" },
  "editRoom.deleteRoom": { en: "Delete this room", it: "Elimina questa camera", de: "Dieses Zimmer löschen", fr: "Supprimer cette chambre" },
  "editRoom.deleteDesc": { en: "This action cannot be undone.", it: "Questa azione non può essere annullata.", de: "Diese Aktion kann nicht rückgängig gemacht werden.", fr: "Cette action est irréversible." },
  "editRoom.deleteConfirm": { en: "Delete Room", it: "Elimina camera", de: "Zimmer löschen", fr: "Supprimer la chambre" },

  // Login
  "login.welcome": { en: "Welcome back", it: "Bentornato", de: "Willkommen zurück", fr: "Bienvenue" },
  "login.subtitle": { en: "Sign in to your dashboard", it: "Accedi al tuo pannello", de: "Melden Sie sich an", fr: "Connectez-vous à votre tableau de bord" },
  "login.email": { en: "Email", it: "Email", de: "E-Mail", fr: "Email" },
  "login.password": { en: "Password", it: "Password", de: "Passwort", fr: "Mot de passe" },
  "login.forgotPassword": { en: "Forgot password?", it: "Password dimenticata?", de: "Passwort vergessen?", fr: "Mot de passe oublié?" },
  "login.signIn": { en: "Sign In", it: "Accedi", de: "Anmelden", fr: "Se connecter" },
  "login.signingIn": { en: "Signing in...", it: "Accesso in corso...", de: "Anmelden...", fr: "Connexion..." },
  "login.noAccount": { en: "Don't have an account?", it: "Non hai un account?", de: "Kein Konto?", fr: "Pas de compte?" },
  "login.signUp": { en: "Sign up free", it: "Registrati gratis", de: "Kostenlos registrieren", fr: "S'inscrire gratuitement" },
  "login.failed": { en: "Login failed", it: "Accesso fallito", de: "Anmeldung fehlgeschlagen", fr: "Échec de connexion" },
  "login.demo": { en: "Demo credentials:", it: "Credenziali demo:", de: "Demo-Zugangsdaten:", fr: "Identifiants de démo:" },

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
