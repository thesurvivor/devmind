---
name: a11y-check
description: Check web UI against WCAG 2.2 AA with the project's own tools, a linter for the templates (ESLint with jsx-a11y in React) and Playwright with axe plus a keyboard walk for the rendered page, then a short by-hand list, and hold the work until the findings are fixed. Offers to install what is missing. Works for any stack that renders HTML, server-rendered pages included. Use this whenever UI code was written or changed (a component, page, server template, form, dialog, menu, stylesheet, animation, focus or color change) before calling it done, even if the developer never mentions accessibility, and whenever they ask about accessibility, a11y, WCAG, contrast, keyboard use, focus, screen readers or alt text. Skip it for changes nobody sees, such as backend code, config and docs.
metadata:
  files: "*.tsx *.jsx *.vue *.svelte *.astro *.html *.htm *.cshtml *.razor *.erb *.blade.php *.twig *.jinja *.jinja2 *.j2 *.ejs *.hbs *.css *.scss *.sass *.less"
  exceptions: "*.test.* *.spec.*"
---

# a11y-check

Let maintained packages find the problems and spend your effort on fixing what they report: they know more rules than you would check by reading, and the developer sees the same errors in the editor.

No single tool finds everything. A linter sees a missing `alt` but not a contrast ratio, a browser shows contrast but not whether an `alt` text makes sense. So there are three layers, and the report says which ones ran. The most harmful result is a clean partial run read as "accessible".

## 1. What does the project have?

The code layer depends on what the markup is written in; the rendered layer works for every site, because it looks at the page in a browser and not at the code. In a repo with several parts, look at the part that renders the UI.

| Markup | Code layer |
|---|---|
| JSX | `eslint-plugin-jsx-a11y` |
| Vue | `eslint-plugin-vuejs-accessibility` |
| Angular | `angular-eslint`, config `templateAccessibility` |
| Svelte | the compiler's own `a11y_*` warnings, nothing to install |
| Razor, Blazor, Jinja, ERB, Blade, plain HTML | look for a linter the project already has; without one this layer doesn't run, and the report says so |

| Tests written in | Rendered layer |
|---|---|
| JS or TS, or no browser tests yet | `@playwright/test`, `@axe-core/playwright` |
| C# | `Microsoft.Playwright`, `Deque.AxeCore.Playwright` |
| Java | `com.microsoft.playwright:playwright`, `com.deque.html.axe-core:playwright` |
| Python | `playwright`, `axe-playwright-python` |

The examples below are for JSX and TypeScript. For another stack do the same steps with its packages, and read their current docs for the setup instead of guessing it.

A package in the list doesn't mean its rules are on. Next.js's own config brings the jsx-a11y plugin with only a handful of rules. Count them on a real file; the recommended set has over 30:

```
npx eslint --print-config src/components/Card.tsx | grep -c '"jsx-a11y/'
```

