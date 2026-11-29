/**
 * manager/theme/finishTransitions.ts — settle a theme's transitions before a
 * computed value is read.
 *
 * Both offscreen readers of a theme's callouts need it: the claim check, which
 * switches the theme's rules off and on and compares, and the appearance probe,
 * which renders a callout and reads its colours and icon. A `transition` the
 * theme put on the callout answers either one with a value on the way to the
 * one the rules settle on. Nothing in `styles.css` turns transitions off for
 * them: a static rule loses to any theme transition at equal weight, since the
 * theme loads after it.
 */

/**
 * Jump every CSS transition running in `el`'s subtree, pseudo-elements
 * included, to its end, so a computed value read now is the one the rules
 * settle on and not a frame of the way there.
 *
 * Keyframe animations are left alone: an infinite one cannot finish, and it
 * reads the same both ways.
 */
export function finishTransitions(el: Element): void {
	const running =
		(el as Element & { getAnimations?: (options?: { subtree?: boolean }) => Animation[] }).getAnimations?.({
			subtree: true,
		}) ?? [];
	for (const animation of running) {
		if (typeof (animation as Animation & { transitionProperty?: unknown }).transitionProperty !== "string") {
			continue;
		}
		try {
			animation.finish();
		} catch {
			/* one that cannot finish keeps running; the read errs toward the theme */
		}
	}
}
