# Working memory

Updated: 2026-12-22

Budget: 6000 characters; `graph.mts check` fails past it. Finished work and history go to the session file.

## Goal

devmind is a developer's mind, not only a memory: the developer's habits become binding rules, the work they repeat becomes skills, and skills chain into workflows. Setup is work at first; over time the rules take the shape the developer wants and the system becomes a routine they are used to. Later: a website where the community lists skills and workflows, each with a simple install, so nobody starts from zero. Design: `proposals/2026-12-21-skills-and-workflows.md`.

## Decided

- **AD-1** (2026-12-21) Every approved rule is binding; `hard` only settles which rule wins when a persona rule and a project rule conflict.
  affects: templates/personal/README.md, adapters/ · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-2** (2026-12-21) A rule that names a skill (`uses: <skill>`) triggers it strictly: a UserPromptSubmit hook calls it, and a gate hook (PreToolUse or Stop running the skill's script) holds the work until the check passes. Claude Code and Codex both.
  affects: adapters/ · depends: AD-1 · source: 2026-12-21-skills-and-workflows
- **AD-3** (2026-12-21) Skill first: the agent uses a matching skill before working from its own judgment, and follows the rules when none fits. The session decision trace tags `[skill <name>]` against `[own]`.
  affects: templates/project/README.md · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-4** (2026-12-21) Work that repeats as `[own]` across sessions is offered as a skill candidate; the developer chooses. Any flow can also be turned into a skill on request. Skills are made only with the agent's skill creator (Claude Code: the skill-creator plugin; Codex: its `.system/skill-creator`).
  affects: templates/personal/tools/scan.mts · depends: AD-3 · source: 2026-12-21-skills-and-workflows
- **AD-5** (2026-12-21) A skill with a dependency offers a choice: install it for the best result, or run without it in a reduced mode that still joins the flow.
  affects: templates/ · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-6** (2026-12-21) A workflow is a skill that runs other skills in order, with gates between them. It references skills, never copies them; one level deep (no workflow calls a workflow); a workflow wins over a single skill that matches the same request.
  affects: templates/ · depends: AD-2 · source: 2026-12-21-skills-and-workflows
- **AD-7** (2026-12-21) The starter pack ships `test-first`, `a11y-check`, the session-end routine as a skill, and a `component` workflow (test-first, code, a11y-check).
  affects: templates/ · depends: AD-5, AD-6 · source: 2026-12-21-skills-and-workflows
- **AD-8** (2026-12-21) test-first: tests are required for every code file, frontend and backend; config, style, type and similar files are on an exception list each project can edit.
  affects: templates/ · depends: AD-7 · source: 2026-12-21-skills-and-workflows
- **AD-9** (2026-12-21) `test-first` lives in `templates/skills/test-first/` and installs into the personal layer (`~/.claude/skills`, `~/.agents/skills`); it uses the project's own test runner, and with none it offers the AD-5 choice (`node --test` is the no-dependency option for JS/TS).
  affects: templates/ · depends: AD-5, AD-7 · source: 2026-12-21-skills-and-workflows
- **AD-10** (2026-12-21) `test-first` flow: the main agent drafts acceptance criteria and open questions itself (changed 2026-12-22: no subagent; a two-step eval showed the same quality and about half the wait before the first question), the developer always confirms the criteria; the test must be run and seen failing before any code is written, then code until it passes.
  affects: templates/ · depends: AD-8, AD-9 · source: 2026-12-21-skills-and-workflows
- **AD-11** (2026-12-22) `a11y-check` finds problems with packages, not own code: ESLint with `eslint-plugin-jsx-a11y` for the code, the project's Playwright and axe for the rendered page, then a by-hand list (changed 2026-12-22: the own static script was dropped). Missing packages are offered once. The only own check is the keyboard walk, which axe lacks. ESLint findings and axe violations stop the work; axe "needs review" results are listed. The Stop hook comes later, with AD-2. A clean partial run is never reported as passing AA.
  affects: templates/skills/ · depends: AD-2, AD-5, AD-7 · source: 2026-12-21-skills-and-workflows

## In progress

- Branch `feat/a11y-check`: PR devmind#10, Inkspect's round 1 and 2 findings handled 2026-12-22, waiting for round 3. The skill is installed in `~/.claude/skills` and `~/.agents/skills` (without evals); copy it again if the review changes it. Evals: with skill 19/19, without 15/19, one run each; not rerun after the last SKILL.md and keyboard-walk edits.
- `test-first` tried by Haluk in a real project (2026-12-22): triggered without being named, showed criteria and open questions, saw the test fail first. Open: did it also wait for a yes on the criteria (AD-10), or treat the answers as one?

## Open questions

- Unchecked: does Claude Code accept extra SKILL.md frontmatter such as `uses`? Where does Codex read `hooks.json`?
- Codex PreToolUse hooks don't support `ask`, only `deny` (checked 2026-12-21: Codex source via Context7), so `devmind-guard.mts` asks don't carry over to Codex.
- Community site: how a listed skill earns trust before its scripts run on someone's machine.

## Next step

Handle Inkspect's findings on the `a11y-check` PR and merge when Haluk says so; then the session-end routine as a skill or the `component` workflow (AD-7).
