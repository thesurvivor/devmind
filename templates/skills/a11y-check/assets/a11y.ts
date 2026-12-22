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

  // The first walk measures both schemes; the second only runs for controls the first scheme doesn't have.
  const done = new Set<string>();
  for (const colorScheme of SCHEMES) {
    if (stops[colorScheme].every((id) => done.has(id))) continue;
    await page.emulateMedia({ colorScheme });
    problems.push(...(await walk(page, colorScheme, stops, done)));
  }
  await page.evaluate(() => document.querySelectorAll("[data-a11y-stop]").forEach((e) => e.removeAttribute("data-a11y-stop")));
  return problems;
}

type Scheme = (typeof SCHEMES)[number];
type Stops = Record<Scheme, string[]>;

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

async function walk(page: Page, walked: Scheme, stops: Stops, done: Set<string>): Promise<string[]> {
  const problems: string[] = [];
  const seen = new Set<string>();
  let misses = 0;
  await page.keyboard.press("Shift"); // from here on the browser treats focus as moved by keyboard (:focus-visible)
  // Starts from the control that has focus, if any, and ends when Tab comes back to a control it has been to.
  for (;;) {
    const focused = page.locator("[data-a11y-stop]:focus");
    const id = (await focused.count()) ? await focused.getAttribute("data-a11y-stop") : null;
    if (id !== null) {
      if (seen.has(id)) break;
      seen.add(id);
      misses = 0;
      if (!done.has(id)) {
        done.add(id);
        const schemes = SCHEMES.filter((scheme) => stops[scheme].includes(id));
        problems.push(...(await focusProblems(page, page.locator(`[data-a11y-stop="${id}"]`), schemes)));
        await page.emulateMedia({ colorScheme: walked });
      }
    } else if (++misses > 200) {
      problems.push("keyboard walk incomplete: 200 Tab presses without reaching a new control; something may hold the focus");
      break;
    }
    await page.keyboard.press("Tab");
  }
  for (const id of stops[walked]) {
    if (done.has(id)) continue;
    done.add(id);
    const stop = page.locator(`[data-a11y-stop="${id}"]`);
    if (!(await stop.isVisible())) review(`keyboard: ${walked}, a control disappeared before Tab reached it; check that state by hand`);
    else if (misses <= 200) problems.push(`not reached with Tab: ${await describe(stop)}`);
  }
  return problems;
}

async function focusProblems(page: Page, stop: Locator, schemes: Scheme[]): Promise<string[]> {
  const html = await describe(stop);
  const invisible: string[] = [];
  for (const [i, colorScheme] of schemes.entries()) {
    await page.emulateMedia({ colorScheme });
    // shortcut: a far change counts here, for a ring drawn around the card. A page that listens for focus on window
    // before this runs can fake one; look only near the control and its card if that ever hides a real problem.
    const quiet = await focusChange(page, stop, true);
    if (quiet && quiet.anywhere >= 10) continue;
    // CSS alone shows nothing. Some libraries set the style from their focus handlers, so let those run too.
    const change = quiet && (await focusChange(page, stop, false));
    if (!change) {
      review(`keyboard: ${schemes.slice(i).join(" and ")}, no focus style found, and it closes when it loses focus, check it by hand: ${html}`);
      break;
    }
    if (change.near >= 10) continue;
    if (change.anywhere >= 10) review(`keyboard: ${colorScheme}, focus changes something only away from the control, does it show where focus is? ${html}`);
    else invisible.push(colorScheme);
  }
  return invisible.length ? [`focus not visible in ${invisible.join(", ")}: ${html}`] : [];
}

/**
 * Clearly different pixels between the control without and with focus, near it and anywhere in the viewport.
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
  const look = async () => (await page.screenshot({ animations: "disabled", caret: "hide", scale: "css" })).toString("base64");
  if (!(await stop.isVisible())) return undefined;
  await setFocus(false);
  const without = await look();
  if (!(await stop.isVisible())) return undefined;
  await setFocus(true);
  const focused = await look();
  const box = (await stop.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  return page.evaluate(
    async ({ images, box }) => {
      const [a, b] = await Promise.all(
        images.map(async (base64) => {
          const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))]));
          const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height);
        }),
      );
      const count = { near: 0, anywhere: 0 };
      for (let i = 0; i < a.data.length; i += 4) {
        // Text edges can shift by a shade between two screenshots of the same thing.
        if (![0, 1, 2].some((c) => Math.abs(a.data[i + c] - b.data[i + c]) > 24)) continue;
        const x = (i / 4) % a.width;
        const y = Math.floor(i / 4 / a.width);
        count.anywhere++;
        if (x >= box.x - 8 && x <= box.x + box.width + 8 && y >= box.y - 8 && y <= box.y + box.height + 8) count.near++;
      }
      return count;
    },
    { images: [without, focused], box },
  );
}

const describe = (stop: Locator) => stop.evaluate((e) => e.outerHTML.replace(/ data-a11y-stop="\d+"/, "").slice(0, 120));
