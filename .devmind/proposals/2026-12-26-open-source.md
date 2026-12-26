# Make the repo public and get Inkspect's open source support

Status: asked for by Haluk 2026-12-26, open: when to go public · opened 2026-12-26 · session 2026-12-21-skills-and-workflows

## What Inkspect asks (https://inkspect.ai/github-action and /for-open-source, read 2026-12-26)

- A public repo with an open source license, an Inkspect badge in the README, and a CI workflow that runs on `pull_request`.
- `.github/workflows/inkspect.yml` at that exact path, on the default branch, with `ci-workflow` set to the CI workflow's name.
- Their team approves the repo after the first request; a review starts once CI passes. No time or quota is given.
- Second way: apply for free credits in the Inkspect panel, also approved by hand.

## Prepared on `chore/open-source`

- `ci.yml` (tests on Node 22.18.0 and 26, and the memory check), `inkspect.yml` as in their guide, the badge.
- `npm test` failed on Node 22.18, the oldest version `package.json` allows: that version doesn't take a folder. It takes the glob it has now.

## Privacy scan (own patterns, whole history; no gitleaks)

- No keys, no `.env`. Haluk's mail address is the author of 32 commits. `.devmind/` quotes Haluk and names respec-app; one older entry names another project.

## Open

- Rework the README before or after going public (Haluk wanted it before).
- The Inkspect GitHub App can keep reviewing on credits next to the sponsored reviews; Haluk can turn that off in the panel.
