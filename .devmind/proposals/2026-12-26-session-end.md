# Session end as a skill

Status: applied 2026-12-26 (A in all three) · AD-7, third part of the starter pack · session 2026-12-21-skills-and-workflows

## Why

The routine is text in `.devmind/README.md`; nothing makes the agent take every step. On 2026-12-22 the developer closed a session and the report never mentioned promoting decisions (step 5). Today all 12 decisions still sit in `working/current.md`, none in `semantic/decisions.md`, and they take 4209 of the file's 5865 characters; the budget is 6000. (checked 2026-12-26: transcript, grep, wc)

## Draft

`templates/skills/session-end/SKILL.md`, no script of its own: `graph.mts` and `scan.mts` already do the checking.

1. **Look.** What happened since the last entry: the conversation, the commits, open branches and PRs, uncommitted changes. If nothing was decided, checked or learned, say so and only refresh what is stale.
2. **Session file.** One file per conversation; a later close of the same conversation adds to it. Summary, then the decision trace.
3. **Working memory.** Small edits: goal, in progress, open questions, next step. Written so it stays true after the open PR is merged.
4. **Lessons and proposals.** What went wrong becomes a lesson, what is undecided a proposal.
5. **Patterns.** This project's lines in `~/.devmind/flags.md`, then `scan.mts`. Skipped without a personal layer.
6. **Checks.** `graph.mts check`. Without Node: read the entries by eye and say that the check didn't run.
7. **One message.** Every step with its result or the reason it was skipped, then everything the developer decides, together: decisions to promote, new proposals, and whether to commit. It never commits or promotes on its own.

A project without `.devmind/` gets a short summary in the chat and no new folder.

## Decisions for the developer

1. **Where do the steps live?**
   - A (recommended): in the skill. The README keeps the rules and formats, points to the skill, and keeps a three-line minimum for a machine without it. A better routine then reaches every project at once; today each project has its own copy, and respec-app's already differs.
   - B: in the README. The skill only says "follow it". Each project can change its own routine, and each must be updated by hand.
2. **When does it run?**
   - A (recommended): when the developer says they are done ("close the session", "that's it for today").
   - B: also offered by the agent in one line after a finished piece of work, such as a merged PR. Nothing is forgotten, at the price of a repeated question.
   - The Stop hook that enforces it comes later, for all skills together (AD-2).
3. **Repeated work as a skill candidate (AD-4), in this change?**
   - A (recommended): next change. It needs `kind: skill` in `scan.mts` and its tests.
   - B: now, in the same PR.

## Trial

Two sample projects and a copy of the personal layer (`DEVMIND_HOME`), so no run touches the real `~/.devmind/`: a JS project after a full session, and a C# project after a short one with an entry that breaks the check. Then a real session close.
