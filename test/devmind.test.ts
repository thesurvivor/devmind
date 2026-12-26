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
  spawnSync(process.execPath, ["--no-warnings", script, ...args], { cwd: root, input, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: root, DEVMIND_HOME: join(root, "personal") } });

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

// A repo on a work branch, with the personal layer's guard.json when given. `ask` answers what the guard says to a command.
function guarded(setting?: string) {
  const root = install();
  const git = (...args: string[]) => assert.equal(spawnSync("git", ["-C", root, ...args]).status, 0, args.join(" "));
  git("init", "-q", "-b", "main");
  git("switch", "-q", "-c", "feat/x");
  mkdirSync(join(root, "personal"));
  if (setting !== undefined) writeFileSync(join(root, "personal/guard.json"), setting);
  const ask = (command: string, cwd = root) => {
    const r = run(root, ".claude/hooks/devmind-guard.mts", [], JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd }));
    assert.equal(r.status, 0, `the guard failed on: ${command}\n${r.error ?? r.stderr}`);
    const out = r.stdout.trim();
    return out ? JSON.parse(out).hookSpecificOutput.permissionDecision : null;
  };
  return { root, git, ask };
}
const OFF = '{ "askBeforeCommitAndPush": false }';

test("the personal setting lets commits and pushes on a work branch through", () => {
  const { ask } = guarded(OFF);
  for (const c of ["git commit -m x", "git push", "git push -q -u origin feat/x 2>&1 | tail -3", "git add . && git commit -m x && git push", "npm test\ngit commit -m x\ngit push",
    "git push origin HEAD", "git push origin @", "(git push)", "git commit -m 'Fix (again)'", "git push --follow-tags", "cat > a.sh <<'E'\ngit push origin main\nE", "git push origin HEAD:refs/heads/feat/x", "git push origin --delete feat/old", "git commit -q -F - <<'E'\nFix it\n\ngit push origin main is what broke it\nE\ngit push"])
    assert.equal(ask(c), null, c);
});

test("without the setting commits and pushes ask as before", () => {
  const { ask } = guarded();
  for (const c of ["git commit -m x", "git push", "git push origin feat/x"]) assert.equal(ask(c), "ask", c);
});

test("with the setting on, main, force pushes and the other gates still ask", () => {
  const { ask, git } = guarded(OFF);
  for (const c of ["git push origin main", "git push origin HEAD:main", "git push origin feat/x:refs/heads/main", "git push origin feat/x main", "git push origin :main", "git push --all", "git push --mirror",
    "git push --force", "git push -f origin feat/x", "git push -uf origin feat/x", "git push --force-with-lease", "git push origin +feat/x", 'git push origin "$B"',
    "git push origin heads/main", "git push origin 'refs/heads/*:refs/heads/*'", "git push origin {main,feat/x}", "(git push origin main)", "for r in origin; do git push $r main; done", "if true; then git push origin main; fi",
    "bash <<'E'\ngit push origin main\nE", "cat <<< E\ngit push origin main\nE", "git switch main && git commit -m x", "git checkout main\ngit push",
    "git reset --hard", "git clean -fd", "git restore .", "rm -r src", "npm install left-pad"]) assert.equal(ask(c), "ask", c);
  git("switch", "-q", "-C", "main");
  for (const c of ["git commit -m x", "git push", "git push -u origin HEAD", "git checkout notes.md && git commit -m x"]) assert.equal(ask(c), "ask", `on main: ${c}`);
  assert.equal(ask("git switch -c feat/y && git commit -m x && git push -u origin feat/y"), null);
});

test("the default branch of the remote counts as main, whatever its name", () => {
  const { ask, git } = guarded(OFF);
  git("symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/develop");
  assert.equal(ask("git push origin develop"), "ask");
  assert.equal(ask("git push origin feat/x"), null);
  git("remote", "add", "up", "../up");
  git("symbolic-ref", "refs/remotes/up/HEAD", "refs/remotes/up/trunk");
  assert.equal(ask("git push up trunk"), "ask", "another remote's default branch");
});

