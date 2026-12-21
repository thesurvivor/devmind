---
name: test-first
description: Build new code test-first. Pin down what the developer wants as acceptance criteria they confirm, write a test, run it and watch it fail, then write the code until it passes. Use this whenever the developer asks for a new module, function, feature, endpoint, component, hook or behavior change in frontend or backend code, even if they never mention tests ("add a slugify helper", "the API should reject expired tokens", "make the button disable while saving"). Skip it only for files on the exception list: config, styles, types, docs and the like.
---

# test-first

Code built on a wrong reading of the request costs more than a question, and a test that never failed proves nothing. This skill fixes both: the developer confirms what "done" means before any test exists, and the test is seen failing before any code exists.

## 1. Does this change need a test?

Tests are required for code files, frontend and backend. A change that touches only excepted files goes ahead without this skill; say so in one line ("config only, no test needed").

Default exceptions:

- config: `*.config.*`, `*.json`, `*.yaml`, `*.yml`, `*.toml`, `.env*`, dotfiles
- styles: `*.css`, `*.scss`, `*.sass`, `*.less`
- types: `*.d.ts`, files that only declare types or interfaces
- docs and assets: `*.md`, `*.mdx`, images, fonts
- generated code, migrations produced by a tool, lockfiles
- the tests themselves

A project can edit this list in `.devmind/test-first.md` under `## Exceptions` (one glob per line, `!glob` to take a default back out). Read that file if it exists; it wins over the defaults.

A mixed change (a component plus its stylesheet) still needs a test for the code part.

## 2. Find the test runner

Use what the project already uses: look at `package.json` scripts and devDependencies, `pyproject.toml`, `go.mod`, `Cargo.toml`, existing `*.test.*` / `*_test.*` / `test_*.py` files, and copy their location, naming and style.

If the project has no runner, don't install one silently. Give the developer the choice, with your recommendation:

- install the usual runner for this stack (say what it adds: one dev dependency, a `test` script), or
- run without a dependency: `node --test` for JS/TS (Node 22.18+ runs `.ts` directly), `python -m unittest` for Python, `go test` for Go. Say this is the reduced mode.

Store the answer in `.devmind/test-first.md` under `## Runner` so it is asked once per project, not every session.

## 3. Draft the acceptance criteria with a subagent

Spawn a subagent (Claude Code: the Agent tool; Codex: `spawn_agent`) with the request and the relevant file paths. Wait for its answer before doing anything else, even if your tool runs it in the background: nothing can happen until the criteria exist. Its job is to read the code around the change and return:

- **Acceptance criteria:** numbered, each one observable from outside the unit (input → output, or action → visible result), each small enough to become one test.
- **Open questions:** only the ones where two reasonable readings would produce different tests. Each with the reading the subagent would pick.

The developer has to read and confirm this list, so it should hold what they would actually decide on: the behavior they asked for and the edge cases where they might disagree. Fold the obvious cases into those criteria or leave them to the tests ("plus the usual empty and invalid input cases"), and drop questions whose answer nobody would argue with; take the obvious reading and mention it in one line. Tell the subagent this, so it doesn't return twenty items to be safe.

A fresh context reads the request without the assumptions you have built up in this conversation, which is the point. If subagents aren't available, draft them yourself and say so.

## 4. The developer confirms

Show the criteria and the open questions, each question with a recommended answer. Then stop and wait. Always ask, even when there are no open questions: the developer confirms the criteria, you don't. Their answer can change, drop or add criteria; show the final list if it changed.

Format:

```
Acceptance criteria for <thing>:
1. <criterion>
2. <criterion>

Open questions:
- <question> (I'd go with: <answer>)

Are these the criteria? Correct or add, and I'll write the tests.
```

## 5. Red: write the test, watch it fail

- One test (or `it`/`test` case) per criterion; name it after the criterion so the mapping is obvious.
- Make the code under test exist just enough to import (an empty function, a component that renders nothing), so the test fails on its assertions, not on a missing file. A test that fails for the wrong reason proves nothing.
- Run it. Show the failing output (trimmed). If a test passes already, the behavior exists or the test is wrong: find out which before going on.

Don't write the implementation before this run. That order is the whole skill.

## 6. Green: write the code

Write the smallest code that makes the tests pass. Run the new tests, then the project's full suite so nothing else broke. Don't change a test to make it pass unless the criterion itself was wrong, and then say so.

## 7. Report

```
test-first: <thing>
Criteria → tests: 1 → "<test name>", 2 → "<test name>", ...
Red: <n> failing (<runner command>)
Green: <n> passing; full suite <passed>/<total>
Not checked: <anything you didn't run or verify>
```

In a devmind session file, tag this work `[skill test-first]` in the decision trace.
