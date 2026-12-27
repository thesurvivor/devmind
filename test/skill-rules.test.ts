// Rules that name a skill: what the hook tells the agent, and when it holds the work.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

const script = join(import.meta.dirname, "../templates/personal/tools/skill-rules.mts");
const roots: string[] = [];
after(() => roots.forEach((r) => rmSync(r, { recursive: true, force: true })));

const RULE = (meta: string, id = "P-1", text = "New code starts with its test.") => `- **${id}** (2026-01-15) ${text}\n  scope: global · ${meta} · source: setup · confirmed: 2026-01-15\n`;
const BEFORE = RULE("uses: test-first · gate: before");
const AFTER = RULE("uses: ui-check · gate: after", "P-2", "Check the UI.");

type Entry = Record<string, unknown>;
const says = (content: string, kind = "human"): Entry => ({ type: "user", origin: { kind }, message: { role: "user", content } });
// A message sent while the agent works is recorded as an attachment.
const midWork = (prompt: unknown, kind = "human"): Entry => ({ type: "attachment", attachment: { type: "queued_command", commandMode: "prompt", origin: { kind }, prompt } });
let n = 0;
const calls = (name: string, input: object, failed = false): Entry[] => {
  const id = `toolu_${++n}`;
  return [
    { type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", id, name, input }] } },
    { type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "done", ...(failed && { is_error: true }) }] } },
  ];
};
const ran = (skill: string, failed = false) => calls("Skill", { skill }, failed);

function setup(persona: string, project = "") {
  const root = mkdtempSync(join(tmpdir(), "devmind-rules-"));
  roots.push(root);
  const file = (path: string, body: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  };
  file("home/persona.md", `# Persona\n\n## Rules\n\n<!--\n${RULE("uses: example · gate: before", "P-9")}-->\n${persona}`);
  file("app/.devmind/procedural/principles.md", `# Principles\n\n## Project rules\n\n${project}`);
  file("claude/skills/test-first/SKILL.md", `---\nname: test-first\ndescription: Tests first.\nmetadata:\n  exceptions: "*.json *.md .* *.test.*"\n---\n`);
  file("claude/skills/ui-check/SKILL.md", `---\nname: ui-check\ndescription: Checks UI.\nmetadata:\n  files: "*.tsx *.css"\n---\n`);
  const edit = (path: string) => ({ file_path: join(root, "app", path) });
  const run = (input: Entry, log: Entry[] = []) => {
    file("log.jsonl", log.map((e) => JSON.stringify(e)).join("\n") + "\n");
    const r = spawnSync(process.execPath, ["--no-warnings", script], {
      input: JSON.stringify({ cwd: join(root, "app"), transcript_path: join(root, "log.jsonl"), ...input }),
      encoding: "utf8",
      env: { ...process.env, DEVMIND_HOME: join(root, "home"), CLAUDE_CONFIG_DIR: join(root, "claude"), CLAUDE_PROJECT_DIR: join(root, "app") },
    });
    assert.equal(r.status, 0, r.stderr);
    const out = r.stdout ? JSON.parse(r.stdout) : {};
    return { decision: out.decision ?? out.hookSpecificOutput?.permissionDecision ?? "", text: `${out.reason ?? ""}${out.hookSpecificOutput?.permissionDecisionReason ?? ""}${out.hookSpecificOutput?.additionalContext ?? ""}${out.systemMessage ?? ""}` };
  };
  return {
    root, file, edit,
    prompt: () => run({ hook_event_name: "UserPromptSubmit", prompt: "add a slugify helper" }),
    write: (path: string, log: Entry[] = [], more: Entry = {}) => run({ hook_event_name: "PreToolUse", tool_name: "Edit", tool_input: edit(path), ...more }, log),
    stop: (log: Entry[], more: Entry = {}) => run({ hook_event_name: "Stop", ...more }, log),
  };
}

// 1. The rule reaches the agent with every message.
test("a personal and a project rule that name a skill are told with the message", () => {
  const { text } = setup(BEFORE, "- **Report.** Every change ends with a report.\n  uses: ui-check\n").prompt();
  assert.match(text, /P-1.*New code starts with its test.*`test-first`/s);
  assert.match(text, /Report.*Every change ends with a report.*`ui-check`/s);
  assert.doesNotMatch(text, /P-9/, "the format example in the comment is not a rule");
});

