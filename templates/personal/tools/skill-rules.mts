// devmind hook for Claude Code (UserPromptSubmit, PreToolUse, Stop): a rule that names a skill triggers it.
// In persona.md or a project's principles.md, on the lines below the rule:
//   uses: <skill>    the rule is repeated to the agent with every message
//   gate: before     no matching file is edited until the skill ran in this session
//   gate: after      when a matching file changed in a reply, the agent is sent back once to run it
// Which files match is the skill's own say (`metadata:` in its SKILL.md: `files`, `exceptions`, globs with
// spaces between); a project changes the exceptions in `.devmind/<skill>.md`. "skip <skill>" from the
// developer opens the gate for the session. The guard asks when in doubt; this one lets the work go on.
// shortcut: a file written through a shell command isn't seen; read git status when that gets common.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, isAbsolute, join, matchesGlob, relative, resolve } from "node:path";

type Input = { hook_event_name: string; cwd?: string; transcript_path?: string; agent_id?: string; stop_hook_active?: boolean; tool_input?: Record<string, unknown> };
type Rule = { name: string; text: string; hard: boolean; skill: string; gate?: string; problem?: string };
type Block = { type: string; id?: string; name?: string; input?: Record<string, unknown>; tool_use_id?: string; is_error?: boolean; text?: string };
type Entry = { type?: string; isMeta?: boolean; isCompactSummary?: boolean; promptSource?: string; origin?: { kind?: string }; message?: { content?: string | Block[] }; attachment?: { type?: string; origin?: { kind?: string }; prompt?: string | Block[] } };

const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "");
// A code block ends at a line with only its own fence, or with the text.
const FENCE = String.raw`^ {0,3}(\`{3,}(?=[^\`\n]*$)|~{3,})[\s\S]*?(?:^ {0,3}\1[\`~]*[ \t]*$|(?![\s\S]))`;
const EDITS = /^(Edit|Write|MultiEdit|NotebookEdit)$/;

