# Proposal: rules, skills and workflows

Status: open · 2026-12-21 · decisions AD-1 to AD-8 in `working/current.md` · session 2026-12-21-skills-and-workflows

## Why

devmind should be a developer's mind, not only a memory. Plain-text rules depend on the agent's goodwill; a rule that can be checked should be backed by a skill with a script. Work the developer repeats should become skills, so the agent stops guessing at it.

## Model

| Layer | Answers | Example |
|---|---|---|
| Rule (P-n, procedural) | when, and what | "A new module or feature starts with its test." `uses: test-first` |
| Skill | how | `test-first`: clarify the request, write the test, build the code on it |
| Script (inside a skill) | was it done | the check script in `a11y-check` |
| Workflow (a skill) | in what order, with which gates | `component`: test-first, code, a11y-check |

## Strict triggering (AD-2)

Two parts; neither alone is strict.

1. **Call.** A UserPromptSubmit hook matches the request against the rules that carry `uses:` and adds "use skill X for this" to the context. Same shape as `flag.mts`.
2. **Gate.** A hook runs the skill's script and blocks until it passes.

| Skill | Gate |
|---|---|
| test-first | PreToolUse: denies writing a code file that has no test (AD-8 exception list applies) |
| a11y-check | Stop: runs the script on changed UI files; sends the agent back on failure |
| session-end | Stop: graph check (exists today), plus "was a session file written" |
| component | the gates of its skills, in order |

Both agents have the events (checked 2026-12-21: Codex source via Context7 lists UserPromptSubmit, PreToolUse with `deny`, Stop). Codex has no `ask` in PreToolUse.

## Skill first and skill candidates (AD-3, AD-4)

- Procedural rule: before acting, check whether a skill or workflow covers the task; use it and name it.
- Decision trace in session files gains `[skill <name>]`; the agent's own approach stays `[own]`.
- At session end the agent writes a candidate with `kind: skill` when an `[own]` flow repeats one it has seen before; `scan.mts` counts it like a rule candidate and writes a proposal on the second sighting. The proposal holds purpose, steps, trigger and any dependency.
- On approval the agent runs its skill creator. "Turn this into a skill" skips straight to the proposal.

## Dependencies (AD-5)

A skill that works better with a dependency asks once, with options: install it (what it adds), or run in reduced mode. The choice is stored per project, so it isn't asked every session. Reduced mode reports itself ("limited check").

## Workflows (AD-6)

- A SKILL.md like any other, so both agents run it natively.
- Lists its skills by name and the gate between steps; never copies their text.
- One level deep. A workflow that matches wins over a single skill.

## Where files live

| Scope | Claude Code | Codex |
|---|---|---|
| Personal | `~/.claude/skills/<name>/` | `~/.agents/skills/<name>/` |
| Project (committed) | `.claude/skills/<name>/` | `.agents/skills/<name>/` |

Both read SKILL.md with `name` and `description` frontmatter (Codex: checked 2026-12-21 in its parser; Claude: from the skill-creator SKILL.md on this machine). Same question as for rules: about me, or about this project?

## Starter pack (AD-7)

1. `test-first`: the main agent drafts acceptance criteria and open questions (a subagent until 2026-12-22, see AD-10) and asks the developer; the test is written, then the code.
2. `a11y-check`: WCAG 2.2 AA. Without dependencies: static checks. With axe-core/Playwright in the project: a rendered check.
3. `session-end`: the routine in `templates/project/README.md`, as a skill.
4. `component` workflow.

Each goes through skill-creator's eval loop, then a real project, before release.

## To verify before building

- Claude Code: extra frontmatter (`uses`) accepted? Otherwise keep `uses:` in the rule line only.
- Codex: where `hooks.json` is read; is `spawn_agent` on by default.
- Can a subagent ask the user? Assumed no; the design above doesn't need it.

## Not in this proposal

The community site (listing and installing skills and workflows): a separate proposal once the starter pack works.
