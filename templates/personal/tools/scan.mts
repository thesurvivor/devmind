// devmind scan: counts where each candidate (C-n) was seen across the projects in projects.md and
// writes a proposal once one is seen in two sessions. The agent links a correction to a candidate
// (it tags the session line `[pattern C-n]`); this script only counts. No dependencies. Node 22.18+.
// usage: node --no-warnings ~/.devmind/tools/scan.mts   (DEVMIND_HOME overrides ~/.devmind)
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

const HEAD = /^- \*\*(C-\d+)\*\* \((\d{4}-\d{2}-\d{2})\) (.+)$/;
const META = /^\s+(?:kind|seen): /;
const KIND = /^\s+kind: (.*?)\s*(?:·|$)/gm;
const EVIDENCE = /^## Evidence(?: \(\d+ sessions\))?[ \t]*$/gm;
const TAGS = /\[pattern([^\]]*)\]/g;
const PROJECT = /^- `([^`]+)`/;
// Session files must be named YYYY-MM-DD-<topic> (the scan skips and reports others), so a key of that
// shape is rebuilt from the files and anything else, like `conversation <date> (note)`, was logged by hand.
const SESSION_KEY = /^\d{4}-\d{2}-\d{2}-[^\s()/]+$/;

type Candidate = { id: string; text: string; kind?: string; line: number; metaLines: number; evidence: Map<string, string> };
export type Result = { candidates: Candidate[]; written: string[]; updated: string[]; problems: string[] };

// Files saved on Windows keep their line endings.
const eol = (s: string) => (s.includes("\r\n") ? "\r\n" : "\n");
// A comma inside parentheses belongs to a note on one source, not to the list.
const list = (s: string) => s.split(/,(?![^(]*\))/).map((x) => x.trim()).filter((x) => x && x !== "—" && x !== "…");
const evidenceSection = (c: Candidate) => [
  `## Evidence (${c.evidence.size} sessions)`,
  "",
  ...[...c.evidence].map(([s, line]) => `- ${s}${line ? `: ${line}` : ""}`),
  "",
].join("\n");
const ruleSections = (c: Candidate, today: string) => [
  `# Proposal: ${c.id} as a persona rule`,
  "",
  `Status: open (written by scan, ${today}). Approve, edit or reject; only an approved rule goes into persona.md.`,
  "",
  "## Rule",
  "",
  `- **P-?** (${today}) ${c.text}`,
  `  scope: global · source: ${c.id} · confirmed: —`,
  "",
];
const skillSections = (c: Candidate, today: string) => [
  `# Proposal: ${c.id} as a skill`,
  "",
  `Status: open (written by scan, ${today}). Approve, edit or reject; an approved one is built with the agent's skill creator.`,
  "",
  "## Purpose",
  "",
  c.text,
  "",
  "## Steps",
  "",
  "<the agent fills this in from the evidence below>",
  "",
  "## Trigger",
  "",
  "<what the developer says or does when it should run, and when it should not>",
  "",
  "## Dependencies",
  "",
  "<what it needs, and how it works without it; or none>",
  "",
];

