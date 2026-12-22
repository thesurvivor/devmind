# Proposal: the flag hook skips subagent hand-backs

Status: applied 2026-12-22 · opened 2026-12-22 · session 2026-12-21-skills-and-workflows

## Problem

Claude Code delivers a background subagent's final report through UserPromptSubmit, wrapped in `<agent-message from="...">` with a `[Subagent hand-back]` line. `flag.mts` reads it as the developer's prompt, and the report's wording ("don't", "instead", "always") matches the correction cues. On 2026-12-22 it queued six hand-backs in `~/.devmind/flags.md`; one more came from request-tracker on 2026-12-15.

## Change

In `templates/personal/tools/flag.mts` (and the installed `~/.devmind/tools/flag.mts`), return before `looksLikeCorrection` when the prompt starts with `<agent-message`, plus a test with a hand-back sample. The guard already tells developer prompts from subagent ones by `prompt_id` in the transcript; the flag hook needs only the cheaper prefix check unless hand-backs turn up in another shape.

## Reason

False lines cost a review at every session end and could turn a model's report into a rule about the developer.
