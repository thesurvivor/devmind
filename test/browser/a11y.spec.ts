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

const RING = "button { outline: none; } button:focus { outline: 3px solid #06c; }";
const DARK = 'matchMedia("(prefers-color-scheme: dark)").matches';

/** The problems, and the lines the helper prints for a look by hand. */
async function problemsAndReview(page: Page) {
  const lines: string[] = [];
  const log = console.log;
  console.log = (line: string) => lines.push(line);
  try {
    return { problems: await keyboardProblems(page), lines };
  } finally {
    console.log = log;
  }
}

test("focus left on a control by the first walk doesn't count as reached in dark", async ({ page }) => {
  const script = `<script>a.addEventListener("focus", () => { if (${DARK}) b.focus(); });</script>`;
  await show(page, RING, `<button id="a">First</button> <button id="b">Second</button> <button>Third</button>${script}`);
  expect(await keyboardProblems(page)).toEqual(['not reached with Tab in dark: <button id="a">First</button>']);
});

test("accepts a dialog that opens with focus and keeps it", async ({ page }) => {
  const script = '<script>a.focus(); dialog.addEventListener("keydown", (e) => { if (e.key !== "Tab") return; e.preventDefault(); (document.activeElement === a ? b : a).focus(); });</script>';
  await show(page, RING, `<div id="dialog" role="dialog" aria-modal="true"><button id="a">First</button> <button id="b">Last</button></div>${script}`);
  expect(await keyboardProblems(page)).toEqual([]);
});

test("accepts the control's own outline, however far out it is drawn", async ({ page }) => {
  await show(page, `${RING} button { margin: 40px; } button:focus { outline-offset: 20px; }`, `<div>${BUTTONS}</div>`);
  expect(await keyboardProblems(page)).toEqual([]);
});

for (const [name, outline] of [
  ["a transparent outline", "button:focus { outline: 20px solid transparent; outline-offset: 50px; }"],
  ["an outline that is there without focus too", "button { outline: 3px solid #333; outline-offset: 90px; }"],
  ["a see-through outline that is there without focus too", "button { outline: 20px solid rgb(0 0 0 / 0.5); outline-offset: 50px; }"],
])
  test(`${name} around a distant change doesn't make it count`, async ({ page }) => {
    const banner = '<p id="banner">Banner</p><div style="height: 40px"></div>';
    await show(page, `${NO_OUTLINE} ${outline} main:has(button:focus) #banner { background: #06c; }`, `${banner}<div>${BUTTONS}</div>`);
    expect(await keyboardProblems(page)).toEqual([
      "check by hand, focus changes something only away from the control in light, dark: <button>First</button>",
      "check by hand, focus changes something only away from the control in light, dark: <button>Second</button>",
    ]);
  });

for (const [state, turnOff] of [["disabled", "b.disabled = true"], ["inert", "b.parentElement.inert = true"]])
  test(`asks for a look by hand at a control that is ${state} once Tab has passed it`, async ({ page }) => {
    // In dark, "Skipped" hands its focus on: a control that is on and can't be reached is still a problem.
    const script = `<script>b.addEventListener("blur", (e) => { if (e.relatedTarget) ${turnOff}; }); s.addEventListener("focus", () => { if (${DARK}) c.focus(); });</script>`;
    await show(page, RING, `<button>First</button> <span><button id="b">Save</button></span> <button id="s">Skipped</button> <button id="c">Last</button>${script}`);
    const { problems, lines } = await problemsAndReview(page);
    expect(problems).toEqual(['not reached with Tab in dark: <button id="s">Skipped</button>']);
    expect(lines).toEqual([expect.stringMatching(/^needs review, keyboard: dark, turned off before Tab reached it.*<button id="b"/)]);
  });

test("reports a control that Tab skips in dark, also when it is turned off later in that walk", async ({ page }) => {
  const script = `<script>a.addEventListener("focus", () => { if (${DARK}) b.focus(); }); c.addEventListener("focus", () => { if (${DARK}) a.disabled = true; });</script>`;
  await show(page, RING, `<button id="a">First</button> <button id="b">Second</button> <button id="c">Third</button>${script}`);
  expect(await keyboardProblems(page)).toEqual(['not reached with Tab in dark: <button id="a" disabled="">First</button>']);
});

test("measures focus in dark when the control closed in light before it could be measured", async ({ page }) => {
  const css = `${NO_OUTLINE} ${END_RING} @media (prefers-color-scheme: light) { main:has(#item:focus) #banner { background: #06c; } .closed { display: none; } }`;
  const script = `<script>item.addEventListener("blur", () => { if (!${DARK}) item.className = "closed"; });</script>`;
  await show(page, css, `${BANNER}<button id="item">Item</button>${END}${script}`);
  const { problems, lines } = await problemsAndReview(page);
  expect(problems).toEqual(['focus not visible in dark: <button id="item" class="closed">Item</button>']);
  expect(lines).toEqual([expect.stringMatching(/^needs review, keyboard: light, no focus style found/)]);
});

test("measures focus in dark when the control was hidden there during the walk in light", async ({ page }) => {
  const css = `${NO_OUTLINE} ${END_RING} @media (prefers-color-scheme: dark) { .off { display: none; } }`;
  const script = `<script>document.addEventListener("keydown", () => item.classList.toggle("off", !${DARK}));</script>`;
  await show(page, css, `<button id="item">Item</button>${END}${script}`);
  expect(await keyboardProblems(page)).toEqual([expect.stringMatching(/^focus not visible in light: <button id="item"/), expect.stringMatching(/^focus not visible in dark: <button id="item"/)]);
});

test("a menu that is removed from the page when it loses focus is left for a look by hand", async ({ page }) => {
  const script = '<script>const item = menu.querySelector("button"); item.addEventListener("blur", () => menu.remove()); item.focus();</script>';
  await show(page, `${NO_OUTLINE} ${END_RING}`, `<div id="menu"><button>Rename</button></div>${END}${script}`);
  const { problems, lines } = await problemsAndReview(page);
  expect(problems).toEqual([]);
  expect(lines[0]).toMatch(/^needs review, keyboard: light, no focus style found.*Rename/);
});
