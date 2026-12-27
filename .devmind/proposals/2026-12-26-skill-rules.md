# Rules that trigger a skill

Status: built for Claude Code and merged (devmind#17), Codex open · opened 2026-12-26 · builds AD-2 · session 2026-12-21-skills-and-workflows

A rule line gets `uses: <skill>` and, when it should hold work, `gate: before` (no matching file is edited until the skill ran) or `gate: after` (the reply doesn't end until it ran).

## Criteria

1. A rule with `uses:`, personal or project, reaches the agent with every message, with the skill's name. Without such a rule nothing changes.
2. `gate: before`: editing a matching file is refused until the skill ran in this session; the refusal names the rule and the skill.
3. `gate: after`: when a matching file changed in a reply and the skill hasn't run since the first such change in it, the agent is sent back once. A reply the developer interrupted goes on in the next one. (Per reply since the review of devmind#17; Haluk agreed.)
4. Files on the skill's exception list are free, with the project's own list in `.devmind/<skill>.md`.
5. "skip <skill>" on a line of its own in the developer's message opens the gate for the session; the same words inside a sentence, a quote or a code block, or from the agent, a file or a tool, don't. (A line of its own since the third review of devmind#17; Haluk agreed 2026-12-27. Reading the intent out of a sentence was a guess that each review broke anew.)
6. A skill that isn't installed, a gate on a plugin's skill, a broken rule or an unreadable transcript never locks the work; the agent is told what is wrong.

## Decided questions (each as suggested)

- Who matches a message to a rule: the agent, from the rule's text, or the hook, by keywords? Suggestion: the agent; keywords need a list per language, and the gate catches a miss.
- What does the gate check: that the skill ran, or that its result is there (a test exists)? Suggestion: that it ran; it works for any skill and language. A skill's own check can come later.
- One PR or several? Suggestion: this for Claude Code first, then workflow permissions with the merge gate (`2026-12-26-hands-off-workflows.md`, part 2), then Codex.

Known limits, left as they are (Haluk, 2026-12-27):

- A file written through a shell command isn't seen by either gate.
- A code block closed by a line that mixes backticks and tildes counts as closed there; Markdown reads on.
- A comment after `metadata:` in a `SKILL.md` (`metadata: # note`) hides its `files` and `exceptions`.
- `files` and `exceptions` one level deeper than `metadata:` are read as if they stood directly under it.
- "skip <skill>" alone on a line inside inline code that runs over several lines opens the gate (last review of devmind#17).
- `gate: before` can refuse an edit made right after the skill ran: seen once in the website's session (2026-12-27), 3 seconds after the skill's result; the same edit passed on a retry. Probably the transcript wasn't on disk yet (a guess, not reproduced).

## Built (2026-12-26)

- `templates/personal/tools/skill-rules.mts`, registered in `adapters/claude-code/global-settings.json`. It lives in the personal layer only, because the install prompt always sets that up; in both layers it would run twice.
- Which files a skill is for stands in its own `SKILL.md` under `metadata:` (`files`, `exceptions`), the field Claude Code leaves to other tools.
- A project rule about the same skill replaces the personal one, unless that is `hard`.
- Checked: 17 tests, and four real `claude -p` sessions in a throwaway project: an edit refused, "skip" honored, the skill called without being named, the end of the reply held once.
- Not checked: a typed `/skill` and a "skip" sent while the agent works in a live interactive session (only their transcript format, from real transcripts), a real subagent, Node 22.18, Codex.
- `gate: after` sends the agent back once, not until the skill ran: in the trial the developer's message said "run no skill", and the agent finished without it and said so.
