# Proposal: the flag hook skips task notifications

Status: applied 2026-12-22 · opened 2026-12-22 · session 2026-12-21-skills-and-workflows

## Problem

A background task's completion reaches `UserPromptSubmit` as a prompt that starts with `<task-notification>`. Its boilerplate ("Do NOT interpret this as user acknowledgement…") matches correction cues, so the hook queued it in `~/.devmind/flags.md` as a developer message (2026-12-22 12:30). Like `<agent-message>` hand-backs (#7), it is harness output, not the developer.

## Change

In `templates/personal/tools/flag.mts`, skip prompts whose trimmed start is `<task-notification` followed by whitespace or `>`, the same way as `<agent-message`. Test first: a notification with a cue is not flagged; a developer message quoting one is.

## Not covered

"yanlışlıkla decline ettim" (2026-12-22 12:42) was also flagged; it is a real developer message that is not a correction. Cue-based flags allow such false alarms by design; the session routine deletes them.
