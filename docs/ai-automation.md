# Bedly AI Automation — How It Works

## Overview

Bedly integrates AI across the entire guest lifecycle — from property setup to post-stay reviews. All AI features use **Claude Sonnet 4** by Anthropic, the same model powering some of the most advanced AI applications in the world.

Every AI interaction is **context-aware**: the model knows your property details, room information, guest history, and booking context. This means responses are always specific to your property, never generic.

---

## 1. AI-Powered Onboarding (Setup in 15 minutes)

**Where:** Setup wizard after signup
**What it does:**

A conversational AI agent guides you through the entire property setup:

- You describe your property in natural language ("I have a B&B in Tuscany with 3 rooms")
- The AI asks clarifying questions, suggests amenities, and generates professional descriptions
- It automatically creates your property, rooms, and extras in the database
- Supports English, Italian, German, and French

**Behind the scenes:**
The onboarding agent uses a tool-loop pattern with 5 tools: `createProperty`, `createRoom`, `createExtra`, `generateDescription`, and `setupComplete`. It makes decisions about when to use each tool based on the conversation flow, creating database records as you chat.

**Example flow:**
```
You: "Ho un B&B in Toscana con 3 camere, si chiama Casa Galati"
AI:  Creates property → asks about first room
You: "La prima è una suite con balcone, 90€/notte"
AI:  Creates room with auto-generated description and suggested amenities
     → asks about next room...
```

---

## 2. AI Concierge (24/7 Guest Assistant)

**Where:** Guest guide page (`/guide/[bookingId]`) — floating chat widget
**What it does:**

A virtual concierge available to guests throughout their stay:

- Answers questions about the property (Wi-Fi password, check-out time, house rules)
- Recommends local restaurants, attractions, and activities
- Responds in the guest's native language automatically
- Knows the guest's booking details (room, dates, extras)

**3-tier knowledge system:**
1. **Property data** — pulled live from your Supabase database (rooms, amenities, rules, check-in/out times)
2. **Custom FAQ** — your own Q&A pairs configured in Settings → Property → AI Concierge FAQ
3. **General knowledge** — Claude's built-in knowledge for local area recommendations and general hospitality questions

**Rate limiting:** 20 requests/hour per guest IP to prevent abuse.

---

## 3. Smart Replies (Inbox AI Suggestions)

**Where:** Manager Dashboard → Inbox
**What it does:**

When a guest sends you a message, the AI generates a suggested reply:

- Reads the full conversation history (last 10 messages) for context
- Includes your property-specific information (parking info, breakfast hours, etc.)
- Adapts language and tone to match the guest's language
- You can approve as-is, edit before sending, or ignore

**How to use:**
1. Open a conversation in the Inbox
2. Click the AI suggestion button (sparkle icon)
3. Review the suggested reply
4. Edit if needed, then send

---

## 4. Auto-Translation (Incoming & Outgoing)

**Where:** Manager Dashboard → Inbox
**What it does:**

Breaks the language barrier with automatic translation:

- **Incoming messages:** Click "Translate" under any guest message to see it in your language. The original is preserved, translation shown in a blue box below.
- **Outgoing messages:** Toggle "Auto-translate" to have your replies automatically translated to the guest's detected language before sending.
- Language detection is automatic — works with any language Claude supports.

**Example:**
```
Guest (German):  "Können wir früher einchecken? Wir kommen um 13 Uhr an."
[Translate →]    "Can we check in earlier? We arrive at 1 PM."
Your reply:      "Sure, early check-in is available for €15."
[Auto-translate] "Natürlich, ein früher Check-in ist für 15€ möglich."
```

---

## 5. AI Content Generation

**Where:** Setup wizard, room editor, property settings
**What it does:**

Generates professional content for your listing:

| Type | Input | Output |
|------|-------|--------|
| Property description | Name, location, keywords | 2-3 sentence professional description |
| Room description | Name, type, size, amenities | 1-2 sentence room description |
| Amenity suggestions | Room type and size | List of 6-8 relevant amenities |
| Price suggestion | Room type, location, amenities | Competitive nightly rate in EUR |
| Extras suggestions | Property type | JSON array of add-ons with pricing |

All generated content is editable — the AI creates a starting point, you refine it.

---

## 6. AI Review Response (Google Business)

**Where:** Manager Dashboard → Reviews, and Settings → Property → Google Business
**What it does:**

Generates professional responses to guest reviews for Google Business:

- Paste a review, select the star rating (1-5) and tone
- 3 tone options: **Professional**, **Friendly**, **Apologetic**
- Responds in the same language as the review
- Keeps responses under 150 words (Google best practice)
- Mentions specific details from the review to show personalization