const skillFile = (skill: string, root: string) =>
  [join(root, ".claude"), process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude")].map((d) => join(d, "skills", skill, "SKILL.md")).find(existsSync);

function rulesIn(file: string, root: string): Rule[] {
  const rules: Rule[] = [];
  // Examples in a comment or a code block are no rules.
  for (const [, first, below] of read(file).replace(new RegExp(String.raw`<!--[\s\S]*?-->|${FENCE}`, "gm"), "").matchAll(/^- (.*)\n((?:[ \t]+\S.*(?:\n|$))+)/gm)) {
    const field = (key: string) => new RegExp(String.raw`(?:^|·)[ \t]*${key}:([^·\n]*)`, "m").exec(below)?.[1].trim();
    const [uses, gate] = [field("uses"), field("gate")];
    if (uses === undefined && gate === undefined) continue;
    const skill = uses ?? "";
    const [, name, text] = /^\*\*(.+?)\*\*\s*(?:\(\d{4}-\d\d-\d\d\)\s*)?(.*)$/.exec(first) ?? ["", first.slice(0, 40), first];
    const problem = !/^(?!\.+$)[\w:.-]+$/.test(skill) ? `has ${gate === undefined ? "no" : "a gate but no"} valid \`uses: <skill>\``
      : gate !== undefined && !/^(before|after)$/.test(gate) ? `has \`gate: ${gate}\`; it can be before or after`
      : gate && skill.includes(":") ? `names the plugin skill \`${skill}\`, and a gate can't see if that is installed; \`uses:\` works without the gate`
      : !skill.includes(":") && !skillFile(skill, root) ? `names the skill \`${skill}\`, which isn't installed`
      : undefined;
    rules.push({ name, text, hard: /(?:^|·)\s*hard\s*(?:·|$)/m.test(below), skill, gate, problem });
  }
  return rules;
}

function matches(rule: Rule, path: string, root: string): boolean {
  const rel = relative(root, resolve(root, path));
  if (/^\.\.(?:[\\/]|$)/.test(rel) || isAbsolute(rel)) return false;
  const hits = (glob: string) => (glob.includes("/") ? matchesGlob(rel, glob.replace(/\/$/, "/**")) : matchesGlob(basename(rel), glob));
  const front = /^---\n((?:.*\n)*?)---[ \t]*(?:\n|$)/.exec(read(skillFile(rule.skill, root) ?? ""))?.[1] ?? "";
  const meta = /^metadata:\n((?:[ \t]+.*\n)*)/m.exec(front)?.[1] ?? "";
  const list = (key: string) => (new RegExp(String.raw`^\s+${key}:\s*["']?(.*?)["']?\s*$`, "m").exec(meta)?.[1] ?? "").split(/\s+/).filter(Boolean);
  const own = /^## Exceptions\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(read(join(root, ".devmind", `${rule.skill}.md`)))?.[1] ?? "";
  const exceptions = [...list("exceptions"), ...own.split("\n").map((l) => l.replace(/^\s*[-*]\s+/, "").replace(/`/g, "").trim()).filter(Boolean)];
  // The last line that fits decides, so the project's list wins over the skill's.
  const last = exceptions.findLast((g) => hits(g.replace(/^!/, "")));
  const files = list("files");
  return (!files.length || files.some(hits)) && (!last || last.startsWith("!"));
}

// What the session did, in order: skills that ran, files that changed, and what the developer wrote.
function history(input: Input) {
  const main = input.transcript_path ?? "";
  const files = [main, ...(input.agent_id ? [join(main.replace(/\.jsonl$/, ""), "subagents", `agent-${input.agent_id}.jsonl`)].filter(existsSync) : [])];
  const done: { skill?: string; file?: string }[] = [];
  const said: string[] = [];
  let reply = 0; // where the last reply starts in `done`
  let cut = false; // the developer stopped a reply; the next one goes on with its work
  for (const file of files) {
    const open = new Map<string, Block>();
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!/"type"\s*:\s*"(user|assistant|queued_command)"/.test(line)) continue;
      let e: Entry;
      try {
        e = JSON.parse(line);
      } catch {
        continue; // the last line can be half written
      }
      // What the developer sends while the agent works is an attachment, not a message of its own.
      if (e.attachment?.type === "queued_command") e = { type: "user", attachment: e.attachment, origin: e.attachment.origin ?? { kind: "unknown" }, message: { content: e.attachment.prompt } };
      const content = e.message?.content ?? [];
      const blocks = typeof content === "string" ? [{ type: "text", text: content } as Block] : content;
      for (const b of blocks) {
        if (e.type === "assistant" && b.type === "tool_use" && b.id) open.set(b.id, b);
        if (e.type !== "user") continue;
        const call = b.type === "tool_result" && !b.is_error ? open.get(b.tool_use_id ?? "") : undefined;
        if (call?.name === "Skill") done.push({ skill: String(call.input?.skill) });
        if (call && EDITS.test(call.name ?? "")) done.push({ file: String(call.input?.file_path ?? call.input?.notebook_path) });
        if (b.type !== "text" || !b.text) continue;
        // A prompt from `claude -p` has a source but no origin; what a subagent is told is the agent's word.
        const theirs = e.origin ? e.origin.kind === "human" : !!e.promptSource && e.promptSource !== "system";
        if (file === main && theirs && !e.isMeta && !e.isCompactSummary) said.push(b.text);
        const typed = !e.isMeta && (e.origin?.kind ?? "human") === "human" && /^<command-(?:name|message)>/.test(b.text) && /<command-name>\/(.+?)<\/command-name>/.exec(b.text)?.[1];
        if (b.text.startsWith("[Request interrupted by user")) cut = true;
        else if (file === main && !e.attachment && !e.isMeta && !e.isCompactSummary && (e.origin || e.promptSource || typed)) {
          if (!cut) reply = done.length;
          cut = false;
        }
        if (typed) done.push({ skill: typed });
      }
    }
  }
  return { done, said, reply };
}

const NOT_THEIRS = new RegExp(String.raw`<pasted_content[\s\S]*?</pasted_content[^>]*>|${FENCE}|^ {0,3}>.*$`, "gm");
// An apostrophe inside a word (`it's`) quotes nothing.
const QUOTES = /(?<!`)(`+)(?!`)(?:.|\n(?!\s*\n))*?(?<!`)\1(?!`)|"[^"\n]*"|“[^”\n]*”|«[^»\n]*»|‘[^’\n]*’|(?<!\w)'[^'\n]*'(?!\w)/g;
function skipped(skill: string, said: string[]): boolean {
  const skip = new RegExp(String.raw`\bskip\s+/?${skill.replace(/\./g, "\\.")}(?![\w:-]|\.\w)`, "i");
  return said.some((m) => (m.replace(NOT_THEIRS, "").replace(QUOTES, (q) => (/\bskip\b/i.test(q) ? "" : q)).match(/(?:[^\n.!?;]|\.(?=\w))+[.!?;]?/g) ?? []).some((s) => skip.test(s) && !/\b(don['’]?t|do\s+not|never|not)\b|\?$/i.test(s)));
}

function answer(input: Input): object | undefined {
  const event = input.hook_event_name;
  const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
  const project = rulesIn(join(root, ".devmind/procedural/principles.md"), root);
  const personal = rulesIn(join(process.env.DEVMIND_HOME ?? join(homedir(), ".devmind"), "persona.md"), root);
  // A project rule wins over a personal one about the same skill, unless that is `hard`.
  const rules = [...personal.filter((r) => r.hard || !project.some((p) => p.skill === r.skill)), ...project];
  const tell = (additionalContext: string) => ({ hookSpecificOutput: { hookEventName: event, additionalContext } });

  if (event === "UserPromptSubmit" && rules.length) {
    const lines = rules.map((r) => (r.problem ? `- ${r.name} ${r.problem}. Tell the developer; the rule holds nothing until it is fixed.` : `- ${r.name}: ${r.text} → \`${r.skill}\`${r.gate ? ` (gate: ${r.gate})` : ""}`));
    return tell(`devmind rules that name a skill. When the request falls under one, run that skill for it:\n${lines.join("\n")}`);
  }

  const gate = event === "PreToolUse" ? "before" : event === "Stop" && !input.stop_hook_active ? "after" : "";
  let held = rules.filter((r) => gate && r.gate === gate && !r.problem);
  const path = String(input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? "");
  if (gate === "before") held = held.filter((r) => path && matches(r, path, root));
  if (!held.length) return;

  const names = held.map((r) => r.name).join(", ");
  let log;
  try {
    log = history(input);
  } catch {
    const unread = `devmind: the session transcript can't be read, so ${names} holds nothing.`;
    // At the end of a reply context would send the agent on, so there the developer is told directly.
    return gate === "before" ? tell(`${unread} Tell the developer.`) : { systemMessage: unread };
  }
  const { done, said, reply } = log;
  held = held.filter((r) => {
    if (skipped(r.skill, said)) return false;
    if (gate === "before") return !done.some((d) => d.skill === r.skill);
    const change = done.findIndex((d, i) => i >= reply && d.file && matches(r, d.file, root));
    return change >= 0 && !done.slice(change).some((d) => d.skill === r.skill);
  });
  if (!held.length) return;

  const what = held.map((r) => `${r.name} (${r.text}) needs the \`${r.skill}\` skill`).join("; ");
  const skip = `Only the developer can open this gate, by writing "skip ${held[0].skill}".`;
  return gate === "before"
    ? { hookSpecificOutput: { hookEventName: event, permissionDecision: "deny", permissionDecisionReason: `${what} before ${basename(path)} is edited. Run it, then make this edit. ${skip}` } }
    : { decision: "block", reason: `${what} for the files that changed. Run it before you finish. ${skip}` };
}

let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  const out = answer(JSON.parse(raw || "{}"));
  if (out) console.log(JSON.stringify(out));
});
