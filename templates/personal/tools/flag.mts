// devmind UserPromptSubmit hook for Claude Code: flags a message that looks like a correction or a
// standing preference, so capturing candidates doesn't depend on the agent remembering. No model call.
// It queues one line in ~/.devmind/flags.md (survives compaction) and tells the agent; the session
// routine turns each queued line into a candidate or drops it.
// usage: node --no-warnings ~/.devmind/tools/flag.mts < hook-input.json   (DEVMIND_HOME overrides ~/.devmind)
import { appendFileSync, existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// shortcut: English and Turkish cues only; add another language's cues here when someone needs it.
// Recall over precision: a false flag costs one queued line the agent drops at session end.
const CUES = [
  /^\s*(no|nope|wrong)\b/i,
  /\b(don'?t|do not|never|always|instead|from now on|remember|i told you|i said|you should(n'?t)?|should have|that'?s not)\b/i,
  /(?<!\p{L})(hayır|yanlış\p{L}*|hata\p{L}*|yapma|asla|hiçbir zaman|her zaman|bundan sonra|öyle değil|demiştim|söylemiştim|yerine|gerek\p{L}* (yok|olmad\p{L}*))(?!\p{L})/iu,
  /\p{L}m[ae](m[ae])?l[ıi](s[ıi]n|yd[ıi]n?)?(?!\p{L})/iu, // -malı/-meli: "silmelisin", "olmalı", "yapmamalıydın"
];

// Subagent reports (<agent-message>) and background task events (<task-notification>) also reach UserPromptSubmit; neither is the developer.
export const looksLikeCorrection = (prompt: string) =>
  !/^<(agent-message|task-notification)(?=[\s>])/.test(prompt.trimStart()) && CUES.some((r) => r.test(prompt));

export function queueLine(prompt: string, cwd: string, now = new Date()) {
  const when = now.toLocaleString("sv-SE").slice(0, 16); // local "YYYY-MM-DD HH:MM"
  const project = cwd.startsWith(homedir()) ? `~${cwd.slice(homedir().length)}` : cwd;
  const excerpt = prompt.replace(/\s+/g, " ").trim().slice(0, 200);
  return `- ${when} · \`${project}\` · ${JSON.stringify(excerpt)}\n`;
}

const HEADER = `# Flags

Messages the flag hook (\`tools/flag.mts\`) thought might be a correction or a standing preference. At session end the agent takes the lines for its project: each one becomes a candidate sighting in \`candidates.md\` (tagged \`[pattern C-n]\` in the session file) or is dropped; then the line is deleted.

`;

if (import.meta.filename === realpathSync(process.argv[1])) {
  let raw = "";
  process.stdin.on("data", (c) => (raw += c));
  process.stdin.on("end", () => {
    const { prompt = "", cwd = process.cwd() } = JSON.parse(raw || "{}") as { prompt?: string; cwd?: string };
    const home = process.env.DEVMIND_HOME ?? join(homedir(), ".devmind");
    if (!looksLikeCorrection(prompt) || !existsSync(home)) return;
    const file = join(home, "flags.md");
    appendFileSync(file, (existsSync(file) ? "" : HEADER) + queueLine(prompt, cwd));
    const additionalContext =
      "devmind: this message may be a correction or a standing preference; it is queued in ~/.devmind/flags.md. If it is one, follow it now, and at session end link it to a candidate (session routine step 3).";
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext } }));
  });
}
