# 2026-12-21 skills and workflows

Sessions 2026-12-18 to 2026-12-21 in one conversation.

- Shipped the scan-evidence fix as devmind#3 (merged 2026-12-18); cleaned up its branch.
- Talked through where devmind goes: from a memory to a developer's mind. Rules become binding, repeated work becomes skills, skills chain into workflows; later a community site for skills and workflows. Decisions AD-1 to AD-8; design in `proposals/2026-12-21-skills-and-workflows.md`.
- Checked in the Codex source (Context7): SKILL.md frontmatter matches Claude's; user skills live in `~/.agents/skills`, repo skills in `.agents/skills`; hooks have the same events, but PreToolUse has no `ask`.
- Installed devmind in its own repo (branch `chore/devmind-self`).
- Broke: installing here would have made `scan.mts` drop C-1's only evidence, logged by hand before this repo had session files. Fixed: hand-logged evidence is rebuilt only when that session file exists (test added, `npm test` 22/22; the new test fails without the fix).
- Learned: I first said Codex user skills live in `~/.codex/skills`; wrong, only its system skills do.
- Memory: the personal layer helped (P-3, P-11, P-12 applied); the project layer is new as of this session.
- 2026-12-22, same conversation: merged `test-first` as devmind#5; compared subagent and inline criteria drafting on two-step evals (both 100%, inline about half the wait, n=1 per cell); Haluk chose inline (AD-10 changed); devmind#6 open with the change and stricter turn-1 checks after three Inkspect rounds.
- Broke: the flag hook queued six subagent hand-backs as developer messages; proposal `proposals/2026-12-22-flag-skip-agent-messages.md`.
- 2026-12-22, new conversation: shipped the hand-back fix as devmind#7 (Inkspect round 1 one P3, fixed; round 2 clean; merged `98013e3`). C-3 became P-14 (wait for Inkspect); memory-only changes are skipped through `.inkspectignore`, now on `main`.
- Learned: I said no note on skipping Inkspect for memory existed; respec-app had both the ignore file and an auto-memory note since 2026-12-09. Corrected the same turn Haluk asked; AV-3.
- Broke: the flag hook also queues `<task-notification>` events; proposal `proposals/2026-12-22-flag-skip-task-notifications.md`.
- Memory: the persona helped (P-11, P-12, P-13 applied without asking again); a rule kept in one project's auto memory did not reach this one.

## Decision trace