test("a push without a branch follows the git settings", () => {
  const push = (config: string[][], command = "git push") => {
    const { ask, git } = guarded(OFF);
    for (const c of config) git("config", ...c);
    return ask(command);
  };
  const toMain = ["remote.up.push", "refs/heads/feat/x:refs/heads/main"];
  for (const c of ["git push", "git push up", "git push -u up", "git push -o ci.skip up"]) assert.equal(push([toMain], c), "ask", c);
  assert.equal(push([toMain], "git push origin"), null, "another remote's setting");
  assert.equal(push([toMain], "git push up feat/x"), null, "the branch is named");
  assert.equal(push([["remote.up.push", "HEAD"]]), null, "a setting that names the work branch");
  assert.equal(push([["remote.up.push", "+HEAD"]]), "ask", "a forced push in the setting");
  assert.equal(push([["remote.up.mirror", "true"]]), "ask", "mirror");
  assert.equal(push([["push.default", "matching"]]), "ask", "matching");
  assert.equal(push([["push.default", "upstream"]]), "ask", "upstream, none set");
  assert.equal(push([["push.default", "upstream"], ["branch.feat/x.merge", "refs/heads/main"]]), "ask", "upstream is main");
  assert.equal(push([["push.default", "upstream"], ["branch.feat/x.merge", "refs/heads/feat/x"]]), null, "upstream is the work branch");
  assert.equal(push([["push.default", "simple"], ["branch.feat/x.merge", "refs/heads/main"]]), null, "simple never pushes to another name");
  assert.equal(push([], "git -c push.default=matching push"), "ask", "a setting given in the command");
});

test("the setting inside the project is ignored", () => {
  const { ask, root } = guarded();
  for (const p of ["guard.json", ".devmind/guard.json", ".claude/guard.json"]) writeFileSync(join(root, p), OFF);
  assert.equal(ask("git commit -m x"), "ask");
});

test("a broken setting or a wrong value keeps asking", () => {
  for (const s of ["", "{ askBeforeCommitAndPush: false", "null", "[]", '{ "askBeforeCommitAndPush": "false" }', '{ "askBeforeCommitAndPush": 0 }', '{ "askBeforeCommitAndPush": true }', '{ "askBeforeCommit": false }'])
    assert.equal(guarded(s).ask("git commit -m x"), "ask", s);
});

test("the guard sees a commit or push on a later line and behind git's own options", () => {
  const { ask } = guarded();
  for (const c of ["npm test\ngit commit -m x", "npm test\ngit push", "git -C . commit -m x", 'git -C "my dir" push', "git -c user.name=x commit -m x", "git --no-pager push", "GIT_EDITOR=true git commit", "git \\\n  push"])
    assert.equal(ask(c), "ask", c);
  for (const c of ["cat > notes.md <<'END-OF'\ntext\nEND-OF\ngit push", "bash <<'END-OF'\ngit push\nEND-OF"]) assert.equal(ask(c), "ask", c);
  for (const c of ["git log --grep push", "git status\ngit diff", "cat > notes.md <<'E'\ngit push\nE", "git stash push",
    "cat > notes.md <<'END-OF'\ngit push\nEND-OF", 'cat > notes.md <<"the end"\ngit push\nthe end', "cat > notes.md <<END.1\ngit push\nEND.1", "cat > notes.md <<'END'\nEND of story\ngit push\nEND", "cat > notes.md <<'END'\n  END\ngit push\nEND", "cat > notes.md <<-'END'\n\tgit push\n\tEND"]) assert.equal(ask(c), null, c);
});

