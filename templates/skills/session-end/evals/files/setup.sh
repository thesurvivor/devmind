#!/bin/sh
# Builds a sample project with git history for one eval: setup.sh links|shop-cs <empty target dir>
# Prints nothing on success. The personal layer lands in <target>/home, the project in <target>/<name>.
set -eu
name=$1; mkdir -p "$2"; target=$(cd -- "$2" && pwd -P)
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../../../../.." && pwd)
p="$target/$name"
mkdir -p "$p/.devmind"
cp -R "$root/templates/project/." "$p/.devmind/"
cp "$root/adapters/claude-code/project-CLAUDE.md" "$p/CLAUDE.md"
mkdir -p "$p/.claude/skills/session-end"
cp "$here/../../SKILL.md" "$p/.claude/skills/session-end/"
cd "$p"
git init -q -b main
git config user.name Dev; git config user.email dev@example.com; git config commit.gpgsign false
commit() { git add -A; GIT_AUTHOR_DATE="$1" GIT_COMMITTER_DATE="$1" git commit -qm "$2"; }

printf '\n## Project rules\n\n- **Changes go on a branch.** Never edit or commit on `main`, memory files included.\n' >> .devmind/procedural/principles.md

if [ "$name" = links ]; then
  mkdir -p "$target/home/tools" "$target/home/proposals"
  cp "$root/templates/personal/README.md" "$root/templates/personal/persona.md" "$target/home/"
  cp "$root"/templates/personal/tools/*.mts "$target/home/tools/"
  cp "$here/links/home/"*.md "$target/home/"
  literal=$(printf '%s' "$p" | sed 's/[\\&|]/\\&/g')
  sed -i.bak "s|@PROJECT@|$literal|" "$target/home/projects.md" "$target/home/flags.md"; rm "$target"/home/*.bak
  cp -R "$here/links/memory/." .devmind/
  printf '\n## Metrics\n\nAt session end also add one row to `episodic/metrics.md`: the date, the session topic, and how many times the developer had to correct the agent.\n' >> .devmind/README.md
  mkdir src test
  cat > package.json <<'J'
{ "name": "links", "private": true, "type": "module", "scripts": { "test": "node --test" } }
J
  cat > src/store.js <<'J'
import { readFileSync, writeFileSync } from "node:fs";

export const load = (file) => JSON.parse(readFileSync(file, "utf8"));
export const save = (file, links) => writeFileSync(file, JSON.stringify(links, null, 2));
export const remove = (links, url) => links.filter((l) => l.url !== url);
J
  cat > test/store.test.js <<'J'
import assert from "node:assert/strict";
import { test } from "node:test";
import { remove } from "../src/store.js";

test("removes a link by url", () => assert.deepEqual(remove([{ url: "a" }, { url: "b" }], "a"), [{ url: "b" }]));
J
  commit 2026-12-18T10:00:00 "Store links in a JSON file"
  git checkout -qb feat/delete
  printf '\nexport const removeMany = (links, urls) => links.filter((l) => !urls.includes(l.url));\n' >> src/store.js
  commit 2026-12-20T10:00:00 "Delete several links at once"
  git checkout -q main
  GIT_AUTHOR_DATE=2026-12-21T09:00:00 GIT_COMMITTER_DATE=2026-12-21T09:00:00 git merge -q --no-ff -m "Merge pull request #6 from feat/delete" feat/delete
  git checkout -qb feat/search
  cat > src/search.js <<'J'
const fold = (s) => s.toLocaleLowerCase("tr");

export const search = (links, query) => {
  const q = fold(query);
  return links.filter((l) => [l.title, l.url, ...l.tags].some((s) => fold(s).includes(q)));
};
J
  cat > test/search.test.js <<'J'
import assert from "node:assert/strict";
import { test } from "node:test";
import { search } from "../src/search.js";

const links = () => [{ title: "Işık", url: "https://a.dev", tags: ["css"] }, { title: "Node", url: "https://b.dev", tags: ["js"] }];

test("finds by tag", () => assert.equal(search(links(), "CSS").length, 1));
test("folds Turkish letters", () => assert.equal(search(links(), "ışık").length, 1));
J
  commit 2026-12-26T14:00:00 "Search links by title, url and tag"
  sed -i.bak 's/fold(query)/fold(query.trim())/' src/search.js; rm src/search.js.bak
  commit 2026-12-26T15:10:00 "Ignore spaces around the query"
  printf 'conference talk ideas\n- why we dropped the ORM\n' > talk-notes.txt
else
  cp -R "$root/templates/skills/test-first/evals/files/shop-cs/." .
  cp -R "$here/shop-cs/memory/." .devmind/
  cat > src/Shop/LegacyTax.cs <<'C'
namespace Shop;

public static class LegacyTax
{
    public static decimal Add(decimal net) => net * 1.18m;
}
C
  commit 2026-12-22T10:00:00 "Cart total and the old tax rate"
  mkdir src/Shop/Pricing
  git mv src/Shop/Cart.cs src/Shop/Pricing/Cart.cs
  git rm -q src/Shop/LegacyTax.cs
  git config user.name Mert
  commit 2026-12-26T09:00:00 "Move pricing code to its own folder, drop the old tax helper"
  git config user.name Dev
fi
