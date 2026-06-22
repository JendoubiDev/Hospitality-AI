# Google OAuth App Verification — submission kit (#310 Google Business Profile)

**Purpose:** Bedly needs a verified Google OAuth app with the restricted scope
`https://www.googleapis.com/auth/business.manage` so hosts can read and reply to
their Google Business Profile (GBP) reviews from the Bedly dashboard. Google's
verification of a restricted scope takes ~2–4 weeks and gates ALL production
OAuth — so this is the critical-path, kicked off before the code ships.

This kit contains everything the Google Cloud Console verification flow asks for.
Giuseppe creates the Cloud project + OAuth consent screen and pastes these in.

---

## 1. Google Cloud project setup (one-time)

1. Create a Cloud project (or reuse the existing Bedly one).
2. **APIs & Services → Library** → enable:
   - **Google My Business API** (a.k.a. Business Profile APIs — `mybusinessaccountmanagement`, `mybusinessbusinessinformation`) and
   - **My Business Account Management API** + **My Business Q&A / Reviews** — the review read/reply endpoints live under the legacy `mybusiness.googleapis.com/v4` `accounts.locations.reviews` surface; request access to the Business Profile APIs via the [GBP API access request form](https://support.google.com/business/contact/api_default) as well (separate from OAuth verification — both are required).
3. **APIs & Services → OAuth consent screen** → User type **External** → fill section 2.
4. **Credentials → Create OAuth client ID → Web application** → add the redirect URIs:
   - `https://bedly.io/api/integrations/gbp/callback`
   - `https://staging.bedly.io/api/integrations/gbp/callback`
   - `http://localhost:3000/api/integrations/gbp/callback` (dev)

> Note: GBP review read/reply requires BOTH (a) OAuth verification of the
> restricted scope AND (b) Business Profile API quota access (the support form).
> Start both now; (b) is often the slower of the two.

## 2. OAuth consent screen copy

| Field | Value |
|---|---|
| App name | **Bedly** |
| User support email | support@bedly.io |
| App logo | (upload the Bedly mark — must match the verified domain) |
| Application home page | https://bedly.io |
| Application privacy policy | https://bedly.io/privacy |
| Application terms of service | https://bedly.io/terms |
| Authorized domains | bedly.io |
| Developer contact email | giuseppe.galati84@gmail.com |

**Scopes to add:** `https://www.googleapis.com/auth/business.manage` (restricted).
Add ONLY this scope — do not request additional restricted/sensitive scopes;
a minimal request verifies faster.

## 3. Scope justification (paste into "How will the scopes be used?")

> Bedly is a booking-and-operations platform for small hospitality businesses
> (B&Bs, guesthouses, boutique hotels). Property owners connect their own Google
> Business Profile location to Bedly to manage their guest reviews in one place
> alongside the reviews Bedly already collects directly.
>
> We request `business.manage` solely to, on behalf of the authenticated owner
> and only for the GBP location(s) they explicitly select:
> 1. **Read** the location's reviews (`accounts.locations.reviews.list`) to
>    display them in the owner's Bedly dashboard, and
> 2. **Reply** to those reviews (`accounts.locations.reviews.updateReply`) when
>    the owner clicks "Publish reply" — including AI-assisted draft replies the
>    owner reviews and approves before posting.
>
> We do NOT edit business information, posts, media, or any other Business
> Profile data. We do not access locations the owner has not connected. Access
> is per-user, revocable at any time from Bedly's Settings → Integrations
> (disconnect) and from the user's Google Account permissions. Refresh tokens
> are encrypted at rest (Supabase Vault) and used only for the scheduled review
> sync and owner-initiated replies. No GBP data is sold or shared with third
> parties; it is shown only to the authenticated owner of that property.

**Minimal-use compliance note (for the reviewer):** the only `business.manage`
operations Bedly invokes are `reviews.list` and `reviews.updateReply`. This is
the narrowest GBP scope that exposes review reply; Google does not offer a
review-only sub-scope, which is why the broader `business.manage` is requested.

## 4. Demo video script (Google requires a screencast)

Record a 1–3 min screencast (real or staging app) showing the full OAuth +
usage flow, narrated. Beats to hit:

1. Start on `bedly.io` → log in as a host → **Settings → Integrations → Google
   Business Profile** card. Show the "Connect" button + the "What's this?" copy.
2. Click **Connect** → the Google OAuth consent screen appears → show the
   requested scope (`business.manage`) and that it names the Bedly app + privacy
   policy. Grant.
3. Back in Bedly: the **location picker** (the host's GBP locations) → select one
   → bind it to a Bedly property. Show the "Connected" status badge.
4. Go to **Recensioni (Reviews)** → show Google reviews appearing with the
   Google badge alongside Bedly reviews.
5. Open a Google review → **"Generate AI reply"** → edit → **"Publish to
   Google"** → show the "Replied" state.
6. Return to **Settings → Integrations** → click **Disconnect** → show access is
   revoked (the reviews stop syncing). This demonstrates revocability, which
   reviewers specifically check.

Narration must explicitly say: "Bedly only reads and replies to reviews for the
location the owner connected, and the owner can disconnect at any time."

## 5. Homepage / privacy-policy checklist (reviewers verify these)

- [ ] Homepage at `https://bedly.io` clearly describes the app + is owned by the
      same domain as the authorized domain.
- [ ] Privacy policy at `https://bedly.io/privacy` is publicly reachable (no
      login) and **explicitly mentions Google user data**: that Bedly accesses
      Google Business Profile reviews on the user's behalf, what it does with
      them, how they're stored (encrypted), and that they're not shared/sold.
      → **Action:** add a "Google Business Profile data" paragraph to the privacy
      policy before submitting (reviewers reject if Google data handling isn't
      named). This is a content edit to `src/app/(legal)/privacy/page.tsx` (+ the
      it/de/fr variants).
- [ ] The OAuth client's authorized domain (`bedly.io`) is verified in Google
      Search Console under the same account.

## 6. What ships in parallel (no Google dependency)

**Phase 0** (this issue's first PR) builds the schema + Reviews-page filter UI so
the surface is ready the moment verification clears — testable now with seeded
`source='google'` rows. See the Phase 0 spec.

---

## Status / hand-off

- [ ] Giuseppe: create/confirm Cloud project + enable the Business Profile APIs.
- [ ] Giuseppe: submit the OAuth consent screen with sections 2–3 above.
- [ ] Giuseppe: submit the Business Profile API access request form.
- [ ] Add the Google-data paragraph to the privacy policy (§5) before submitting.
- [ ] Record the demo video (§4) — easiest once Phase 1's connect UI exists, but
      a staging/mock walkthrough is acceptable for the initial submission.