test("the branch is the one of the directory the command runs in", () => {
  const { ask, root } = guarded(OFF);
  const other = join(root, "other");
  assert.equal(spawnSync("git", ["init", "-q", "-b", "main", other]).status, 0);
  for (const c of ["cd other && git commit -m x", `git -C ${other} push`, "git -C other commit -m x", "cd gone && git commit -m x", 'cd "$D" && git push']) assert.equal(ask(c), "ask", c);
  assert.equal(ask("git commit -m x", other), "ask");
  assert.equal(ask(`cd ${root} && git commit -m x`, other), null);
  assert.equal(ask("git switch -c feat/y && git -C other commit -m x"), "ask", "a branch opened in another repo");
  assert.equal(ask("git -C other switch -c feat/y && git -C other commit -m x"), null);
  assert.equal(ask("git switch main && cd .devmind && git commit -m x"), "ask", "a subfolder is the same repo");
  assert.equal(ask('cd "$A" && git switch -c feat/y && cd "$B" && git commit -m x'), "ask", "two folders the guard can't read");
});

test("a folder or argument that looks like a value keeps its name", () => {
  const { ask, root } = guarded(OFF); // the root is on feat/x
  for (const [dir, branch] of [["p=work", "feat/y"], ["p=x", "main"], ["q=main", "main"], ["q=x", "feat/y"]]) assert.equal(spawnSync("git", ["init", "-q", "-b", branch, join(root, dir)]).status, 0);
  for (const c of ["git -C p=work commit -m x", "cd p=work && git commit -m x", "A=b git -C p=work commit -m x", 'echo "a" && git -C p=work commit -m x']) assert.equal(ask(c), null, c);
  for (const c of ["git -C q=main commit -m x", "cd q=main && git commit -m x", "env A=b git -C q=main commit -m x"]) assert.equal(ask(c), "ask", c);
});

test("quotes inside a value that runs git keep an argument together", () => {
  const { ask, root } = guarded(OFF);
  for (const [dir, branch] of [["two words", "main"], ["work (new)", "feat/y"]]) assert.equal(spawnSync("git", ["init", "-q", "-b", branch, join(root, dir)]).status, 0);
  for (const c of ['OUT=$(git -C "two words" commit -m x)', `OUT="$(git -C 'two words' commit -m x 2>&1)"`, 'OUT=`git -C "two words" commit -m x`', 'OUT="`git -C \\"two words\\" commit -m x`"',
    'OUT="a $(git -C "two words" push) b"', 'OUT=$(GH_TOKEN=$(gh auth token) git push origin main)', 'OUT=$(echo $(git -C "two words" push))', 'OUT=$(git status) && B=$(git -C "two words" push)', "OUT=$(git commit -m x) git push origin main"]) {
    assert.equal(ask(c), "ask", c);
    assert.equal(guarded().ask(c), "ask", `without the setting: ${c}`);
  }
  for (const c of ['OUT=$(git -C "work (new)" commit -m x)', 'OUT=$(git commit -m "push to main")', 'OUT="$(git push origin "feat/x" 2>&1)"']) assert.equal(ask(c), null, c);
});

test("a branch switch counts only when the command can't go on without it", () => {
  const { ask, git } = guarded(OFF);
  const unsure = ["git switch gone; git commit -m x", "git switch gone; cd .devmind; git commit -m x", "git switch gone\ngit commit -m x", "git switch gone || git commit -m x", "git switch gone | tail -1 && git commit -m x",
    "git switch gone && npm test; git commit -m x", "git switch gone && git switch -c feat/y; git push",
    "true || git switch -c feat/y && git commit -m x", "true || (cd .devmind && git switch -c feat/y) && git commit -m x", "true || (cd .devmind; git switch -c feat/y) && git commit -m x",
    "true || { cd .devmind && git switch -c feat/y; } && git commit -m x", "! git switch gone && git commit -m x", "git switch gone || git switch -c feat/y && git commit -m x"];
  for (const c of unsure) assert.equal(ask(c), null, `on a work branch: ${c}`);
  assert.equal(ask("git switch main; git commit -m x"), "ask");
  assert.equal(ask("git switch - && git commit -m x"), "ask", "the branch before this one can be main");
  assert.equal(ask("git checkout - && git commit -m x"), "ask", "the same with checkout");
  git("switch", "-q", "-C", "main");
  for (const c of unsure) assert.equal(ask(c), "ask", `on main: ${c}`);
  for (const c of ["git switch -c feat/y && git commit -m x", "git switch -c feat/y &&\n  git add . && git commit -m x", "npm test; git switch -c feat/y && git push", "git switch -c feat/y && git commit -m x && git push || (echo failed)"]) assert.equal(ask(c), null, c);
});

