// devmind scan: counts where each candidate (C-n) was seen across the projects in projects.md and
// writes a proposal once one is seen in two sessions. The agent links a correction to a candidate
// (it tags the session line `[pattern C-n]`); this script only counts. No dependencies. Node 22.18+.
// usage: node --no-warnings ~/.devmind/tools/scan.mts   (DEVMIND_HOME overrides ~/.devmind)
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

const HEAD = /^- \*\*(C-\d+)\*\* \((\d{4}-\d{2}-\d{2})\) (.+)$/;
const META = /^\s+seen: /;
const TAG = /\[pattern(?: (C-\d+))?\]/;
const PROJECT = /^- `([^`]+)`/;

type Candidate = { id: string; text: string; line: number; hasMeta: boolean; evidence: Map<string, string> };
export type Result = { candidates: Candidate[]; written: string[]; untagged: string[]; unknown: string[] };

const list = (s: string) => s.split(",").map((x) => x.trim()).filter((x) => x && x !== "—" && x !== "…");

export function scan(home: string, today: string): Result {
  const path = join(home, "candidates.md");
  const lines = readFileSync(path, "utf8").split("\n");
  const candidates: Candidate[] = [];
  lines.forEach((l, i) => {
    const h = HEAD.exec(l);
    if (!h) return;
    const hasMeta = META.test(lines[i + 1] ?? "");
    // Evidence the agent logged by hand (e.g. from a project without session files) is kept.
    const logged = hasMeta ? list(/evidence: (.*)$/.exec(lines[i + 1])?.[1] ?? "") : [];
    candidates.push({ id: h[1], text: h[3], line: i, hasMeta, evidence: new Map(logged.map((e) => [e, ""])) });
  });
  const byId = new Map(candidates.map((c) => [c.id, c]));

  const untagged: string[] = [];
  const unknown: string[] = [];
  const projects = existsSync(join(home, "projects.md")) ? readFileSync(join(home, "projects.md"), "utf8") : "";
  for (const l of projects.split("\n")) {
    const p = PROJECT.exec(l)?.[1].replace(/^~(?=\/|$)/, homedir());
    const dir = p && join(p, ".devmind/episodic/sessions");
    if (!dir || !existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
      const source = `${basename(p)}/${f.slice(0, -3)}`;
      for (const s of readFileSync(join(dir, f), "utf8").split("\n")) {
        const t = TAG.exec(s);
        if (!t) continue;
        if (!t[1]) untagged.push(`${source}: ${s.trim()}`);
        else if (!byId.has(t[1])) unknown.push(`${source}: ${t[1]}`);
        else byId.get(t[1])!.evidence.set(source, s.replace(TAG, "").replace(/^\s*-\s*/, "").trim());
      }
    }
  }

  // Bottom-up, so inserting a meta line doesn't shift the candidates still to be written.
  for (const c of [...candidates].reverse()) {
    const ev = [...c.evidence.keys()];
    const names = [...new Set(ev.map((e) => e.split("/")[0]))];
    const meta = `  seen: ${ev.length} · projects: ${names.join(", ") || "—"} · evidence: ${ev.join(", ") || "—"}`;
    lines.splice(c.line + 1, c.hasMeta ? 1 : 0, meta);
  }
  writeFileSync(path, lines.join("\n"));

  const dir = join(home, "proposals");
  const existing = existsSync(dir) ? readdirSync(dir) : [];
  const written: string[] = [];
  for (const c of candidates) {
    if (c.evidence.size < 2 || existing.some((f) => f.endsWith(`-${c.id}.md`))) continue;
    const file = `${today}-${c.id}.md`;
    const evidence = [...c.evidence].map(([s, line]) => `- ${s}${line ? `: ${line}` : ""}`);
    writeFileSync(join(dir, file), [
      `# Proposal: ${c.id} as a persona rule`,
      "",
      `Status: open (written by scan, ${today}). Approve, edit or reject; only an approved rule goes into persona.md.`,
      "",
      "## Rule",
      "",
      `- **P-?** (${today}) ${c.text}`,
      `  scope: global · source: ${c.id} · confirmed: —`,
      "",
      `## Evidence (${c.evidence.size} sessions)`,
      "",
      ...evidence,
      "",
    ].join("\n"));
    written.push(file);
  }
  return { candidates, written, untagged, unknown };
}

if (import.meta.filename === realpathSync(process.argv[1])) {
  const home = process.env.DEVMIND_HOME ?? join(homedir(), ".devmind");
  const r = scan(home, new Date().toISOString().slice(0, 10));
  for (const c of r.candidates) console.log(`${c.id}: seen ${c.evidence.size}`);
  for (const f of r.written) console.log(`proposal written: proposals/${f}`);
  for (const u of r.untagged) console.log(`[pattern] without a candidate id: ${u}`);
  for (const u of r.unknown) console.log(`no such candidate in candidates.md: ${u}`);
  if (r.untagged.length || r.unknown.length) process.exit(1);
}
