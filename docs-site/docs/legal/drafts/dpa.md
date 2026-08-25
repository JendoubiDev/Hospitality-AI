# Bedly — Data Processing Agreement (DPA)

> **DRAFT v1.0 — FOR LAWYER REVIEW. NOT LEGAL ADVICE.**

**Effective date:** [effective_date]
**Version:** 1.0-draft

This Data Processing Agreement (the "**DPA**") forms an integral part of
the Terms of Service between **[Bedly AG]** ("**Bedly**", the
"**Processor**") and the Host ("**Customer**", the "**Controller**") and
governs the processing of personal data by Bedly on behalf of the
Customer in connection with the Platform.

This DPA is entered into pursuant to Article 28 of Regulation (EU)
2016/679 (the "**GDPR**") and the Swiss Federal Act on Data Protection
("**nFADP**"), as applicable.

---

## 1. Definitions

Terms not defined in this DPA have the meanings given in the Terms of
Service or in the GDPR / nFADP. Specifically:

- **"Personal Data"** means any information relating to an identified or
  identifiable natural person processed by the Processor on behalf of the
  Controller.
- **"Data Subject"** means the individual to whom Personal Data relates
  (primarily: Guests booking through the Platform, and the Customer's
  team members).
- **"Sub-processor"** means any third party engaged by the Processor that
  processes Personal Data on behalf of the Controller.
- **"Processing"** means any operation performed on Personal Data
  (collection, storage, use, disclosure, deletion, etc.).
- **"Data Protection Law"** means the GDPR, the nFADP, and any other
  data protection law applicable to the Controller.

---

## 2. Scope and roles

2.1 **Roles.** In relation to Personal Data processed through the
Platform:

- The **Customer is the Controller**: they determine the purposes and
  means of processing Guest Personal Data collected through bookings.
- **Bedly is the Processor**: it processes Personal Data strictly on
  behalf of and under documented instructions from the Customer.

2.2 **Subject matter of processing.** Bedly processes Personal Data to
provide the Services described in the Terms, including: booking
management, Guest communication, payment coordination via the Payment
Processor, AI concierge and messaging suggestions, and analytics.

2.3 **Duration.** Processing continues for the term of the Terms and for
the retention period thereafter specified in section 10.

---

## 3. Nature and purpose of processing

3.1 **Purpose.** Bedly processes Personal Data to:

- Enable the Customer to accept and manage Bookings;
- Send transactional communications (booking confirmations, reminders,
  receipts) to Guests on the Customer's behalf;
- Facilitate AI-assisted features (concierge, reply suggestions,
  translations) where the Customer has enabled them;
- Support the Customer in handling Guest inquiries;
- Provide audit trails, security logging, and fraud prevention;
- Comply with legal obligations applicable to Bedly.

3.2 **Categories of Data Subjects.**

- Guests who make bookings through the Platform;
- The Customer's team members who access the Platform;
- Individuals identified in support tickets or communications.

3.3 **Types of Personal Data.**

- Identification: name, email, phone number;
- Booking data: dates, Property, extras, price, payment status;
- Payment data: tokenized payment method identifiers (full card data
  never transits Bedly — handled by the Payment Processor);
- Identity documents: passport / ID photos where uploaded by Guests for
  check-in;
- Communications: messages between Host and Guest, AI conversation logs;
- Technical data: IP address, device type, browser, access timestamps.

3.4 **No special categories.** Bedly does not intentionally process
special categories of Personal Data (health, ethnicity, political
opinions, etc.). Customers shall not submit such data through the
Platform.

---

## 4. Customer obligations

4.1 The Customer warrants and undertakes that:

- It has a valid legal basis (contract, legitimate interest, consent, or
  legal obligation) for all Personal Data it provides to Bedly;
- It has informed Data Subjects as required by articles 13-14 GDPR and
  provided them with a compliant privacy notice;
- It has obtained all consents required for the specific processing
  operations it instructs;
