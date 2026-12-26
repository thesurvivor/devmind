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
// What can stand between the start of a command and `git`: values set for it, and commands that run another one.
const BEFORE = String.raw`(?:\w+=${WORD}?\s+|(?:env|sudo|time|command|nohup|exec)\s+(?:-[ug]\s+\S+\s+|-(?![ug]\s)\S+\s+)*)*`;
const GIT = new RegExp(String.raw`^(${BEFORE})git((?:\s+(?:(?:-[Cc]|--git-dir|--work-tree)\s+${WORD}|--[\w-]+(?:=${WORD})?))*)\s+(commit|push|switch|checkout)\b(.*)$`);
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

// A value set before a command can hold spaces, `;` or `&&` and hide what follows, so it becomes `x`. One that runs a
// commit or push itself is opened up too, wherever it stands. Quoted text is matched first, so a `A=b` inside a message
// is left alone, and so is an argument or folder with that name.
const RUNS = String.raw`\$\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|` + "`[^`]*`";
const QUOTED = String.raw`"(?:\\[\s\S]|${RUNS}|\$(?!\()|[^"\\$` + "`" + String.raw`])*"|'[^']*'|\\[\s\S]`;
const VALUES = new RegExp(String.raw`${QUOTED}|(?<![^\s;&|(])(\w+=)((?:${QUOTED}|${RUNS}|\$\{[^}]*\}|[^\s"'\\;&|()<>` + "`])+)", "g");
// Only words that can stand before a value: nothing, a shell keyword, `export`, or a command that runs another one.
const LEADS = /^\s*(?:(?:[{!]|if|elif|while|until|then|do|else|export|local|declare|readonly)\s+|(?:env|sudo|time|command|nohup|exec)\s+(?:-[ug]\s+\S+\s+|-(?![ug]\s)\S+\s+)*)*$/;
const opened = (value: string): string =>
  (value.match(new RegExp(RUNS, "g")) ?? []).map((run) => (run[0] === "`" ? run.slice(1, -1).replace(/\\(["`\\$])/g, "$1") : run.slice(2, -1))).map((body) => `\n(${plainValues(body)})\n${opened(body)}`).join("");
const plainValues = (text: string): string => {
  let end = 0;
  let first = true; // whether a command can still start where the last match ended
  return text.replace(VALUES, (all, name, value, at) => {
    const parts = text.slice(end, at).split(/[;&|\n(]/);
    first = (first || parts.length > 1) && LEADS.test(parts.at(-1)!);
    end = at + all.length;
    if (!name) {
      first = false;
      return all;
    }
    const runs = /\bgit\b[\s\S]*\b(commit|push)\b/.test(value) ? opened(value) : "";
    return runs + (first ? `${name}x` : all);
  });
};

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
  let loose = 0; // the last part that runs whether or not the one before it worked
  let plain = true; // false once `||`, a group or `!` leaves open which parts ran
  // Whether the command only got here because that part of it worked. If not, what was true before it can still be.
  const sure = (part: number) => plain && loose <= part;
  // The folders the last `cd` can have led to, and the ones the command could be in before it.
  let dirs = { now: [input.cwd ?? process.cwd()], before: [] as string[], part: 0 };
  // Per work tree: the branches it can be on, newest first, the part that switched last, and where that ran from.
  const moves = new Map<string, { names: string[]; part: number; from: string }>();
  const split = plainValues(text).split(/(&&\s*|\|\||;|\||\n|(?<!>)&(?!>))/);
  for (let i = 0; i < split.length; i += 2) {
    if (i && !split[i - 1].startsWith("&&")) loose = i;
    const lead = LEAD.exec(split[i].trim())?.[0] ?? "";
    if (split[i - 1] === "||" || /[({!]/.test(lead)) plain = false;
    const p = split[i].trim().slice(lead.length).replace(/\)+$/, "");
    const cd = /^cd\s/.test(p) && words(p)[1];
    const all = [...new Set([...dirs.now, ...dirs.before])];
    const here = sure(dirs.part) ? dirs.now : all;
    // Past 8 folders the answer is a question anyway, and every further `cd` could double them.
    if (cd && all.length <= 8) dirs = { now: [...new Set(here.map((d) => resolve(d, cd.replace(/^~(?=\/|$)/, homedir()))))], before: all, part: i };
    const m = GIT.exec(p);
    if (!m) continue;
    const [, env, given, sub, rest] = m;
    const moving = sub === "switch" || sub === "checkout";
    if (!quiet && moving) continue;
    if (!quiet) return { decision: "ask", reason: "Commits and pushes are yours to approve." };
    if (all.length > 8) return { decision: "ask", reason: "This command changes folders too often for the guard to tell where it ends up." };
    const args = words(rest);
    const options = words(given);
    // Pointed at another repo, or this one by another name: its branch can't be read from here.
    const elsewhere = [...env.matchAll(new RegExp(String.raw`(\w+)=${WORD}?`, "g"))].some(([, name]) => /^GIT_(DIR|WORK_TREE)$/.test(name)) || options.some((o, i) => /^--(git-dir|work-tree)(=|$)/.test(o) && !/^-[Cc]$/.test(options[i - 1]));
    if (elsewhere && !moving) return { decision: "ask", reason: `This ${sub} names its own repo, so the guard can't tell its branch.` };
    if (sub === "push" && args.some((a) => /^(--force|--mirror|--all|--branches|-\w*f|\+)/.test(a))) return { decision: "ask", reason: "This push can overwrite or reach more than the work branch." };
    const places = here.map((d) => {
      const at = options.reduce((d, o, i) => (options[i - 1] === "-C" ? resolve(d, o) : d), d);
      return { at, tree: git(at, "rev-parse", "--show-toplevel") || git(at, "rev-parse", "--absolute-git-dir") }; // the second for a bare repo
    });
    // Git does nothing in a folder that exists and is no repo, so it only counts when there is no other.
    const repos = places.filter(({ at, tree }) => tree || !existsSync(at));
    const trees = new Map((repos.length ? repos : places).map(({ at, tree }) => [tree || at, at]));
    const from = trees.size === 1 ? "one repo" : `${dirs.part} ${given}`;
    for (const [tree, at] of trees) {
      const main = ["main", "master", ...git(at, "remote").split("\n").concat("origin").map((r) => git(at, "symbolic-ref", `refs/remotes/${r}/HEAD`).replace(`refs/remotes/${r}/`, ""))];
      const move = moves.get(tree);
      const names = move?.names ?? [git(at, "symbolic-ref", "--short", "HEAD")];
      if (moving) {
        // `checkout <name>` may name a file, so it counts only when it creates a branch or goes to main.
        const name = args.find((a) => a === "-" || !a.startsWith("-"));
        const counts = elsewhere || (name && (sub === "switch" || args.some((a) => /^-[bB]$/.test(a)) || name === "-" || main.includes(name)));
        if (counts) moves.set(tree, { names: [elsewhere || name === "-" ? "*" : name!, ...names], part: i, from });
        continue;
      }
      const branches = move && sure(move.part) && (move.from === "one repo" || move.from === from) ? names.slice(0, 1) : names;
      // A setting given in the command itself (`-c push.default=...`) isn't in the config the guard reads.
      const inline = options.some((o) => /^(--config-env=)?(push|remote|branch)\./i.test(o));
      const [remote, ...named] = args.filter((a, i) => !a.startsWith("-") && !/^(-o|--push-option)$/.test(args[i - 1]));
      const targets = branches.flatMap((branch) => {
        const refs = sub !== "push" ? [branch] : named.length ? named : inline ? ["*"] : impliedRefs(at, branch, remote);
        return refs.map((r) => (r.startsWith("+") ? "*" : r.split(":").at(-1)!.replace(/^(refs\/)?heads\//, "").replace(/^(HEAD|@)$/, branch)));
      });
      if (targets.some((t) => !t || /[$`*{]/.test(t) || main.includes(t))) return { decision: "ask", reason: `This ${sub} can go to ${[...new Set(targets)].filter(Boolean).join(", ") || "a branch the guard can't tell"}; only work branches go without asking.` };
    }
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
