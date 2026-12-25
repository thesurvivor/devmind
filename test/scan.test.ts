// Installs the personal layer and two projects into a throwaway home, then runs the scan the way
// the session routine does.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const repo = join(import.meta.dirname, "..");
const roots: string[] = [];
after(() => roots.forEach((r) => rmSync(r, { recursive: true, force: true })));

function setup(sessions: Record<string, Record<string, string>>, candidates: string) {
  const root = mkdtempSync(join(tmpdir(), "devmind-scan-"));
  roots.push(root);
  const home = join(root, ".devmind");
  cpSync(join(repo, "templates/personal"), home, { recursive: true });
  const projects: string[] = [];
  for (const [name, files] of Object.entries(sessions)) {
    const dir = join(root, name, ".devmind/episodic/sessions");
    mkdirSync(dir, { recursive: true });
    for (const [f, body] of Object.entries(files)) writeFileSync(join(dir, f), body);
    projects.push(`- \`${join(root, name)}\` (since 2026-01-01)`);
  }
  writeFileSync(join(home, "projects.md"), `# Projects\n\n${projects.join("\n")}\n`);
  writeFileSync(join(home, "candidates.md"), `${readFileSync(join(home, "candidates.md"), "utf8")}\n${candidates}`);
  return home;
}

const scan = (home: string) =>
  spawnSync(process.execPath, ["--no-warnings", join(home, "tools/scan.mts")], { encoding: "utf8", env: { ...process.env, DEVMIND_HOME: home } });
const proposals = (home: string) => readdirSync(join(home, "proposals")).filter((f) => f.endsWith(".md"));

const C1 = "- **C-1** (2026-01-10) Ask before adding a dependency.\n";

test("a correction made in two sessions shows up as one proposal with both sources", () => {
  const home = setup({
    shop: { "2026-01-10-cart.md": "# cart\n\n- Haluk: no new packages without asking. [pattern C-1]\n" },
    blog: { "2026-01-12-rss.md": "# rss\n\n- Removed the rss lib I added; asked first. [pattern C-1]\n" },
  }, C1);
  const r = scan(home);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const files = proposals(home);
  assert.equal(files.length, 1);
  const body = readFileSync(join(home, "proposals", files[0]), "utf8");
  assert.match(body, /Ask before adding a dependency\./);
  assert.match(body, /shop\/2026-01-10-cart: Haluk: no new packages without asking\./);
  assert.match(body, /blog\/2026-01-12-rss: Removed the rss lib/);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"),
    /C-1.*\n  seen: 2 · projects: shop, blog · evidence: shop\/2026-01-10-cart, blog\/2026-01-12-rss\n/);

  // A second run counts again but doesn't write the proposal twice.
  assert.equal(scan(home).status, 0);
  assert.equal(proposals(home).length, 1);
});

test("one sighting stays a candidate; evidence logged by hand counts", () => {
  const home = setup({ shop: { "2026-01-10-cart.md": "- no new packages [pattern C-1]\n" } }, C1);
  assert.equal(scan(home).status, 0);
  assert.equal(proposals(home).length, 0);

  // A sighting in a project without session files, logged by the agent in candidates.md.
  const path = join(home, "candidates.md");
  writeFileSync(path, readFileSync(path, "utf8").replace("evidence: shop/2026-01-10-cart", "evidence: shop/2026-01-10-cart, cli/2026-01-11-flags"));
  assert.equal(scan(home).status, 0);
  assert.equal(proposals(home).length, 1);
});

test("a comma inside a note on hand-logged evidence doesn't split it into two sightings", () => {
  const home = setup({ shop: { "2026-01-10-cart.md": "# cart\n" } },
    `${C1}  seen: 1 · projects: cli · evidence: cli/conversation 2026-01-11 (no session files, so logged by hand)\n`);
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"),
    /C-1.*\n  seen: 1 · projects: cli · evidence: cli\/conversation 2026-01-11 \(no session files, so logged by hand\)\n/);
  assert.equal(proposals(home).length, 0);
});

