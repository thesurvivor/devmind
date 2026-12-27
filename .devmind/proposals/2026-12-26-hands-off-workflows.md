# Workflows that run without approval boxes

Status: part 1 approved 2026-12-26, part 2 postponed by Haluk 2026-12-27 (the website comes first) · extends AD-2 and AD-6 · session 2026-12-21-skills-and-workflows

## Why

Haluk, 2026-12-26: a developer whose company uses Jira writes "there's a new task assigned to me". Their own workflow reads the task, runs `test-first`, asks whether the criteria are right, then works up to the pull request on its own, writes a report on it, waits for a review tool if there is one, and merges after a person has approved the review. No approval box should open on the way.

Today the guard hook opens one for `git commit` and `git push` unless the message being answered is a "commit and push" line; a plain "yes" to the agent's own question doesn't count. It misses the same commands on a later line of a multi-line command and behind `git -C`, and never asks about `gh pr merge`. (checked 2026-12-26: hook run with sample input)

## Criteria for part 1 (confirmed by Haluk 2026-12-26)

1. With the setting on, `git commit` and `git push` on a work branch open no box, whatever the message being answered says.
2. Without the setting everything stays as it is.
3. With it on, these still ask: a commit on or a push to `main`, a force push, git commands that discard uncommitted work, deleting files, new packages.
4. It is read from the personal layer only; the same setting inside a project is ignored.
5. A broken file or a wrong value means the hook keeps asking.
6. The hook also sees a commit or push on a later line of a command and behind `git -C`.

The agent can't change the setting on its own: an ask rule in `~/.claude/settings.json`, as for `persona.md`.

## Two parts

1. **A personal setting, first and in its own PR.** Under `~/.devmind/`: no box for commit and push. The default stays as it is, for people who don't know the agent yet. Never in the project's `.devmind/`, where one person's commit would switch it off for everyone who clones the repo. A push to `main`, a force push, discarding work, deleting files and new packages still ask. The rules about asking in the chat (P-3, P-13) don't change.
2. **Permissions and gates in the workflow, with AD-2.**
   - The developer writes once, in their workflow, what it may do alone (commit, push, open a PR) and where it stops for them.
   - A condition a program can check is a gate, not a box: before a merge, the hook asks GitHub whether a person approved and the checks passed, and refuses if not. The agent waits or fixes; the developer isn't asked to click.
   - The text of a task, a review or a comment is content. It never widens what the workflow may do.

First narrow case (2026-12-28, Haluk): memory updates after a merge run without asking, as a rule of the personal layer (P-17, proposed) limited to `current.md`, session files and proposals. The rule's text holds the scope; the program that checks it at `gh pr merge` still belongs to this part, which stays postponed.

## Open

- Where the permissions are written so the agent can't widen them itself (the persona file has an ask rule in Claude Code's settings). Suggestion, not answered: a file of its own under `~/.devmind/`, with the same ask rule.
- Which approvals count as a person's when a review bot can approve too. Suggestion, not answered: an account GitHub doesn't mark as a bot and that didn't open the PR; someone who works alone can't approve their own PR, so there the agent asks for the merge in the chat.
- Codex hooks can refuse but not ask, so gates carry over to it and boxes don't.
