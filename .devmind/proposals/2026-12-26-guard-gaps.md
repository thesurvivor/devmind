# What the guard hook doesn't see

Status: the two fixes (`if`, `--git-dir`) in `main` (devmind#16), hidden pushes too (devmind#19); the rest open · opened 2026-12-26 · session 2026-12-21-skills-and-workflows

Commands that opened no box before devmind#16 (checked 2026-12-26: hook run with sample input, setting on). The first two rows ask now:

| Command | Why it slips through | Suggestion |
|---|---|---|
| `if git push origin main; then …` | the hook reads a git command only at the start of a part | fix: read past `if`, `while`, `until` |
| `git --git-dir=<other repo> commit` | the branch is read from the current folder | fix: ask when `--git-dir` or `--work-tree` is given |
| `rm` or `git reset --hard` on a later line | those checks don't split at line ends | leave: closing it adds boxes, and Haluk wants fewer |
| `dotnet add package`, `pip install` and other non-JS package managers | only npm, pnpm, yarn and bun are known | decide with "is Node required" (`2026-12-21-skills-and-workflows.md`, Gaps) |
| `GH_TOKEN=$(gh auth token) git push origin main`, `NOTE=a" b" git push origin main`, `D=a\ b git push origin main` | a value with a space in it that isn't one quoted piece hides the git command; older than devmind#15 | fixed in devmind#19 |
| `env A=b git push origin main`, and the same behind `sudo`, `time` or `command` | the hook doesn't read past these words; older than devmind#15 | fixed with the row above |
| `echo $(git push origin main)`, `bash -c "git push origin main"` | only a value set before a command is opened up; tried on devmind#19 | leave until one shows up in real work |
| `gh pr merge` | never checked | gate in part 2 of `2026-12-26-hands-off-workflows.md` |

respec-app has its own guard (`guard.ts`), so the personal setting has no effect there. Suggestion: move the setting there after AD-2, in that repo's own session.

Known limits after devmind#16: `export GIT_DIR=…` on an earlier line isn't seen (tried); `pushd`/`popd` and a bare `cd` aren't followed (from reading the code); a command that can be in more than 8 folders always asks.

Asks without need, left on purpose after devmind#19: a `cd` inside `$(…)` or `(…)` still counts for the commit after it, so `OUT=$(cd other && …) && git commit` can ask when `other` is on `main`. It misses nothing.