**Something missing:** read `.devmind/a11y-check.md` first; if the developer already answered, follow that. Otherwise run what is there, then recommend installing the rest, in one question that names each dev dependency (and Playwright's browser download). Each layer finds problems the others can't, so "no new dependency" is not a reason to advise against it. Don't install or change the config before the answer, and store only an answer the developer gave, in that file under `## Tools`.

- Install (recommended).
- Go without: the missing layer is not checked, and the report says what that leaves out.

When adding the ESLint rules:

- Plain config: add `jsxA11y.flatConfigs.recommended` to the flat config.
- The plugin is already there (Next.js): add only `{ rules: jsxA11y.flatConfigs.recommended.rules }`. Adding the whole config fails with a "Cannot redefine plugin" error.
- ESLint 10: version 6.10.2 of the plugin declares support up to ESLint 9, so npm refuses the install without `--legacy-peer-deps`. The rules did run on ESLint 10 when tried. Tell the developer and let them choose; for a new project, ESLint 9 avoids it.
- TypeScript 7: `typescript-eslint` (8.77 when tried) refuses to run on it. Look up whether that has changed; if not, parse with `@babel/eslint-parser` and `@babel/core`, which leaves the project's TypeScript alone. Name both in the install question. The whole flat config, to merge into the project's own:

  ```js
  import babelParser from "@babel/eslint-parser";
  import jsxA11y from "eslint-plugin-jsx-a11y";

  export default [
    { ...jsxA11y.flatConfigs.recommended, files: ["**/*.{jsx,tsx}"] },
    {
      files: ["**/*.tsx"], // .jsx keeps the parser it has
      languageOptions: {
        parser: babelParser,
        parserOptions: {
          requireConfigFile: false,
          babelOptions: { babelrc: false, configFile: false, parserOpts: { plugins: ["typescript", "jsx"] } },
        },
      },
    },
  ];
  ```

## 2. Code: the linter

```
npx eslint <changed files>
```

This gives the same errors the developer's editor underlines. Treat every `jsx-a11y/*` result on the changed files as a finding, warnings included. If the project has a lint script with its own options, use that.

ESLint can't see inside custom components unless they are mapped in the plugin's settings, and it doesn't read CSS; the next layer covers part of that.

When a finding is wrong here, use ESLint's own comment with a reason: `// eslint-disable-next-line jsx-a11y/<rule> -- <reason>`. It is for real exceptions, not for getting a clean run; list each one you add in the report, so the developer can disagree. A backdrop that closes a dialog on click needs no exception: put the handler on a backdrop element with `role="presentation"` instead of on the `<dialog>`, and make sure Escape and a real button close it too.

## 3. Rendered: Playwright and axe

axe checks the page in a browser, so it needs the page open in each state. If the project already has an axe helper, extend that one with what it lacks. Otherwise copy `assets/a11y.ts` next to the Playwright tests. Then call it from a test:

```ts
await page.goto("/settings");
await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible(); // an empty page has no findings either
await expectAccessible(page);
await page.getByRole("button", { name: "Delete" }).click();
await expectAccessible(page); // the dialog is a different page to a screen reader
```

Call it once per state the change adds: dialog open, form with errors, menu open, empty list. `expectAccessible` runs axe with the WCAG 2.2 AA rules in light and dark, then presses Tab through the page in both and reports controls that can't be reached or don't look different when focused, which axe doesn't check.

The helper is TypeScript. When the project's browser tests are in another language, run axe from there with the WCAG 2.2 AA tags in light and dark, and do the keyboard walk by hand or offer a small Node test folder that opens the running site with the helper. Say in the report which one it was.

- For UI you built or changed, leave the test in the project, so the next change is checked too. For a one-off audit, remove what you added.
- If the keyboard walk reports something you can see is fine, find out why before changing the design to please it.
- Violations and keyboard problems stop the work, like ESLint findings. In a project at an early stage the `feature` skill says which keyboard problems can wait.
- `check by hand, focus changes something only away from the control` is a finding too: the page changes somewhere, but nothing there says which control has focus. A change on the control, its label or a card that holds only that control passes. Fix it by showing focus on the control itself.
- `needs review` lines don't fail the test, so read the output even when it passes. They are cases the tools couldn't decide: text over an image, a control Tab skips on purpose or by mistake, a menu that closes when it loses focus, a control that is turned off once Tab has passed it. Look at each one, and list for the developer what you can't settle.
- In a widget with roving focus (tabs, listbox, radio group), only one item is a Tab stop, and the arrow keys move between the rest. Test the arrow keys separately.

## 4. By hand: what no tool can judge

Check these in the code or a screenshot, and give the developer only the ones that need a person:

- Do alt texts, labels, link texts and error messages say something useful out of context?
- Is color ever the only signal (an error, a status, a chart series)?
- Does focus move into a dialog when it opens, and back to its trigger when it closes?
- Does every animation or movement have a `prefers-reduced-motion` variant? (WCAG asks this at AAA; report it, but it doesn't stop the work unless the project's rules require it.)
- Is a change without a page load (saved, failed, loaded) announced through a live region?
- Does the content still work at 320px width and at 200% zoom?
- Only a person can do this: go through the new flow once with a screen reader.

## 5. Fix, then run again

Prefer the native element over added ARIA: a `<button>` brings focus, Enter, Space and its role at once. A `div` needs all four written by hand, and one gets forgotten. Fix what the current change caused. In files you were only asked to check, or for problems that were there before, report them and let the developer decide.

After fixing, run the layer again; a fix that wasn't rerun isn't checked.

## 6. Report

Write it in the developer's language, headings included.

```
a11y-check: <what was checked>
Code: <linter>, <n> files, <findings fixed / left> | not run: <why>
Rendered: <pages and states, light and dark: result> | not run: <why>
By hand: <checked: result> · for you: <what needs a person>
Exceptions: <file:line rule: reason> | none
Not checked: <what this run can't tell>
```

Say "no findings in the layers that ran", never "passes AA" or "accessible": automated checks find only part of the problems, and conformance also needs the by-hand part.

In a devmind session file, tag this work `[skill a11y-check]` in the decision trace.
