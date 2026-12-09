// Installs the personal layer and two projects into a throwaway home, then runs the scan the way
// the session routine does.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const repo = join(import.meta.dirname, "..");

function setup(sessions: Record<string, Record<string, string>>, candidates: string) {
  const root = mkdtempSync(join(tmpdir(), "devmind-scan-"));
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

test("a [pattern] line without a known candidate fails the scan", () => {
  const home = setup({ shop: { "2026-01-10-cart.md": "- something [pattern]\n- other [pattern C-7]\n" } }, C1);
  const r = scan(home);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /without a candidate id: shop\/2026-01-10-cart/);
  assert.match(r.stdout, /no such candidate in candidates.md: shop\/2026-01-10-cart: C-7/);
});