test("a tag quoted in inline code is a mention, not a sighting", () => {
  const home = setup({ shop: { "2026-01-10-cart.md": "- the routine tags lines `[pattern C-n]`\n- a tag looks like `[pattern C-1]`\n" } }, C1);
  const r = scan(home);
  assert.equal(r.status, 0, r.stdout);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /C-1.*\n  seen: 0 /);
});

test("a [pattern] line without a known candidate fails the scan", () => {
  const home = setup({ shop: { "2026-01-10-cart.md": "- something [pattern]\n- other [pattern C-7]\n" } }, C1);
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /without a candidate id: shop\/2026-01-10-cart/);
  assert.match(r.stdout, /no such candidate in candidates.md: shop\/2026-01-10-cart: C-7/);
});

test("an open proposal gets later sources; a decided one is left alone", () => {
  const home = setup({
    shop: { "2026-01-10-cart.md": "- a [pattern C-1]\n- b [pattern C-2]\n", "2026-01-11-pay.md": "- a [pattern C-1]\n- b [pattern C-2]\n" },
  }, C1 + "- **C-2** (2026-01-10) Keep diffs small.\n");
  assert.equal(scan(home).status, 0);
  const [p1, p2] = proposals(home).sort();
  const decided = join(home, "proposals", p2);
  writeFileSync(decided, readFileSync(decided, "utf8").replace("Status: open", "Status: rejected"));
  const before = readFileSync(decided, "utf8");

  writeFileSync(join(home, "..", "shop/.devmind/episodic/sessions/2026-01-12-ship.md"), "- c [pattern C-1]\n- c [pattern C-2]\n");
  const r = scan(home);
  assert.match(r.stdout, new RegExp(`proposal evidence updated: proposals/${p1}`));
  const body = readFileSync(join(home, "proposals", p1), "utf8");
  assert.match(body, /## Evidence \(3 sessions\)[\s\S]*shop\/2026-01-12-ship: c/);
  assert.match(body, /Ask before adding a dependency\./);
  assert.equal(readFileSync(decided, "utf8"), before);
  assert.equal(proposals(home).length, 2);
});

test("every tag on a line counts; malformed ids fail", () => {
  const home = setup({
    shop: { "2026-01-10-cart.md": "- both [pattern C-1] [pattern C-2]\n- bad [pattern C-x]\n" },
  }, C1 + "- **C-2** (2026-01-10) Keep diffs small.\n");
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /C-1: seen 1\nC-2: seen 1/);
  assert.match(r.stdout, /no such candidate in candidates.md: shop\/2026-01-10-cart: C-x/);
});

test("a corrected tag drops its old sighting; hand-logged evidence stays", () => {
  const home = setup({ shop: { "2026-01-10-cart.md": "- x [pattern C-1]\n" } }, C1 + "- **C-2** (2026-01-10) Keep diffs small.\n");
  assert.equal(scan(home).status, 0);
  const cands = join(home, "candidates.md");
  writeFileSync(cands, readFileSync(cands, "utf8").replace("evidence: shop/2026-01-10-cart", "evidence: shop/2026-01-10-cart, cli/2026-01-09-flags"));
  writeFileSync(join(home, "..", "shop/.devmind/episodic/sessions/2026-01-10-cart.md"), "- x [pattern C-2]\n");
  writeFileSync(join(home, "..", "shop/.devmind/episodic/sessions/2026-01-11-pay.md"), "- y [pattern C-1]\n");
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(cands, "utf8"), /C-1.*\n  seen: 2 · projects: cli, shop · evidence: cli\/2026-01-09-flags, shop\/2026-01-11-pay\n/);
});

test("evidence logged by hand before a project had session files survives its first scan", () => {
  const home = setup({ shop: { "2026-01-12-pay.md": "- y [pattern C-1]\n" } },
    `${C1}  seen: 1 · projects: shop · evidence: shop/conversation 2026-01-10 (no session files yet)\n`);
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"),
    /C-1.*\n  seen: 2 · projects: shop · evidence: shop\/conversation 2026-01-10 \(no session files yet\), shop\/2026-01-12-pay\n/);
});

