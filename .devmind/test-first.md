# test-first in this repo

## Runner

- Scripts and hooks (`.mts`): `node --test`, tests in `test/*.test.ts`, no dependencies (`npm test`).
- `templates/skills/a11y-check/assets/a11y.ts`: Playwright in `test/browser/`, which has its own `package.json`, so the repo stays free of dependencies (Haluk, 2026-12-28). Run `npm install`, `npx playwright install chromium` and `npm test` there.
