// Rendered layer of a11y-check. Copy next to the project's Playwright tests and call it for each page and
// each state that changes the page (dialog open, form with errors, menu open).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { Audit, Outcome } from "@siteimprove/alfa-act";
import { Playwright } from "@siteimprove/alfa-playwright";
import { Rules } from "@siteimprove/alfa-rules";

const WCAG_22_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** `focusChecked`: selectors of controls whose focus Alfa can't judge and someone has looked at, in light and dark. */
export async function expectAccessible(page: Page, { focusChecked = [] }: { focusChecked?: string[] } = {}) {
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
    for (const control of await unsureFocus(page, focusChecked)) problems.push(`${colorScheme} focus, no visible change found in the CSS: ${control}`);
  }
  expect(problems).toEqual([]);
}

/** The controls for which Alfa's rule R65 finds no visible focus style. It reads the CSS and never says "failed", only "can't tell". */
async function unsureFocus(page: Page, checked: string[]): Promise<string[]> {
  const mark = "data-focus-checked";
  for (const selector of checked) await page.locator(selector).evaluateAll((found, name) => found.forEach((e) => e.setAttribute(name, "")), mark);
  const alfaPage = await Playwright.toPage(await page.evaluateHandle(() => document));
  for (const selector of checked) await page.locator(selector).evaluateAll((found, name) => found.forEach((e) => e.removeAttribute(name)), mark);

  const unsure: string[] = [];
  for (const outcome of await Audit.of(alfaPage, [Rules.get("R65").getUnsafe()]).evaluate()) {
    if (!Outcome.isApplicable(outcome) || Outcome.isPassed(outcome) || outcome.target.attribute(mark).isSome()) continue;
    unsure.push(String(outcome.target).replace(/\s+/g, " ").slice(0, 120));
  }
  return unsure;
}