test("a cd counts only when the command can't go on without it", () => {
  const { ask, git, root } = guarded(OFF); // the root is on feat/x, `other` inside it on main
  const other = join(root, "other");
  assert.equal(spawnSync("git", ["init", "-q", "-b", "main", other]).status, 0);
  const unsure = ["if true; then :; elif cd ..; then :; fi; git commit -m x", "true || cd .. && git commit -m x", "false && cd ..; git commit -m x", "(cd .. && ls); git commit -m x", "cd .. | cat; git commit -m x",
    "if false; then\ncd ..\nfi\ngit commit -m x", "cd ..; git push", "cd ..; cd personal && git commit -m x; git push", `npm test && cd ${root}/personal && cd ${root}; git commit -m x`];
  for (const c of unsure) assert.equal(ask(c, other), "ask", c);
  for (const c of ["cd .. && git commit -m x", "cd .. && ls && git push", `ls; cd ${root} && git commit -m x`, "cd ..\ngit switch -c feat/y && git commit -m x"]) assert.equal(ask(c, other), null, c);
  assert.equal(ask("cd ..; git switch -c feat/y && cd other && git commit -m x", other), "ask", "the switch was in the other repo");
  for (const c of ["cd personal; git commit -m x", "(cd personal && ls); git push", "cd personal\nls\ncd ..\ngit commit -m x"]) assert.equal(ask(c), null, `one repo: ${c}`);
  assert.equal(spawnSync("git", ["init", "-q", "--bare", "-b", "main", join(root, "bare.git")]).status, 0);
  for (const c of ["cd bare.git; git push", "cd bare.git && git push"]) assert.equal(ask(c), "ask", `a bare repo on main: ${c}`);
  assert.equal(ask(`${"cd personal; ".repeat(40)}git commit -m x`), "ask", "too many folders to check");
  git("switch", "-q", "-C", "main");
  assert.equal(ask("cd personal; git switch -c feat/y && git commit -m x"), null);
});

test("the guard reads past if, while and until", () => {
  const { ask, git } = guarded(OFF);
  for (const c of ["if git push origin main; then echo ok; fi", "if ! git push origin main; then echo no; fi", "until git push origin main; do sleep 1; done", "while git push origin main; do :; done",
    "if false; then :; elif git push origin main; then :; fi", "if git switch main; then git commit -m x; fi"]) assert.equal(ask(c), "ask", c);
  for (const c of ["if git push; then echo ok; fi", "until git push origin feat/x; do sleep 1; done"]) assert.equal(ask(c), null, c);
  git("switch", "-q", "-C", "main");
  assert.equal(ask("if git switch -c feat/y && git commit -m x; then echo ok; fi"), null);
  assert.equal(ask("if ! git switch gone && git commit -m x; then echo ok; fi"), "ask");
  assert.equal(guarded().ask("if git commit -m x; then echo ok; fi"), "ask", "without the setting");
});

