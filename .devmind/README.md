# .devmind: project memory

Memory for the agent working on this repo, laid out after CoALA (working, episodic, semantic, procedural memory). It exists so sessions lose less context, repeat fewer mistakes and forget fewer decisions. The agent keeps it up to date; the developer approves proposals.

Rules about the developer as a person (language, commits, how they decide) live in their personal layer, `~/.devmind/`, not here.

## Layout

```
.devmind/
  README.md             this file
  procedural/           rules for working on this repo (loaded every session)
  working/current.md    goal, decisions taken, open questions, next step (loaded every session)
  episodic/sessions/    one file per session: YYYY-MM-DD-<topic>.md
  semantic/index.md     links to the real sources (not copies)
  semantic/decisions.md long-term memory: decisions the project can't do without (AD-n)
  semantic/lessons.md   avoid memory: what went wrong and what to do instead (AV-n)
  proposals/            suggestions not decided yet, and changes to procedure
  tools/graph.mts       checks the entries above (no dependencies, Node 22.18+)
```

## Memory flow

| Brain | Here | What goes in | Who decides |
|---|---|---|---|
| Attention | the conversation | everything said in the session | — |
| Waiting room | `proposals/` | suggestions not decided yet | agent writes, developer decides |
| Short-term memory | `working/current.md` | decisions taken, current task, open questions | agent writes |
| Long-term memory | `semantic/decisions.md` | decisions the project can't do without | agent proposes, developer confirms |
| Avoid memory | `semantic/lessons.md` | things that went wrong and what to do instead | agent writes |
| Episodic memory | `episodic/sessions/` | what happened, including what was replaced and why | agent appends |
| Habits | `procedural/` | rules for how to work | only through proposals |

```
conversation ──suggestion──▶ proposals/ ──developer decides──▶ current.md (short-term)
                                                                  │
                                       session end: "can the project do without it?"
                                                                  │ no (developer confirms)
                                                                  ▼
                                                           decisions.md (long-term)
mistake or near-miss ───────────────────────────────────▶ lessons.md (avoid)
every replacement or deletion ──────────────────────────▶ session file (one line: what, why)
```

1. **Suggestions.** Any suggestion in the session that isn't decided goes into `proposals/` before the session ends. A decided proposal is marked `applied` or `rejected` with the date.
2. **Decisions.** A decision the developer takes goes into the "Decided" section of `current.md` with an id (`AD-n`, next free number across `current.md` and `decisions.md`), date, one sentence, and an `affects` / `depends` / `source` line.
3. **Promotion.** At session end, ask of each short-term decision: if this were forgotten, would work go wrong? If yes, propose moving it to `decisions.md`; the developer confirms. Short-term decisions that are done or no longer matter are dropped.
4. **Replacing.** Before recording a decision or lesson that touches older ones, find what it touches (`affects`, `depends`; `graph.mts who <id|path>`), say for each whether it is still true, partly stale or wrong, and what changes. The developer decides. Then delete the old entry, add the new one, and write one line in the session file: `AD-3 replaced by AD-7: <reason>`. Git keeps the old text.
5. **Lessons** are written as `Avoid: … Instead: … Why: …`.
6. **Checked facts.** A note that states a fact about the code or the work (in `working/current.md`, `semantic/lessons.md`, `semantic/index.md`) ends with `(checked YYYY-MM-DD: how)` once it was checked in a session by reading, running or searching, e.g. `(checked 2026-12-09: npm test 85/85)`. The mark says when and how a fact was last checked; it is not proof in a later session. Before stating it as current fact, check it again; the `how` says how. A note without a mark has never been checked. Decisions and persona rules carry their proof already (`source:`, `confirmed:`).

Entry format, the same in `current.md`, `decisions.md` and `lessons.md`:

```markdown
- **AD-1** (2026-01-15) One sentence.
  affects: src/auth/, package.json · depends: AD-2 · source: 2026-01-15-auth
```

`affects` lists repo paths the entry covers, `depends` lists other ids (`—` for none), `source` names the session file the entry came from.

## Guards

- `node --no-warnings .devmind/tools/graph.mts check` validates the entries: duplicate ids, links to ids that don't exist, `affects` paths that are gone, missing source sessions.
- `node --no-warnings .devmind/tools/graph.mts who <path|id>` shows which decisions and lessons cover a file, or what an entry depends on and what depends on it.
- With Claude Code, `.claude/hooks/devmind-guard.mts` (PreToolUse) refuses full rewrites of existing memory files, asks before procedural changes, commits and pushes (unless the message being answered asks for both), discarding work, new dependencies and deletes, and tells the agent which decisions cover a file it is about to edit. `.claude/hooks/devmind-stop-check.mts` (Stop) sends the agent back once if the graph check fails. `.claude/hooks/devmind-precompact.mts` (PreCompact) tells the compaction summary to skip what these files hold, since they reload afterwards, and keep what is not written down yet.

## Who may write where

| Memory | Where | Agent reads | Agent writes |
|---|---|---|---|
| Procedural | `CLAUDE.md` / `AGENTS.md`, `.devmind/procedural/` | yes, every session | **no**, only via `proposals/` |
| Semantic | `.devmind/semantic/` | yes, when needed | `lessons.md` and `index.md` yes; `decisions.md` only when the developer decides |
| Episodic | `.devmind/episodic/` | yes | append only: new files, never edit old ones |
| Working | `.devmind/working/current.md` | yes, at session start | yes, rewritten at session end |

When a file is added to `procedural/`, add it to the list the agent loads (an `@` import in `CLAUDE.md`; `AGENTS.md` already says "every file").

## Session routine

- **Start:** `working/current.md` and `procedural/` are loaded. Open `semantic/lessons.md` before touching an area a lesson names.
- **End:**
  1. Rewrite `working/current.md` within its budget (6000 characters; `graph.mts check` fails past it): goal, work in progress, open questions, next step. Finished work goes to the session file.
  2. Write `episodic/sessions/YYYY-MM-DD-<topic>.md`: a 5–15 line summary (what was done, what broke, what was learned, whether this memory helped or got in the way), then a decision trace: one line per decision with its source, `[rule]`, `[AD-n]`, `[AV-n]`, `[P-n]` (a persona rule), `[memory note]` or `[own]`, and `[own, corrected]` when the developer later changed it.
  3. Patterns about the developer (a correction, a repeated choice), starting with this project's lines in `~/.devmind/flags.md` if the flag hook queued any: link each to a candidate in `~/.devmind/candidates.md` (or add one), tag the line `[pattern C-n]` in the session file, then run `node --no-warnings ~/.devmind/tools/scan.mts`. It writes a proposal once a candidate is seen in two sessions; mention new proposals to the developer. Delete the handled lines from `flags.md`, false alarms too.
  4. Decide, don't default, whether anything belongs in `lessons.md`.
  5. Put undecided suggestions in `proposals/`; ask about promoting short-term decisions (Memory flow, rules 1 and 3).

Skip the session file when nothing was decided, checked or learned.

## Learning and unlearning

- A lesson needs a reason: a bug that cost time, a decision that was nearly forgotten, or a convention the developer corrected.
- When a lesson or decision is contradicted, replace it (Memory flow, rule 4).
- Keep `lessons.md` under about 60 lines. Merge or replace before adding.
- A change to procedure (`CLAUDE.md`, `AGENTS.md`, `procedural/`) goes into `proposals/YYYY-MM-DD-<topic>.md` with the exact text and the reason. Once the developer approves it, apply it and mark the proposal `applied`.

## Privacy

This folder is committed with the code. Never write secrets, tokens or personal data here.
