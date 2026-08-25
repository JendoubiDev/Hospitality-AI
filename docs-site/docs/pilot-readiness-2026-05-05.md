# Pilot Readiness Report - 2026-05-05

## Scope

Prepared the current Bedly project for a two-property pilot by adding AI usage monitoring, AI provider fallback, property-scope fixes, notification delivery logging, and a focused security review.

This report documents the focused PR stack rather than a single bundled change.

## Modified Files

- `supabase/migrations/052_ai_usage_logs.sql`
- `supabase/migrations/053_notification_delivery_logs.sql`
- `src/lib/ai/usage-logger.ts`
- `src/lib/ai/provider-manager.ts`
- `src/lib/ai/verify-document.ts`
- `src/lib/ai/__tests__/provider-manager.test.ts`
- `src/lib/translation.ts`
- `src/lib/agents/onboarding-agent.ts`
- `src/lib/notifications/delivery-logger.ts`
- `src/app/api/ai-usage/route.ts`
- `src/app/api/ai-generate/route.ts`
- `src/app/api/ai-reply/route.ts`
- `src/app/api/assistant/route.ts`
- `src/app/api/concierge/route.ts`
- `src/app/api/listing-generator/route.ts`
- `src/app/api/review-response/route.ts`
- `src/app/api/translate/route.ts`
- `src/app/api/conversations/route.ts`
- `src/app/api/conversations/__tests__/route.test.ts`
- `src/app/api/messages/route.ts`
- `src/app/api/reviews/route.ts`

## AI Token Consumption Logging

Added `AIUsageLogger`, backed by `ai_usage_logs`.

Captured fields:

- provider and model
- feature name
- user and property context when available
- estimated/input/output/total tokens
- optional cost estimate via `AI_PRICING_JSON`
- status: `success`, `failed`, `fallback_used`
- sanitized error message
- latency and request timestamp

Coverage now includes:

- setup AI generation
- manager AI replies
- assistant stream completion logging
- concierge
- listing generator
- review response generator
- translation and language detection
- document verification
- onboarding agent completion logging

Report endpoint:

- `GET /api/ai-usage?days=7&limit=100`
- Requires authenticated manager context.
- Scoped to the active property.
- Returns raw usage plus daily and weekly aggregates.

## AI Fallback System

Added `AIProviderManager`.

Behavior:

- Default provider priority: `claude,fallback`
- Default Claude model: `claude-sonnet-4-20250514`
- Default fallback model: `openai/gpt-5.4-mini` through AI Gateway model syntax
- Configurable with:
  - `AI_PROVIDER_PRIORITY`
  - `AI_CLAUDE_MODEL`
  - `AI_FALLBACK_MODEL`
  - `AI_RETRY_ATTEMPTS`
  - `AI_TIMEOUT_MS`
  - `AI_PRICING_JSON`
- Retries retryable provider errors.
- Falls back on rate limit, timeout, quota, overloaded, and 5xx-style failures.
- Logs failed provider attempts and successful fallback attempts.
- Returns safe user-facing errors from routes without raw provider details.

Note: non-streaming AI calls have automatic fallback. Streaming `ToolLoopAgent` routes now use the configured primary provider and log completion usage; full mid-stream automatic fallback is a separate hardening task because streamed responses cannot be safely replayed after partial output without changing UX semantics.

## Multi-Property Test Result

Result: improved and focused-test verified.

Fixes applied:

- `listing-generator` now loads the active property via `getProperty()` instead of unscoped `.limit(1).single()`.
- `POST /api/conversations` now verifies the target guest has a booking under the active property before allowing a manager reply.
- AI usage and translation calls carry property context where available.
- AI usage report is property-scoped.

Verified scenarios:

- Active property is used for listing generation.
- Manager cannot send a conversation reply to a guest outside the active property.
- Message translation/detection calls are logged with property context.

Remaining manual scenario:

- Browser-test the property switcher with the pilot owner account:
  1. Switch to Property 1.
  2. Generate listing and AI reply.
  3. Confirm `ai_usage_logs.property_id` is Property 1.
  4. Switch to Property 2.
  5. Repeat and confirm logs/data are Property 2 only.

## Mobile Notification Test Result

Result: partial support verified by inspection; device push delivery is not implemented in this codebase yet.

Current notification behavior:

- In-app manager notification list exists at `/api/notifications`.
- User preferences support `push` and `email`, but no device push-token registration or push provider send path was found.
- Email notifications exist for review submission through Resend.
- Twilio is used for phone verification OTP, not general mobile notifications.

Fixes applied:

- Added `notification_delivery_logs`.
- Added `logNotificationDelivery`.
- Instrumented review manager email delivery as `sent`, `skipped`, or `failed`, with property/user/channel/provider context.

Manual mobile checks still needed:

