# What the guard hook doesn't see

Status: the two fixes (`if`, `--git-dir`) approved 2026-12-26, not built; the rest open · opened 2026-12-26 · session 2026-12-21-skills-and-workflows

Commands that open no box today (checked 2026-12-26: hook run with sample input, setting on):

| Command | Why it slips through | Suggestion |
|---|---|---|
| `if git push origin main; then …` | the hook reads a git command only at the start of a part | fix: read past `if`, `while`, `until` |
| `git --git-dir=<other repo> commit` | the branch is read from the current folder | fix: ask when `--git-dir` or `--work-tree` is given |
| `rm` or `git reset --hard` on a later line | those checks don't split at line ends | leave: closing it adds boxes, and Haluk wants fewer |
| `dotnet add package`, `pip install` and other non-JS package managers | only npm, pnpm, yarn and bun are known | decide with "is Node required" (`2026-12-21-skills-and-workflows.md`, Gaps) |
| `gh pr merge` | never checked | gate in part 2 of `2026-12-26-hands-off-workflows.md` |

respec-app has its own guard (`guard.ts`), so the personal setting has no effect there. Suggestion: move the setting there after AD-2, in that repo's own session.