**Rating-specific behavior:**
- **5 stars:** Enthusiastic gratitude, invites return visit
- **4 stars:** Thanks with acknowledgment of room for improvement
- **3 stars:** Balanced response, addresses concerns
- **1-2 stars:** Empathetic, apologetic, offers to make it right

**How to use:**
1. Go to Reviews page or Settings → Google Business
2. Paste the guest review text
3. Select star rating and preferred tone
4. Click "Generate Response"
5. Copy to clipboard → paste into Google Business

---

## 7. Document Verification (ID Check)

**Where:** Booking detail page (ID document section)
**What it does:**

Uses Claude's vision capabilities to verify guest identity documents:

- Accepts front and back photos of ID/passport
- Extracts: full name, document number, nationality, DOB, expiry date
- Validates: name matches booking, document not expired, image quality
- Returns confidence level (high/medium/low)
- Flags documents requiring manual review

This feature helps comply with local regulations (e.g., Italy's Alloggiati Web) that require guest identification.

---

## Technical Architecture

```
┌─────────────────────────────────────────────────┐
│                  Guest-Facing                    │
│                                                  │
│  ┌──────────────┐     ┌──────────────────────┐  │
│  │ AI Concierge │     │ Auto-Translation     │  │
│  │ /api/concierge│     │ (guest guide page)   │  │
│  └──────┬───────┘     └──────────────────────┘  │
│         │                                        │
├─────────┼────────────────────────────────────────┤
│         │           Manager-Facing               │
│         │                                        │
│  ┌──────┴───────┐  ┌────────────┐  ┌──────────┐│
│  │ Smart Replies │  │ Review     │  │ Content  ││
│  │ /api/ai-reply │  │ Response   │  │ Generate ││
│  │              │  │ /api/review│  │ /api/ai- ││
│  └──────┬───────┘  │ -response  │  │ generate ││
│         │          └─────┬──────┘  └────┬─────┘│
│  ┌──────┴───────┐        │              │      │
│  │ Translation  │        │              │      │
│  │ /api/translate│        │              │      │
│  └──────┬───────┘        │              │      │
│         │                │              │      │
├─────────┴────────────────┴──────────────┴──────┤
│                                                 │
│              Anthropic Claude API               │
│              (claude-sonnet-4)                   │
│                                                 │
│  ┌──────────────────────────────────────────┐  │
│  │ Context: Property data + Guest booking   │  │
│  │ + Conversation history + Custom FAQ      │  │
│  └──────────────────────────────────────────┘  │
│                                                 │
└─────────────────────────────────────────────────┘
```

### Model & SDK

- **Model:** Claude Sonnet 4 (`claude-sonnet-4-20250514`) — fast, accurate, multilingual
- **SDK:** Vercel AI SDK (`ai` + `@ai-sdk/anthropic`)
- **Authentication:** All manager AI features require Supabase auth. Guest-facing features use rate limiting.
- **Timeouts:** 15-30 seconds per request depending on feature complexity

### Data Flow

Every AI request includes relevant context pulled from Supabase:

1. **Property context** — name, address, check-in/out times, house rules, amenities
2. **Booking context** — guest name, dates, room, extras (for concierge/translation)
3. **Conversation history** — last 10 messages (for smart replies and concierge)
4. **Custom FAQ** — manager-defined Q&A pairs (for concierge)

No guest data is stored by Anthropic. All API calls use ephemeral processing — data is not used for model training.

---

## AI Feature Matrix by Plan

| Feature | Free | Pro | Business |
|---------|------|-----|----------|
| AI Concierge | 10 msg/day | Unlimited | Unlimited |
| Smart Replies | 5/day | Unlimited | Unlimited |
| Auto-Translation | - | Unlimited | Unlimited |
| Content Generation | Setup only | Unlimited | Unlimited |
| Review Response | - | 10/month | Unlimited |
| Document Verification | - | - | Unlimited |
| Onboarding Agent | 1 property | 1 property | Multi-property |

---

## Privacy & Compliance

- **No training on your data:** Anthropic does not use API calls to train models
- **Ephemeral processing:** Messages are processed and discarded, not stored by Anthropic
- **GDPR compliant:** Guest data stays in your Supabase database (EU region: Frankfurt)
- **nFADP compliant:** Swiss data protection requirements met
- **Transparent AI:** Guests know they're chatting with an AI concierge (clearly labeled)
- **Human oversight:** All AI suggestions in the manager dashboard require human approval before sending
