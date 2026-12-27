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
| Workflow (a skill) | in what order, with which gates | `feature`: test-first, a11y-check if the UI changed, report |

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

### Structure (approved 2026-12-23)

`feature` is the one example devmind ships; it shows the structure others copy.

**The project decides, not the skill (AD-12).** devmind is meant for every developer: fullstack from start to finish, frontend only, backend only, in any language.

- A skill describes the method and the result; the project supplies the tools. The skill finds them from the changed file upward: the nearest manifest is the part of the repo the change belongs to.
- A repo can have several parts (an API and a web client). One request runs one workflow with one list of criteria; each step runs in the parts it applies to, with that part's tools.
- Names of tools and languages appear in a skill as examples or in a table, never as the only path. A stack the skill doesn't know gets the same steps and an honest "this layer didn't run".
- Before release, a skill is tried on at least two stacks.

| Project | `feature` does |
|---|---|
| C# API | test-first with `dotnet test`; a11y-check skipped |
| React site | test-first with the site's runner; a11y-check |
| C# API and React client in one repo | one list of criteria; tests on both sides; a11y-check for the client |
| ASP.NET with Razor pages | test-first with `dotnet test`; a11y-check, rendered layer only |

Every step states three things:

| | Question | Example |
|---|---|---|
| Skill | what runs, by name | `a11y-check` |
| When | which changes it applies to | files that change what the user sees |
| Done | what must be true before the next step | no ESLint or axe findings left |

`feature`:

1. `test-first`. When: a code file will change. Done: criteria confirmed, tests seen failing, then passing. The code is written inside this step.
2. `a11y-check`. When: the UI changed. Done: no findings left.
3. The project's own steps, from `.devmind/feature.md`.
4. Report. Always: which steps ran, which were skipped and why, what wasn't checked.

Rules for every workflow:

- **A step that doesn't apply is skipped, and the report says so.** In a backend project `a11y-check` never runs, and nothing has to be configured for that.
- **Project steps live outside the workflow**, in `.devmind/<workflow>.md`, as a list with the same three things. `test-first` already keeps its project settings this way. Updating the workflow never overwrites them. The file can also take a step out.
- **A missing skill is offered once** (AD-5): install it, or go on without that step and say so in the report.
- **A failed step stops the workflow.** The agent fixes it and runs that step again, not the whole chain.

Example `.devmind/feature.md` in a backend project:

```markdown
## Steps

- `api-contract` · when: a route or its schema changed · done: the contract check passes · after: test-first
```

Left out until something needs it: step versions, parallel steps, passing data between steps. The conversation and the repo already carry what the next step needs.

For the community site this means a listed workflow is one folder with a SKILL.md, and the skills it needs are the names in its steps.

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
4. `feature` workflow (was `component` until 2026-12-22; renamed so it isn't tied to frontend work).

Each goes through skill-creator's eval loop, then a real project, before release.

## To verify before building

- Claude Code: `uses` is not one of the documented SKILL.md fields; own keys go under `metadata` (checked 2026-12-26: Claude Code docs via Context7). So `uses:` stays in the rule line only.
- Codex reads `hooks.json` from `$CODEX_HOME` (by default `~/.codex`) and from the project's `.codex/` (checked 2026-12-26: Codex source via Context7, not tried).
- Codex: is `spawn_agent` on by default.
- Can a subagent ask the user? Assumed no; the design above doesn't need it.

## Not in this proposal

The community site (listing and installing skills and workflows): a separate proposal once the starter pack works. It has to answer how a contributed skill's scripts earn trust before the repo goes public.

## Gaps for developers outside JS (found 2026-12-22, not decided)

- The hooks and `graph.mts` need Node 22.18 or later. A C# or Python developer may not have it. Options: keep it as a stated requirement, or make everything that needs Node optional.
- `devmind-guard.mts` asks before `npm`, `pnpm`, `yarn` and `bun` installs, not before `dotnet add package`, `pip install`, `go get`, `cargo add` or `composer require`.
- `flag.mts` knows English and Turkish cues only.
