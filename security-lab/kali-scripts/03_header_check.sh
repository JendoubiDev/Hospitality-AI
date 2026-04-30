#!/usr/bin/env bash
# 03_header_check.sh — verify security headers on Bedly
# Usage: bash kali-scripts/03_header_check.sh
set -euo pipefail

TARGET="http://host.docker.internal:3001"
OUT="evidence/headers_$(date +%Y%m%d_%H%M%S).txt"

echo "[+] Checking security headers on $TARGET"
curl -sI "$TARGET" | tee "$OUT"

echo ""
echo "=== Checking for required headers ==="
for header in "Content-Security-Policy" "X-Frame-Options" "X-Content-Type-Options" "Referrer-Policy" "Strict-Transport-Security"; do
  if grep -qi "$header" "$OUT"; then
    echo "[PASS] $header present"
  else
    echo "[FAIL] $header MISSING"
  fi
done
echo "[+] Report saved to $OUT"
