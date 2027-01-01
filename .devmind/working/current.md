# Working memory

Updated: 2027-01-01

Budget: 6000 characters; `graph.mts check` fails past it. Finished work and history go to the session file.

## Goal

devmind is a developer's mind, not only a memory: the developer's habits become binding rules, the work they repeat becomes skills, and skills chain into workflows. Setup is work at first; over time the rules take the shape the developer wants and the system becomes a routine they are used to. Later: a website where the community lists skills and workflows, each with a simple install, so nobody starts from zero. Design: `proposals/2026-12-21-skills-and-workflows.md`.

## Decided

Long-term ones are in `semantic/decisions.md`; read them before changing skills, adapters or templates.

- **AD-2** (2026-12-21) A rule that names a skill (`uses: <skill>`) triggers it strictly: a UserPromptSubmit hook calls it, and a gate hook (PreToolUse or Stop running the skill's script) holds the work until the check passes. Claude Code and Codex both.
  affects: adapters/ · depends: AD-1 · source: 2026-12-21-skills-and-workflows
- **AD-14** (2026-12-27) The website lives in a repo of its own, not in this one: this repo has no dependencies and is cloned for every install.
  affects: — · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-15** (2026-12-28) Browser tests live in `test/browser/` with their own `package.json` and CI job, so the repo itself keeps no dependencies.
  affects: test/browser/, .github/workflows/ci.yml · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-16** (2026-12-29) A project has a stage (`Stage:` in `.devmind/feature.md`: skeleton, design, polish). Before polish, P3s and findings that normal use doesn't reach go to `## Later`; security, lost data and linter or axe findings never wait. Messages to the developer hold at most three decisions.
  affects: templates/skills/feature/, templates/project/README.md · depends: AD-2 · source: 2026-12-21-skills-and-workflows
- **AD-17** (2026-12-29) The a11y helper keeps axe and hands the look of focus to Siteimprove Alfa (rule R65); whether Tab reaches everything becomes a by-hand check. Our own keyboard walk and pixel measurement go. Replaces that part of AD-11 when its PR is merged.
  affects: templates/skills/a11y-check/, test/browser/ · depends: AD-11, AD-15 · source: 2026-12-21-skills-and-workflows

## In progress

- `session-end` is in `main` (devmind#13) and installed in both skill folders; first real close 2026-12-26. Not tried: Codex.
- Skill candidates (AD-4) are in `main` (devmind#14) and installed; first real skill candidate is C-8.
- Guard setting is in `main` (devmind#15); turned on for Haluk, with two ask rules in `~/.claude/settings.json`. The `if git push` and `--git-dir` gaps are closed (devmind#16); what it still misses: `proposals/2026-12-26-guard-gaps.md`.
- Rules that call a skill (AD-2) are in `main` for Claude Code (devmind#17) and installed for Haluk with P-15; known limits: `proposals/2026-12-26-skill-rules.md`.
- The a11y-check helper is fixed in `main` (devmind#24, devmind#26) and in both installed skill folders; known limits are in the description of devmind#26. It gets no more fixes: AD-17 replaces it, and the website waits for that version instead of copying devmind#26.
- Stages and short reports (AD-16) are in `main` (devmind#28) and in both installed `feature` copies. Not tried: the skill's own trials with the new text.
- Memory updates after a merge run without asking (P-17 in Haluk's personal layer).

## Open questions

- Codex PreToolUse hooks don't support `ask`, only `deny` (checked 2026-12-21: Codex source via Context7), so `devmind-guard.mts` asks don't carry over to Codex.
- Outside JS: is Node a stated requirement or optional? The guard hook only knows JS package managers (design proposal, Gaps).
- Community site: how a listed skill earns trust before its scripts run on someone's machine.

## Next step

0. The helper with Alfa (AD-17, `proposals/2026-12-29-project-stages.md`, section 3, option A), in a PR of its own; starts with the criteria for test-first.
1. The website, in its own repo and sessions (AD-14, `proposals/2026-12-27-website.md`). Its session sets `Stage:` and takes the new helper. Here: fix what its use of devmind brings up.
2. Postponed until Haluk returns to it: workflow permissions with the merge gate (`proposals/2026-12-26-hands-off-workflows.md`, part 2), then Codex.
