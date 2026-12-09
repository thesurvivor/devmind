# ~/.devmind: personal layer

The part of devmind that is about you, not about a project. It lives on your machine and is never committed to any repo.

| File | What | Who writes |
|---|---|---|
| `persona.md` | approved rules (P-n), loaded in every project; keep it under ~4 KB | agent proposes, you approve |
| `topics/<topic>.md` | longer approved notes, read when the topic comes up (design, reviews, git…) | agent proposes, you approve |
| `candidates.md` | patterns seen but not approved yet (C-n) | agent |
| `proposals/` | candidates ready for your decision | agent writes, you decide |
| `projects.md` | projects that use devmind, for cross-project scans | agent |

**Which layer?** Ask: is this about me, or about this project? About you: here. About the project: that project's `.devmind/`.

**How a rule gets in.**

1. You correct the agent or make a choice it had to ask about. The agent logs it in `candidates.md` (or bumps the count of an existing candidate).
2. When a candidate is seen twice, or in two projects, the agent writes a proposal in `proposals/` with the exact rule text and the evidence.
3. You approve, edit or reject it. Only an approved proposal becomes a `P-n` rule in `persona.md`. Saying "make this a global rule" skips step 1 and goes straight to a proposal.

**Precedence.** A project rule wins over a persona rule when they conflict, and the agent says so. A persona rule marked `hard` wins everywhere.

**Upkeep.** Each rule keeps a `confirmed:` date. A rule contradicted in a session is flagged for review, not silently changed. Merge or retire rules before `persona.md` outgrows its budget: it is paid for in every session.
