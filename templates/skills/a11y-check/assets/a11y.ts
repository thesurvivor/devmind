// Rendered layer of a11y-check. Copy next to the project's Playwright tests and call it for each page and
// each state that changes the page (dialog open, form with errors, menu open).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";

const WCAG_22_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const SCHEMES = ["light", "dark"] as const;

export async function expectAccessible(page: Page) {
  const problems: string[] = [];
  for (const colorScheme of SCHEMES) {
    // Reduced motion: otherwise axe measures colors in the middle of a transition.
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    // Named to turn them on: target-size (WCAG 2.2) is off by default, tabindex is outside the WCAG tags.
    const { violations, incomplete } = await new AxeBuilder({ page })
      .options({ runOnly: { type: "tag", values: WCAG_22_AA }, rules: { "target-size": { enabled: true }, tabindex: { enabled: true } } })
      .analyze();
    for (const v of violations) for (const n of v.nodes) problems.push(`${colorScheme} ${v.id}: ${n.target.join(" ")}`);
    for (const v of incomplete) for (const n of v.nodes) review(`${colorScheme} ${v.id}: ${n.target.join(" ")}`);
  }
  // Last, because walking out of an open menu closes it.
  problems.push(...(await keyboardProblems(page)));
  expect(problems).toEqual([]);
}

const review = (message: string) => console.log(`needs review, ${message}`);

/** Presses Tab through the page: every control must be reached, and look different while focused, in light and dark. */
export async function keyboardProblems(page: Page): Promise<string[]> {
  const problems: string[] = [];
  const skipped = new Set<string>();
  // Both schemes are marked before any walk: some controls exist in one scheme only, and walking can close a menu.
  const stops: Stops = { light: [], dark: [] };
  for (const colorScheme of SCHEMES) {
    await page.emulateMedia({ colorScheme });
    const marked = await markStops(page);
    stops[colorScheme] = marked.stops;
    marked.skipped.forEach((html) => skipped.add(html));
  }
  for (const html of skipped) review(`keyboard: Tab skips this, is there another way to it? ${html}`);

  // Tab is pressed through both schemes, but the look of a focused control is measured once, for both at the same time.
  const measured: Measured = { light: new Set(), dark: new Set() };
  const lost: Lost = new Map();
  for (const colorScheme of SCHEMES) {
    if (!stops[colorScheme].length) continue;
    await page.emulateMedia({ colorScheme });
    if (!(await page.locator("[data-a11y-stop]").filter({ visible: true }).count())) {
      review(`keyboard: ${colorScheme}, every control disappeared before Tab reached it; check that state by hand`);
      continue;
    }
    problems.push(...(await walk(page, colorScheme, stops, measured, lost)));
  }
  for (const { schemes, html } of lost.values()) problems.push(`not reached with Tab in ${schemes.join(", ")}: ${html}`);
  await page.evaluate(() => document.querySelectorAll("[data-a11y-stop]").forEach((e) => e.removeAttribute("data-a11y-stop")));
  return problems;
}

type Scheme = (typeof SCHEMES)[number];
type Stops = Record<Scheme, string[]>;
type Measured = Record<Scheme, Set<string>>;
type Lost = Map<string, { schemes: Scheme[]; html: string }>;

/** Numbers the controls Tab should reach in the current color scheme; a control keeps its number in the other one. */
const markStops = (page: Page) =>
  page.evaluate(() => {
    const visible = (e: HTMLElement) => e.checkVisibility({ visibilityProperty: true });
    // An open modal dialog makes the rest of the page unreachable on purpose.
    const modal = [...document.querySelectorAll<HTMLElement>(':modal, [aria-modal="true"]')].filter(visible).at(-1);
    const controls = [
      ...(modal ?? document).querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])'),
    ].filter((e) => !e.matches(":disabled, [type=radio]:not(:checked)") && !e.closest("[inert]") && visible(e));
    let next = document.querySelectorAll("[data-a11y-stop]").length;
    const stops = controls.filter((e) => e.tabIndex >= 0).map((e) => (e.dataset.a11yStop ??= `${next++}`));
    // In these widgets the arrow keys move between the items, so tabindex -1 is right there.
    const widget = "[role=tablist], [role=menu], [role=menubar], [role=listbox], [role=radiogroup], [role=toolbar], [role=tree], [role=grid], [role=treegrid]";
    const lost = controls.filter((e) => e.tabIndex < 0 && e.matches("a, button, input, select, textarea, summary") && !e.closest(widget));
    return { stops, skipped: lost.map((e) => e.outerHTML.slice(0, 120)) };
  });

