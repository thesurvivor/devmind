# Decisions

Long-term memory: decisions the project can't do without (AD-n). Entries arrive from `working/current.md` by promotion, only when the developer confirms (`.devmind/README.md`, "Memory flow").

<!--
- **AD-1** (YYYY-MM-DD) One sentence.
  affects: path/, other/file.ts · depends: — · source: YYYY-MM-DD-<session topic>
-->

- **AD-1** (2026-12-21) Every approved rule is binding; `hard` only settles which rule wins when a persona rule and a project rule conflict.
  affects: templates/personal/README.md, adapters/ · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-3** (2026-12-21) Skill first: the agent uses a matching skill before working from its own judgment, and follows the rules when none fits. The session decision trace tags `[skill <name>]` against `[own]`.
  affects: templates/project/README.md · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-5** (2026-12-21) A skill with a dependency offers a choice: install it for the best result, or run without it in a reduced mode that still joins the flow.
  affects: templates/ · depends: — · source: 2026-12-21-skills-and-workflows
- **AD-6** (2026-12-21) A workflow is a skill that runs other skills in order, with gates between them. It references skills, never copies them; one level deep (no workflow calls a workflow); a workflow wins over a single skill that matches the same request.
  affects: templates/ · depends: AD-2 · source: 2026-12-21-skills-and-workflows
- **AD-8** (2026-12-21) test-first: tests are required for every code file, frontend and backend; config, style, type and similar files are on an exception list each project can edit.
  affects: templates/ · depends: AD-7 · source: 2026-12-21-skills-and-workflows
- **AD-9** (2026-12-21) `test-first` lives in `templates/skills/test-first/` and installs into the personal layer (`~/.claude/skills`, `~/.agents/skills`); it uses the project's own test runner, and with none it offers the AD-5 choice (`node --test` is the no-dependency option for JS/TS).
  affects: templates/ · depends: AD-5, AD-7 · source: 2026-12-21-skills-and-workflows
- **AD-10** (2026-12-21) `test-first` flow: the main agent drafts acceptance criteria and open questions itself (changed 2026-12-22: no subagent), the developer always confirms the criteria; the test must be run and seen failing before any code is written, then code until it passes.
  affects: templates/ · depends: AD-8, AD-9 · source: 2026-12-21-skills-and-workflows
- **AD-11** (2026-12-22) `a11y-check` finds problems with packages, not own code: ESLint with `eslint-plugin-jsx-a11y` for the code, the project's Playwright and axe for the rendered page, then a by-hand list. Missing packages are offered once. The only own check is the keyboard walk, which axe lacks. ESLint findings and axe violations stop the work; axe "needs review" results are listed. The Stop hook comes later, with AD-2. A clean partial run is never reported as passing AA.
  affects: templates/skills/ · depends: AD-2, AD-5, AD-7 · source: 2026-12-21-skills-and-workflows
- **AD-12** (2026-12-22) devmind is for every developer (fullstack, frontend, backend, any language): a skill describes the method, the project supplies the tools, found from the changed file up to the nearest manifest. A skill is tried on at least two stacks before release.
  affects: templates/skills/ · depends: AD-6, AD-7 · source: 2026-12-21-skills-and-workflows
- **AD-13** (2026-12-26) The session-end steps live in the `session-end` skill; the README keeps rules, formats and a short minimum. It runs when the developer says they are done.
  affects: templates/skills/session-end/, templates/project/README.md · depends: AD-7 · source: 2026-12-21-skills-and-workflows
- **AD-4** (2026-12-21) Work that repeats as `[own]` across sessions is offered as a skill candidate; the developer chooses. Any flow can also be turned into a skill on request. Skills are made only with the agent's skill creator (Claude Code: the skill-creator plugin; Codex: its `.system/skill-creator`).
  affects: templates/personal/tools/scan.mts · depends: AD-3 · source: 2026-12-21-skills-and-workflows
- **AD-7** (2026-12-21) The starter pack ships `test-first`, `a11y-check`, the session-end routine as a skill, and one example workflow, `feature`: test-first, a11y-check when the UI changed, report (changed 2026-12-22 from `component`: workflows must fit backend work too).
  affects: templates/ · depends: AD-5, AD-6 · source: 2026-12-21-skills-and-workflows
