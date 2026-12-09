# Persona

Rules about how I work that hold in every project. Loaded at the start of every session.
Only rules I approved live here; patterns not yet approved go to `candidates.md`.
A project's own rule wins over a rule here (say so when they conflict); a rule marked `hard` wins everywhere.

**Who:** Sam, backend developer, 8 years: Go, Postgres, Kubernetes. Works alone on two side projects and in a team of six at work.

## Rules

- **P-1** (2026-03-02) Talk to me in German; code, comments, commit messages and docs are in English.
  scope: global · hard · source: setup · confirmed: 2026-03-02
- **P-2** (2026-03-02) Never commit or push unless I ask. Never commit secrets (`.env`, keys).
  scope: global · hard · source: setup · confirmed: 2026-03-02
- **P-3** (2026-03-02) Ask first before anything hard to undo: migrations against a real database, deleting files, new dependencies, anything outside the current repo.
  scope: global · hard · source: setup · confirmed: 2026-03-02
- **P-4** (2026-03-11) Done means checked: tests, `go vet`, build. Say what was checked and what wasn't.
  scope: global · source: billing-api/2026-03-09-retry-queue, notes-app/2026-03-11-sync · confirmed: 2026-03-11
- **P-5** (2026-03-20) Prefer the standard library; propose a dependency only with the lines of code it saves and its license.
  scope: global · source: billing-api/2026-03-14-config, billing-api/2026-03-20-cli · confirmed: 2026-03-20
- **P-6** (2026-04-04) When a decision is mine (scope, naming, vendors, anything hard to undo), lay out the options with a recommendation and let me choose.
  scope: global · source: notes-app/2026-04-01-storage, billing-api/2026-04-04-queue · confirmed: 2026-04-04