test("the guard reads past a value with spaces in it and past env, sudo, time and command", () => {
  const { ask, git } = guarded(OFF);
  const before = ["GH_TOKEN=$(gh auth token) ", 'GH_TOKEN="$(gh auth token --user "$U")" ', "GH_TOKEN=`gh auth token` ", 'NOTE=a" b" ', "D=a\\ b ", 'NOTE="a; b" ', 'NOTE="a \\" b" ', "D=${X:-a b} ", "A=$(a | b) B=$(c && d) ",
    "env A=b ", "env -i A=b ", "env -u GH_TOKEN ", "sudo ", "sudo -u me ", "time ", "time -p ", "command ", "A=$(gh auth token) time env B=c "];
  const silent = before.filter((b) => ask(`${b}git push origin main`) !== "ask");
  assert.deepEqual(silent, []);
  for (const b of before) assert.equal(ask(`${b}git push origin feat/x`), null, `work branch: ${b}`);
  for (const c of ["OUT=$(git push origin main 2>&1)", 'OUT="$(git push origin main)"', "OUT=`git push origin main`", "if OUT=$(git push origin main); then :; fi", 'git commit -m "set A=b" && git push origin main && echo "done"',
    "env GIT_DIR=../two/.git git commit -m x", "GIT_DIR=$(ls -d ../two/.git) git commit -m x"]) assert.equal(ask(c), "ask", c);
  for (const c of ["OUT=$(git push origin feat/x 2>&1)", 'NOTE="git push origin main" npm test', "SHA=$(git rev-parse HEAD) && git push", 'git commit -m "time git push origin main"', "command -v git", "time npm test"]) assert.equal(ask(c), null, c);
  git("switch", "-q", "-C", "main");
  assert.equal(ask("GIT_AUTHOR_DATE=$(date -r notes.md) git commit -m x"), "ask", "on main");
  assert.equal(guarded().ask("GH_TOKEN=$(gh auth token) git push"), "ask", "without the setting");
});

test("a commit or push that points git at another repo asks", () => {
  const { ask, git, root } = guarded(OFF);
  for (const o of ["--git-dir=../two/.git", "--git-dir ../two/.git", '--git-dir "../two/.git"', "--work-tree=../two", "--work-tree ../two", "--no-pager --git-dir=../two/.git"])
    for (const c of ["commit -m x", "push"]) assert.equal(ask(`git ${o} ${c}`), "ask", `${o} ${c}`);
  assert.equal(ask("GIT_DIR=../two/.git git commit -m x"), "ask");
  assert.equal(ask('NOTE="a b" GIT_DIR=../two/.git git commit -m x'), "ask");
  assert.equal(ask("GIT_WORK_TREE=../two git commit -m x"), "ask");
  assert.equal(ask("git --git-dir=.git switch main && git commit -m x"), "ask", "the switch can be in this repo");
  for (const c of ["git --git-dir=../two/.git log", "git commit -m 'Explain --git-dir'", "git commit -m 'Set GIT_DIR=x'", "git -c user.name=--git-dir commit -m x", 'NOTE="GIT_DIR=x" git commit -m x']) assert.equal(ask(c), null, c);
  const odd = join(root, "x--work-tree");
  assert.equal(spawnSync("git", ["init", "-q", "-b", "feat/z", odd]).status, 0);
  assert.equal(ask("git -C x--work-tree commit -m x"), null, "a folder's name");
  git("switch", "-q", "-C", "main");
  assert.equal(ask("git --git-dir=../two/.git switch -c feat/y && git commit -m x"), "ask", "the switch was in the other repo");
  assert.equal(guarded().ask("git --git-dir ../two/.git commit -m x"), "ask", "without the setting");
});

test("a shell command that names the setting's file asks", () => {
  const { ask, root } = guarded(OFF);
  for (const f of ["~/.devmind/guard.json", join(root, "personal/guard.json"), '"$DEVMIND_HOME/guard.json"']) assert.equal(ask(`echo '{}' > ${f}`), "ask", f);
  assert.equal(ask("cd ~/.devmind && echo '{}' > guard.json"), "ask");
  assert.equal(ask("cat src/route-guard.json"), null, "another file");
  assert.equal(ask("cat > notes.md <<'E'\nSee ~/.devmind/guard.json\nE"), null);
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
