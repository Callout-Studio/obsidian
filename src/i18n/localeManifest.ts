/**
 * i18n/localeManifest.ts — GENERATED FILE, do not edit.
 *
 * What each downloadable locale file should contain, baked into the build by
 * scripts/generate-locales.mjs. Regenerate with `npm run i18n:generate`; the
 * build does it for you, and CI fails if the result differs from what is
 * committed.
 *
 * Knowing the exact bytes and SHA-256 up front is what makes the download safe
 * to justify — a mis-served or tampered response cannot be accepted — and it
 * doubles as the staleness signal: a cached file whose hash no longer matches
 * this table is one an older version of the plugin downloaded.
 */

/** The on-disk locale format this build understands. */
export const LOCALE_FORMAT = 1;

/** A locale file's id, which is its source module name (`zhTW`, not `zh-tw`). */
export type LocaleFileId = keyof typeof LOCALE_MANIFEST;

export interface LocaleManifestEntry {
	/** Exact size of the JSON file, as a cheap gate before hashing. */
	bytes: number;
	/** SHA-256 of the file's bytes, verified before anything is registered. */
	sha256: string;
	/** How many strings it holds. Diagnostics only. */
	keys: number;
}

export const LOCALE_MANIFEST = {
	"ar": {
		bytes: 124315,
		sha256: "e57d429cec92abb24ae9a64e1942bb0798830dc6e37eddbf0d66f8e56aed832e",
		keys: 1358,
	},
	"bg": {
		bytes: 148208,
		sha256: "57d622cf28e06dcaf15a89262e2479443a023bef0e0e19cf4b3a97eec84184cd",
		keys: 1358,
	},
	"cs": {
		bytes: 102203,
		sha256: "5fc2e045295189fa107e948ac82652b7401fe4f6611cf8db9e9fa9d902a03227",
		keys: 1358,
	},
	"da": {
		bytes: 98703,
		sha256: "797dbece5f6c1e66765b0d70821639a7acb5cd242451bf8f15f78278bba6172a",
		keys: 1358,
	},
	"de": {
		bytes: 108185,
		sha256: "a00fc4e0ab42887bd34c7689b522b01c9d5e99006f5771e370b0ffcba64319ee",
		keys: 1358,
	},
	"el": {
		bytes: 157477,
		sha256: "2f3806472c99bf0fd0cec1400c90de9b2946947e3f23b43233adf9dbd64ab564",
		keys: 1358,
	},
	"es": {
		bytes: 104336,
		sha256: "b719dcc4d7428ea2795cb873306c80298c9508d8adabb76c46b0df2f7e66ab04",
		keys: 1358,
	},
	"fa": {
		bytes: 137025,
		sha256: "65ba980511c90c6b5ff80e5280015c228adfc06dd92d4c7d5d68e07cb135cbd7",
		keys: 1358,
	},
	"fi": {
		bytes: 102115,
		sha256: "64f10adcdc389e16a90358754eac5fa3168a146c2d8d5f524333c27827380a7c",
		keys: 1358,
	},
	"fr": {
		bytes: 109206,
		sha256: "b1beaaad3e45fdcd72b2c445acde5148fa3e2ff3356159e8adadeb1fc1fd9f17",
		keys: 1358,
	},
	"he": {
		bytes: 123150,
		sha256: "1c6a9f1ddb257b048cb4022baa4a117de798623ce7d69cc4b84056dc31b235ec",
		keys: 1358,
	},
	"hi": {
		bytes: 172214,
		sha256: "3037fca936f58e4e0133007ed60a7af06036cbc436d60d11ac64b0ae0a72ba4f",
		keys: 1358,
	},
	"hu": {
		bytes: 109433,
		sha256: "92bf952afde17909bb52804039f4e53976e0b236cac160f2666c3b23427ccdb9",
		keys: 1358,
	},
	"id": {
		bytes: 98896,
		sha256: "67fffccc87193e756f55f715df7c4e3f79b67e6873936ce0275da49322e60369",
		keys: 1358,
	},
	"it": {
		bytes: 104654,
		sha256: "d95df05842ccdf0e02f2360e6afdedc0ab9209c0fbce11e3cd9edd8634824f04",
		keys: 1358,
	},
	"ja": {
		bytes: 119944,
		sha256: "9660f1cdf5fc827dbe6fe5b8ab0d83ee4fd339d8b68b0faa621ac9cb96b6b66d",
		keys: 1358,
	},
	"ko": {
		bytes: 109970,
		sha256: "4534153937c120831529c1d1ffb7524f46388bb5a9c643c0aff0cc6941cdd275",
		keys: 1358,
	},
	"ms": {
		bytes: 99104,
		sha256: "adbea6fa78f78f7d67a8483cc7d6fd8ac765991d95e2b6e3be5f10ccefa331ef",
		keys: 1358,
	},
	"nb": {
		bytes: 99413,
		sha256: "85f936223fb67885c571a1697170f6c78ef90302365cf8d0c5914276014e6517",
		keys: 1358,
	},
	"nl": {
		bytes: 102942,
		sha256: "6f733c0b0d69e8d4a0aabc9a75ec54d289697bbb30a0ab0af1d6c9046f16748c",
		keys: 1358,
	},
	"pl": {
		bytes: 103100,
		sha256: "86eb08fe71a9e9cedf1dae66dd372c0dc5494ac7edf8d19c977c0c7cada83a2c",
		keys: 1358,
	},
	"pt": {
		bytes: 104332,
		sha256: "8a01006d64f1cb0809430850be350fcbd648e364471d25a54ffb19866c569922",
		keys: 1358,
	},
	"ro": {
		bytes: 106486,
		sha256: "9ddce6e93d3c0c106f9a85eae0d6f20525d834676554d4f3ff259c45607c2396",
		keys: 1358,
	},
	"ru": {
		bytes: 144726,
		sha256: "46d74ccbe2ae951f66dac28bab2106744019773ad279ceffa2a77edb26e29778",
		keys: 1358,
	},
	"sv": {
		bytes: 100824,
		sha256: "65805b4bf05d880d443efdc19d1da378f60c54ef72d3e6bf6e94475223788f32",
		keys: 1358,
	},
	"th": {
		bytes: 171061,
		sha256: "c571637ea1f0ddb88104d3b09468a3894f54e17250b132250220aae31a225d1c",
		keys: 1358,
	},
	"tr": {
		bytes: 102530,
		sha256: "ae92ac276e29db41bfd60191ef5de9401d73df0ca11391230ed36d70540cc9c2",
		keys: 1358,
	},
	"uk": {
		bytes: 142233,
		sha256: "75d241a36f19c4ef27f04f13a077f2dbbae39000a2979a53fc9e4093bdc348b5",
		keys: 1358,
	},
	"vi": {
		bytes: 114208,
		sha256: "11c8c90cf6190bf9afc664b7a17531f01ad414d55afb0aceb0a675cfadca8206",
		keys: 1358,
	},
	"zh": {
		bytes: 93423,
		sha256: "3001fe11e7d60eab9b6661a971b89b067467c5e44a56370fcbb92d2559f013e8",
		keys: 1358,
	},
	"zhTW": {
		bytes: 93781,
		sha256: "0e08a4c708eadc2f952199d499fdc7fefe70b1201309d536bd83e029d7f606fb",
		keys: 1358,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
