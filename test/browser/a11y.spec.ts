// The rendered layer of a11y-check, run against small pages. Its own folder, because the repo itself has no dependencies.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible } from "./a11y.ts";

const BUTTONS = '<button id="a">First</button> <button id="b">Second</button>';
const SIZE = "button { min-height: 32px; }"; // large enough for axe's target-size

const show = (page: Page, css: string, body: string) =>
  page.setContent(`<!doctype html><html lang="en"><head><title>Page</title><style>${SIZE} ${css}</style></head><body><main><h1>Page</h1>${body}</main></body></html>`);

/** What `expectAccessible` fails with, one entry per problem. */
const problems = (...args: Parameters<typeof expectAccessible>): Promise<string[]> =>
  expectAccessible(...args).then(() => [], (error) => error.matcherResult.actual);

const unsure = (scheme: string, id: string) => expect.stringMatching(new RegExp(`^${scheme} focus, .*<button id="${id}"`));

for (const [ring, css] of [
  ["the browser's own ring", ""],
  ["an outline on :focus-visible", "button:focus-visible { outline: 3px solid #06c; }"],
  ["a box-shadow", "button { outline: none; } button:focus { box-shadow: 0 0 0 3px #06c; }"],
]) {
  test(`accepts ${ring}`, async ({ page }) => {
    await show(page, css, BUTTONS);
    await expectAccessible(page);
  });
}

test("reports a control without a visible ring, with its color scheme", async ({ page }) => {
  await show(page, "#a { outline: none; }", BUTTONS);
  expect(await problems(page)).toEqual([unsure("light", "a"), unsure("dark", "a")]);
});

test("reports a ring that is missing in dark only for dark", async ({ page }) => {
  await show(page, "@media (prefers-color-scheme: dark) { #a { outline: none; } }", BUTTONS);
  expect(await problems(page)).toEqual([unsure("dark", "a")]);
});

test("accepts a control named as checked by hand, and still reports the others", async ({ page }) => {
  await show(page, "button { outline: none; }", BUTTONS);
  expect(await problems(page, { focusChecked: ["#a"] })).toEqual([unsure("light", "b"), unsure("dark", "b")]);
  expect(await problems(page, { focusChecked: ["#a", "#b"] })).toEqual([]);
});

test("finds the named control by its own attributes, not its text or its children", async ({ page }) => {
  await show(page, "button, div { outline: none; }", '<button class="[&>svg]:size-4" id="a">First</button><div tabindex="0" id="card"><button id="b">Second</button></div>');
  expect(await problems(page, { focusChecked: ["#a", "#b"] })).toEqual([expect.stringMatching(/^light focus, .*<div /), expect.stringMatching(/^dark focus, .*<div /)]);
});

test("reports axe and focus findings together", async ({ page }) => {
  await show(page, "#a { outline: none; }", `${BUTTONS}<input id="c">`);
  expect(await problems(page)).toEqual(["light label: #c", unsure("light", "a"), "dark label: #c", unsure("dark", "a")]);
});

test("leaves an open menu open and the focus where it was", async ({ page }) => {
  await show(page, "", '<button id="a">Menu</button><div id="menu"><button id="b">Item</button></div><script>a.onblur = () => menu.remove();</script>');
  await page.locator("#a").focus();
  await expectAccessible(page);
  await expect(page.locator("#b")).toBeVisible();
  await expect(page.locator("#a")).toBeFocused();
});

test("accepts a page without controls", async ({ page }) => {
  await show(page, "", "<p>Text</p>");
  await expectAccessible(page);
});
