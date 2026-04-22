# Bedly — Privacy Policy

> **DRAFT v1.0 — FOR LAWYER REVIEW. NOT LEGAL ADVICE.**

**Effective date:** [effective_date]
**Last updated:** [effective_date]
**Version:** 1.0-draft

This Privacy Policy explains how **[Bedly AG]** ("**Bedly**", "**we**",
"**us**") processes personal data when you use the Bedly platform at
bedly.io and related services (the "**Platform**").

Bedly is the controller of personal data processed for its own purposes
(running the business, communicating with Hosts, securing the Platform).
For personal data that Hosts collect from Guests through the Platform,
the Host is the controller and Bedly acts as processor — see the DPA.

---

## 1. Who we are

- **Name:** [Bedly AG]
- **Registered office:** [Registered address]
- **Commercial register:** [Company number]
- **VAT number:** [VAT number]
- **Data protection contact:** privacy@bedly.io

If you are in the EU / EEA, you may also contact your local supervisory
authority. If you are in Switzerland, the competent authority is the
Federal Data Protection and Information Commissioner (FDPIC).

---

## 2. Scope of this policy

This policy covers:

- **Hosts** — persons or businesses who create an account on the Platform
  to list and manage Properties.
- **Guests** — persons who book stays through the Platform's booking
  widget.
- **Visitors** — persons who browse bedly.io without creating an account.

---

## 3. Data we collect

### 3.1 From Hosts

- **Account data:** name, email, password (only for pre-migration
  accounts; current auth is passwordless), language preference,
  timezone;
- **Business data:** business name, address, VAT number, property
  information (listings, photos, descriptions, amenities);
- **Payment data:** Subscription payment method tokenized by Stripe;
  Stripe connected account ID;
- **Communications:** support emails, inbox messages;
- **Platform usage:** pages visited, features used, for product
  improvement and security.

### 3.2 From Guests (through Hosts' bookings)

- **Identification:** name, email, phone number, language;
- **Booking details:** check-in/out dates, Property, number of guests,
  extras, total price;
- **Payment data:** payment method tokenized by Stripe; we do not see
  or store full card details;
