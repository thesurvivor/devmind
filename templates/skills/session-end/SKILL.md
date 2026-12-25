---
name: session-end
description: Close a working session in a project that keeps its memory in `.devmind/`. Writes the session file, brings the working memory up to date, records lessons, proposals and patterns about the developer, runs the memory check, and ends with one message that reports every step and holds everything the developer has to decide. Use this whenever the developer says they are done for now ("close the session", "wrap up", "that's it for today", "oturumu kapat", "bugünlük bu kadar"), even if they never mention memory. Skip it when only a task, branch or pull request is finished and work goes on, and for requests about sessions in the product's own code, such as login or logout.
---

# session-end

The next session knows only what this one writes down. Two things go wrong at the end of a session: a step is dropped without anyone noticing, and a note is already false the next morning. So every step here ends up in the report, done or skipped with a reason, and every line you write is checked against the repo first.

This skill holds the steps. The rules, the entry formats and who may write where are in `.devmind/README.md`: read it in full before you start, with `.devmind/working/current.md`. Where that file asks for more than this one, do that too.

No `.devmind/` in the project? Then don't create one. Say in a few lines what was done, what is open and what comes next, and stop.

## 1. Look

- The conversation is the main source: what was decided, by whom, what broke, what was learned, what was suggested and never answered.
- The repo is the second: `git status`, the commits since the last session file, open branches, and open pull requests if a tool for them is there. After a compacted conversation it fills in what the summary lost.
- Changes and files you can't trace to this session belong to someone else. Leave them alone and mention them.

If the project or the developer wants changes on a branch, switch before the first edit.

## 2. Session file

One file per conversation, `.devmind/episodic/sessions/YYYY-MM-DD-<topic>.md`: closing the same conversation again adds to its file. Write the summary, then the decision trace, in the README's format. Then hold it against the session's commits: a change that shows only there still belongs in it. Nothing decided, checked or learned: skip the file and say so.

Say who decided. The developer's choice and your own are different facts to the next session, and a suggestion they never answered is not a decision.

## 3. Working memory

Go through `current.md` line by line and ask of each: is this still true, and will it be true tomorrow?

- Finished work moves to the session file. A decision taken in the session and not yet written down goes into "Decided".
- Name a branch or pull request rather than its state ("search: PR #12"), because it may be merged an hour from now.
- The next step is one the next session can start without asking what you meant.

Use small edits, not a rewrite.

## 4. Lessons and proposals

- **Lesson:** something cost time, was nearly forgotten, or was corrected by the developer, and could happen again. Look for an older entry to replace first. No lesson is a normal result; say that you looked.
- **Proposal:** each suggestion the developer hasn't decided goes into `.devmind/proposals/`. Close the ones that were decided in this session.

## 5. Patterns about the developer

The personal layer is `~/.devmind/`, or `$DEVMIND_HOME` when that is set. If it isn't there, skip this step.

1. Take this project's lines from `flags.md` and add the corrections and repeated choices you saw yourself.
2. A pattern is about the developer in any project. A choice about this project's code is a decision, not a pattern, and a flag can be a false alarm.
3. Link each pattern to the candidate in `candidates.md` that says the same, or add one, and tag its line in the session file `[pattern C-n]`.
4. Do the same for your own way of working: an `[own]` flow with several steps that could come back in other work is a skill candidate. Tag it with the `kind: skill` candidate for the same flow, or add one with `  kind: skill` on the line below it. Do this the first time you see the flow, because the next session can only recognize it if it is written down. A single choice or a one-off fix isn't one.
5. Delete this project's handled lines from `flags.md`, false alarms too. Other projects' lines stay.
6. Run `node --no-warnings <personal layer>/tools/scan.mts`. If it wrote a skill proposal, fill in its steps, trigger and dependencies from the sessions it lists.

## 6. Check

Run `node --no-warnings .devmind/tools/graph.mts check` after the last edit, and fix what it reports. When it names a path that is gone, find out where the code went before you change the entry: a moved file needs a new path, a deleted one may mean the decision no longer holds.

Without Node 22.18 or later, read the entries yourself for the same things (duplicate ids, links to missing ids, paths and sessions that don't exist, the size of `current.md`) and say in the report that the check itself didn't run.

## 7. One message

Report and questions go into one message, in the developer's language, headings included. The developer is about to leave, so put what needs an answer in one place and give each question your recommendation.

```
Session closed: <topic>
Session file: <path, new or added to> | skipped: <why>
Working memory: <what changed> · <size> of <budget>
Lessons: <AV-n: what> | none: <why>
Proposals: <new, closed> | none
Patterns: <flags handled, candidates, what the scan said> | skipped: <why>
Check: <its output> | didn't run: <why>
Left alone: <changes that aren't from this session>
Next session starts with: <next step>

For you:
1. <question> (I'd go with: <answer>)
```

Questions that belong there:

- **Which decisions to keep for good.** Go through "Decided" and ask of each: if this were forgotten, would work go wrong? List the ones to promote to `semantic/decisions.md` and the ones that are done and can go. Ask this every time there are decisions; it is the step that gets forgotten, and the working memory fills up without it.
- New proposals, from this project and from the scan.
- **Committing.** Name the files and the branch, and offer what the project usually does with memory changes. Don't commit, push or promote before the answer.

Then stop. When the answer comes, do only what it covers, keep an entry's id when it moves, note each dropped or replaced entry in the session file, run the check again, and commit last, so the commit holds the result. A question they didn't answer stays open: write it under "Open questions", not as their decision.
