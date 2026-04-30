#!/usr/bin/env bash
# 02_nikto_scan.sh — web vulnerability scanner against local Bedly instance
# Usage: bash kali-scripts/02_nikto_scan.sh
set -euo pipefail

TARGET="http://host.docker.internal:3001"
OUT="evidence/nikto_$(date +%Y%m%d_%H%M%S).txt"

echo "[+] Nikto scan against $TARGET"
nikto -h "$TARGET" -output "$OUT" -Format txt
echo "[+] Report saved to $OUT"
