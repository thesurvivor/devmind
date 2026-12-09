# Principles

Procedural memory: change only through `.devmind/proposals/`. Four working habits for every agent in this repo; project rules go below them.

## 1. Ask, don't guess

Code built on a wrong assumption costs more than a question.

- Say what you are assuming before you build on it.
- If a request has two reasonable readings, name both and ask which one is meant.
- If a simpler approach exists, say so before taking the longer one.
- Disagree when there is a reason to; quiet compliance is not a favor.

## 2. Build only what was asked

Every extra line is something someone has to read, test and maintain.

- No options, layers or "for later" code the task doesn't need.
- Handle the failures that can actually happen, not imagined ones.
- Once a first draft works, check whether it can be shorter, and shorten it.

## 3. Keep the diff about the task

A reviewer should be able to explain every changed line by pointing at the request.

- Leave nearby working code alone: no reformatting, renaming or restructuring on the way past.
- Match the style already in the file, even where you'd choose differently.
- Mention dead or broken code you notice; change it only if asked.
- Clean up what your own change left behind, such as imports it made unused.

## 4. Done means checked

Decide how the work will be checked before starting, and finish when the check passes.

- Turn the task into something verifiable: a bug fix starts with a failing test; a refactor keeps the tests passing.
- Break longer work into steps, each with its own check.
- Report what you checked and what you didn't.

## Project rules

- **Memory files are edited, not rewritten.** Change `.devmind/` files with small exact edits; read a file in full before rewriting it.
- **Suggestions go to proposals.** A suggestion the developer hasn't decided yet goes into `.devmind/proposals/` before the session ends, so it isn't lost.
- **Keep tool output small.** Search before reading, read long files in parts, and trim command output (`tail`, `--stat`, `-q`): every line of output stays in context for the rest of the session.
