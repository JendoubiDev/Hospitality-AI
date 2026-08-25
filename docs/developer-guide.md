Developer guide — workflows, testing, and code conventions

Branching & PRs
- Branch naming conventions: feat/<desc>, fix/<desc>, perf/<desc>, security/<desc>
- Open pull requests against main; use draft PRs for work in progress
- Keep PRs small & reviewable; include a short testing checklist in PR description

Coding standards
- TypeScript strict mode where possible
- Use Zod for request validation and server-side schema parsing
- UI components must use DS primitives from src/components/ui/*
- No hardcoded colors/spacing — use ds-tokens.css and CSS vars

Linting & formatting
- ESLint + Prettier configured. Run pnpm lint and pnpm format
- Run type-check with pnpm build or pnpm -w tsc --noEmit

Tests
- Unit: vitest/jest as configured in package.json
- Integration/e2e: Playwright tests (booking flow). Use e2e/fixtures/seed.sql to seed DB for tests.
- Run tests locally before opening PR. CI runs the full suite on PRs.

Migrations
- Create migration file with next NNN in supabase/migrations
- Keep migrations additive where possible; destructive changes require a rollback plan and migration on prod

Commits & commit messages
- Use Conventional Commits style: feat:, fix:, docs:, chore:, test:, perf:, refactor:, revert:
- The repo keeps full history — do not rewrite shared history unless strictly necessary and coordinated with collaborators

Onboarding checklist for new devs
- Clone repo, install dependencies, copy .env.example → .env, get Supabase sandbox or local instance, run pnpm dev
- Run seed script or call /api/demo/create to create a demo property
- Run a single e2e booking test to verify end-to-end connectivity

Helpful files
- CLAUDE.md — long-running session notes and changelog
- docs/* — this folder
- src/lib/* — shared helpers and service adapters
