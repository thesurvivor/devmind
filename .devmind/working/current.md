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
- Guard setting is in `main` (devmind#15); turned on for Haluk, with two ask rules in `~/.claude/settings.json`. What it still misses: `proposals/2026-12-26-guard-gaps.md`.

## Open questions

- Unchecked: does Claude Code accept extra SKILL.md frontmatter such as `uses`? Where does Codex read `hooks.json`?
- Codex PreToolUse hooks don't support `ask`, only `deny` (checked 2026-12-21: Codex source via Context7), so `devmind-guard.mts` asks don't carry over to Codex.
- Outside JS: is Node a stated requirement or optional? The guard hook only knows JS package managers (design proposal, Gaps).
- Before the repo goes public, rework the root `README.md` with Haluk (it doesn't mention or install the skills).
- Community site: how a listed skill earns trust before its scripts run on someone's machine.

## Next step

1. The two guard gaps Haluk approved (`if git push …`, `--git-dir`) in `proposals/2026-12-26-guard-gaps.md`: test first, own branch from `main`, own small PR.
2. AD-2 on `feat/skill-rules` with part 2 of `proposals/2026-12-26-hands-off-workflows.md`: rules that trigger a skill through hooks, permissions and gates in a workflow. Start with acceptance criteria and open questions for Haluk; no code before a yes.