- Committed, pushed and opened devmind#3 at once when Haluk said "commit et pushla ve pr aç". [pattern C-2] [P-3]
- Deleted the merged `fix/scan-evidence` branch locally and on the remote after checking the PR was merged at the branch tip. [P-12]
- Branched `chore/devmind-self` before the first edit. [P-11]
- Recommended developing in this repo and trying features in a real project, not building inside respec-app. [own]
- Every approved rule binding; `hard` only for persona-versus-project conflicts. [AD-1]
- Strict triggering as call hook plus gate hook. [AD-2]
- Skill first, with `[skill <name>]` in the trace. [AD-3]
- Skill candidates from repeated `[own]` work; skills made only with the agent's skill creator. [AD-4]
- Dependency choice with a reduced mode. [AD-5]
- Name "workflow" for skills that chain skills. [AD-6]
- Starter pack of three skills plus the `component` workflow. [AD-7]
- test-first covers every code file, with a per-project exception list. [AD-8]
- Fixed the scan evidence loss in this branch, since the install caused it. [own]
- C-2 approved by Haluk and added to persona.md as P-13; its proposal marked applied. [P-13]
- Replaced `~/.devmind/tools/scan.mts` with the fixed version after Haluk said so. [P-4]
- Guard learns P-13: it reads the prompt being answered from the transcript (matched by `prompt_id`, typed by the developer, not a subagent) and lets commit and push through when it asks for both; negations and questions still ask. Haluk: "guard'ın P-13'ü bilmesi gerekiyor". [P-13]
- Installed the Claude Code hooks in `.claude/` after Haluk said so (the install prompt makes them opt-in); stop and guard hooks smoke-tested. [rule]
- After PR #4's pushes, checked Inkspect's review as Haluk asked: two findings, both from this PR. P2: a renamed session file was kept as hand-logged evidence and counted twice; fixed by telling hand-logged entries apart by name shape (session-file names are rebuilt from files). P3: a quoted "commit and push" counted as approval; fixed by requiring the phrase on a line of its own. [pattern C-3]
- Inkspect round 3 on `5a70ffc`: a tag corrected in a session file without a date left stale evidence (hand-logged now means a key with a space or parenthesis), and an approval line inside a code block or `>` quote still counted (examples are dropped before matching). [own]
- Inkspect round 4 on `48971ef`: session files named with spaces kept stale evidence, and a longer code fence closed early. Scan now skips and reports session files not named YYYY-MM-DD-<topic>, so the name shape decides provenance exactly; the guard closes a fence only with a run as long as the opener. [own]
- Merged devmind#4 at Haluk's request (squash, `040523c`) and cleaned up its branch. [P-12]
- On `feat/starter-test-first`: a fence closed by a mixed-marker line (```~) is fixed first, as Haluk asked. [own]
- Enabled the skill-creator plugin in `~/.claude/settings.json` after Haluk said so; it needs a reload before this session sees it. [AD-4]
- test-first location, test runner, clarification and red step decided as recommended. [AD-9] [AD-10]
- Drafted `test-first` with skill-creator; 3 evals (slugify, no runner, config only), with-skill vs baseline. Iteration 1: subagent returned 16 criteria and 9 questions, too many to confirm; the skill now asks for only what the developer would decide, and to wait for the subagent. Iteration 2: 7+5 and 6+2, still 19/19. Haluk had no change requests, so no iteration 3. [skill skill-creator]
- Installed `test-first` (SKILL.md only) in `~/.claude/skills` and `~/.agents/skills` at Haluk's request. [AD-9]
- Merged devmind#5 at Haluk's choice (option A, squash `508dbb3`); the two-step eval goes on a new branch. [P-12] [P-11]
- Two-step eval: the agent ends turn 1 at its question, the project is diffed, then the reply is sent as a second turn; each eval carries prior-conversation context. [own]
- Criteria drafting moved from a subagent to the main agent, with a reread-for-unstated-assumptions step; Haluk: "alt ajanı kaldıralım, kriterleri ana ajan yazsın". [AD-10]
- Copied the new SKILL.md to `~/.claude/skills` and `~/.agents/skills` after Haluk said "evet". [P-4]
- Inkspect on devmind#6: round 1 four P3 eval gaps (turn-1 diff, CLI criteria confirmation, runner named in reply, 0.5 delay) fixed in `f2ea632`; round 2 one P3 (write undone within turn 1) fixed in `5108fb6` at Haluk's choice of A; round 3 clean. [C-3] [P-7]
- Flag line "sadece yazdığım yorumlar vardı..." was an answer to my question, not a correction; deleted as a false alarm, as were the six subagent hand-backs. [rule]
- Added AV-1 (single-turn evals can't show the agent waited) and AV-2 (skill-creator workspace layout). [own]
- Merged devmind#6 at Haluk's request (squash `5aa038e`) and cleaned up its branch. [P-12]
- Applied the flag-hook proposal on `fix/flag-skip-agent-messages`: a prompt starting with `<agent-message` is not flagged; a developer message quoting one still is. Criteria confirmed by Haluk, tests seen failing first. [skill test-first]
- Opened devmind#7 on "commit et ve pushla"; Haluk asked that waiting for Inkspect after every PR become a rule. Wrote `~/.devmind/proposals/2026-12-22-C-3.md`. [pattern C-3] [P-13]
- Haluk approved C-3 as P-14 (wait for Inkspect after every PR or push). Inkspect round 1 on devmind#7: one P3 (prefix also skipped `<agent-message-template>`); fixed with a tag-name boundary, test 4 seen failing first, 29/29. [P-14] [skill test-first]
- Merged devmind#7 at Haluk's request (squash `98013e3`; Inkspect round 2 clean) and cleaned up its branch. Installed `~/.devmind/tools/flag.mts` matches the merged file. [P-12] [P-14]
- Haluk: memory-only changes get no Inkspect review (decided 2026-12-09 in respec-app, never carried over). P-14 now says so; added `.inkspectignore` (`.devmind/`, copied from respec-app) and merged this branch into `main` without a PR so the file applies before any review. [P-14]
- Held back the PR for the memory-only branch so Inkspect would not spend credits; merged it into `main` locally after Haluk said yes. [P-14] [P-11]
- Added AV-3 (search other projects' memory before saying a preference is unrecorded). [own]
- Flag lines 12:30 (`<task-notification>`) and 12:42 ("yanlışlıkla decline ettim") were false alarms; deleted, the first one became a proposal. [rule]
- Merged devmind#8 (memory only, squash `024becd`) at Haluk's request; Inkspect skipped it (4/4 files excluded by `.inkspectignore`), so the ignore file works. [P-14] [P-12]
- Applied the task-notification proposal on `fix/flag-skip-task-notifications`: same tag-boundary check as `<agent-message>`; test 5 seen failing first, 31/31. [skill test-first, criteria from the approved proposal]
