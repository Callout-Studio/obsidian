/**
 * webPanel/chooseServicePage.ts — the Publish to the web panel before a
 * service is chosen: the question is the whole page.
 *
 *   ┌──────────────────────────────────┐
 *   │ Website hosting service          │
 *   │ ╭ Choose your service below  ⌄ ╮ │  ← the list, off
 *   │ ──────────────────────────────── │
 *   │  Choose the service that hosts   │
 *   │            your site.            │
 *   │ ╭──────────────────────────────╮ │
 *   │ │ ◇  Quartz          SUGGESTED │ │
 *   │ ╰──────────────────────────────╯ │
 *   │ ╭──────────────────────────────╮ │
 *   │ │ ➤  Obsidian Publish          │ │
 *   │ ╰──────────────────────────────╯ │
 *   │ ╭──────────────────────────────╮ │
 *   │ │ 🌱 Digital Garden            │ │
 *   │ ╰──────────────────────────────╯ │
 *   │  You can change it anytime from  │
 *   │         the list above.          │
 *   └──────────────────────────────────┘
 *
 * Who calls it. `WebPanelView.drawChoose`, at each drawing while no service is
 * chosen. The list at the top is off then, saying to choose below, and lights
 * up once a button here is pressed (see `WebPanelView.ts`).
 *
 * The main idea (2026-12-08, issue #94). The service is the user's choice,
 * made here with one press, and never the panel's: until then the panel chose
 * the likeliest service by itself, and a user whose vault only looked like
 * Obsidian Publish's never saw that the field at the top was a list. So:
 *
 * - **One button per service, each a row of its own**, a box like a step's
 *   with the service's icon before its name, in the list's order (the
 *   services the vault points at first). They were three side by side for a
 *   moment that day; the user found rows read more naturally, and a row has
 *   room for any language's words.
 * - **The guess is a grey Suggested tag** at the end of the likeliest
 *   service's row only (`settings/recommendedBadge.ts`, Obsidian's flat
 *   flair). It is no fill or accent: a weak sign (the Publish core plugin on)
 *   must not pull the press.
 * - **A line under the buttons** says what the user cannot do yet: the
 *   choice can be changed anytime from the list above. It said, for a
 *   moment, that more than one service can be set up; the user found that
 *   odd to raise here.
 * - **No mascot.** The page had the brush over the question for a moment;
 *   with the buttons and the line it was too full, the user said.
 * - **The buttons are a group named by the question**, so a screen reader
 *   says the question when the keyboard enters them.
 */
import { setIcon } from "obsidian";
import { t } from "../i18n";
import type { WebTargetId } from "../manager/web/targets";
import { renderRecommendedBadge } from "../settings/recommendedBadge";
import { SERVICE_ICON, serviceName } from "./webPanelCopy";

export interface ChooseServiceSpec {
	/** The services, in the list's order. */
	services: readonly WebTargetId[];
	/** The likeliest service, which gets the tag; none where the vault points nowhere. */
	suggested: WebTargetId | undefined;
	onChoose(service: WebTargetId): void;
}

/** Gives each drawing's question an id of its own, for the group's name to point at. */
let questionIds = 0;

/** Draw the page that asks for a service into `scroll`, the panel's scrolling part. */
export function drawChooseService(scroll: HTMLElement, spec: ChooseServiceSpec): void {
	const page = scroll.createDiv({ cls: "cs-web-choose-page" });
	const question = page.createDiv({
		cls: "cs-web-choose",
		text: t("web.intro"),
		attr: { id: `cs-web-choose-${questionIds++}` },
	});
	const choices = page.createDiv({
		cls: "cs-web-choices",
		attr: { role: "group", "aria-labelledby": question.id },
	});
	for (const service of spec.services) {
		const button = choices.createEl("button", { cls: "cs-web-choice", attr: { type: "button" } });
		// The panel puts the keyboard back on the same button after a drawing (`WebPanelView.draw`).
		button.dataset.csKey = `choose:${service}`;
		setIcon(button.createSpan({ cls: "cs-web-choice-icon" }), SERVICE_ICON[service]);
		button.createSpan({ cls: "cs-web-choice-name", text: serviceName(service) });
		if (service === spec.suggested) renderRecommendedBadge(button, t("web.suggested"));
		button.addEventListener("click", () => spec.onChoose(service));
	}
	page.createDiv({ cls: "cs-web-choose-note", text: t("web.chooseLater") });
}
