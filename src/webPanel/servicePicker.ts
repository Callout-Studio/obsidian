/**
 * webPanel/servicePicker.ts — the list of services at the top of the Publish
 * to the web panel, drawn: each with its icon and, while something needs the
 * user, a triangle (`drawServiceBadge`), the chosen one's in the field too.
 * Until one is chosen the field says to choose below, and is off.
 *
 * Who calls it. `WebPanelView.drawTop`, at each drawing of the panel.
 */
import { t } from "../i18n";
import { isWebTargetId, type WebTargetId } from "../manager/web/targets";
import type { Verdict } from "../manager/web/webChecklist";
import { SelectDropdown } from "../ui/selectDropdown";
import { SERVICE_ICON, serviceName } from "./webPanelCopy";
import { drawServiceBadge } from "./webPanelFrame";

export interface ServicePickerSpec {
	services: readonly WebTargetId[];
	/** The chosen service, if any. */
	selected: WebTargetId | undefined;
	/** How a service stands, or `null` before the vault was read. */
	verdictOf(service: WebTargetId): Verdict | null;
	onChoose(service: WebTargetId): void;
}

export function drawServicePicker(top: HTMLElement, spec: ServicePickerSpec): SelectDropdown {
	const picker = new SelectDropdown(top, t("web.serviceLabel"), {
		fieldIcon: true,
		placeholder: t("web.serviceChooseBelow"),
	});
	// The panel puts the keyboard back on the field after a drawing (`WebPanelView.draw`).
	picker.controlEl.dataset.csKey = "service";
	picker.setOptions(
		spec.services.map((service) => {
			const verdict = spec.verdictOf(service);
			return {
				value: service,
				label: serviceName(service),
				icon: SERVICE_ICON[service],
				...(verdict ? { badge: (el: HTMLElement) => drawServiceBadge(el, verdict) } : {}),
			};
		}),
	);
	picker.setValue(spec.selected ?? "");
	picker.setDisabled(!spec.selected);
	return picker.onChange((value) => {
		if (isWebTargetId(value)) spec.onChoose(value);
	});
}