- **Identity documents** (optional, at Host's request): passport or ID
  photo;
- **Messages:** chat history between Guest and Host through the
  Platform.

### 3.3 Automatic data (both)

- **Device and browser:** IP address, browser type, operating system,
  device type;
- **Cookies and similar technologies:** see section 8.

---

## 4. How we use data

### 4.1 Lawful bases

Each processing operation rests on one of the following bases under
art. 6 GDPR and the corresponding provisions of nFADP:

- **Contract (art. 6.1.b):** delivering the Platform services to Hosts
  and booking services to Guests.
- **Legal obligation (art. 6.1.c):** tax records, retention of booking
  data where required by local law.
- **Legitimate interest (art. 6.1.f):** securing the Platform, fraud
  prevention, product analytics, internal research, enforcing our
  Terms.
- **Consent (art. 6.1.a):** marketing communications, optional
  analytics cookies.

### 4.2 Purposes

We use personal data to:

- **Provide the Platform** — authenticate Hosts, show bookings, manage
  Property listings, facilitate Guest-Host communication, process
  payments via Stripe;
- **Send transactional communications** — OTP codes, booking
  confirmations, payment receipts, notifications, password-less
  sign-in codes;
- **Provide AI features** (where enabled) — AI concierge, reply
  suggestions, listing description generation;
- **Improve the product** — analyze aggregated usage patterns,
  troubleshoot bugs, A/B test features;
- **Secure the Platform** — detect fraud, abuse, unauthorized access;
  rate-limit suspicious traffic;
- **Comply with law** — respond to lawful requests from authorities,
  comply with tax and commercial law;
- **Marketing** (with consent) — occasional product news and tips.

---

## 5. Who we share data with

### 5.1 Sub-processors

We share data with the service providers listed in our
[Sub-processors page](https://bedly.io/subprocessors) and in the DPA.
Each Sub-processor is bound by contractual obligations that mirror this
policy. Current Sub-processors include:

- **Supabase** (EU) — primary database, authentication
- **Stripe** (Ireland, EU) — payments, Connect
- **Vercel** — hosting (serverless functions in EU regions)
- **Resend** (US, SCCs) — transactional email
- **Anthropic** (US, SCCs, zero-retention) — AI features
- **Twilio** (US, SCCs) — SMS / WhatsApp OTP, if enabled
- **Sentry** (EU) — error monitoring
- **PostHog** (EU) — product analytics

### 5.2 Hosts and Guests

- Data submitted by a Guest through a booking is shared with the Host
  of that Property, as the Host is the counterparty to the booking
  contract.
- Hosts do not receive data about other Hosts' Guests.

### 5.3 Law enforcement and authorities

We disclose data to authorities where compelled by valid legal process
(court order, search warrant, lawful regulatory request) or to protect
rights, property, or safety. We will notify affected users unless
prohibited by law.

### 5.4 Business transfers

If Bedly undergoes a merger, acquisition, or sale of assets, personal
data may be transferred as part of the transaction. Users will be
notified in advance and given the opportunity to terminate if they
object.

### 5.5 No sale of data

We do not sell personal data to third parties for marketing.

---

## 6. International transfers

Where data is transferred outside the EEA or Switzerland, we rely on:

- **Adequacy decisions** where available (e.g., the EU-US Data Privacy
  Framework for transfers to certified US providers);
- **Standard Contractual Clauses** (2021/914) with the applicable
  module for non-adequate third countries;
- **Supplementary measures** such as encryption in transit and at rest.

Transfers to Anthropic, Resend, and Twilio in the US rely on SCCs plus
contractual safeguards (zero retention for AI API calls, TLS 1.2+).

---

## 7. Retention

| Category | Retention period |
|---|---|
| Active Host account data | For the duration of the Subscription + 90-day export window after termination |
| Guest booking records | For the duration of the booking + retention required by tax law in the Host's jurisdiction (typically 7-10 years) |
| Payment records | As required by Stripe and local accounting law |
| Communications (messages, emails) | 2 years after last activity |
| Support tickets | 2 years after closure |
| Security logs | 12 months |
| Identity documents | Deleted within 30 days of Guest check-out unless legal obligation requires longer |
| Demo accounts | 7 days |
| Backups | 30 days after deletion from active systems |

We delete or anonymize data when no longer needed for the original
purpose.

---

## 8. Cookies

We use cookies and similar technologies for:

- **Strictly necessary** (authentication, session, security) — always on,
  no consent required (ePrivacy art. 5.3 exemption);
- **Analytics** (PostHog, privacy-first by design) — with your consent;
- **Marketing** (future, not currently used) — with your consent.

Manage your preferences in the cookie banner or at bedly.io/cookies.

---

## 9. Your rights

Under GDPR, nFADP, and equivalent laws, you have the right to:

- **Access** the personal data we hold about you;
- **Rectify** inaccurate or incomplete data;
- **Erase** data ("right to be forgotten");
- **Restrict** processing in certain circumstances;
- **Port** your data in a structured, machine-readable format;
- **Object** to processing based on legitimate interest or direct
  marketing;
- **Withdraw consent** where processing is based on consent, at any
  time, without affecting prior lawful processing;
- **Complain** to your supervisory authority (e.g., your national
  DPA in the EU, or the FDPIC in Switzerland).

To exercise your rights, contact privacy@bedly.io. We respond within
30 days, extended by up to 60 additional days for complex requests as
permitted by law.

---

## 10. Security

We use technical and organizational measures to protect personal data
from loss, misuse, and unauthorized access. Measures are described in
the DPA section 6, and include encryption in transit and at rest,
role-based access controls, 72-hour breach notification, and annual
security reviews.

No system is perfectly secure. If you become aware of a vulnerability,
please report it to security@bedly.io.

---

## 11. Children

The Platform is not directed to individuals under 16. We do not
knowingly collect personal data from children. If you believe we have
collected data from a child, contact privacy@bedly.io and we will
delete it.

---

## 12. Changes to this policy

We may update this policy. Material changes will be notified by email
to Hosts and, where appropriate, by a banner on the Platform. The
"Last updated" date at the top reflects the most recent change.

---

## 13. Contact

- **Email:** privacy@bedly.io
- **Postal:** [Bedly AG], [Registered address], Switzerland
- **Data Protection Officer:** acting DPO is the Bedly Privacy contact
  at privacy@bedly.io. A formal DPO may be designated as the business
  grows.
