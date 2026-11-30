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
		bytes: 124452,
		sha256: "4e1de3b10575ff3776a68870e4fe48cd821960c9812bee1eb36cfb39d0b322ce",
		keys: 1361,
	},
	"bg": {
		bytes: 148310,
		sha256: "6ec204c5ef3f552dd9a4fbd541823bde5f1d99b5597f4b6992ece0ba3d5ad0d5",
		keys: 1361,
	},
	"cs": {
		bytes: 102280,
		sha256: "0296ad353a79716b0d3210e18aa21780f243446e13756ef16d522e96638d40e4",
		keys: 1361,
	},
	"da": {
		bytes: 98828,
		sha256: "b7769145cf348d1efa65855475d33652f234a374a005395214202420088751a7",
		keys: 1361,
	},
	"de": {
		bytes: 108304,
		sha256: "00163c25db705285084fccf2fb63659e1d91ea41bd9b7d71d0a5ef13d7546372",
		keys: 1361,
	},
	"el": {
		bytes: 157586,
		sha256: "d340a11890863175c84db5a2e2f09816b3d6b278c3ec97d20ae9bfd00064e0cd",
		keys: 1361,
	},
	"es": {
		bytes: 104500,
		sha256: "dd366574b870808102ed927db335bcc05b8f41f14cd230fbaf2ef5aa8d92aeb1",
		keys: 1361,
	},
	"fa": {
		bytes: 137122,
		sha256: "f449508151937a8aaa42b745a6dd6a3f52650785b504264aa761fdca7e3f1afc",
		keys: 1361,
	},
	"fi": {
		bytes: 102140,
		sha256: "73c02cd5f3a229970275266727dfdea1db814a642455f312b1a26b16c283e71e",
		keys: 1361,
	},
	"fr": {
		bytes: 109326,
		sha256: "0ea14de9675b860577de9e490c390d8ab866a052cc44bfe12c95bd473bac2835",
		keys: 1361,
	},
	"he": {
		bytes: 123225,
		sha256: "008c1944cda409749ba654deae860257df597d3e3bfa75d0c230f4a6f0d44785",
		keys: 1361,
	},
	"hi": {
		bytes: 172598,
		sha256: "de3317f21c1a94dac5d86edaa337730ddf9b5586fe8902b22ea26ba87638d24c",
		keys: 1361,
	},
	"hu": {
		bytes: 109433,
		sha256: "2b9098c1e12f4939f3d40a94ac12f2662ef99a5ff79051400b9ec27f46a870ff",
		keys: 1361,
	},
	"id": {
		bytes: 98996,
		sha256: "3cb1231e564a4f73ea175bb979642c1d781840499adea39474a407184521b651",
		keys: 1361,
	},
	"it": {
		bytes: 104880,
		sha256: "b8e8e0b1df37e7b453bcb61010f330b376c6c4904bb82bd7935c66c01d231506",
		keys: 1361,
	},
	"ja": {
		bytes: 120099,
		sha256: "73f4c35c6ce45e7aa912045347be0c3fdbb19e20fdb5228f1148384b3f6b69d2",
		keys: 1361,
	},
	"ko": {
		bytes: 110211,
		sha256: "27bf6467166f3ff1374cf223424e9be700130725efbaebb8b5b207b368e4f194",
		keys: 1361,
	},
	"ms": {
		bytes: 99222,
		sha256: "c09ed67129eb3512f1690f783e38c8c5c0be0591a779af5e735961946dd78996",
		keys: 1361,
	},
	"nb": {
		bytes: 99519,
		sha256: "6b5e89d2513b6390026219bde400438a37b6e35c1b0c3a37f1ab7eb3fb21029b",
		keys: 1361,
	},
	"nl": {
		bytes: 103062,
		sha256: "005338229bb290e799c8d90bc9163139972843f60aaf0e404d65d105395826ab",
		keys: 1361,
	},
	"pl": {
		bytes: 103260,
		sha256: "f3b7aa75ecc45c1f6442ef268c80d32b43c5b1a0e11bcc067a12e16b3885273d",
		keys: 1361,
	},
	"pt": {
		bytes: 104456,
		sha256: "f2a69ac15ae8f8a205f0f9975b0ebd7923cffd070b8f799bcbeeeee707ecc624",
		keys: 1361,
	},
	"ro": {
		bytes: 106643,
		sha256: "c6a63de0adf43b220d1f4e5aa66ba558bf3f7fc333b72a88cd8271a786c994f0",
		keys: 1361,
	},
	"ru": {
		bytes: 144813,
		sha256: "9c08a60966dd8e7ff5f0dbf7b7f0b8f2f6182581ff6b8afeb6f5e155b206ae99",
		keys: 1361,
	},
	"sv": {
		bytes: 100890,
		sha256: "c9ce1f49f7236b96afd20cdda07cc25c60dd135d093b4f37d922d880069ddec0",
		keys: 1361,
	},
	"th": {
		bytes: 171302,
		sha256: "20b54768e2854c8bd17cf84f6a506c880c7350840b1e87efbfb38a194d654f67",
		keys: 1361,
	},
	"tr": {
		bytes: 102690,
		sha256: "89796ebfb4bc54f8f6bcf42eafe3a26dc13401f25c910958ca06e33df80e266f",
		keys: 1361,
	},
	"uk": {
		bytes: 142351,
		sha256: "0041f4b4880a54948a94b6235a11e5a501942cfde6107cdefdcef1a43369e118",
		keys: 1361,
	},
	"vi": {
		bytes: 114291,
		sha256: "b548027078cca3feb7f3f45ad60347f493d4d00ecad280b506b932359c24e9bb",
		keys: 1361,
	},
	"zh": {
		bytes: 93494,
		sha256: "009f64dee3d686f05693323fa8e5b507066e1acb0c100c4e275c58e2b3219bb3",
		keys: 1361,
	},
	"zhTW": {
		bytes: 93803,
		sha256: "ea4b6da7062864d857f90c885839f5560b2313a9d7320d41f71bddcd43fe4708",
		keys: 1361,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
