// devmind PreToolUse guard for Claude Code. Stops hard-to-undo actions before they happen and tells
// the agent which decisions a file change touches. Gates only what is costly to get wrong:
// every extra prompt teaches you to click "yes" without reading.
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { governing, load } from "../../.devmind/tools/graph.mts";

type Input = { tool_name: string; tool_input: Record<string, unknown>; cwd?: string; transcript_path?: string; prompt_id?: string; agent_id?: string };
// "inform" reaches the agent only (additionalContext); you get no prompt.
type Decision = { decision: "deny" | "ask" | "inform"; reason: string } | null;

const PROCEDURAL = [/^CLAUDE\.md$/, /^AGENTS\.md$/, /^\.devmind\/procedural\//];
const TMP = /^(\/private)?\/tmp\//;

function forFile(path: string, tool: string, root: string): Decision {
  const abs = isAbsolute(path) ? path : resolve(root, path);
  const rel = relative(root, abs);
  if (rel.startsWith("..")) return null;

  if (tool === "Write" && rel.startsWith(".devmind/") && existsSync(abs))
    return { decision: "deny", reason: `${rel} already exists. Change memory files with Edit; a full rewrite risks dropping text.` };

  const decisions = governing(load(root), rel).filter((e) => e.file.endsWith("decisions.md"));
  const covered = decisions.length
    ? `Long-term decisions cover ${rel}:\n${decisions.map((e) => `- ${e.id}: ${e.text}`).join("\n")}\nCheck the change keeps them true, or replace them first (.devmind/README.md, Memory flow rule 4).`
    : "";
  if (PROCEDURAL.some((p) => p.test(rel)))
    return { decision: "ask", reason: [`${rel} is procedural memory: it changes only through a proposal you approved (.devmind/proposals/).`, covered].filter(Boolean).join("\n\n") };
  return covered ? { decision: "inform", reason: covered } : null;
}

// A line that is only "commit et ve pushla" / "commit and push" (optionally numbered, optionally "pr aç")
// in the message being answered is the approval itself. Quoted or descriptive mentions sit inside a
// longer line, and code blocks and > quotes are dropped first, so examples don't count; negations,
// questions and anything unreadable fall back to asking.
const EXAMPLES = /^ {0,3}(?:(`{3,})[\s\S]*?(?:^ {0,3}\1`*[ \t]*$|(?![\s\S]))|(~{3,})[\s\S]*?(?:^ {0,3}\2~*[ \t]*$|(?![\s\S])))|^ {0,3}>.*$/gm;
const APPROVES = /^ {0,3}(?:\d+[.)]|[-*])?\s*(?:commit(?:le|\s+(?:et|at|le))\s*(?:ve|,)?\s*push(?:la|le|\s+et)(?:\s+ve)?(?:\s+pr\s+aç)?|commit\s+and\s+push(?:\s+and\s+open\s+a\s+pr)?)\s*[.!]?\s*$/im;
const REFUSES = /\b(don'?t|do\s+not|never|without|sakın)\b|\?/i;

function approved(input: Input): boolean {
  // The transcript can lag, so only the entry of the prompt being answered counts; subagents never.
  if (!input.transcript_path || !input.prompt_id || input.agent_id || !existsSync(input.transcript_path)) return false;
  for (const line of readFileSync(input.transcript_path, "utf8").split("\n")) {
    if (!line.includes(input.prompt_id)) continue;
    const e = JSON.parse(line);
    const text = e.message?.content;
    if (e.type === "user" && e.promptId === input.prompt_id && e.origin?.kind === "human" && typeof text === "string")
      return APPROVES.test(text.replace(EXAMPLES, "")) && !REFUSES.test(text);
  }
  return false;
}

function forCommand(cmd: string, input: Input): Decision {
  const parts = cmd.split(/&&|\|\||;|\|/).map((s) => s.trim());
  for (const p of parts) {
    if (/^git\s+(commit|push)\b/.test(p)) {
      if (approved(input)) continue;
      return { decision: "ask", reason: "Commits and pushes are yours to approve." };
    }
    if (/^git\s+(reset\s+--hard|clean\b|checkout\s+--\s)|^git\s+restore\b/.test(p)) return { decision: "ask", reason: "This git command can discard uncommitted work." };
    const install = adding(p);
    if (install) return { decision: "ask", reason: install };
    if (/^rm\s/.test(p)) {
      const targets = p.split(/\s+/).slice(1).filter((a) => !a.startsWith("-"));
      if (!targets.every((t) => TMP.test(t))) return { decision: "ask", reason: `Deleting files: ${targets.join(" ")}` };
    }
  }
  return null;
}

// Asks only when the command names a package or installs globally. A bare `npm install`
// restores from the lockfile; redirections like `2>&1` and `--dry-run` change nothing.
function adding(p: string): string | null {
  const m = /^(?:npm\s+(?:i|install|add)|pnpm\s+add|yarn\s+add|bun\s+add)\b(.*)$/.exec(p);
  if (!m) return null;
  const args = m[1].replace(/\d*[<>]+&?\s*\S+/g, " ").split(/\s+/).filter(Boolean);
  if (args.includes("--dry-run")) return null;
  if (args.some((a) => a === "-g" || a === "--global")) return "A global install changes the machine, not the repo.";
  const pkgs = args.filter((a) => !a.startsWith("-"));
  return pkgs.length ? `Adding a dependency: ${pkgs.join(" ")}` : null;
}

export function decide(input: Input, root: string): Decision {
  const t = input.tool_input ?? {};
  if (input.tool_name === "Bash") return forCommand(String(t.command ?? ""), input);
  const path = t.file_path ?? t.notebook_path;
  return typeof path === "string" ? forFile(path, input.tool_name, root) : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let raw = "";
  process.stdin.on("data", (c) => (raw += c));
  process.stdin.on("end", () => {
    let d: Decision;
    try {
      const input = JSON.parse(raw) as Input;
      d = decide(input, process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());
    } catch (e) {
      // Fail closed to a question, not open: a broken guard shouldn't silently allow everything.
      d = { decision: "ask", reason: `devmind-guard failed (${(e as Error).message}); check the action by hand.` };
    }
    if (d?.decision === "inform") console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: d.reason } }));
    else if (d) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d.decision, permissionDecisionReason: d.reason } }));
  });
}
