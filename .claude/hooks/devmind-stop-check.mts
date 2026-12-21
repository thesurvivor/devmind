// devmind Stop hook for Claude Code: when the agent ends a reply, the memory graph must be
// consistent; if not, send it back once.
import { check, load } from "../../.devmind/tools/graph.mts";

let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  const input = JSON.parse(raw || "{}") as { stop_hook_active?: boolean; cwd?: string };
  if (input.stop_hook_active) return; // already sent back once; don't loop
  const errors = check(load(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd()));
  if (errors.length)
    console.log(JSON.stringify({ decision: "block", reason: `devmind memory check failed; fix before finishing:\n${errors.join("\n")}` }));
});
