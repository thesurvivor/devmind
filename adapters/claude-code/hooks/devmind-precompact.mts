// devmind PreCompact hook for Claude Code: stdout becomes instructions for the compaction summary.
// Memory files reload from disk after compaction, so the summary keeps only what isn't written down yet.
console.log(`This project keeps its memory in .devmind/. After compaction, CLAUDE.md (or AGENTS.md), .devmind/procedural/ and .devmind/working/current.md load again from disk: don't restate them. Keep only what is not yet written to a .devmind/ file:
- decisions and corrections from this session that aren't in working/current.md, semantic/ or proposals/ yet, in the developer's words, with the date;
- suggestions still waiting for the developer's answer;
- files created or changed this session, and what is uncommitted;
- the last check results (tests, typecheck, build) and what wasn't checked;
- the step in progress and the next one.
Name the .devmind/ files changed this session instead of copying their content. The session-end routine in .devmind/README.md still applies.`);
