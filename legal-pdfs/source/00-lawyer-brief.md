# Brief per la revisione legale — Bedly
Versione documenti: 7 maggio 2026

## Cosa è Bedly

Bedly è una piattaforma SaaS B2B per la gestione delle prenotazioni di piccole strutture ricettive (B&B, boutique hotel, agriturismi, case vacanze) — 1-10 camere. Sede in Svizzera. Mercati primari: Europa, Svizzera, Stati uniti.

L'host (cliente Bedly) gestisce: dati struttura, calendario, prezzi, ospiti, comunicazioni, contratti di soggiorno. L'ospite del soggiorno (guest) prenota tramite un widget pubblico, paga via Stripe Connect (pagamenti diretti al conto dell'host), e firma digitalmente un contratto di locazione turistica.

Tecnologie chiave:
- Hosting: Vercel (UE/USA), Supabase Frankfurt (UE)
- Pagamenti: Stripe Connect (host = merchant of record)
- Email: Resend (USA)
- AI: Anthropic Claude (USA, no training su dati cliente)
- AI document scanning per verifica ID ospiti
- Twilio per verifica telefono

## Documenti inclusi in questo pacchetto

| # | Documento | Stato | Priorità revisione |
|---|---|---|---|
| 01 | Privacy Policy | Esistente, online | Alta — verifica GDPR + nFADP + AI Act + biometria |
| 02 | Terms of Service | Esistente, online | Alta — Codice del Consumo IT, Direct Charges Stripe, AUP |
| 03 | Cookie Policy | Esistente, online | Media — verifica conformità Garante Privacy IT |
| 04 | Rental Agreement Template (4 lingue) | Esistente, in produzione | Alta — versione italiana per locazione turistica B&B |

## Cosa chiediamo all'avvocato

Per ciascun documento:

1. Conformità GDPR (UE) + nFADP (Svizzera)
2. Conformità Codice del Consumo italiano (specialmente per Terms e Rental Agreement)
3. Conformità Codice civile italiano sulla locazione turistica (per il template italiano)
4. Sufficienza disclosures specifici Bedly:
   - Stripe Connect Direct Charges (host = merchant of record, Bedly = facilitatore tecnologico)
   - AI processing (Anthropic Claude per concierge, replies, traduzioni)
   - AI document scanning di documenti d'identità (dati biometrici)
   - Trasferimento dati extra-UE (USA via SCC / EU-US Data Privacy Framework)
5. Lacune da colmare prima del lancio pubblico

## Documenti che NON sono ancora redatti — chiediamo se sono necessari

- Data Processing Agreement (DPA) tra Bedly e gli host (l'host è data controller dei dati ospiti, Bedly è processor — GDPR Art. 28)
- Acceptable Use Policy separata (al momento incorporata in ToS sez. 8)
- Service Level Agreement (SLA) per piano Business
- Disclosure sub-processori pubblica (Supabase, Vercel, Stripe, Resend, Anthropic, Twilio)
- Disclosure specifico per Alloggiati Web (comunicazione dati ospiti alla Polizia entro 24h)
- Disclosure specifico per ROSS 1000 (statistiche ISTAT)
- Tassa di soggiorno: ruolo di Bedly nella raccolta vs versamento al Comune
- Privacy notice separata per i guest (al momento si applica la stessa privacy policy)

Se ne servono altri non elencati, vi chiediamo di indicarli.

## Specifiche del business

- Mercato pilota: Italia, primo cliente in Calabria (B&B + agriturismo, multi-property)
- Lancio pubblico previsto: 1 giugno 2026
- Pricing: Free / Pro €49/mese / Business €149/mese (in EUR; CHF per Svizzera)
- Modello pagamenti: Stripe Connect Direct Charges — l'ospite paga sul conto Stripe dell'host. Bedly non custodisce mai i fondi. Bedly trattiene 0 bps di commissione (config attuale `STRIPE_APPLICATION_FEE_BPS=0`).
- Fatturazione: B2B per il piano dell'host. B2C non applicabile (Bedly non vende al guest).
- Località dei dati: Supabase Frankfurt (UE) per database principale. Storage e processori in UE/USA.



## Contatti

- Tecnico / prodotto: Giuseppe Galati — giuseppe@bedly.io
- Generico: hello@bedly.io

Grazie del supporto.