async function walk(page: Page, walked: Scheme, stops: Stops, measured: Measured, lost: Lost): Promise<string[]> {
  const problems: string[] = [];
  const seen = new Set<string>();
  // Turned off by the walk in the other scheme; one that is turned off later may have been skipped while it was on.
  const off = await page.locator("[data-a11y-stop]").evaluateAll((all) => all.filter((e) => e.matches(":disabled, [inert], [inert] *")).map((e) => (e as HTMLElement).dataset.a11yStop));
  let misses = 0;
  let pressed = false;
  await page.keyboard.press("Shift"); // from here on the browser treats focus as moved by keyboard (:focus-visible)
  // Starts from the control that has focus, if any, and ends when Tab comes back to a control it has been to.
  for (;;) {
    const focused = page.locator("[data-a11y-stop]:focus");
    const id = (await focused.count()) ? await focused.getAttribute("data-a11y-stop") : null;
    if (id !== null) {
      if (seen.has(id)) break;
      // Focus left here by the walk in the other scheme doesn't show that Tab gets here in this one.
      if (pressed || !SCHEMES.some((scheme) => measured[scheme].has(id))) seen.add(id);
      misses = 0;
      const schemes = SCHEMES.filter((scheme) => stops[scheme].includes(id) && !measured[scheme].has(id));
      if (schemes.length) {
        problems.push(...(await focusProblems(page, page.locator(`[data-a11y-stop="${id}"]`), schemes, (scheme) => measured[scheme].add(id))));
        await page.emulateMedia({ colorScheme: walked });
      }
    } else if (++misses > 200) {
      problems.push(`keyboard walk incomplete in ${walked}: 200 Tab presses without reaching a new control; something may hold the focus`);
      break;
    }
    await page.keyboard.press("Tab");
    pressed = true;
  }
  let gone = 0;
  for (const id of stops[walked]) {
    if (seen.has(id)) continue;
    const stop = page.locator(`[data-a11y-stop="${id}"]`);
    if (!(await stop.isVisible())) gone++;
    else if (off.includes(id)) review(`keyboard: ${walked}, turned off before Tab reached it; check that state by hand: ${await describe(stop)}`);
    else if (misses <= 200) lost.set(id, { schemes: [...(lost.get(id)?.schemes ?? []), walked], html: await describe(stop) });
  }
  // The walk in light can close a menu that the walk in dark would need open.
  if (gone) review(`keyboard: ${walked}, ${gone} control(s) disappeared before Tab reached them; check that state by hand`);
  return problems;
}

async function focusProblems(page: Page, stop: Locator, schemes: Scheme[], done: (scheme: Scheme) => void): Promise<string[]> {
  const html = await describe(stop);
  const invisible: string[] = [];
  const distant: string[] = [];
  for (const colorScheme of schemes) {
    await page.emulateMedia({ colorScheme });
    if (await stop.isVisible()) done(colorScheme); // hidden here: its own walk may still find it
    const quiet = await focusChange(page, stop, true);
    if (quiet && quiet.near >= 10) continue;
    // CSS alone shows nothing. Some libraries set the style from their focus handlers, so let those run too.
    const change = quiet && (await focusChange(page, stop, false));
    if (!change) {
      review(`keyboard: ${colorScheme}, no focus style found on it, and it closes when it loses focus, check it by hand: ${html}`);
      break; // the other scheme is measured when its own walk gets here
    }
    if (change.near >= 10) continue;
    // Something changed, but not where it would tell this control from another one.
    if (quiet.anywhere >= 10 || change.anywhere >= 10) distant.push(colorScheme);
    else invisible.push(colorScheme);
  }
  const problems: string[] = [];
  if (invisible.length) problems.push(`focus not visible in ${invisible.join(", ")}: ${html}`);
  if (distant.length) problems.push(`check by hand, focus changes something only away from the control in ${distant.join(", ")}: ${html}`);
  return problems;
}

