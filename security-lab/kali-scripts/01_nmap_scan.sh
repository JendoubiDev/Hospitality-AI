#!/bin/bash
# ─────────────────────────────────────────────────────────────────────────────
# Script: 01_nmap_scan.sh
# Purpose: Nmap local service discovery — ONLY targets containers on bedly-lab-net
# Safe: read-only TCP scan against local lab containers only
# What it does: discovers open ports and service versions on the app container
# Expected output: port 3000/tcp open http (Next.js dev server)
# Postgres (5432) should NOT be reachable from 172.30.0.30 — that confirms
# the container does not expose the DB beyond the app.
# Stop with: Ctrl+C or kill the process
# ─────────────────────────────────────────────────────────────────────────────

set -euo pipefail

TARGET_APP="172.30.0.20"    # bedly-lab-app container
TARGET_PG="172.30.0.10"     # bedly-lab-postgres container
EVIDENCE_DIR="/evidence"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

echo "[*] === Bedly Lab Nmap Scan ==="
echo "[*] Scope: bedly-lab-net (172.30.0.0/24) — LOCAL ONLY"
echo ""

echo "[*] Scanning $TARGET_APP (bedly-lab-app) — checking app ports"
nmap -sV -p 3000,8080,9229 --open "$TARGET_APP" \
  -oA "${EVIDENCE_DIR}/nmap_app_${TIMESTAMP}"

echo ""
echo "[*] Scanning $TARGET_PG (bedly-lab-postgres) — verifying DB not exposed to Kali"
echo "[!] Postgres should be filtered/closed from Kali's perspective (only reachable from app)"
nmap -sT -p 5432 "$TARGET_PG" \
  -oA "${EVIDENCE_DIR}/nmap_pg_${TIMESTAMP}" || true

echo ""
echo "[+] Done. Results saved to ${EVIDENCE_DIR}/"
echo "[+] Review .nmap files for human-readable output"
