# Lessons

Avoid memory (AV-n): things that went wrong and what to do instead. Keep it under about 60 lines; merge or replace before adding.

<!--
- **AV-1** (YYYY-MM-DD) Avoid: … Instead: … Why: …
  affects: path/ · depends: — · source: YYYY-MM-DD-<session topic>
-->

- **AV-1** (2026-12-22) Avoid: evals that pre-approve the agent's questions in the task prompt. Instead: end turn 1 at the question, check the project is unchanged and the transcript has no writes, then send the reply as a second turn. Why: a pre-approved run can't show the agent waited; Inkspect flagged it on devmind#5.
  affects: templates/skills/ · depends: — · source: 2026-12-21-skills-and-workflows
- **AV-2** (2026-12-22) Avoid: naming skill-creator run folders freely. Instead: `iteration-N/eval-<id>-<name>/<config>/run-1/`. Why: `aggregate_benchmark` finds nothing otherwise and says so only by an empty benchmark.
  affects: templates/skills/ · depends: — · source: 2026-12-21-skills-and-workflows
- **AV-3** (2026-12-22) Avoid: saying a developer preference is unrecorded after searching only this project and `~/.devmind/`. Instead: also grep other projects' `.devmind/` and `~/.claude/projects/*/memory/`. Why: "no Inkspect for memory-only PRs" (respec-app, 2026-12-09) was missed and nearly decided again.
  affects: templates/personal/ · depends: — · source: 2026-12-21-skills-and-workflows
- **AV-4** (2026-12-26) Avoid: letting a guard guess what a shell command will do, or what a sentence means, and patching each shape a review finds. Instead: accept only the plain shape it can prove (a flat `&&` chain; "skip <skill>" on a line of its own) and treat everything else as no. Why: on devmind#15 two rounds in a row found a way for a commit to reach `main` unasked, until the rule was narrowed; on devmind#17 three rounds each found another sentence misread as "skip".
  affects: adapters/claude-code/hooks/devmind-guard.mts, templates/personal/tools/skill-rules.mts · depends: — · source: 2026-12-21-skills-and-workflows
