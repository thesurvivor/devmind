# Working memory

Updated: 2026-12-26

Budget: 6000 characters; `graph.mts check` fails past it. Finished work and history go to the session file.

## Goal

devmind is a developer's mind, not only a memory: the developer's habits become binding rules, the work they repeat becomes skills, and skills chain into workflows. Setup is work at first; over time the rules take the shape the developer wants and the system becomes a routine they are used to. Later: a website where the community lists skills and workflows, each with a simple install, so nobody starts from zero. Design: `proposals/2026-12-21-skills-and-workflows.md`.

## Decided

Long-term ones are in `semantic/decisions.md`; read them before changing skills, adapters or templates.

- **AD-2** (2026-12-21) A rule that names a skill (`uses: <skill>`) triggers it strictly: a UserPromptSubmit hook calls it, and a gate hook (PreToolUse or Stop running the skill's script) holds the work until the check passes. Claude Code and Codex both.
  affects: adapters/ · depends: AD-1 · source: 2026-12-21-skills-and-workflows
- **AD-4** (2026-12-21) Work that repeats as `[own]` across sessions is offered as a skill candidate; the developer chooses. Any flow can also be turned into a skill on request. Skills are made only with the agent's skill creator (Claude Code: the skill-creator plugin; Codex: its `.system/skill-creator`).
  affects: templates/personal/tools/scan.mts · depends: AD-3 · source: 2026-12-21-skills-and-workflows
- **AD-7** (2026-12-21) The starter pack ships `test-first`, `a11y-check`, the session-end routine as a skill, and one example workflow, `feature`: test-first, a11y-check when the UI changed, report (changed 2026-12-22 from `component`: workflows must fit backend work too).
  affects: templates/ · depends: AD-5, AD-6 · source: 2026-12-21-skills-and-workflows

## In progress

- `session-end` is in `main` (devmind#13) and installed in both skill folders. Not tried: a real close, Codex.
- Skill candidates (AD-4) are in `main` (devmind#14) and installed. Not tried: `session-end` run with the new step.
- Guard setting on `feat/guard-setting`: PR devmind#15 open, Inkspect rounds 1 and 2 fixed, waiting for round 3; turned on for Haluk, with two ask rules in `~/.claude/settings.json`. respec-app has its own guard and isn't covered.

## Open questions

- Unchecked: does Claude Code accept extra SKILL.md frontmatter such as `uses`? Where does Codex read `hooks.json`?
- Codex PreToolUse hooks don't support `ask`, only `deny` (checked 2026-12-21: Codex source via Context7), so `devmind-guard.mts` asks don't carry over to Codex.
- Outside JS: is Node a stated requirement or optional? The guard hook only knows JS package managers (design proposal, Gaps).
- Before the repo goes public, rework the root `README.md` with Haluk (it doesn't mention or install the skills).
- Community site: how a listed skill earns trust before its scripts run on someone's machine.

## Next step

Merge devmind#15 if round 3 has no P1 or P2 (Haluk said yes), then AD-2 with part 2 of `proposals/2026-12-26-hands-off-workflows.md`: rules that trigger a skill through hooks, permissions and gates in a workflow.
