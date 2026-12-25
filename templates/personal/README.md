# ~/.devmind: personal layer

The part of devmind that is about you, not about a project. It lives on your machine and is never committed to any repo.

| File | What | Who writes |
|---|---|---|
| `persona.md` | approved rules (P-n), loaded in every project; keep it under ~4 KB | agent proposes, you approve |
| `topics/<topic>.md` | longer approved notes, read when the topic comes up (design, reviews, git…) | agent proposes, you approve |
| `candidates.md` | patterns seen but not approved yet (C-n) | agent |
| `proposals/` | candidates ready for your decision | agent writes, you decide |
| `projects.md` | projects that use devmind, for cross-project scans | agent |
| `tools/scan.mts` | counts candidate sightings and writes proposals (no dependencies) | — |
| `tools/flag.mts` | Claude Code `UserPromptSubmit` hook: queues messages that look like a correction or a standing preference (English and Turkish cues, no model call) | — |
| `flags.md` | that queue; the agent empties its project's lines at session end | hook, agent |
| `guard.json` | optional: `{ "askBeforeCommitAndPush": false }` stops the guard hook from asking before a commit or push on a work branch | you |

**Which layer?** Ask: is this about me, or about this project? About you: here. About the project: that project's `.devmind/`.

**How a rule gets in.**

1. You correct the agent or make a choice it had to ask about. With Claude Code, the flag hook queues the message in `flags.md` and tells the agent. At session end the agent links it to the candidate in `candidates.md` that says the same thing, or adds a new one, and tags the line in the session file `[pattern C-n]`. It then deletes its project's lines from `flags.md`, including the false alarms. Deciding that two corrections are the same pattern is the agent's call; the scan only counts.
2. The agent runs `node --no-warnings ~/.devmind/tools/scan.mts`. It reads the session files of every project in `projects.md`, updates each candidate's `seen` line, and writes `proposals/<date>-C-n.md` with the rule text and every source once a candidate is seen in two sessions. A sighting in a project without session files goes into the `evidence` list by hand as `<project>/conversation <date>` (a note in parentheses is fine); the scan keeps it. An entry named like a session file (`<project>/YYYY-MM-DD-<topic>`) of a scanned project is rebuilt from the files.
3. You approve, edit or reject it. Only an approved proposal becomes a `P-n` rule in `persona.md`. Saying "make this a global rule" skips step 1 and goes straight to a proposal.

**How a skill gets in.** Work the agent does its own way (`[own]` in the session file) can become a skill. When a flow has several steps and could come back in other work, the agent adds it as a candidate the first time it appears, with `  kind: skill` on the line below, and tags it `[pattern C-n]` like any other. On the second session the scan writes a skill proposal; the agent fills in its steps, trigger and dependencies from the evidence. You approve, edit or reject it, and an approved one is built with the agent's skill creator. Saying "turn this into a skill" goes straight to a proposal.

**Precedence.** A project rule wins over a persona rule when they conflict, and the agent says so. A persona rule marked `hard` wins everywhere.

**Upkeep.** Each rule keeps a `confirmed:` date. A rule contradicted in a session is flagged for review, not silently changed. Merge or retire rules before `persona.md` outgrows its budget: it is paid for in every session.