test("a renamed session file is counted once", () => {
  const home = setup({ shop: { "2026-01-10-cart.md": "- x [pattern C-1]\n" } }, C1);
  assert.equal(scan(home).status, 0);
  const sessions = join(home, "..", "shop/.devmind/episodic/sessions");
  rmSync(join(sessions, "2026-01-10-cart.md"));
  writeFileSync(join(sessions, "2026-01-10-checkout.md"), "- x [pattern C-1]\n");
  assert.equal(scan(home).status, 0);
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /C-1.*\n  seen: 1 · projects: shop · evidence: shop\/2026-01-10-checkout\n/);
  assert.equal(proposals(home).length, 0);
});

test("a session file not named YYYY-MM-DD-<topic> is reported, not counted", () => {
  const home = setup({ shop: { "notes.md": "- x [pattern C-1]\n", "meeting notes.md": "- y [pattern C-1]\n" } }, C1);
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /shop\/meeting notes/);
  assert.match(r.stdout + r.stderr, /shop\/notes/);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /C-1.*\n  seen: 0 /);
});

test("two projects with the same folder name fail the scan", () => {
  const home = setup({ "a/shop": { "2026-01-10-cart.md": "- x [pattern C-1]\n" }, "b/shop": { "2026-01-10-cart.md": "- x [pattern C-1]\n" } }, C1);
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /two projects named shop in projects.md/);
});

