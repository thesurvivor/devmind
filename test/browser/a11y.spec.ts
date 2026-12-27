// The rendered layer of a11y-check, run against small pages. Its own folder, because the repo itself has no dependencies.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, keyboardProblems } from "./a11y.ts";

const BUTTONS = "<button>First</button> <button>Second</button>";
const BANNER = '<p id="banner">Banner</p><div style="height: 200px"></div>';
const NO_OUTLINE = "button, input { outline: none; }";

const show = (page: Page, css: string, body: string) =>
  page.setContent(`<!doctype html><html lang="en"><head><title>Page</title><style>${css}</style></head><body><main><h1>Page</h1>${body}</main></body></html>`);

/** Keeps the focus on the first button when the condition holds. */
const trap = (condition: string) => `<script>
  document.querySelector("button").addEventListener("keydown", (e) => { if (e.key === "Tab" && ${condition}) e.preventDefault(); });
</script>`;

test("reports a control that Tab can't reach in dark only", async ({ page }) => {
  await show(page, "", BUTTONS + trap('matchMedia("(prefers-color-scheme: dark)").matches'));
  expect(await keyboardProblems(page)).toEqual(["not reached with Tab in dark: <button>Second</button>"]);
});

test("reports a control that Tab can't reach in either scheme once", async ({ page }) => {
  await show(page, "", BUTTONS + trap("true"));
  expect(await keyboardProblems(page)).toEqual(["not reached with Tab in light, dark: <button>Second</button>"]);
});

test("accepts a visible outline around the focused control", async ({ page }) => {
  await show(page, "button { min-height: 32px; } button:focus-visible { outline: 3px solid #06c; }", BUTTONS);
  await expectAccessible(page);
});

test("reports focus that is not visible", async ({ page }) => {
  await show(page, NO_OUTLINE, BUTTONS);
  expect(await keyboardProblems(page)).toEqual([
    "focus not visible in light, dark: <button>First</button>",
    "focus not visible in light, dark: <button>Second</button>",
  ]);
});

test("asks for a check by hand when focus changes only a distant banner", async ({ page }) => {
  await show(page, `${NO_OUTLINE} #banner { background: #fff; } main:has(button:focus) #banner { background: #06c; }`, BANNER + BUTTONS);
  expect(await keyboardProblems(page)).toEqual([
    "check by hand, focus changes something only away from the control in light, dark: <button>First</button>",
    "check by hand, focus changes something only away from the control in light, dark: <button>Second</button>",
  ]);
});

test("asks the same when a focus handler makes the distant change", async ({ page }) => {
  const script = '<script>for (const b of document.querySelectorAll("button")) { b.onfocus = () => (banner.style.background = "#06c"); b.onblur = () => (banner.style.background = ""); }</script>';
  await show(page, NO_OUTLINE, BANNER + BUTTONS + script);
  expect(await keyboardProblems(page)).toEqual([
    "check by hand, focus changes something only away from the control in light, dark: <button>First</button>",
    "check by hand, focus changes something only away from the control in light, dark: <button>Second</button>",
  ]);
});

const CARD = `${NO_OUTLINE} .card { padding: 60px; margin: 20px; } .card:focus-within { outline: 3px solid #06c; }`;

test("accepts a ring around a card that holds one control", async ({ page }) => {
  await show(page, CARD, '<div class="card"><button>First</button></div><div class="card"><button>Second</button></div>');
  expect(await keyboardProblems(page)).toEqual([]);
});

test("asks for a check by hand when the ring is around a card with two controls", async ({ page }) => {
  await show(page, CARD, `<div class="card">${BUTTONS}</div>`);
  expect(await keyboardProblems(page)).toEqual([
    "check by hand, focus changes something only away from the control in light, dark: <button>First</button>",
    "check by hand, focus changes something only away from the control in light, dark: <button>Second</button>",
  ]);
});

test("accepts focus shown on the control's label", async ({ page }) => {
  const css = `${NO_OUTLINE} input { position: absolute; left: 0; opacity: 0; } label { margin-left: 200px; } input:focus + label { outline: 3px solid #06c; }`;
  await show(page, css, '<input type="checkbox" id="a"><label for="a">One</label><br><br><input type="checkbox" id="b"><label for="b">Two</label>');
  expect(await keyboardProblems(page)).toEqual([]);
});