- It will handle Data Subject rights requests (access, rectification,
  erasure, portability, objection) directed to it in accordance with
  Data Protection Law;
- It complies with local tourist-registration, tax, and short-let
  reporting obligations that may require disclosure of Guest data to
  authorities.

---

## 5. Processor obligations

5.1 Bedly shall:

- Process Personal Data only on documented instructions from the
  Controller, including as set out in these Terms, unless required by
  law to act otherwise (in which case Bedly will inform the Controller
  unless prohibited);
- Ensure that persons authorized to process Personal Data are bound by
  confidentiality;
- Implement appropriate technical and organizational security measures
  (section 6);
- Assist the Controller with Data Subject rights requests, data
  protection impact assessments, and regulator consultations;
- Notify the Controller without undue delay and within 72 hours of
  becoming aware of a Personal Data breach, with sufficient information
  to allow the Controller to meet its own obligations under art. 33
  GDPR;
- Make available to the Controller all information necessary to
  demonstrate compliance with art. 28 GDPR;
- Permit and contribute to audits, including inspections conducted by
  the Controller or an authorized auditor, subject to reasonable notice
  and confidentiality;
- Upon termination, delete or return all Personal Data in accordance
  with section 10.

---

## 6. Security measures

6.1 Bedly implements the following technical and organizational measures,
proportionate to the risk (art. 32 GDPR):

- **Encryption in transit** — all traffic over TLS 1.2+;
- **Encryption at rest** — database and storage encryption via the
  infrastructure provider;
- **Access controls** — role-based access, least privilege, audit logs
  of administrative access;
- **Authentication** — MFA for administrative accounts, passwordless
  one-time code for Customer accounts;
- **Network security** — firewall, WAF, DDoS mitigation via the
  infrastructure provider;
- **Secure development** — code review, dependency scanning, static
  analysis, penetration testing annually or on major releases;
- **Backup and recovery** — daily automated backups, tested restoration
  procedures;
- **Incident response** — documented procedures, 72-hour breach
  notification;
- **Data minimization** — collection limited to what is necessary for
  the stated purposes;
- **Retention limits** — data deleted per section 10.

6.2 Bedly will maintain and, on request, provide documentation of its
security program.

---

## 7. Sub-processors

7.1 The Customer consents to Bedly's use of Sub-processors for the
Processing described. The current list of Sub-processors is published at
bedly.io/subprocessors and as at the effective date of this DPA includes:

| Sub-processor | Purpose | Location | Transfer safeguard |
|---|---|---|---|
| Supabase | PostgreSQL database, authentication | Frankfurt (EU) | N/A |
| Stripe Payments Europe Ltd. | Payment processing, Connect | Ireland (EU) | N/A |
| Vercel | Hosting, CDN, serverless functions | Mixed (EU functions + global CDN) | SCCs + DPA |
| Resend | Transactional email | United States | SCCs |
| Anthropic | AI concierge, reply suggestions | United States | SCCs + zero retention on Bedly's API calls |
| Twilio | SMS / WhatsApp OTP (where enabled) | United States | SCCs |
| Sentry (EU) | Error monitoring | European Union | N/A |
| PostHog (EU) | Product analytics | European Union | N/A |

7.2 **Changes to Sub-processors.** Bedly may add or replace
Sub-processors. Bedly will provide at least 30 days prior notice by
email or in-product banner. The Controller may object on reasonable
grounds within that period. If the parties cannot agree on a solution,
the Controller may terminate the Terms and this DPA at no penalty.

7.3 **Flow-down obligations.** Bedly shall impose data protection
obligations on Sub-processors that are substantially equivalent to those
in this DPA.

---

## 8. International transfers

8.1 Where Personal Data is transferred outside the European Economic
Area or Switzerland to a country not covered by an adequacy decision,
Bedly ensures appropriate safeguards, including the European Commission
Standard Contractual Clauses (2021/914) with the applicable module and,
where required, supplementary measures (e.g., encryption).

