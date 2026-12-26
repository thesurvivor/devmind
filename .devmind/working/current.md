# Working memory

Updated: 2026-12-26

Budget: 6000 characters; `graph.mts check` fails past it. Finished work and history go to the session file.

## Goal

devmind is a developer's mind, not only a memory: the developer's habits become binding rules, the work they repeat becomes skills, and skills chain into workflows. Setup is work at first; over time the rules take the shape the developer wants and the system becomes a routine they are used to. Later: a website where the community lists skills and workflows, each with a simple install, so nobody starts from zero. Design: `proposals/2026-12-21-skills-and-workflows.md`.

## Decided

Long-term ones are in `semantic/decisions.md`; read them before changing skills, adapters or templates.

- **AD-2** (2026-12-21) A rule that names a skill (`uses: <skill>`) triggers it strictly: a UserPromptSubmit hook calls it, and a gate hook (PreToolUse or Stop running the skill's script) holds the work until the check passes. Claude Code and Codex both.
  affects: adapters/ · depends: AD-1 · source: 2026-12-21-skills-and-workflows

## In progress

- `session-end` is in `main` (devmind#13) and installed in both skill folders; first real close 2026-12-26. Not tried: Codex.
- Skill candidates (AD-4) are in `main` (devmind#14) and installed; first real skill candidate is C-8.
- Guard setting is in `main` (devmind#15); turned on for Haluk, with two ask rules in `~/.claude/settings.json`. The `if git push` and `--git-dir` gaps are closed (devmind#16); what it still misses: `proposals/2026-12-26-guard-gaps.md`.
- Rules that call a skill (AD-2) are built for Claude Code (devmind#17) and installed for Haluk with P-15: `proposals/2026-12-26-skill-rules.md`.

## Open questions

- Codex PreToolUse hooks don't support `ask`, only `deny` (checked 2026-12-21: Codex source via Context7), so `devmind-guard.mts` asks don't carry over to Codex.
- Outside JS: is Node a stated requirement or optional? The guard hook only knows JS package managers (design proposal, Gaps).
- Community site: how a listed skill earns trust before its scripts run on someone's machine.

## Next step

1. Open pull requests: devmind#17 (skill rules), devmind#19 (guard, hidden pushes); approved to merge once a review has no P1 or P2. After devmind#17, copy `skill-rules.mts` to `~/.devmind/tools/`. Inkspect reviews them for free as open source, without credits: `proposals/2026-12-26-open-source.md`.
2. Try the README's install prompt end to end in an empty project, the skills step above all.
3. Workflow permissions with the merge gate (`proposals/2026-12-26-hands-off-workflows.md`, part 2), then Codex.