test("a menu that the first walk closes is not reported as unreachable", async ({ page }) => {
  const menu = '<button>Open</button><div id="menu"><button>Rename</button> <button>Delete</button></div><button>After</button>';
  const script = '<script>menu.addEventListener("focusout", (e) => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.hidden = true; }); menu.querySelector("button").focus();</script>';
  await show(page, "button:focus-visible { outline: 3px solid #06c; }", menu + script);
  expect(await keyboardProblems(page)).toEqual([]);
});

test("a page without controls has no keyboard problems", async ({ page }) => {
  await show(page, "", "<p>Text</p>");
  expect(await keyboardProblems(page)).toEqual([]);
});

test("a scheme without controls has no keyboard problems", async ({ page }) => {
  await show(page, "button:focus-visible { outline: 3px solid #06c; } @media (prefers-color-scheme: dark) { button { display: none; } }", BUTTONS);
  expect(await keyboardProblems(page)).toEqual([]);
});

test("a control that closes before it can be measured is not reported for a distant change", async ({ page }) => {
  const css = `${NO_OUTLINE} #after:focus { outline: 3px solid #06c; } main:has(#menu button:focus) #banner { background: #06c; }`;
  const script = '<script>const item = menu.querySelector("button"); item.onfocus = () => (item.style.outline = "3px solid #06c"); item.onblur = () => (menu.hidden = true); item.focus();</script>';
  await show(page, css, `${BANNER}<div id="menu"><button>Rename</button></div><button id="after">After</button>${script}`);
  expect(await keyboardProblems(page)).toEqual([]);
});

test("asks for a check by hand when the ring is around a card that takes focus itself", async ({ page }) => {
  await show(page, CARD, '<div class="card" tabindex="0" role="group"><button>First</button></div>');
  expect(await keyboardProblems(page)).toEqual(["check by hand, focus changes something only away from the control in light, dark: <button>First</button>"]);
});

test("a hidden label over a distant change doesn't make it count", async ({ page }) => {
  const css = `${NO_OUTLINE} label { position: absolute; top: 60px; left: 0; width: 600px; height: 80px; visibility: hidden; } main:has(input:focus) #banner { background: #06c; }`;
  await show(page, css, `${BANNER}<label for="a">Name</label><input id="a"> <button>Second</button>`);
  expect(await keyboardProblems(page)).toContain('check by hand, focus changes something only away from the control in light, dark: <input id="a">');
});

const END = '<p><button id="end">End</button></p>';
const END_RING = "#end:focus { outline: 3px solid #06c; }";

test("asks for a check by hand when the ring is around a label that takes focus itself", async ({ page }) => {
  const css = `${NO_OUTLINE} ${END_RING} label { display: block; padding: 60px; outline: none; } label:focus-within { outline: 3px solid #06c; }`;
  await show(page, css, `<label tabindex="0">Name <input type="checkbox"></label>${END}`);
  expect(await keyboardProblems(page)).toEqual([expect.stringMatching(/^check by hand, .* in light, dark: <input type="checkbox"/)]);
});

test("accepts a ring around a card inside a wrapper without a box", async ({ page }) => {
  await show(page, `${CARD} ${END_RING} .wrapper { display: contents; }`, `<div class="wrapper"><div class="card"><button>First</button></div></div>${END}`);
  expect(await keyboardProblems(page)).toEqual([]);
});

test("a menu closed by the first walk is not reported when the other scheme has no controls left", async ({ page }) => {
  const css = `button:focus { outline: 3px solid #06c; } @media (prefers-color-scheme: dark) { #end { display: none; } }`;
  const script = '<script>menu.addEventListener("focusout", (e) => { if (e.relatedTarget) menu.hidden = true; }); menu.querySelector("button").focus();</script>';
  await show(page, css, `<div id="menu"><button>Rename</button></div>${END}${script}`);
  expect(await keyboardProblems(page)).toEqual([]);
});

test("a change between the lines of a label doesn't count as on the label", async ({ page }) => {
  const css = `${NO_OUTLINE} label { line-height: 120px; } #banner { position: absolute; top: 97px; margin: 0; width: 300px; height: 20px; } main:has(input:focus) #banner { background: #06c; }`;
  await show(page, css, '<p><input id="a"> <button>Other</button></p><div style="position: relative"><label for="a">One<br>Two</label><p id="banner"></p></div>');
  expect(await keyboardProblems(page)).toContain('check by hand, focus changes something only away from the control in light, dark: <input id="a">');
});
