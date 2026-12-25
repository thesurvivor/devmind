# Candidates

Patterns seen in sessions but not approved. The agent writes the first line and tags each sighting `[pattern C-n]` in that session's file; `tools/scan.mts` keeps the `seen` line and writes a proposal in `proposals/` once a candidate is seen in two sessions. Only my yes makes it a rule in `persona.md` or a skill.

Format:
- **C-n** (first seen) One sentence.
  seen: n · projects: a, b · evidence: <project>/<session file>, …

A flow that could become a skill has `kind: skill` before `seen`; without a kind it is a rule.
