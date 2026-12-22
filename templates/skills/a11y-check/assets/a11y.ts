// Rendered layer of a11y-check. Copy next to the project's Playwright tests and call it for each page and
// each state that changes the page (dialog open, form with errors, menu open).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const WCAG_22_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export async function expectAccessible(page: Page) {
  const problems: string[] = [];
  for (const colorScheme of ["light", "dark"] as const) {
    // Reduced motion: otherwise axe measures colors in the middle of a transition.
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    // Named to turn them on: target-size (WCAG 2.2) is off by default, tabindex is outside the WCAG tags.
    const { violations, incomplete } = await new AxeBuilder({ page })
      .options({ runOnly: { type: "tag", values: WCAG_22_AA }, rules: { "target-size": { enabled: true }, tabindex: { enabled: true } } })
      .analyze();
    for (const v of violations) for (const n of v.nodes) problems.push(`${colorScheme} ${v.id}: ${n.target.join(" ")}`);
    for (const v of incomplete) for (const n of v.nodes) console.log(`needs review, ${colorScheme} ${v.id}: ${n.target.join(" ")}`);
    for (const p of await keyboardProblems(page)) problems.push(`${colorScheme} ${p}`);
  }
  expect(problems).toEqual([]);
}

/** Presses Tab through the page: every control must be reached, and look different while focused. */
export async function keyboardProblems(page: Page): Promise<string[]> {
  const problems: string[] = [];
  const total = await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    window.getSelection()?.removeAllRanges();
    // An open modal dialog makes the rest of the page unreachable on purpose.
    const modal = [...document.querySelectorAll<HTMLElement>(':modal, [aria-modal="true"]')].filter((e) => e.checkVisibility({ visibilityProperty: true })).at(-1);
    const controls = [...(modal ?? document).querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]")].filter(
      (e) => e.tabIndex >= 0 && !e.matches(":disabled, [type=radio]:not(:checked)") && !e.closest("[inert]") && e.checkVisibility({ visibilityProperty: true }),
    );
    controls.forEach((e, i) => e.setAttribute("data-a11y-stop", `${i}`));
    return controls.length;
  });
  const seen = new Set<string>();
  for (let i = 0; i < total + 5; i++) {
    await page.keyboard.press("Tab");
    const stop = page.locator("[data-a11y-stop]:focus");
    if (!(await stop.count())) continue; // the browser's own stops, or the end of the page
    const id = (await stop.getAttribute("data-a11y-stop"))!;
    if (seen.has(id)) break;
    seen.add(id);
    // The whole viewport: the visible sign may sit on a parent, such as a ring around the card.
    const look = () => page.screenshot({ animations: "disabled", caret: "hide" });
    const focused = await look();
    const el = page.locator(`[data-a11y-stop="${id}"]`);
    await el.evaluate((e: HTMLElement) => e.blur());
    const changed = await changedPixels(page, focused, await look());
    await el.evaluate((e: HTMLElement) => e.focus({ preventScroll: true }));
    if (changed < 10) problems.push(`focus not visible: ${await describe(page, id)}`);
  }
  for (let i = 0; i < total; i++) if (!seen.has(`${i}`)) problems.push(`not reached with Tab: ${await describe(page, `${i}`)}`);
  await page.evaluate(() => document.querySelectorAll("[data-a11y-stop]").forEach((e) => e.removeAttribute("data-a11y-stop")));
  return problems;
}

/** Counts clearly different pixels: text edges can shift by a shade between two screenshots of the same thing. */
const changedPixels = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (images) => {
      const [x, y] = await Promise.all(
        images.map(async (base64) => {
          const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))]));
          const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
        }),
      );
      let count = 0;
      for (let i = 0; i < x.length; i += 4) if ([0, 1, 2].some((c) => Math.abs(x[i + c] - y[i + c]) > 24)) count++;
      return count;
    },
    [a.toString("base64"), b.toString("base64")],
  );

const describe = (page: Page, id: string) =>
  page.locator(`[data-a11y-stop="${id}"]`).evaluate((e) => e.outerHTML.replace(/ data-a11y-stop="\d+"/, "").slice(0, 120));