- Decide whether "mobile notification" means in-app responsive bell, email on mobile, SMS, WhatsApp, or native/web push.
- If native/web push is required, add push subscription storage, device registration, send provider, retries, and user opt-in UX.

## Security Audit Report

### High - Cross-property manager replies

File: `src/app/api/conversations/route.ts`

Problem: manager reply authorization only checked whether the guest had any booking. It did not ensure the booking belonged to the active property.

Why it matters: a manager could send a message linked to their active property using a guest id from another property.

Fix: query now joins `rooms` and requires `rooms.property_id` to match the active property. Added regression test.

### Medium - Listing generator property mismatch

File: `src/app/api/listing-generator/route.ts`

Problem: route used the first property visible to the session instead of the active property.

Why it matters: pilot owner with two properties could generate listing content from the wrong property.

Fix: route now resolves `getProperty()` first and selects by that property id.

### Medium - Public onboarding agent can create records

File: `src/app/api/onboarding/route.ts`, `src/lib/agents/onboarding-agent.ts`

Problem: public rate-limited onboarding agent has tools that can create properties and auth users through the admin client.

Why it matters: even with rate limiting and coming-soon routing, this is a high-impact capability exposed to unauthenticated users.

Recommended fix: gate the endpoint behind an invite token, CAPTCHA, or admin-issued setup session before allowing tool calls that create users/properties.

Status: not changed in this pass because it affects onboarding/product flow.

### Medium - CSP still allows inline scripts

File: `middleware.ts`

Problem: CSP uses `script-src 'self' 'unsafe-inline' ...`.

Why it matters: inline script allowance weakens XSS defense.

Recommended fix: implement nonce propagation through Next layouts/scripts as a dedicated task, then remove `unsafe-inline`.

Status: existing comments say this needs a dedicated Next.js nonce pass. No `unsafe-eval` was found in CSP.

### Medium - Blog/marketing HTML injection needs content provenance check

Files: marketing components and `src/app/blog/[slug]/*`

Problem: multiple `dangerouslySetInnerHTML` usages exist.

Why it matters: safe only if content is static or sanitized before rendering.

Recommended fix: confirm blog HTML source is trusted/static or sanitize with a strict allowlist before rendering CMS/user-provided content.

Status: not changed because most occurrences appear to be static structured data or marketing copy, but content provenance needs manual review.

### Low - Dependency audit not completed in this run

Command attempted: `npm audit --audit-level=high`

Result: blocked by the environment usage gate before execution.

Recommended fix: run dependency audit in CI/local terminal and resolve high/critical findings before pilot.

## Verification Commands Run

- `npm.cmd exec tsc -- --noEmit`
- `npm.cmd test -- src/lib/ai/__tests__/provider-manager.test.ts src/app/api/ai-generate/__tests__/route.test.ts src/app/api/conversations/__tests__/route.test.ts src/app/api/messages/__tests__/route.test.ts`
- `npm.cmd exec eslint -- src/lib/ai src/lib/translation.ts src/lib/agents/onboarding-agent.ts src/lib/notifications/delivery-logger.ts src/app/api/ai-usage/route.ts src/app/api/ai-generate/route.ts src/app/api/ai-reply/route.ts src/app/api/assistant/route.ts src/app/api/concierge/route.ts src/app/api/listing-generator/route.ts src/app/api/review-response/route.ts src/app/api/translate/route.ts src/app/api/conversations/route.ts src/app/api/messages/route.ts src/app/api/reviews/route.ts`

Focused results:

- TypeScript passed.
- Focused tests passed: 4 files, 17 tests.
- Touched-file lint passed.

Repo-wide lint note:

- `npm run lint` currently scans `.claude/worktrees` and many unrelated existing files, producing pre-existing errors outside this change set.

## Local Test Steps

1. Apply migrations `052_ai_usage_logs.sql` and `053_notification_delivery_logs.sql`.
2. Set optional environment:
   - `AI_PROVIDER_PRIORITY=claude,fallback`
   - `AI_FALLBACK_MODEL=openai/gpt-5.4-mini`
   - `AI_RETRY_ATTEMPTS=1`
   - `AI_TIMEOUT_MS=15000`
   - `AI_PRICING_JSON={"claude-sonnet-4-20250514":{"inputPer1K":0.003,"outputPer1K":0.015}}`
3. Start the app.
4. Trigger AI generation, AI reply, concierge, translation, and listing generation.
5. Check `/api/ai-usage?days=1`.
6. For two-property pilot testing, switch active property and confirm generated AI logs and listing content match only that property.

## Remaining Risks

- Full device/mobile push delivery is not implemented.
- Public onboarding agent should be gated before broad exposure.
- Full dependency audit still needs to run.
- Full end-to-end browser testing with the actual two-property pilot account is still needed.
- Streaming agent automatic fallback remains a future task; non-streaming AI calls already have fallback.