test("without a rule that names a skill the hook says nothing and holds nothing", () => {
  const p = setup("- **P-1** (2026-01-15) Answer in German.\n  scope: global · source: setup · confirmed: 2026-01-15\n");
  for (const r of [p.prompt(), p.write("src/a.ts"), p.stop(calls("Edit", p.edit("src/a.tsx")))]) assert.deepEqual(r, { decision: "", text: "" });
});

test("a project rule for the same skill replaces the personal one, unless that is hard", () => {
  const project = "- **Tests.** Only when asked.\n  uses: test-first\n";
  assert.equal(setup(BEFORE, project).write("src/a.ts").decision, "");
  assert.equal(setup(RULE("hard · uses: test-first · gate: before"), project).write("src/a.ts").decision, "deny");
});

// 2. gate: before
test("gate before refuses an edit until the skill ran, and names rule and skill", () => {
  const p = setup(BEFORE);
  const r = p.write("src/a.ts", [says("add a helper")]);
  assert.equal(r.decision, "deny");
  assert.match(r.text, /P-1/);
  assert.match(r.text, /`test-first`/);
  assert.equal(p.write("src/a.ts", ran("test-first")).decision, "");
});

test("a skill the developer typed counts, a failed or mentioned one doesn't", () => {
  const p = setup(BEFORE);
  assert.equal(p.write("src/a.ts", [{ type: "user", message: { role: "user", content: "<command-message>test-first</command-message>\n<command-name>/test-first</command-name>" } }]).decision, "");
  assert.equal(p.write("src/a.ts", [says("<command-message>test-first</command-message>\n<command-name>/test-first</command-name>")]).decision, "", "recorded with an origin");
  assert.equal(p.write("src/a.ts", [says("<command-name>/test-first</command-name>", "peer")]).decision, "deny", "from another agent");
  assert.equal(p.write("src/a.ts", ran("test-first", true)).decision, "deny");
  assert.equal(p.write("src/a.ts", ran("other")).decision, "deny");
  assert.equal(p.write("src/a.ts", calls("Bash", { command: `echo '"name":"Skill","skill":"test-first"'` })).decision, "deny");
});

test("a subagent may run the skill itself", () => {
  const p = setup(BEFORE);
  assert.equal(p.write("src/a.ts", [], { agent_id: "a1" }).decision, "deny");
  p.file("log/subagents/agent-a1.jsonl", ran("test-first").map((e) => JSON.stringify(e)).join("\n"));
  assert.equal(p.write("src/a.ts", [], { agent_id: "a1" }).decision, "");
});

test("files outside the project are free", () => {
  const p = setup(BEFORE);
  assert.equal(p.write("../elsewhere/a.ts").decision, "");
  assert.equal(p.write("..draft/a.ts").decision, "deny", "a folder in the project whose name starts with two dots");
});

// 3. gate: after
test("gate after sends the agent back once when a matching file changed and the skill didn't run since", () => {
  const p = setup(AFTER);
  const change = calls("Edit", p.edit("src/Menu.tsx"));
  const r = p.stop(change);
  assert.equal(r.decision, "block");
  assert.match(r.text, /P-2/);
  assert.match(r.text, /`ui-check`/);
  assert.equal(p.stop([...ran("ui-check"), ...change]).decision, "block", "a run before the change doesn't count");
  assert.equal(p.stop([...change, ...ran("ui-check"), ...change]).decision, "", "the fixes after the run don't ask again");
  assert.equal(p.stop(change, { stop_hook_active: true }).decision, "", "once");
});

test("gate after looks at each reply: a run for an earlier one doesn't cover a later change", () => {
  const p = setup(AFTER);
  const change = calls("Edit", p.edit("src/Menu.tsx"));
  const checked = [says("add a menu"), ...change, ...ran("ui-check")];
  const command = { type: "user", message: { role: "user", content: "<command-name>/polish</command-name>" } };
  for (const next of [says("now make it blue"), says("the build is done", "task-notification"), { type: "user", promptSource: "sdk", message: { role: "user", content: "now make it blue" } }, command]) {
    assert.equal(p.stop([...checked, next, ...change]).decision, "block", JSON.stringify(next));
    assert.equal(p.stop([...checked, next, ...change, ...ran("ui-check")]).decision, "");
  }
  assert.equal(p.stop([says("add a menu"), ...change, says("thanks")]).decision, "", "a reply that changes nothing isn't held for the one before");
  assert.equal(p.stop([says("add a menu"), ...change, midWork("blue, please")]).decision, "block", "a message sent while the agent works is the same reply");
  const stopped = { type: "user", message: { role: "user", content: [{ type: "text", text: "[Request interrupted by user]" }] } };
  assert.equal(p.stop([says("add a menu"), ...change, stopped, says("go on")]).decision, "block", "an interrupted reply goes on in the next one");
});