test("an open proposal follows its evidence down; quoted status text doesn't reopen a decided one", () => {
  const home = setup({
    shop: { "2026-01-10-cart.md": "- a [pattern C-1]\n- Status: open [pattern C-2]\n", "2026-01-11-pay.md": "- b [pattern C-1]\n- b [pattern C-2]\n" },
  }, C1 + "- **C-2** (2026-01-10) Keep diffs small.\n");
  assert.equal(scan(home).status, 0);
  const [p1, p2] = proposals(home).sort();
  const decided = join(home, "proposals", p2);
  writeFileSync(decided, readFileSync(decided, "utf8").replace(/^Status: open/m, "Status: rejected"));
  const before = readFileSync(decided, "utf8");

  const sessions = join(home, "..", "shop/.devmind/episodic/sessions");
  writeFileSync(join(sessions, "2026-01-11-pay.md"), "- b\n- c [pattern C-2]\n");
  assert.equal(scan(home).status, 0);
  const body = readFileSync(join(home, "proposals", p1), "utf8");
  assert.match(body, /## Evidence \(1 sessions\)\n\n- shop\/2026-01-10-cart: a\n$/);
  assert.equal(readFileSync(decided, "utf8"), before);

  writeFileSync(join(sessions, "2026-01-10-cart.md"), "- a\n");
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(join(home, "proposals", p1), "utf8"), /## Evidence \(0 sessions\)\n\n$/);
  assert.equal(proposals(home).length, 2);
});

const S1 = "- **C-1** (2026-01-10) Release a package.\n  kind: skill\n";
const twoSessions = { shop: { "2026-01-10-cart.md": "- [own] tagged, built, published [pattern C-1]\n", "2026-01-11-pay.md": "- [own] same release again [pattern C-1]\n" } };

test("a skill candidate seen in two sessions becomes a skill proposal, not a persona rule", () => {
  const home = setup(twoSessions, S1);
  const r = scan(home);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const [file] = proposals(home);
  const body = readFileSync(join(home, "proposals", file), "utf8");
  assert.match(body, /^# Proposal: C-1 as a skill\n\nStatus: open/);
  assert.doesNotMatch(body, /P-\?|persona/);
});

test("a skill proposal holds the purpose, the evidence and headings for the agent to fill in", () => {
  const home = setup(twoSessions, S1);
  scan(home);
  const body = readFileSync(join(home, "proposals", proposals(home)[0]), "utf8");
  assert.match(body, /## Purpose\n\nRelease a package\.\n\n## Steps\n\n<.+>\n\n## Trigger\n\n<.+>\n\n## Dependencies\n\n<.+>\n\n## Evidence \(2 sessions\)\n/);
  assert.match(body, /shop\/2026-01-10-cart: \[own\] tagged, built, published\n/);
});

test("a later scan keeps the kind and the filled-in headings, and adds new evidence", () => {
  const home = setup(twoSessions, S1);
  scan(home);
  const path = join(home, "proposals", proposals(home)[0]);
  writeFileSync(path, readFileSync(path, "utf8").replace(/(## Steps\n\n)<.+>/, "$11. Tag. 2. Build. 3. Publish."));
  const third = join(home, "..", "shop/.devmind/episodic/sessions/2026-01-12-ship.md");
  writeFileSync(third, "- [own] third release [pattern C-1]\n");
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /C-1.*\n  kind: skill · seen: 3 · projects: shop · evidence: /);
  const body = readFileSync(path, "utf8");
  assert.match(body, /## Steps\n\n1\. Tag\. 2\. Build\. 3\. Publish\.\n/);
  assert.match(body, /shop\/2026-01-12-ship: \[own\] third release/);

  const decided = body.replace("Status: open", "Status: applied");
  writeFileSync(path, decided);
  rmSync(third);
  assert.equal(scan(home).status, 0);
  assert.equal(readFileSync(path, "utf8"), decided);
  assert.equal(proposals(home).length, 1);
});

test("a candidate without a kind stays a rule candidate", () => {
  const home = setup(twoSessions, C1);
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /C-1.*\n  seen: 2 /);
  assert.match(readFileSync(join(home, "proposals", proposals(home)[0]), "utf8"), /as a persona rule\n[\s\S]*- \*\*P-\?\*\*/);
});

test("an unknown kind fails the scan and gets no proposal", () => {
  const home = setup(twoSessions, S1.replace("kind: skill", "kind: skil"));
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /C-1: unknown kind "skil"/);
  assert.equal(proposals(home).length, 0);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /C-1.*\n  kind: skil · seen: 2 /);
});

test("a proposal is dated in local time", () => {
  // 26 hours apart, so at any moment at least one of them has another date than UTC.
  for (const tz of ["Etc/GMT-14", "Etc/GMT+12"]) {
    const home = setup(twoSessions, C1);
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: tz }).format(new Date());
    spawnSync(process.execPath, ["--no-warnings", join(home, "tools/scan.mts")], { env: { ...process.env, DEVMIND_HOME: home, TZ: tz } });
    assert.deepEqual(proposals(home), [`${today}-C-1.md`]);
  }
});

test("adding a kind to a candidate that already has a seen line keeps its hand-logged evidence", () => {
  const seen = "  seen: 1 · projects: other · evidence: other/conversation 2026-01-09 (by hand)\n";
  const head = "- **C-1** (2026-01-10) Release a package.\n";
  for (const meta of ["  kind: skill\n" + seen, seen + "  kind: skill\n"]) {
    const home = setup(twoSessions, head + meta);
    assert.equal(scan(home).status, 0);
    const text = readFileSync(join(home, "candidates.md"), "utf8");
    assert.match(text, /\n  kind: skill · seen: 3 · .*other\/conversation 2026-01-09 \(by hand\)/);
    assert.equal(text.match(/seen: \d/g)?.length, 1);
  }
});

test("an open proposal of the other type is reported and left alone, and a new one follows once it is gone", () => {
  const rule = "- **C-1** (2026-01-10) Release a package.\n";
  for (const [before, after, title] of [[rule, S1, "as a skill"], [S1, rule, "as a persona rule"]]) {
    const home = setup(twoSessions, before);
    scan(home);
    const path = join(home, "proposals", proposals(home)[0]);
    const edited = readFileSync(path, "utf8").replace("Release a package.", "Edited by hand.");
    writeFileSync(path, edited);
    writeFileSync(join(home, "candidates.md"), after);
    const r = scan(home);
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, new RegExp(`C-1: .*${proposals(home)[0]}.*${title}`));
    assert.equal(readFileSync(path, "utf8"), edited);

    rmSync(path);
    assert.equal(scan(home).status, 0);
    assert.match(readFileSync(join(home, "proposals", proposals(home)[0]), "utf8"), new RegExp(`^# Proposal: C-1 ${title}\n`));
  }
});

