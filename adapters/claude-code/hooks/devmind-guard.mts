// devmind PreToolUse guard for Claude Code. Stops hard-to-undo actions before they happen and tells
// the agent which decisions a file change touches. Gates only what is costly to get wrong:
// every extra prompt teaches you to click "yes" without reading.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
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

// The developer's own switch, in the personal layer only: a setting in the repo would turn the question
// off for everyone who clones it. Anything but a plain `false` keeps asking.
function asksForGit(): boolean {
  try {
    return JSON.parse(readFileSync(join(process.env.DEVMIND_HOME ?? join(homedir(), ".devmind"), "guard.json"), "utf8")).askBeforeCommitAndPush !== false;
  } catch {
    return true;
  }
}

const WORD = String.raw`(?:"[^"]*"|'[^']*'|\S+)`;
const GIT = new RegExp(String.raw`^(?:\w+=${WORD}?\s+)*git((?:\s+(?:(?:-[Cc]|--git-dir|--work-tree)\s+${WORD}|--[\w-]+(?:=${WORD})?))*)\s+(commit|push|switch|checkout)\b(.*)$`);
const LEAD = /^(?:[({!]\s*|(?:if|elif|while|until|then|do|else)\s+)+/; // what can stand before a command
const words = (s: string) => (s.replace(/\d*[<>]+&?\s*\S+/g, " ").match(new RegExp(WORD, "g")) ?? []).map((w) => w.replace(/^(["'])(.*)\1$/, "$2"));
const git = (dir: string, ...args: string[]) => {
  try {
    return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};

// What the shell runs: continued lines joined, and heredoc bodies (a commit message, a file) left out unless a shell reads them.
const commandText = (cmd: string) =>
  cmd.replace(/\\\n/g, " ").replace(/^(.*)(?<!<)<<(?!<)-?\s*(?:(["'])(.+?)\2|\\?([^\s"'\\|&;<>()]+))(.*)\n[\s\S]*?^\t*\3\4$/gm, (all, before, _quote, _quoted, _bare, rest) => (/(^|[;&|\s])(ba|z)?sh(\s|$)/.test(before) ? all : before + rest));

// Where a push that names no branch goes: the remote's own push setting, else push.default. "*" means the guard can't tell.
function impliedRefs(at: string, branch: string, remote = ""): string[] {
  const set = git(at, "config", "--get-regexp", String.raw`^remote\..*\.(push|mirror)$`).split("\n").filter((l) => l.startsWith(remote ? `remote.${remote}.` : "remote."));
  const refs = set.map((l) => l.split(" ")).flatMap(([key, value]) => (key.endsWith(".push") ? [value] : value === "false" ? [] : ["*"]));
  if (refs.length) return refs;
  const mode = git(at, "config", "push.default");
  if (mode === "matching") return ["*"];
  return [/^(upstream|tracking)$/.test(mode) ? git(at, "config", `branch.${branch}.merge`) : branch];
}

function forGit(text: string, input: Input): Decision {
  const quiet = !asksForGit();
  if (!quiet && approved(input)) return null;
  let dir = input.cwd ?? process.cwd();
  // Per work tree: the branches it can be on, newest first, and the part of the command that switched last.
  const moves = new Map<string, { names: string[]; part: number }>();
  let loose = 0; // the last part that runs whether or not the one before it worked
  let plain = true; // false once `||`, a group or `!` leaves open which parts ran
  const split = text.split(/(&&\s*|\|\||;|\||\n|(?<!>)&(?!>))/);
  for (let i = 0; i < split.length; i += 2) {
    if (i && !split[i - 1].startsWith("&&")) loose = i;
    const lead = LEAD.exec(split[i].trim())?.[0] ?? "";
    if (split[i - 1] === "||" || /[({!]/.test(lead)) plain = false;
    const p = split[i].trim().slice(lead.length).replace(/\)+$/, "");
    const cd = /^cd\s/.test(p) && words(p)[1];
    if (cd) dir = resolve(dir, cd.replace(/^~(?=\/|$)/, homedir()));
    const m = GIT.exec(p);
    if (!m) continue;
    const args = words(m[3]);
    const options = words(m[1]);
    const at = options.reduce((d, o, i) => (options[i - 1] === "-C" ? resolve(d, o) : d), dir);
    const tree = git(at, "rev-parse", "--show-toplevel") || at;
    const main = ["main", "master", ...git(at, "remote").split("\n").concat("origin").map((r) => git(at, "symbolic-ref", `refs/remotes/${r}/HEAD`).replace(`refs/remotes/${r}/`, ""))];
    // Pointed at another repo, or this one by another name: its branch can't be read from here.
    const elsewhere = /(?:--git-dir|--work-tree|\bGIT_DIR=|\bGIT_WORK_TREE=)/.test(p.slice(0, p.length - m[3].length));
    const move = moves.get(tree);
    const all = move?.names ?? [git(at, "symbolic-ref", "--short", "HEAD")];
    if (m[2] === "switch" || m[2] === "checkout") {
      if (elsewhere) {
        moves.set(tree, { names: ["*", ...all], part: i });
        continue;
      }
      // `checkout <name>` may name a file, so it counts only when it creates a branch or goes to main.
      const name = args.find((a) => a === "-" || !a.startsWith("-"));
      if (name && (m[2] === "switch" || args.some((a) => /^-[bB]$/.test(a)) || name === "-" || main.includes(name))) moves.set(tree, { names: [name === "-" ? "*" : name, ...all], part: i });
      continue;
    }
    if (!quiet) return { decision: "ask", reason: "Commits and pushes are yours to approve." };
    if (elsewhere) return { decision: "ask", reason: `This ${m[2]} names its own repo, so the guard can't tell its branch.` };
    const branches = plain && move && loose <= move.part ? all.slice(0, 1) : all;
    if (m[2] === "push" && args.some((a) => /^(--force|--mirror|--all|--branches|-\w*f|\+)/.test(a))) return { decision: "ask", reason: "This push can overwrite or reach more than the work branch." };
    // A setting given in the command itself (`-c push.default=...`) isn't in the config the guard reads.
    const inline = options.some((o) => /^(--config-env=)?(push|remote|branch)\./i.test(o));
    const [remote, ...named] = args.filter((a, i) => !a.startsWith("-") && !/^(-o|--push-option)$/.test(args[i - 1]));
    const targets = branches.flatMap((branch) => {
      const refs = m[2] !== "push" ? [branch] : named.length ? named : inline ? ["*"] : impliedRefs(at, branch, remote);
      return refs.map((r) => (r.startsWith("+") ? "*" : r.split(":").at(-1)!.replace(/^(refs\/)?heads\//, "").replace(/^(HEAD|@)$/, branch)));
    });
    if (targets.some((t) => !t || /[$`*{]/.test(t) || main.includes(t))) return { decision: "ask", reason: `This ${m[2]} can go to ${[...new Set(targets)].filter(Boolean).join(", ") || "a branch the guard can't tell"}; only work branches go without asking.` };
  }
  return null;
}

function forCommand(cmd: string, input: Input): Decision {
  const text = commandText(cmd);
  // By name, not by path: the personal layer can live elsewhere (DEVMIND_HOME), and a `cd` hides the folder.
  if (/(?<![\w.-])guard\.json\b/.test(text)) return { decision: "ask", reason: "guard.json decides when you are asked; changing it is yours to approve." };
  const g = forGit(text, input);
  if (g) return g;
  const parts = cmd.split(/&&|\|\||;|\|/).map((s) => s.trim());
  for (const p of parts) {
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