export function scan(home: string, today: string): Result {
  const problems: string[] = [];
  // Evidence is keyed `<project folder name>/<session>`, so two projects may not share a folder name.
  const projects = new Map<string, string>();
  const projectsMd = existsSync(join(home, "projects.md")) ? readFileSync(join(home, "projects.md"), "utf8") : "";
  for (const l of projectsMd.split("\n")) {
    const p = PROJECT.exec(l)?.[1].replace(/^~(?=\/|$)/, homedir());
    const dir = p && join(p, ".devmind/episodic/sessions");
    if (!dir || !existsSync(dir)) continue;
    if (projects.has(basename(p))) problems.push(`two projects named ${basename(p)} in projects.md; rename one folder`);
    else projects.set(basename(p), dir);
  }

  const path = join(home, "candidates.md");
  const text = readFileSync(path, "utf8");
  const lines = text.split(/\r?\n/);
  const candidates: Candidate[] = [];
  lines.forEach((l, i) => {
    const h = HEAD.exec(l);
    if (!h) return;
    // Two lines when the agent added `kind: skill` next to an existing `seen` line; written back as one.
    let metaLines = 0;
    while (META.test(lines[i + 1 + metaLines] ?? "")) metaLines++;
    const meta = lines.slice(i + 1, i + 1 + metaLines).join("\n");
    // Two different kinds are kept as one unknown kind, so the problem below names both.
    const kinds = new Set([...meta.matchAll(KIND)].map((m) => m[1]));
    const kind = kinds.size ? [...kinds].join(", ") : undefined;
    if (kind !== undefined && kind !== "skill") problems.push(`${h[1]}: unknown kind "${kind}" in candidates.md (skill, or no kind for a rule)`);
    // Evidence from scanned projects is rebuilt from their session files, so a corrected tag drops out;
    // evidence the agent logged by hand (`<project>/conversation <date> (note)`) is kept, so a renamed
    // or deleted session file drops out instead of counting twice.
    const logged = list(/evidence: (.*)$/m.exec(meta)?.[1] ?? "").filter((e) => {
      const [project, ...session] = e.split("/");
      return !projects.has(project) || !SESSION_KEY.test(session.join("/"));
    });
    candidates.push({ id: h[1], text: h[3], kind, line: i, metaLines, evidence: new Map(logged.map((e) => [e, ""])) });
  });
  const byId = new Map(candidates.map((c) => [c.id, c]));

  for (const [name, dir] of projects) {
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
      const source = `${name}/${f.slice(0, -3)}`;
      if (!SESSION_KEY.test(f.slice(0, -3))) {
        problems.push(`session file not named YYYY-MM-DD-<topic>, so not counted: ${source}`);
        continue;
      }
      for (const s of readFileSync(join(dir, f), "utf8").split("\n")) {
        const text = s.replace(TAGS, "").replace(/^\s*-\s*/, "").trim();
        // A tag inside inline code is a mention (e.g. a summary of the routine), not a sighting.
        for (const [, raw] of s.replace(/`[^`]*`/g, "").matchAll(TAGS)) {
          const id = raw.trim();
          if (!id) problems.push(`[pattern] without a candidate id: ${source}: ${s.trim()}`);
          else if (!byId.has(id)) problems.push(`no such candidate in candidates.md: ${source}: ${id}`);
          else byId.get(id)!.evidence.set(source, text);
        }
      }
    }
  }

  // Bottom-up, so inserting a meta line doesn't shift the candidates still to be written.
  for (const c of [...candidates].reverse()) {
    const ev = [...c.evidence.keys()];
    const names = [...new Set(ev.map((e) => e.split("/")[0]))];
    const meta = `  ${c.kind === undefined ? "" : `kind: ${c.kind} · `}seen: ${ev.length} · projects: ${names.join(", ") || "—"} · evidence: ${ev.join(", ") || "—"}`;
    lines.splice(c.line + 1, c.metaLines, meta);
  }
  writeFileSync(path, lines.join(eol(text)));

  const dir = join(home, "proposals");
  const existing = existsSync(dir) ? readdirSync(dir) : [];
  const written: string[] = [];
  const updated: string[] = [];
  for (const c of candidates) {
    const known = c.kind === undefined || c.kind === "skill";
    const old = existing.find((f) => f.endsWith(`-${c.id}.md`));
    if (old) {
      // The scan owns the evidence section of an open proposal, at any count, so it never shows stale sources;
      // the rule text and a decided status stay as they are. Status is read above the evidence, never from it.
      const body = readFileSync(join(dir, old), "utf8");
      // The last such heading on a line of its own: a section the agent filled in may show the same heading.
      const at = [...body.matchAll(EVIDENCE)].at(-1)?.index ?? -1;
      if (at < 0 || !/^Status: open/m.test(body.slice(0, at))) continue;
      const [other, wanted] = c.kind === "skill" ? ["as a persona rule", "as a skill"] : ["as a skill", "as a persona rule"];
      if (known && body.split(/\r?\n/, 1)[0].trimEnd() === `# Proposal: ${c.id} ${other}`) {
        problems.push(`${c.id}: proposals/${old} was written ${other}; delete it and scan again to get one ${wanted}`);
        continue;
      }
      const next = body.slice(0, at) + evidenceSection(c).replaceAll("\n", eol(body));
      if (next !== body) {
        writeFileSync(join(dir, old), next);
        updated.push(old);
      }
      continue;
    }
    if (c.evidence.size < 2 || !known) continue;
    const file = `${today}-${c.id}.md`;
    const sections = c.kind === "skill" ? skillSections : ruleSections;
    writeFileSync(join(dir, file), [...sections(c, today), evidenceSection(c)].join("\n"));
    written.push(file);
  }
  return { candidates, written, updated, problems };
}

if (import.meta.filename === realpathSync(process.argv[1])) {
  const home = process.env.DEVMIND_HOME ?? join(homedir(), ".devmind");
  const r = scan(home, new Date().toLocaleDateString("sv-SE")); // sv-SE writes the local date as YYYY-MM-DD
  for (const c of r.candidates) console.log(`${c.id}: seen ${c.evidence.size}`);
  for (const f of r.written) console.log(`proposal written: proposals/${f}`);
  for (const f of r.updated) console.log(`proposal evidence updated: proposals/${f}`);
  for (const p of r.problems) console.log(p);
  if (r.problems.length) process.exit(1);
}
