#!/usr/bin/env bash
# Idempotent sync of Supabase auth config from version-controlled JSON.
# Merges supabase/auth-config.json (shared) with supabase/auth-config.<env>.json
# (per-env overrides) and PATCHes the corresponding Supabase project.
#
# Usage:
#   SUPABASE_ACCESS_TOKEN=sbp_xxx ./scripts/sync-supabase-auth.sh staging
#   SUPABASE_ACCESS_TOKEN=sbp_xxx ./scripts/sync-supabase-auth.sh production
#   SUPABASE_ACCESS_TOKEN=sbp_xxx ./scripts/sync-supabase-auth.sh production --dry-run
#
# Requires: jq, curl, SUPABASE_ACCESS_TOKEN (sbp_xxx from
#   https://supabase.com/dashboard/account/tokens).

set -euo pipefail

ENV="${1:-}"
FLAG="${2:-}"

if [[ ! "$ENV" =~ ^(staging|production)$ ]]; then
  echo "Usage: $0 <staging|production> [--dry-run]" >&2
  exit 1
fi

if [[ -z "${SUPABASE_ACCESS_TOKEN:-}" ]]; then
  echo "ERROR: SUPABASE_ACCESS_TOKEN env var required (sbp_xxx PAT)" >&2
  echo "       Get one at https://supabase.com/dashboard/account/tokens" >&2
  exit 1
fi

case "$ENV" in
  staging)    PROJECT_REF="agtahelcbqaqhwaqqius" ;;
  production) PROJECT_REF="ffprvxvsjvaswwmzeizx" ;;
esac

BASE="supabase/auth-config.json"
OVERRIDE="supabase/auth-config.${ENV}.json"
[[ -f "$BASE" ]]     || { echo "Missing $BASE" >&2; exit 1; }
[[ -f "$OVERRIDE" ]] || { echo "Missing $OVERRIDE" >&2; exit 1; }

MERGED=$(mktemp)
trap 'rm -f "$MERGED"' EXIT
jq -s '.[0] * .[1]' "$BASE" "$OVERRIDE" > "$MERGED"

# Inject the send-email hook secret from env (kept out of repo). Supabase
# stores secrets as a space-separated list in `hook_send_email_secrets` so
# the same field can hold multiple secrets during a rotation window. Only
# inject when the hook is enabled in the config; otherwise leave the field
# untouched (in case someone re-runs the script after disabling).
if [[ "$(jq -r '.hook_send_email_enabled // false' "$MERGED")" == "true" ]]; then
  if [[ -z "${SEND_EMAIL_HOOK_SECRET:-}" ]]; then
    echo "ERROR: hook_send_email_enabled=true requires SEND_EMAIL_HOOK_SECRET env var" >&2
    exit 1
  fi
  TMP=$(mktemp)
  jq --arg s "v1,$SEND_EMAIL_HOOK_SECRET" '.hook_send_email_secrets = $s' "$MERGED" > "$TMP"
  mv "$TMP" "$MERGED"
fi

echo "→ Target: $ENV (project_ref=$PROJECT_REF)"
echo "→ Keys:   $(jq 'keys | length' "$MERGED")"

if [[ "$FLAG" == "--dry-run" ]]; then
  echo "→ Dry-run: payload would be"
  jq -C 'with_entries(.value |= (if type == "string" and (. | length) > 80 then .[:80] + "…" else . end))' "$MERGED"
  exit 0
fi

RESP=$(mktemp)
trap 'rm -f "$MERGED" "$RESP"' EXIT
HTTP=$(curl -s -o "$RESP" -w "%{http_code}" \
  -X PATCH "https://api.supabase.com/v1/projects/${PROJECT_REF}/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  --data @"$MERGED")

if [[ "$HTTP" != "200" ]]; then
  echo "✗ PATCH failed: HTTP $HTTP" >&2
  cat "$RESP" >&2
  exit 1
fi

echo "✓ Synced auth config → $ENV"