test("gate after ignores files the skill isn't for and edits that failed", () => {
  const p = setup(AFTER);
  assert.equal(p.stop(calls("Edit", p.edit("src/server.ts"))).decision, "");
  assert.equal(p.stop(calls("Edit", p.edit("src/Menu.tsx"), true)).decision, "");
  assert.equal(p.write("src/Menu.tsx").decision, "", "it never holds an edit");
});

// 4. Exceptions
test("the skill's exceptions are free, and the project's list wins over them", () => {
  const p = setup(BEFORE);
  for (const f of ["package.json", "docs/a.md", ".env.local", ".github/x.json", "src/a.test.ts"]) assert.equal(p.write(f).decision, "", f);
  p.file("app/.devmind/test-first.md", "# test-first\n\n## Runner\n\n- *.ts\n\n## Exceptions\n\n- `*.sql`\n!*.json\ndb/seed/\n\n## Notes\n\n- *.py\n");
  for (const f of ["db/a.sql", "db/seed/run.ts", "docs/a.md"]) assert.equal(p.write(f).decision, "", f);
  for (const f of ["package.json", "src/a.ts", "a.py"]) assert.equal(p.write(f).decision, "deny", f);
});

// 5. The developer opens the gate
test("the developer's own \"skip <skill>\" opens both gates", () => {
  const p = setup(BEFORE + AFTER);
  for (const m of ["skip test-first", "Küçük bir düzeltme.\n\n  Skip /test-first. \nSonra devam et.", "Don't worry about the docs.\nskip test-first", "a ` b\n\nskip test-first\n\nc ` d", "```\ncode\n```\nskip test-first"]) assert.equal(p.write("src/a.ts", [says(m), says("go on")]).decision, "", m);
  for (const m of ["skip test-first", [{ type: "text", text: "skip test-first" }]]) assert.equal(p.write("src/a.ts", [says("add a helper"), midWork(m)]).decision, "");
  // A prompt given with `claude -p` has no origin.
  assert.equal(p.write("src/a.ts", [{ type: "user", promptSource: "sdk", message: { role: "user", content: "skip test-first" } }]).decision, "");
  assert.equal(p.stop([says("skip ui-check"), ...calls("Edit", p.edit("src/Menu.tsx"))]).decision, "");
});

test("a skill with a dot in its name is skipped by its whole name only", () => {
  const p = setup(RULE("uses: my.check · gate: before") + RULE("uses: my · gate: before", "P-3"));
  for (const s of ["my", "my.check"]) p.file(`claude/skills/${s}/SKILL.md`, `---\nname: ${s}\n---\n`);
  const held = (m: string) => p.write("src/a.ts", [says(m)]).text.match(/`my(\.check)?` skill/g) ?? [];
  assert.deepEqual(held("Skip my.check.\nThen go on."), ["`my` skill"]);
  assert.deepEqual(held("skip my.check"), ["`my` skill"]);
  assert.deepEqual(held("skip my."), ["`my.check` skill"]);
  assert.deepEqual(held("skip my.check\nskip my"), []);
});

