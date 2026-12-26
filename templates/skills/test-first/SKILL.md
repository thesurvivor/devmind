---
name: test-first
description: Build new code test-first. Pin down what the developer wants as acceptance criteria they confirm, write a test, run it and watch it fail, then write the code until it passes. Use this whenever the developer asks for a new module, function, feature, endpoint, component, hook or behavior change in frontend or backend code, in any language, even if they never mention tests ("add a slugify helper", "the API should reject expired tokens", "make the button disable while saving"). Skip it only for files on the exception list (config, styles, types, docs and the like).
metadata:
  exceptions: "*.config.* *.json *.yaml *.yml *.toml .* *.csproj *.sln *.gradle pom.xml go.mod *.css *.scss *.sass *.less *.d.ts *.md *.mdx *.svg *.lock go.sum *.test.* *.spec.* *_test.* test_*.py *Test.java *Tests.cs"
---

# test-first

Code built on a wrong reading of the request costs more than a question, and a test that never failed proves nothing. This skill fixes both: the developer confirms what "done" means before any test exists, and the test is seen failing before any code exists.

## 1. Does this change need a test?

Tests are required for code files, frontend and backend. A change that touches only excepted files goes ahead without this skill; say so in one line ("config only, no test needed").

Default exceptions:

- config and build files: `*.config.*`, `*.json`, `*.yaml`, `*.yml`, `*.toml`, `.env*`, dotfiles, `*.csproj`, `*.sln`, `*.gradle`, `pom.xml`, `go.mod`
- styles: `*.css`, `*.scss`, `*.sass`, `*.less`
- types: `*.d.ts`, files that only declare types, interfaces or enums, with no behavior
- docs and assets: `*.md`, `*.mdx`, images, fonts
- generated code, migrations produced by a tool, lockfiles
- the tests themselves

A project can edit this list in `.devmind/test-first.md` under `## Exceptions` (one glob per line, `!glob` to take a default back out). Read that file if it exists; it wins over the defaults.

A mixed change (a component plus its stylesheet) still needs a test for the code part.

## 2. Find the test runner

The project decides the tools, not this skill. Start at the file you will change and go up to the nearest manifest (`package.json`, `*.csproj`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `pom.xml`, `composer.json`, `Gemfile`, ...): that is the part of the repo this change belongs to. Use the runner that part already uses, and copy the location, naming and style of its existing tests. Some stacks keep tests in a project of their own, as .NET does with `Shop.Tests` beside `Shop`.

A repo can have several parts, such as an API and a web client. When a change touches more than one, keep one list of criteria for the whole change, and test each criterion in the part where its behavior lives, with that part's runner.

If a part has no runner, don't install one silently. Give the developer the choice, with your recommendation:

- add the usual runner for this stack (say what it adds: packages, a test project, a script), or
- the reduced mode, without a new dependency: the language's built-in runner where there is one (`node --test` for JS, and for TS from Node 22.18; `python -m unittest`; `go test`; `cargo test`), otherwise a small program that checks the criteria and exits non-zero when one fails.

Store the answer in `.devmind/test-first.md` under `## Runner`, one line per part, so it is asked once per project, not every session.

## 3. Draft the acceptance criteria

Read the code around the change and draft:

- **Acceptance criteria:** numbered, each one observable from outside the unit (input → output, or action → visible result), each small enough to become one test.
- **Open questions:** only the ones where two reasonable readings would produce different tests. Each with the reading you would pick.

The developer has to read and confirm this list, so it should hold what they would actually decide on: the behavior they asked for and the edge cases where they might disagree. Fold the obvious cases into those criteria or leave them to the tests ("plus the usual empty and invalid input cases"), and drop questions whose answer nobody would argue with; take the obvious reading and mention it in one line.

Before you write the list, reread the request as if you had not seen the rest of this conversation: which assumptions are you carrying that the developer never stated? Turn each one that would change a test into a criterion or an open question.

## 4. The developer confirms

Show the criteria and the open questions, each question with a recommended answer. Then stop and wait. Always ask, even when there are no open questions: the developer confirms the criteria, you don't.

Answering the open questions is not yet a yes to the criteria: each answer becomes a criterion the developer hasn't seen in writing, and the tests are written from that text. So when the reply only answers questions, or changes, drops or adds a criterion, show the final list, ask "Is this the list?" and stop again. Go straight to the tests when the reply already covers the list and changes nothing in it ("yes, go with your recommendations").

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

- One test per criterion, named after it in the project's own style (`it("rejects an expired code")`, `Apply_RejectsExpiredCode`), so the mapping is obvious.
- Make the code under test exist just enough to import or compile, returning an empty or default value (a component that renders nothing), so the test fails on its assertions. A missing file, a compile error or a "not implemented" exception is not the red you want. A test that fails for the wrong reason proves nothing.
- Run it. Show the failing output (trimmed). If a test passes already, the behavior exists or the test is wrong: find out which before going on.

Don't write the implementation before this run. That order is the whole skill.

## 6. Green: write the code

Write the smallest code that makes the tests pass. Run the new tests, then the full suite of every part you touched, so nothing else broke. Don't change a test to make it pass unless the criterion itself was wrong, and then say so.

## 7. Report

```
test-first: <thing>
Criteria → tests: 1 → "<test name>", 2 → "<test name>", ...
Red: <n> failing (<runner command>)
Green: <n> passing; full suite <passed>/<total>
Not checked: <anything you didn't run or verify>
```

In a devmind session file, tag this work `[skill test-first]` in the decision trace.
