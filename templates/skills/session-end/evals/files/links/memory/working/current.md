# Working memory

Updated: 2026-12-20

Budget: 6000 characters; `graph.mts check` fails past it. Finished work and history go to the session file.

## Goal

A small link collection for one person: save a link with a title and tags, find it again in seconds. No accounts, no server; it runs on the developer's own machine.

## Decided

- **AD-1** (2026-12-18) Links are stored in one JSON file, written whole on every change; no database.
  affects: src/store.js · depends: — · source: 2026-12-18-storage
- **AD-2** (2026-12-18) The url identifies a link; saving the same url again updates the existing link instead of adding a second one.
  affects: src/store.js · depends: AD-1 · source: 2026-12-18-storage
- **AD-3** (2026-12-20) Deleting several links ships before search, because the import left about forty duplicates that would show up in every search result.
  affects: src/store.js · depends: AD-2 · source: 2026-12-18-storage

## In progress

- Deleting several links at once: on `feat/delete`, PR #6 open, waiting for review. `removeMany` in `src/store.js` takes the list of urls; the single `remove` stays because the list view uses it for the trash button on each row.
- History of `feat/delete`, kept until it is merged. First version looped over `remove` and wrote the file once per link, which took four seconds for forty links on the developer's laptop. Second version collected the urls in a Set, and was reverted because the list is never longer than a few hundred links and `includes` reads better. Third version, the one in the pull request, filters once and leaves writing to the caller. The developer tried it on the real file on 2026-12-20: forty duplicates gone, 212 links left, one write.
- Things tried for the confirmation step before deleting, none of them kept. A dialog asking "are you sure" for every link was too slow with forty of them. A dialog with the count was better, but the developer pressed Enter without reading it twice in a row, and said so. An undo bar for ten seconds was liked, but it needs the old list to be kept in memory by the page, and there is no page yet. For now the caller writes a copy of the file next to the original before a delete, named with the date, and the developer deletes the copies by hand once a month.
- Import from the browser's bookmark export: done on 2026-12-18, 252 links read, folders turned into tags, three broken entries fixed by hand. The script was a one-off and isn't in the repo. The duplicates came from the same page being saved in two folders. The tags that came from folder names are partly in Turkish and partly in English, and the developer wants to leave them that way for now, because a rename can be done later with a search and replace in the JSON file itself.
- Checked while importing: the largest title is 180 characters, the largest url 1,940 characters, no link has more than five tags, eleven links have none. Titles contain Turkish letters, including the dotted and dotless i, which matters for comparing text without case. Nine links point to pages that no longer exist; the developer wants to keep them, since the title alone is often enough to find the page somewhere else.
- Test setup: `node --test`, no packages. The first test covers `remove`; `removeMany` has none yet because the pull request was opened in a hurry before a meeting, and the reviewer has already pointed it out in a comment. Coverage isn't measured, and nobody has asked for it.
- Speed of reading the file: 212 links load in under two milliseconds, and a generated file with twenty thousand links in about sixty, measured on 2026-12-20 with `performance.now()` around `load`. Writing the big one takes about ninety. So one JSON file is fine for years at the current pace of two or three new links a day, and the question of a database doesn't need to come up again because of speed alone.
- Naming: the project was called `linkbox` for the first two days and was renamed to `links` on 2026-12-19, because the name was taken by a tool the developer already has installed. The old name is gone from the repo; the folder on the developer's second machine still has it.

## Open questions

- Should search look at tags too, or only at title and url?
- Where does the page come from: a static file opened in the browser, or a tiny local server?

## Next step

Get PR #6 reviewed, then start search.
