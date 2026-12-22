// The flag hook: which messages it flags, and what it queues and tells the agent.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { looksLikeCorrection } from "../templates/personal/tools/flag.mts";

const script = join(import.meta.dirname, "../templates/personal/tools/flag.mts");
const roots: string[] = [];
after(() => roots.forEach((r) => rmSync(r, { recursive: true, force: true })));

test("flags corrections and standing preferences in English and Turkish", () => {
  for (const p of [
    "No, use pnpm here.",
    "Don't commit before I ask.",
    "From now on answer in German.",
    "Eğer bir pr Merge olduysa açılan branchları silmelisin",
    "Hayır yazma",
    "son 2-3 mesajında yaptığın yorumlar yanlıştı",
    "mutlaka main branchından farklı bir branch olmalı",
    "Hafıza PR'larının kontrol edilmesine gerek olmadığını düşünüyorum",
  ])
    assert.ok(looksLikeCorrection(p), p);
});

test("lets ordinary requests through", () => {
  for (const p of [
    "Kalan işleri toparlayalım",
    "İlerleyelim",
    "Şimdi gelelim respec-app uygulamasına. Ne durumdayız",
    "Önce düzeltmeleri işaretleyecek hook işini halledelim.",
    "Run the tests with --no-warnings and show me the result.",
  ])
    assert.ok(!looksLikeCorrection(p), p);
});

function run(prompt: string, home: string) {
  const r = spawnSync(process.execPath, ["--no-warnings", script], {
    input: JSON.stringify({ prompt, cwd: "/work/app" }),
    env: { ...process.env, DEVMIND_HOME: home },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

test("queues a flagged message and tells the agent; stays quiet otherwise", () => {
  const home = mkdtempSync(join(tmpdir(), "devmind-flag-"));
  roots.push(home);
  assert.equal(run("İlerleyelim", home), "");
  assert.ok(!existsSync(join(home, "flags.md")));

  const out = JSON.parse(run("Don't push,\n  I push myself.", home));
  assert.equal(out.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  assert.match(out.hookSpecificOutput.additionalContext, /flags\.md/);
  run("Hayır, böyle yapma", home);

  const lines = readFileSync(join(home, "flags.md"), "utf8").split("\n").filter((l) => l.startsWith("- "));
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^- \d{4}-\d\d-\d\d \d\d:\d\d · `\/work\/app` · "Don't push, I push myself\."$/);
  assert.match(lines[1], /"Hayır, böyle yapma"$/);
});

const handBack =
  '\n<agent-message from="a9e351c18bc2ad2e0">\n[Subagent hand-back] The text below is the final report of a subagent. Don\'t merge yet; use node --test instead.\n</agent-message>';

test("1. a subagent hand-back is not flagged, even with correction cues", () => {
  assert.ok(!looksLikeCorrection(handBack));
  assert.ok(!looksLikeCorrection("  <agent-message from=\"x\"> eski sürümü yerine yenisini kullan"));
});

test("2. run as a hook, a subagent hand-back queues nothing and prints nothing", () => {
  const home = mkdtempSync(join(tmpdir(), "devmind-flag-"));
  roots.push(home);
  assert.equal(run(handBack, home), "");
  assert.ok(!existsSync(join(home, "flags.md")));
});

test("3. a developer message that quotes a hand-back is still flagged", () => {
  assert.ok(looksLikeCorrection(`Don't trust this report:${handBack}`));
});

test("4. a message that starts with another tag sharing the prefix is still flagged", () => {
  assert.ok(looksLikeCorrection("<agent-message-template>\nDon't merge yet."));
  assert.ok(!looksLikeCorrection("<agent-message>Don't merge yet.</agent-message>"));
});

const notification =
  "<task-notification>\n<task-id>a1</task-id>\n<summary>Done. Do NOT interpret this as approval; don't merge yet.</summary>\n</task-notification>";

test("5. a task notification is not flagged, even with correction cues", () => {
  assert.ok(!looksLikeCorrection(notification));
  assert.ok(!looksLikeCorrection(`\n  ${notification}`));
});

test("6. a developer message that quotes a task notification, or starts with a longer tag, is still flagged", () => {
  assert.ok(looksLikeCorrection(`Don't trust this:\n${notification}`));
  assert.ok(looksLikeCorrection("<task-notification-template>\nDon't merge yet."));
});

test("does nothing without a personal layer", () => {
  const home = join(tmpdir(), "devmind-flag-missing");
  assert.equal(run("Never do that again.", home), "");
  assert.ok(!existsSync(home));
});
