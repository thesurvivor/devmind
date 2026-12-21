// Installs the templates into a throwaway project the way the install prompt does, then checks
// the memory graph and the Claude Code guard against it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, appendFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const repo = join(import.meta.dirname, "..");

function install(): string {
  const root = mkdtempSync(join(tmpdir(), "devmind-"));
  cpSync(join(repo, "templates/project"), join(root, ".devmind"), { recursive: true });
  cpSync(join(repo, "adapters/claude-code/hooks"), join(root, ".claude/hooks"), { recursive: true });
  return root;
}

const run = (root: string, script: string, args: string[] = [], input = "") =>
  spawnSync(process.execPath, ["--no-warnings", script, ...args], { cwd: root, input, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: root } });

const decisions = (root: string, body: string) => appendFileSync(join(root, ".devmind/semantic/decisions.md"), body);

test("fresh install passes the check", () => {
  const r = run(install(), ".devmind/tools/graph.mts", ["check"]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /memory graph ok: 0 entries/);
});

test("check reports duplicates, broken links, missing paths and sessions", () => {
  const root = install();
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, ".devmind/episodic/sessions/2026-01-15-auth.md"), "# auth\n");
  decisions(root, [
    "- **AD-1** (2026-01-15) Good entry.",
    "  affects: src/ · depends: — · source: 2026-01-15-auth",
    "- **AD-1** (2026-01-16) Same id again.",
    "  affects: gone/ · depends: AD-9 · source: 2026-01-16-missing",
    "- **AD-2** (2026-01-17) No meta line.",
    "",
  ].join("\n"));
  const r = run(root, ".devmind/tools/graph.mts", ["check"]);
  assert.equal(r.status, 1);
  for (const msg of ["AD-1: defined twice", "depends on AD-9", "affects gone/", "source session 2026-01-16-missing", "AD-2: missing"])
    assert.ok(r.stdout.includes(msg), `expected "${msg}" in:\n${r.stdout}`);
});

test("check fails when working memory passes its budget", () => {
  const root = install();
  appendFileSync(join(root, ".devmind/working/current.md"), "x".repeat(6000));
  const r = run(root, ".devmind/tools/graph.mts", ["check"]);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /current\.md: \d+ characters, budget 6000/);
});

test("who lists the decisions that cover a path", () => {
  const root = install();
  mkdirSync(join(root, "src/auth"), { recursive: true });
  writeFileSync(join(root, ".devmind/episodic/sessions/2026-01-15-auth.md"), "# auth\n");
  decisions(root, "- **AD-1** (2026-01-15) Sessions live in SQLite.\n  affects: src/auth/ · depends: — · source: 2026-01-15-auth\n");
  assert.match(run(root, ".devmind/tools/graph.mts", ["who", "src/auth/session.ts"]).stdout, /AD-1 .*Sessions live in SQLite/);
});

test("guard asks, denies or informs where it should", () => {
  const root = install();
  mkdirSync(join(root, "src/auth"), { recursive: true });
  writeFileSync(join(root, ".devmind/episodic/sessions/2026-01-15-auth.md"), "# auth\n");
  decisions(root, "- **AD-1** (2026-01-15) Sessions live in SQLite.\n  affects: src/auth/ · depends: — · source: 2026-01-15-auth\n");
  const guard = (tool_name: string, tool_input: object) => {
    const out = run(root, ".claude/hooks/devmind-guard.mts", [], JSON.stringify({ tool_name, tool_input })).stdout.trim();
    return out ? JSON.parse(out).hookSpecificOutput : null;
  };
  assert.equal(guard("Bash", { command: "git add . && git commit -m x" }).permissionDecision, "ask");
  assert.equal(guard("Bash", { command: "npm install left-pad" }).permissionDecision, "ask");
  assert.equal(guard("Bash", { command: "npm install" }), null);
  assert.equal(guard("Write", { file_path: join(root, ".devmind/semantic/lessons.md") }).permissionDecision, "deny");
  assert.equal(guard("Edit", { file_path: "AGENTS.md" }).permissionDecision, "ask");
  assert.match(guard("Edit", { file_path: "src/auth/session.ts" }).additionalContext, /AD-1/);
  assert.equal(guard("Edit", { file_path: "README.md" }), null);
});

test("guard lets a commit and push through when the message being answered asks for both", () => {
  const root = install();
  const transcript = join(root, "t.jsonl");
  const say = (text: string, extra: object = {}) =>
    writeFileSync(transcript, [
      { type: "user", promptId: "p0", origin: { kind: "human" }, message: { content: "commit et ve pushla" } },
      { type: "user", promptId: "p1", origin: { kind: "human" }, message: { content: text }, ...extra },
      { type: "user", promptId: "p1", message: { content: [{ type: "tool_result", content: "commit et ve pushla" }] } },
    ].map((e) => JSON.stringify(e)).join("\n") + "\n");
  const push = (input: object = {}) => {
    const out = run(root, ".claude/hooks/devmind-guard.mts", [], JSON.stringify({
      tool_name: "Bash", tool_input: { command: "git commit -m x && git push" }, transcript_path: transcript, prompt_id: "p1", ...input,
    })).stdout.trim();
    return out ? JSON.parse(out).hookSpecificOutput.permissionDecision : null;
  };
  for (const ok of ["commit et ve pushla", "1. hookları kur\n2. commit et pushla pr aç", "commit et pushla ve pr aç", "Commit and push."]) {
    say(ok);
    assert.equal(push(), null, ok);
  }
  for (const no of ["commit et ama pushlama", "commit et ve pushla?", "don't commit and push yet", "pushla", "hookları kur",
    "README'ye \"commit and push\" örneğini ekle", "commit et ve pushla dediğimde guard sessiz kalıyor",
    "Add this example to the README:\n```\ncommit and push\n```", "README örneği:\n> commit et ve pushla", "unclosed example:\n```\ncommit and push", "longer fence:\n````\n```\ncommit et ve pushla\n````",
    "mixed closer:\n```\n```~\ncommit and push\n```"]) {
    say(no);
    assert.equal(push(), "ask", no);
  }
  say("commit et ve pushla");
  assert.equal(push({ prompt_id: "p2" }), "ask", "a prompt not in the transcript yet");
  assert.equal(push({ agent_id: "a1" }), "ask", "a subagent");
  say("commit et ve pushla", { origin: { kind: "task-notification" } });
  assert.equal(push(), "ask", "not typed by the developer");
});

test("stop check sends the agent back once when the graph is broken", () => {
  const root = install();
  decisions(root, "- **AD-1** (2026-01-15) No meta line.\n");
  const stop = (input: object) => run(root, ".claude/hooks/devmind-stop-check.mts", [], JSON.stringify(input)).stdout.trim();
  assert.equal(JSON.parse(stop({})).decision, "block");
  assert.equal(stop({ stop_hook_active: true }), "");
});

test("works in a project whose package.json says commonjs", () => {
  const root = install();
  writeFileSync(join(root, "package.json"), JSON.stringify({ type: "commonjs" }));
  const r = run(root, ".devmind/tools/graph.mts", ["check"]);
  assert.equal(r.status, 0, r.stderr);
});