8.2 Bedly's agreements with Sub-processors located in the United States
(Resend, Anthropic, Twilio, Vercel functions where applicable) include
SCCs. Copies are available to the Controller on reasonable request.

8.3 Swiss-origin Personal Data transferred outside Switzerland is
handled in compliance with nFADP, using the Swiss addendum to the SCCs
where applicable.

---

## 9. Data Subject rights

9.1 Data Subjects have the right under applicable Data Protection Law to
access, rectify, erase, restrict, port, or object to processing of their
Personal Data, and where processing is based on consent, to withdraw
consent at any time.

9.2 Bedly shall promptly forward to the Controller any Data Subject
request received directly that relates to the Controller's data.

9.3 Bedly shall assist the Controller in responding to Data Subject
rights requests by providing, on reasonable notice:

- Export of Personal Data in a structured, commonly used, machine-readable
  format;
- Deletion of Personal Data from active systems (with retention limits
  per section 10);
- Correction of inaccurate data on instruction.

9.4 The Controller remains responsible for determining the validity of
Data Subject requests and responding to them within the time limits
required by law.

---

## 10. Retention, return, and deletion

10.1 **During the term.** Personal Data is retained for as long as the
Customer's account is active and processing is necessary for the
purposes described.

10.2 **Upon termination.** The Controller has 90 days from termination
of the Terms to export Personal Data from the Platform. After 90 days,
Bedly will permanently delete Personal Data from active systems.

10.3 **Legal retention.** Bedly may retain certain Personal Data for
longer where required by law (tax records, legal hold, security logs).
Such retention is limited to the minimum necessary and communicated to
the Controller on request.

10.4 **Backups.** Personal Data in encrypted backups may persist for up
to 30 days after deletion from active systems, after which it is
overwritten.

---

## 11. Audits

11.1 The Controller has the right to audit Bedly's compliance with this
DPA, subject to the following:

- Audits must be requested with at least 30 days prior written notice;
- Audits may not occur more than once per twelve-month period, except in
  case of a reasonable suspicion of breach;
- Audits are conducted during normal business hours and in a manner
  that does not unduly disrupt Bedly's operations;
- The Controller bears the cost of the audit unless the audit reveals
  material non-compliance;
- The Controller and its auditors are bound by confidentiality.

11.2 Bedly may satisfy audit requests by providing (i) a SOC 2 Type II
or equivalent third-party audit report when available, or (ii) a
self-attestation using an industry-recognized questionnaire (e.g.,
CAIQ).

---

## 12. Liability

12.1 Each party's liability under this DPA is subject to the limitation
of liability set out in the Terms.

12.2 The parties allocate liability for non-compliance with Data
Protection Law as between them in proportion to each party's
responsibility for the non-compliance.

---

## 13. Term, termination, and survival

13.1 This DPA takes effect on the effective date and continues for the
term of the Terms.

13.2 Obligations that by their nature survive termination (confidentiality,
liability for past breaches, obligations relating to Personal Data still
held) survive termination of this DPA.

---

## 14. Changes to this DPA

14.1 Bedly may update this DPA to reflect changes in Data Protection
Law, Sub-processor changes, or operational changes. Material changes
will be notified to the Controller with at least 30 days prior notice.

14.2 If an update materially reduces the Controller's rights or
Bedly's obligations, the Controller may terminate the Terms and this
DPA at no penalty within 30 days of notice.

---

## 15. Governing law

15.1 This DPA is governed by the same law and subject to the same
dispute resolution provisions as the Terms of Service (Swiss law,
arbitration in Zurich).

---

## 16. Contact

- **Data Protection contact:** privacy@bedly.io
- **Postal:** [Bedly AG], [Registered address], Switzerland
- **Supervisory authority:** the Controller may contact the supervisory
  authority in its country of habitual residence or the authority
  having jurisdiction over Bedly (Federal Data Protection and
  Information Commissioner, Switzerland).
