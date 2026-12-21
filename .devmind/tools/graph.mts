// devmind memory graph: reads AD-n (decisions) and AV-n (lessons) from .devmind, checks their links,
// and answers "what does this touch?". No dependencies, so hooks can run it. Node 22.18+.
// usage: node --no-warnings .devmind/tools/graph.mts check | who <path|id> | json
import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

export type Entry = { id: string; date: string; text: string; file: string; affects: string[]; depends: string[]; source: string };
export type Graph = { root: string; entries: Entry[] };

const ENTRY_FILES = [".devmind/semantic/decisions.md", ".devmind/semantic/lessons.md", ".devmind/working/current.md"];
// Working memory loads into every session (and again after each compaction), so it has a size budget.
const WORKING = ".devmind/working/current.md";
const WORKING_BUDGET = 6000; // characters, about 1.5k tokens
const HEAD = /^- \*\*((?:AD|AV)-\d+)\*\* \((\d{4}-\d{2}-\d{2})\) (.+)$/;
const META = /^\s+affects: (.+?) · depends: (.+?) · source: (.+)$/;

const list = (s: string) => (s.trim() === "—" ? [] : s.split(",").map((x) => x.trim()).filter(Boolean));

export function load(root: string): Graph {
  const entries: Entry[] = [];
  for (const file of ENTRY_FILES) {
    const path = join(root, file);
    if (!existsSync(path)) continue;
    const lines = readFileSync(path, "utf8").split("\n");
    lines.forEach((line, i) => {
      const h = HEAD.exec(line);
      if (!h) return;
      const m = META.exec(lines[i + 1] ?? "");
      entries.push({ id: h[1], date: h[2], text: h[3], file, affects: m ? list(m[1]) : [], depends: m ? list(m[2]) : [], source: m ? m[3].trim() : "" });
    });
  }
  return { root, entries };
}

/** Problems that make the memory unreliable; empty when it is consistent. */
export function check(g: Graph): string[] {
  const errors: string[] = [];
  const working = join(g.root, WORKING);
  const size = existsSync(working) ? readFileSync(working, "utf8").length : 0;
  if (size > WORKING_BUDGET)
    errors.push(`${WORKING}: ${size} characters, budget ${WORKING_BUDGET}. Keep goal, work in progress, open questions and next step; move finished work to the session file.`);
  const ids = new Map<string, Entry>();
  for (const e of g.entries) {
    if (ids.has(e.id)) errors.push(`${e.id}: defined twice (${ids.get(e.id)!.file}, ${e.file})`);
    ids.set(e.id, e);
  }
  for (const e of g.entries) {
    if (!e.source) {
      errors.push(`${e.id}: missing "affects: … · depends: … · source: …" line (${e.file})`);
      continue;
    }
    for (const d of e.depends) if (!ids.has(d)) errors.push(`${e.id}: depends on ${d}, which doesn't exist (deleted or mistyped?)`);
    for (const a of e.affects) if (!existsSync(join(g.root, a))) errors.push(`${e.id}: affects ${a}, which doesn't exist`);
    if (!existsSync(join(g.root, ".devmind/episodic/sessions", `${e.source}.md`))) errors.push(`${e.id}: source session ${e.source} not found`);
  }
  return errors;
}

const covers = (affected: string, path: string) => path === affected || path.startsWith(affected.replace(/\/$/, "") + "/");

/** Entries whose `affects` covers a repo path. */
export function governing(g: Graph, path: string): Entry[] {
  return g.entries.filter((e) => e.affects.some((a) => covers(a, path)));
}

/** Entries that depend on an id, directly or through other entries. */
export function dependents(g: Graph, id: string): Entry[] {
  const out = new Map<string, Entry>();
  const visit = (target: string) => {
    for (const e of g.entries) if (e.depends.includes(target) && !out.has(e.id)) (out.set(e.id, e), visit(e.id));
  };
  visit(id);
  return [...out.values()];
}

const line = (e: Entry) => `${e.id} (${e.date}, ${e.file}): ${e.text}`;

function main(argv: string[]) {
  const root = process.cwd();
  const g = load(root);
  const [cmd, target] = argv;
  if (cmd === "check") {
    const errors = check(g);
    console.log(errors.length ? errors.join("\n") : `memory graph ok: ${g.entries.length} entries`);
    process.exit(errors.length ? 1 : 0);
  }
  if (cmd === "who" && target) {
    const byId = g.entries.find((e) => e.id === target);
    if (byId) {
      console.log(line(byId));
      console.log(`affects: ${byId.affects.join(", ") || "—"}`);
      console.log(`depends on: ${byId.depends.join(", ") || "—"}`);
      const down = dependents(g, target);
      console.log(`depended on by: ${down.length ? down.map((e) => e.id).join(", ") : "—"}`);
      return;
    }
    const path = relative(root, resolve(root, target));
    const hits = governing(g, path);
    console.log(hits.length ? hits.map(line).join("\n") : `no decision or lesson covers ${path}`);
    return;
  }
  if (cmd === "json") {
    console.log(JSON.stringify(g.entries, null, 2));
    return;
  }
  console.error("usage: node --no-warnings .devmind/tools/graph.mts check | who <path|id> | json");
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
