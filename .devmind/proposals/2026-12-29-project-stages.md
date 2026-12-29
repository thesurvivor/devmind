# Stages, short reports, ready-made checkers

Status: approved 2026-12-29 (1: yes, 2: A, 3: yes) · parts 1 and 2 and the rule in 3 applied 2026-12-29 · open: the helper (A), a PR of its own · opened 2026-12-29 · session 2026-12-21-skills-and-workflows

**Why.** While the website was still a skeleton, four review rounds went into P3s about a copy button and a README reader, and five more (devmind#24, devmind#26) into edge cases of our own a11y helper. Nothing in devmind says that a detail can wait.

## 1. The project has a stage

One line in the project's `.devmind/feature.md`: `Stage: skeleton`, `design` or `polish`. The developer sets it; the agent suggests the next one when the stage's goal is reached. No line means `polish`, so existing projects work as they do today; in a new project the first `feature` run asks once.

| | skeleton | design | polish |
|---|---|---|---|
| Goal | the main path works end to end | layout and look are settled | ready for people to use |
| Criteria for test-first | main path, and what would lose data | the same, for what changed | edge cases too |
| a11y-check | linter and axe | linter and axe | all layers, and the by-hand list |
| Review: P1, P2 | to the developer | to the developer | to the developer |
| Review: P3 | known limit | known limit | to the developer, grouped |

- **Known limits** go under `## Later` in the same file, one line each with the PR, without reproducing them first. At the start of `polish` the agent drops the ones whose code is gone and brings the rest, a few at a time.
- **Never postponed**, whatever the review calls it: security, lost data, and a linter or axe finding. Accessibility stays a requirement in every stage; only its rare cases wait.
- **P3s alone would not have been enough.** The findings of the five helper rounds were all P2s, most of them about pages hardly anyone builds. So in skeleton and design a P2 that normal use doesn't reach is a known limit too, and the agent says in one line that it filed it (question 1).

Text for `templates/skills/feature/SKILL.md`, a section before "Report":

> **Stage.** Read `Stage:` in `.devmind/feature.md`. In `skeleton` and `design`, build and test the main path. Write each edge case you notice, and each review finding that is a P3 or that normal use doesn't reach, as one line under `## Later`; don't reproduce, fix or ask about it. Security, lost data, and linter or axe findings are never postponed. When the stage's goal is reached, suggest the next stage.

For Haluk, P-14 gets one sentence: "In the skeleton and design stages only P1 and P2 are reported; the rest goes to `## Later`."

## 2. One step at a time

Text for the report section of `feature` and for `templates/project/README.md`:

> A message to the developer has three parts: what is done, in one or two sentences; what needs their decision, at most three items, each with a recommendation; and the one next step. More than three decisions: ask those that block the next step and file the rest under `## Later`. Test counts, tables and reasoning go into the PR. A check that failed or didn't run is always named.

The last sentence keeps a short report from reading like a full one.

## 3. Checks come from ready-made tools

AD-11 already says "packages, not own code", with one exception: the keyboard walk, "which axe lacks". We looked at axe only and not for another package. Text for `templates/project/README.md`:

> Before writing a checker, look for a maintained package that does it, and offer it (a new dependency needs the developer's yes). If there is none, a short by-hand list is the default. Write your own only when the developer chooses it. When an own checker needs its second round of fixes, stop and bring this choice back.

### The keyboard walk and the pixel measurement

The helper is 221 lines, about 195 of them for these two checks, with 31 browser tests.

Found: [Siteimprove Alfa](https://alfa.siteimprove.com/rules/sia-r65), rule R65, "element in sequential focus order has visible focus". MIT, last release 2026-12-04, needs Node 22. It reads the page's CSS instead of screenshots. Tried on 2026-12-29 in a throwaway folder:

| Page | Alfa R65 | Our helper |
|---|---|---|
| Default ring, `:focus-visible`, box-shadow, ring on the card | passes | passes |
| Outline removed, in both schemes or in dark only; transparent ring; only a distant banner changes | "can't tell", names the control | finding |
| Ring set by a focus handler; CSS nesting that isn't compiled away | "can't tell" | the handler passes; nesting passes |
| Ring in the color of the page | **passes, wrong** | finding |
| Tab can't reach a control | not its job | finding |
| A copy of the website (Next.js, Tailwind 4, production build) | all 3 controls it found pass, light and dark, 0.1 s | passes |

Alfa never says "failed" here, only "can't tell", so each of those is a line to look at by hand. No maintained open-source package was found that checks whether Tab reaches everything; Deque and BrowserStack sell one. IBM's `accessibility-checker` has a focus rule too, but it only asks for a look by hand and brings Puppeteer, ChromeDriver and a telemetry package.

| | Option | Gain | Cost |
|---|---|---|---|
| **A** | **Alfa for how focus looks, by hand for reaching (recommended)** | no measuring code of ours; still checked on every change | two dev dependencies, over 70 small packages from one publisher; a ring in the page's color is missed, and a Tab trap is found only by hand |
| B | By hand only | no code, no dependency | nothing notices when a later change breaks focus |
| C | Keep the helper, frozen: only P1s are fixed | finds the most | 195 lines of our own that every project copies |

With A:

- `a11y.ts` shrinks to axe plus the R65 call. A "can't tell" fails the test until the control is fixed, or named in the test as looked at (a ring set by a focus handler).
- The by-hand list gets one item: "Press Tab through the page once, in light and dark: is every control reached, in a sensible order, is focus always easy to see, and does nothing hold it?"
- A widget with its own key handling (menu, dialog, tabs) gets an ordinary Playwright test with `toBeFocused()`.
- A project that doesn't want Alfa gets B (AD-5). AD-11 changes with it; most of `test/browser/` goes (AD-15).

Until this is decided the helper gets no more fixes, and the website doesn't need to copy the version from devmind#26.

## Order, if approved

1. The stage and the report text (1, 2 and the rule in 3): text only, one PR.
2. The helper (A, B or C): its own PR.
3. The website sets `Stage:` and takes the new helper, in its own session.

## For Haluk (answered 2026-12-29: his words, "önerilerin uygun")

1. In skeleton and design, does a P2 that normal use doesn't reach also become a known limit? (I'd go with: yes, named in one line)
2. The keyboard walk and pixel measurement: A, B or C? (I'd go with: A)
3. Are the texts in 1, 2 and 3 right as they stand? (I'd go with: yes, then the first PR)
