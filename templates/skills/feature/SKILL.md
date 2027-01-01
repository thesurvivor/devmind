---
name: feature
description: Take a feature from request to checked result by running the right skills in order, with a gate after each one - test-first for the code, a11y-check when the change is visible, then the project's own steps, then one report. Use this whenever the developer asks for a new feature, endpoint, page or behavior change that someone will use, in a backend, frontend or fullstack project and in any language, even if they name no skill or test. Use it instead of calling test-first or a11y-check alone for such a request. Skip it for questions, reviews, and changes to config or docs only.
---

# feature

Each skill checks one thing well, but a feature is finished only when all the checks that fit it have passed. This workflow decides which ones fit this project and this change, runs them in order, and reports what ran and what didn't. It holds no instructions of its own for testing or accessibility: those live in the skills it calls, so read each one in full and follow it.

## The steps

| Step | When | Done |
|---|---|---|
| `test-first` | a code file will change | criteria confirmed, tests seen failing, then passing |
| `a11y-check` | what the user sees changes | no findings left in the layers that ran |
| the project's own | as its line says | as its line says |
| report | always | |

The project's own steps are in `.devmind/feature.md` at the root of the repo, if it exists:

```markdown
Stage: design

## Steps

- `api-contract` · when: a route or its schema changed · done: the contract check passes · after: test-first
- without `a11y-check` · why: internal tool, checked by the design team

## Later

- PR #12: the copy button says nothing when the clipboard is blocked
```

A step runs after the one it names, or last if it names none. That file wins over the table.

## The stage

A detail that matters in a finished product is noise while the main path doesn't work yet. `Stage:` in `.devmind/feature.md` says how far the project is. The developer sets it. No line means `polish`; in a project that is only starting, ask for the stage once, with the questions below, and write the answer down.

| | `skeleton` | `design` | `polish` |
|---|---|---|---|
| Goal | the main path works end to end | layout and look are settled | ready for people to use |
| Criteria | the main path, and what would lose data | the same, for what changed | edge cases too |
| `a11y-check` | linter and axe | linter and axe | every layer, and the by-hand list |
| Review findings | P1 and P2 | P1 and P2 | all, the P3s grouped |

- In `skeleton` and `design`, build and test the main path. Write each edge case you notice, and each review finding that is a P3 or that normal use doesn't reach, as one line under `## Later`, with the pull request if there is one; don't reproduce, fix or ask about it. When the finding was a P1 or P2, say in one line that you filed it.
- Security, lost data, and linter or axe findings are never postponed, whatever the review calls them.
- `a11y-check` counts as done in `skeleton` and `design` when the linter and axe are clean. Its helper also walks the page with Tab: fix what that reports when it keeps someone from using the main path by keyboard, and file the rest under `## Later`. The report names the by-hand list as left for `polish`.
- When the stage's goal is reached, suggest the next stage. At the start of `polish`, check each line under `## Later` against the code, drop the ones that are fixed or whose code is gone, and bring the rest to the developer, a few at a time.

## 1. Plan the run

- **Which parts of the repo change?** An API and a web client in one repo are two parts, each with its own tools. It is still one feature: one run, one list of criteria, and each step works in the parts it applies to.
- **Which steps apply?** Go through the table and the project's file. A step that doesn't apply is skipped; an API-only change has no a11y step, and nobody needs to be asked about that.
- **Is each skill there?** If a step's skill isn't installed, offer the choice in the same message as below: install it, or go on without that step.

**Ask once.** The steps have questions of their own: the criteria, a missing test runner, missing packages. Look ahead: read the whole SKILL.md of every step that applies, then put all of it in one message, so the developer isn't stopped again halfway for something you could have seen now. Searching a skill for keywords is how its recommendation gets lost and you end up advising the opposite. Begin that message with the plan in one line ("Steps: test-first in `api` and `web`, then a11y-check for `web`"). Then stop and wait; test-first says what counts as a yes.

**A question they left unanswered** is still open. The criteria always need their yes: without it, ask again and wait, whatever else they answered. Once you have it, the other open questions don't hold the work. Where the choice is easy to undo, go with your recommendation. Where it needs their consent, such as installing a package, go on without it. Either way, list it under "For you" as unanswered, and don't write it down as their decision, in the report or in `.devmind/`: a stored answer is never asked again.

## 2. Run the steps

Take them in order. A step is done when you have seen its "done" in the output of a command you ran, not when the code looks right.

If a step fails, stop there, fix it and run that step again; the next step would only check something that is about to change. When a later step makes you change code, run the tests again too, because an accessibility or contract fix can break what test-first proved.

If you can't get a step to pass, don't go on as if it had: tell the developer what fails and what you tried.

## 3. Report

The message to the developer has three parts, in their language: what is done, in one or two sentences; what needs their decision, at most three items, each with a recommendation; and the one next step. More than three decisions: ask those that block the next step and file the rest under `## Later`, to ask in the next message. A check that failed or didn't run is always named.

The details go into one report for the whole feature. It belongs in the pull request; without one, put it below the message. Take the lines each skill's own report asks for and keep them short.

```
feature: <what was built>
Steps: <step: result> · <step: result> · skipped: <step: why>
<criteria → tests, per part>
<findings fixed, exceptions made>
By hand: <each check no tool makes, done from the code, a screenshot or by a person: result, or not done>
For you: <unanswered questions, decisions, checks that need a person>
Not checked: <what this run can't tell>
```

A skipped step, or a layer of a step that didn't run, is always named with its reason, so a short report is never read as a full one. The "By hand" line stays out only when no step has such checks.

In a devmind session file, tag this work `[skill feature]` in the decision trace.