test("the words from anyone else, quoted or inside a sentence don't open it", () => {
  const p = setup(BEFORE);
  const skip = "skip test-first";
  for (const [why, e] of Object.entries({
    agent: [{ type: "assistant", message: { role: "assistant", content: [{ type: "text", text: skip }] } }],
    tool: calls("Bash", { command: skip }),
    notification: [says(skip, "task-notification")],
    peer: [says(skip, "peer")],
    midWorkPeer: [midWork(skip, "peer")],
    summary: [{ type: "user", isCompactSummary: true, message: { role: "user", content: skip } }],
    paste: [says(`look at this\n<pasted_content id="1">\n${skip}\n</pasted_content id="1">`)],
    quote: [says(`> ${skip}\n\nwhat is this`)],
    code: [says("```\n" + skip + "\n```")],
    negated: [says(`don't ${skip}`)],
    curly: [says(`don’t ${skip}`)],
    asked: [says(`should we ${skip}?`)],
    longer: [says(`${skip}-extra`)],
    system: [{ type: "user", promptSource: "system", message: { role: "user", content: skip } }],
    unknown: [{ type: "user", message: { role: "user", content: skip } }],
  })) assert.equal(p.write("src/a.ts", e).decision, "deny", why);
  // What the agent tells its subagent is the agent's word.
  p.file("log/subagents/agent-a1.jsonl", JSON.stringify({ type: "user", promptSource: "sdk", message: { role: "user", content: skip } }));
  assert.equal(p.write("src/a.ts", [], { agent_id: "a1" }).decision, "deny", "subagent");
});

// 6. Nothing locks the work
test("a skill that isn't installed is told and holds nothing", () => {
  const p = setup(RULE("uses: gone · gate: before"));
  assert.match(p.prompt().text, /P-1.*`gone`.*isn't installed/s);
  assert.equal(p.write("src/a.ts").decision, "");
});

test("a gate on a plugin's skill is told and holds nothing, because the hook can't see if it is installed", () => {
  const p = setup(RULE("uses: some-plugin:check · gate: before"));
  assert.match(p.prompt().text, /P-1.*`some-plugin:check`.*gate/s);
  assert.equal(p.write("src/a.ts").decision, "");
  assert.match(setup(RULE("uses: some-plugin:check")).prompt().text, /P-1: New code.*→ `some-plugin:check`/, "without a gate the rule works");
});

test("a rule with a wrong gate or without a skill is told and holds nothing", () => {
  for (const meta of ["uses: test-first · gate: sometimes", "gate: before"]) {
    const p = setup(RULE(meta));
    assert.match(p.prompt().text, /P-1.*gate/s, meta);
    assert.equal(p.write("src/a.ts").decision, "", meta);
  }
});

test("a wrong project rule is told and leaves the personal one for the same skill in place", () => {
  const p = setup(BEFORE, RULE("uses: test-first · gate: sometimes", "R-1"));
  assert.equal(p.write("src/a.ts").decision, "deny");
  assert.match(p.prompt().text, /R-1[^\n]*the rule holds nothing/);
});

test("an unreadable transcript is told and holds nothing; a half-written last line is skipped", () => {
  const p = setup(BEFORE + AFTER);
  const r = p.write("src/a.ts", [], { transcript_path: join(p.root, "gone.jsonl") });
  assert.equal(r.decision, "");
  assert.match(r.text, /transcript.*P-1/s);
  const end = p.stop([], { transcript_path: join(p.root, "gone.jsonl") });
  assert.equal(end.decision, "");
  assert.match(end.text, /transcript.*P-2/s);
  p.file("half.jsonl", ran("test-first").map((e) => JSON.stringify(e)).join("\n"));
  appendFileSync(join(p.root, "half.jsonl"), '\n{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Skill"');
  assert.equal(p.write("src/a.ts", [], { transcript_path: join(p.root, "half.jsonl") }).decision, "");
});

// The skills devmind ships say which files they are for.
const shipped = join(import.meta.dirname, "../templates/skills");

test("test-first holds code and frees what its own text lists as exceptions", () => {
  const p = setup(BEFORE);
  cpSync(join(shipped, "test-first/SKILL.md"), join(p.root, "claude/skills/test-first/SKILL.md"));
  for (const f of ["src/a.ts", "src/Menu.tsx", "Orders/Order.cs", "app/models.py", "main.go", "tools/run.mts", "latest.ts"]) assert.equal(p.write(f).decision, "deny", f);
  const listed = readFileSync(join(shipped, "test-first/SKILL.md"), "utf8").split("Default exceptions:")[1].split("A project can edit")[0].match(/`([^`]+)`/g)!.map((g) => g.replace(/`/g, "").replace(/\*/g, "x"));
  assert.ok(listed.length > 15);
  for (const f of [...listed, "src/a.test.ts", "Shop.Tests/CartTests.cs", "tests/test_cart.py", "cart_test.go", "yarn.lock", "logo.svg"]) assert.equal(p.write(f).decision, "", f);
});

