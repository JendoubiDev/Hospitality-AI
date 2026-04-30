#!/usr/bin/env bash
# 04_dependency_audit.sh — run pnpm audit and save output
# Usage: bash kali-scripts/04_dependency_audit.sh
set -euo pipefail

OUT="evidence/pnpm_audit_$(date +%Y%m%d_%H%M%S).json"

echo "[+] Running pnpm audit (inside app container or locally)"
pnpm audit --json > "$OUT" 2>&1 || true

echo "[+] Report saved to $OUT"
echo ""
echo "=== High / Critical vulnerabilities ==="
if command -v jq &>/dev/null; then
  jq '.advisories | to_entries[] | select(.value.severity == "high" or .value.severity == "critical") | {id: .key, title: .value.title, severity: .value.severity}' "$OUT" 2>/dev/null || echo "No high/critical vulns found"
else
  echo "Install jq for parsed output"
fi