/**
 * Clearly different pixels between the control without and with focus, near it and anywhere in the viewport.
 * Near is the control, its label, and its own card: the largest element around it that holds no other Tab stop.
 * Quiet: the page's own focus handlers don't run, so a menu stays open and no status text changes.
 * Undefined when the control is gone, before or after losing focus.
 */
async function focusChange(page: Page, stop: Locator, quiet: boolean) {
  const setFocus = (on: boolean) =>
    stop.evaluate(
      (e: HTMLElement, { on, quiet }) => {
        const types = quiet ? ["focus", "blur", "focusin", "focusout"] : [];
        const silence = (event: Event) => event.stopImmediatePropagation();
        for (const t of types) window.addEventListener(t, silence, true);
        if (on) e.focus({ preventScroll: true });
        else e.blur();
        for (const t of types) window.removeEventListener(t, silence, true);
      },
      { on, quiet },
    );
  const look = async (style?: string) => (await page.screenshot({ animations: "disabled", caret: "hide", scale: "css", style })).toString("base64");
  const outline = () => stop.evaluate((e) => ["Style", "Color", "Width", "Offset"].map((part) => getComputedStyle(e)[`outline${part}` as "outlineStyle"]).join());
  if (!(await stop.isVisible())) return undefined;
  await setFocus(false);
  const without = await look();
  if (!(await stop.isVisible())) return undefined;
  const outlineWithout = await outline();
  await setFocus(true);
  const focused = await look();
  // An outline belongs to the control however far out it is drawn: what changes without it is the outline itself.
  // shortcut: lengths before CSS transforms, so a ring on a control scaled up several times is missed; drop `far` if that comes up, it costs a screenshot per control.
  const far = await stop.evaluate((e) => parseFloat(getComputedStyle(e).outlineOffset) + parseFloat(getComputedStyle(e).outlineWidth) > 8);
  const bare = !far || (await outline()) === outlineWithout ? focused : await look(`[data-a11y-stop="${await stop.getAttribute("data-a11y-stop")}"] { outline: none !important; }`);
  const boxes = await stop.evaluate((e: HTMLElement) => {
    const visible = (el: Element) => el.checkVisibility({ visibilityProperty: true });
    const shared = (el: Element) => [el, ...el.querySelectorAll("[data-a11y-stop]")].some((other) => other !== e && other.matches("[data-a11y-stop]") && visible(other));
    // shortcut: on a page with one control the card can be the whole content; give it a size limit if that hides a problem.
    let card = e;
    for (let up = e.parentElement; up && up !== document.body; up = up.parentElement) {
      if (shared(up)) break;
      if (up.getClientRects().length) card = up; // display: contents has no box
    }
    return [e, card, ...[...((e as HTMLInputElement).labels ?? [])].filter((label) => visible(label) && !shared(label))]
      .flatMap((near) => [...near.getClientRects()]) // one per line of a wrapped label
      .filter((box) => box.width && box.height)
      .map(({ left, top, right, bottom }) => ({ left, top, right, bottom }));
  });
  return page.evaluate(
    async ({ images, boxes }) => {
      const [a, b, bare] = await Promise.all(
        images.map(async (base64) => {
          const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))]));
          const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height);
        }),
      );
      // Text edges can shift by a shade between two screenshots of the same thing.
      const differ = (one: ImageData, other: ImageData, i: number) => [0, 1, 2].some((c) => Math.abs(one.data[i + c] - other.data[i + c]) > 24);
      const count = { near: 0, anywhere: 0 };
      for (let i = 0; i < a.data.length; i += 4) {
        if (!differ(a, b, i)) continue;
        const x = (i / 4) % a.width;
        const y = Math.floor(i / 4 / a.width);
        count.anywhere++;
        if (differ(b, bare, i) || boxes.some((b) => x >= b.left - 8 && x <= b.right + 8 && y >= b.top - 8 && y <= b.bottom + 8)) count.near++;
      }
      return count;
    },
    { images: [without, focused, bare], boxes },
  );
}

const describe = (stop: Locator) => stop.evaluate((e) => e.outerHTML.replace(/ data-a11y-stop="\d+"/, "").slice(0, 120));
