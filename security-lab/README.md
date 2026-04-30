# Bedly Security Lab

Isolated Docker environment for security testing of the Bedly application.
**Do not run against production.** All testing must target the local lab instance only.

## Quick Start

\
## Services

| Service | Port | Notes |
|---------|------|-------|
| app | 3001 | Next.js dev (127.0.0.1 only) |
| postgres | 5432 | Local Postgres |
| kali | — | Kali Linux (profile: security) |

## Kali Scripts

\
| Script | Tool | What it checks |
|--------|------|----------------|
| 01_nmap_scan.sh | nmap | Open ports, service fingerprinting |
| 02_nikto_scan.sh | nikto | Web CVE database, misconfigured headers |
| 03_header_check.sh | curl | Required security headers |
| 04_dependency_audit.sh | pnpm audit | Known CVEs in npm dependencies |

## Evidence

Scan outputs saved to evidence/ with timestamps. Directory is .gitignored except .gitkeep.

## Network

Lab uses bedly-lab-net (172.30.0.0/24). App bound to 127.0.0.1:3001 only.

## Scope

In scope: localhost:3001, localhost:5432  
Out of scope: bedly.io, staging.bedly.io, Supabase cloud, Stripe, Anthropic, Resend
