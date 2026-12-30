/**
 * The empty `app.keymap` and `app.scope` a window is given in the Node tests.
 * Keys reach a window for real in the stories (e2e/).
 */
export class TestScope {
	constructor(readonly parent?: TestScope) {}
}
export class TestKeymap {}