test("a mention of the evidence heading in a filled-in section doesn't cut the proposal short", () => {
  const home = setup(twoSessions, S1);
  scan(home);
  const path = join(home, "proposals", proposals(home)[0]);
  const steps = "1. Add a `## Evidence` heading:\n\n```\n## Evidence\n```\n\n2. Publish.";
  const filled = readFileSync(path, "utf8").replace(/(## Steps\n\n)<.+>/, (_, h) => h + steps);
  writeFileSync(path, filled);
  writeFileSync(join(home, "..", "shop/.devmind/episodic/sessions/2026-01-12-ship.md"), "- [own] third release [pattern C-1]\n");
  assert.equal(scan(home).status, 0);
  const body = readFileSync(path, "utf8");
  const authored = (s: string) => s.slice(0, s.indexOf("## Evidence ("));
  assert.equal(authored(body), authored(filled));
  assert.match(body, /## Evidence \(3 sessions\)\n/);
});

test("two different kinds on one candidate are reported and both kept", () => {
  const home = setup(twoSessions, S1 + "  kind: rule\n");
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /C-1: unknown kind "skill, rule"/);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /\n  kind: skill, rule · seen: 2/);
  assert.deepEqual(proposals(home), []);
});

test("a mistyped kind never advises deleting the open proposal", () => {
  const home = setup(twoSessions, S1);
  scan(home);
  writeFileSync(join(home, "candidates.md"), S1.replace("kind: skill", "kind: skil"));
  const r = scan(home);
  assert.match(r.stdout + r.stderr, /unknown kind "skil"/);
  assert.doesNotMatch(r.stdout + r.stderr, /delete/);
});

const crlf = (path: string) => writeFileSync(path, readFileSync(path, "utf8").replace(/\r?\n/g, "\r\n"));
const allCrlf = (path: string) => !/(?<!\r)\n/.test(readFileSync(path, "utf8"));

test("candidates and proposals saved with Windows line endings are read, and keep them", () => {
  const home = setup(twoSessions, "- **C-1** (2026-01-10) Release a package.\n");
  crlf(join(home, "candidates.md"));
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(join(home, "candidates.md"), "utf8"), /C-1.*\r\n  seen: 2 · /);
  assert.ok(allCrlf(join(home, "candidates.md")));

  const path = join(home, "proposals", proposals(home)[0]);
  crlf(path);
  writeFileSync(join(home, "..", "shop/.devmind/episodic/sessions/2026-01-12-ship.md"), "- [own] third release [pattern C-1]\n");
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(path, "utf8"), /## Evidence \(3 sessions\)\r\n/);
  assert.ok(allCrlf(path));

  const before = readFileSync(path, "utf8");
  writeFileSync(join(home, "candidates.md"), S1);
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /C-1: .*as a persona rule/);
  assert.equal(readFileSync(path, "utf8"), before);
});

test("trailing spaces on a proposal's headings don't stop the scan from seeing them", () => {
  const home = setup(twoSessions, S1);
  scan(home);
  const path = join(home, "proposals", proposals(home)[0]);
  writeFileSync(path, readFileSync(path, "utf8").replace(/^(#.*)$/gm, "$1  "));
  writeFileSync(join(home, "..", "shop/.devmind/episodic/sessions/2026-01-12-ship.md"), "- [own] third release [pattern C-1]\n");
  assert.equal(scan(home).status, 0);
  assert.match(readFileSync(path, "utf8"), /## Evidence \(3 sessions\)\n/);
  writeFileSync(join(home, "candidates.md"), S1.replace("  kind: skill\n", ""));
  const r = scan(home);
  assert.match(r.stdout + r.stderr, /C-1: .*as a skill; delete/);
});
