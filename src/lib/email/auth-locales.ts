/**
 * Locale-aware copy for transactional auth emails (Magic Link, Confirm
 * Sign Up, Recovery, Email Change). Used by the Supabase send-email hook
 * at /api/auth/email-hook to render the right language per user.
 *
 * Locale is stored in auth.users.user_metadata.locale at signup time
 * (passed by /api/auth/send-otp from the current i18n context). Falls
 * back to "en" for unknown locales or when not set.
 */

export const SUPPORTED_AUTH_LOCALES = ["en", "it", "de", "fr"] as const;
export type AuthLocale = (typeof SUPPORTED_AUTH_LOCALES)[number];

export type AuthEmailType =
  | "magiclink"
  | "signup"
  | "recovery"
  | "email_change";

export interface AuthCopy {
  subject: string;
  heading: string;
  body: string;
  expiry: string;
  ignore: string;
  footer: string;
}

export const AUTH_COPY: Record<AuthEmailType, Record<AuthLocale, AuthCopy>> = {
  magiclink: {
    en: {
      subject: "Your Bedly code: {token}",
      heading: "Your sign-in code",
      body: "Enter this 6-digit code in Bedly to sign in:",
      expiry: "Code expires in 60 minutes.",
      ignore: "If you didn't request this code, ignore this email — your account is safe.",
      footer: "Bedly — Booking system for hospitality",
    },
    it: {
      subject: "Il tuo codice Bedly: {token}",
      heading: "Il tuo codice di accesso",
      body: "Inserisci questo codice a 6 cifre in Bedly per accedere:",
      expiry: "Il codice scade tra 60 minuti.",
      ignore: "Se non hai richiesto questo codice, ignora questa email — il tuo account è al sicuro.",
      footer: "Bedly — Booking system for hospitality",
    },
    de: {
      subject: "Ihr Bedly-Code: {token}",
      heading: "Ihr Anmelde-Code",
      body: "Geben Sie diesen 6-stelligen Code in Bedly ein, um sich anzumelden:",
      expiry: "Der Code läuft in 60 Minuten ab.",
      ignore: "Wenn Sie diesen Code nicht angefordert haben, ignorieren Sie diese E-Mail — Ihr Konto ist sicher.",
      footer: "Bedly — Booking system for hospitality",
    },
    fr: {
      subject: "Votre code Bedly : {token}",
      heading: "Votre code de connexion",
      body: "Entrez ce code à 6 chiffres dans Bedly pour vous connecter :",
      expiry: "Le code expire dans 60 minutes.",
      ignore: "Si vous n'avez pas demandé ce code, ignorez cet e-mail — votre compte est en sécurité.",
      footer: "Bedly — Booking system for hospitality",
    },
  },
  signup: {
    en: {
      subject: "Confirm your Bedly account: {token}",
      heading: "Confirm your account",
      body: "Enter this 6-digit code in Bedly to finish creating your account:",
      expiry: "Code expires in 60 minutes.",
      ignore: "If you didn't sign up, ignore this email.",
      footer: "Bedly — Booking system for hospitality",
    },
    it: {
      subject: "Il tuo codice di registrazione Bedly: {token}",
      heading: "Conferma il tuo account",
      body: "Inserisci questo codice a 6 cifre in Bedly per completare la registrazione:",
      expiry: "Il codice scade tra 60 minuti.",
      ignore: "Se non hai richiesto questa registrazione, ignora questa email.",
      footer: "Bedly — Booking system for hospitality",
    },
    de: {
      subject: "Bestätigen Sie Ihr Bedly-Konto: {token}",
      heading: "Bestätigen Sie Ihr Konto",
      body: "Geben Sie diesen 6-stelligen Code in Bedly ein, um die Registrierung abzuschließen:",
      expiry: "Der Code läuft in 60 Minuten ab.",
      ignore: "Wenn Sie sich nicht registriert haben, ignorieren Sie diese E-Mail.",
      footer: "Bedly — Booking system for hospitality",
    },
    fr: {
      subject: "Confirmez votre compte Bedly : {token}",
      heading: "Confirmez votre compte",
      body: "Entrez ce code à 6 chiffres dans Bedly pour finaliser la création de votre compte :",
      expiry: "Le code expire dans 60 minutes.",
      ignore: "Si vous ne vous êtes pas inscrit, ignorez cet e-mail.",
      footer: "Bedly — Booking system for hospitality",
    },
  },
  recovery: {
    en: {
      subject: "Reset your Bedly password: {token}",
      heading: "Reset your password",
      body: "Enter this code in Bedly to reset your password:",
      expiry: "Code expires in 60 minutes.",
      ignore: "If you didn't request a password reset, ignore this email — your password is unchanged.",
      footer: "Bedly — Booking system for hospitality",
    },
    it: {
      subject: "Reimposta la password Bedly: {token}",
      heading: "Reimposta la tua password",
      body: "Inserisci questo codice in Bedly per reimpostare la password:",
      expiry: "Il codice scade tra 60 minuti.",
      ignore: "Se non hai richiesto il reset password, ignora questa email — la tua password resta invariata.",
      footer: "Bedly — Booking system for hospitality",
    },
    de: {
      subject: "Bedly-Passwort zurücksetzen: {token}",
      heading: "Passwort zurücksetzen",
      body: "Geben Sie diesen Code in Bedly ein, um Ihr Passwort zurückzusetzen:",
      expiry: "Der Code läuft in 60 Minuten ab.",
      ignore: "Wenn Sie kein Zurücksetzen angefordert haben, ignorieren Sie diese E-Mail — Ihr Passwort bleibt unverändert.",
      footer: "Bedly — Booking system for hospitality",
    },
    fr: {
      subject: "Réinitialisez votre mot de passe Bedly : {token}",
      heading: "Réinitialisez votre mot de passe",
      body: "Entrez ce code dans Bedly pour réinitialiser votre mot de passe :",
      expiry: "Le code expire dans 60 minutes.",
      ignore: "Si vous n'avez pas demandé de réinitialisation, ignorez cet e-mail — votre mot de passe reste inchangé.",
      footer: "Bedly — Booking system for hospitality",
    },
  },
  email_change: {
    en: {
      subject: "Confirm your new email — Bedly",
      heading: "Confirm your new email",
      body: "Enter this code in Bedly to confirm the change of your email address:",
      expiry: "Code expires in 60 minutes.",
      ignore: "If you didn't request this change, contact support immediately.",
      footer: "Bedly — Booking system for hospitality",
    },
    it: {
      subject: "Conferma la tua nuova email — Bedly",
      heading: "Conferma la tua nuova email",
      body: "Inserisci questo codice in Bedly per confermare la modifica del tuo indirizzo email:",
      expiry: "Il codice scade tra 60 minuti.",
      ignore: "Se non hai richiesto questa modifica, contatta subito il supporto.",
      footer: "Bedly — Booking system for hospitality",
    },
    de: {
      subject: "Bestätigen Sie Ihre neue E-Mail — Bedly",
      heading: "Bestätigen Sie Ihre neue E-Mail",
      body: "Geben Sie diesen Code in Bedly ein, um die Änderung Ihrer E-Mail-Adresse zu bestätigen:",
      expiry: "Der Code läuft in 60 Minuten ab.",
      ignore: "Wenn Sie diese Änderung nicht angefordert haben, wenden Sie sich sofort an den Support.",
      footer: "Bedly — Booking system for hospitality",
    },
    fr: {
      subject: "Confirmez votre nouvelle e-mail — Bedly",
      heading: "Confirmez votre nouvelle e-mail",
      body: "Entrez ce code dans Bedly pour confirmer le changement de votre adresse e-mail :",
      expiry: "Le code expire dans 60 minutes.",
      ignore: "Si vous n'avez pas demandé ce changement, contactez immédiatement le support.",
      footer: "Bedly — Booking system for hospitality",
    },
  },
};

export function normalizeAuthLocale(raw: string | null | undefined): AuthLocale {
  if (!raw) return "en";
  const lc = raw.toLowerCase().split("-")[0];
  return (SUPPORTED_AUTH_LOCALES as readonly string[]).includes(lc)
    ? (lc as AuthLocale)
    : "en";
}

// Supabase email_action_type → our internal AuthEmailType
export function mapSupabaseActionType(action: string): AuthEmailType {
  switch (action) {
    case "signup":
      return "signup";
    case "recovery":
      return "recovery";
    case "email_change":
    case "email_change_current":
    case "email_change_new":
      return "email_change";
    case "magiclink":
    case "login":
    default:
      return "magiclink";
  }
}