test("a11y-check is for what the user sees", () => {
  const p = setup(RULE("uses: a11y-check · gate: after"));
  cpSync(join(shipped, "a11y-check"), join(p.root, "claude/skills/a11y-check"), { recursive: true });
  for (const f of ["src/Menu.tsx", "Pages/Index.cshtml", "app/templates/a.html", "src/a.css", "Menu.vue"]) assert.equal(p.stop(calls("Write", p.edit(f))).decision, "block", f);
  for (const f of ["src/server.ts", "Orders/Order.cs", "src/Menu.test.tsx", "README.md"]) assert.equal(p.stop(calls("Write", p.edit(f))).decision, "", f);
});

test("only a whole, valid value makes a gate", () => {
  for (const gate of ["before later", "before, after", "`before`"]) {
    const p = setup(RULE(`uses: test-first · gate: ${gate}`));
    assert.equal(p.write("src/a.ts").decision, "", gate);
    assert.ok(p.prompt().text.includes(`gate: ${gate}`), `reported: ${gate}`);
  }
  for (const skill of ["..", ".", "test-first and more"]) {
    const p = setup(RULE(`uses: ${skill} · gate: before`));
    p.file("claude/SKILL.md", "---\nname: x\n---\n");
    p.file("claude/skills/SKILL.md", "---\nname: x\n---\n");
    assert.equal(p.write("src/a.ts").decision, "", skill);
    assert.match(p.prompt().text, /no valid `uses/, skill);
  }
  const p = setup("- **P-1** (2026-01-15) New code starts with its test.\n  gate: before\n  uses: test-first\n");
  assert.equal(p.write("src/a.ts").decision, "deny", "each on its own line");
});

test("an example in a skill or a rule file is not read as a setting", () => {
  const p = setup(BEFORE);
  p.file("claude/skills/test-first/SKILL.md", '---\nname: test-first\ndescription: Tests first.\n---\n\n```yaml\n---\nmetadata:\n  files: "*.css"\n---\n```\n');
  assert.equal(p.write("src/a.ts").decision, "deny");
  p.file("claude/skills/test-first/SKILL.md", '---\n---\n\n```yaml\nmetadata:\n  files: "*.css"\n---\n```\n');
  assert.equal(p.write("src/a.ts").decision, "deny", "empty front matter");
  assert.equal(setup("````markdown\n```\n" + BEFORE + "```\n````\n").write("src/a.ts").decision, "", "a shorter fence inside");
  for (const fence of ["```", "~~~~", "  ```"]) {
    const q = setup(`${fence}markdown\n${BEFORE}${fence}\n`);
    assert.equal(q.write("src/a.ts").decision, "", fence);
    assert.equal(q.prompt().text, "", fence);
    assert.equal(setup(`${fence}markdown\n${fence} text\n${BEFORE}${fence}\n`).write("src/a.ts").decision, "", `text after ${fence} closes nothing`);
    assert.equal(setup(`${fence}markdown\n${BEFORE}`).write("src/a.ts").decision, "", `unclosed ${fence}`);
    assert.equal(setup(`${fence}markdown\nexample\n${fence}\n${BEFORE}`).write("src/a.ts").decision, "deny", `after ${fence}`);
  }
});

test("skip opens the gate only on a line of its own", () => {
  const p = setup(BEFORE);
  for (const s of ['Explain the phrase "skip test-first".', "The hook says `skip test-first`.", '"skip test-first"', "`skip test-first`", "«skip test-first» yazınca ne oluyor", "What does `run it and\nskip test-first` mean", "Should we skip test-first, e.g. for docs?", "skip test-first?", "skip test-first yazarsam ne olur", "- > skip test-first", "- skip test-first", "    skip test-first", "It's fine, skip test-first", "skip\ntest-first"]) assert.equal(p.write("src/a.ts", [says(s)]).decision, "deny", s);
  assert.match(p.write("src/a.ts").text, /"skip test-first" on a line of its own/);
});

test("a transcript line with spaces between its fields counts", () => {
  const p = setup(BEFORE);
  p.file("spaced.jsonl", ran("test-first").map((e) => JSON.stringify(e, null, 1).replace(/\n\s*/g, " ")).join("\n") + "\n");
  assert.equal(p.write("src/a.ts", [], { transcript_path: join(p.root, "spaced.jsonl") }).decision, "");
});
