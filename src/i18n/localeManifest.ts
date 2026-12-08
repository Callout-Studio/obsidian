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
		bytes: 124730,
		sha256: "19fe53054a7dd1f892fb37c8a1a9439da09151621a9103e4a85646d762636154",
		keys: 1364,
	},
	"bg": {
		bytes: 148649,
		sha256: "ca00b00a2a1f7a99b85bcbafb216db2a20e015594bc185e773bdde7bbadaefeb",
		keys: 1364,
	},
	"cs": {
		bytes: 102503,
		sha256: "2db92ce9153798957ebb20f63ff88a4d14d094a9b78b1b75f9e22983a952aafa",
		keys: 1364,
	},
	"da": {
		bytes: 99063,
		sha256: "844fbc01ac42df845adeeb564ffad5da5895a9f0bce754b39bea955f04ff3653",
		keys: 1364,
	},
	"de": {
		bytes: 108558,
		sha256: "6e85081e57bb3c9eef2d302f6079d14bf36d0c93ccf3687c33d51db6a8a57f3f",
		keys: 1364,
	},
	"el": {
		bytes: 157987,
		sha256: "d7684e7a32a6e7fd97730c282770d98a4167e15d700031594eac1d0c9b148e35",
		keys: 1364,
	},
	"es": {
		bytes: 104735,
		sha256: "0a4730b98c43ac33269dd4d76f332a69f4a7f446f50d43b3ac5cc6dc8a5aabd1",
		keys: 1364,
	},
	"fa": {
		bytes: 137438,
		sha256: "4024846d31cdb1ed6c3b547a9cceab0db309aceda36deb8850b31f6a7d638479",
		keys: 1364,
	},
	"fi": {
		bytes: 102395,
		sha256: "8e1dd050a433a8e4a391d50a94d4c7beb123de79942d7d3384da4e1ccf47ecac",
		keys: 1364,
	},
	"fr": {
		bytes: 109574,
		sha256: "1033d58dfb47d0da77a21d75b0fae2ea337194a333230658efe03edbb682618a",
		keys: 1364,
	},
	"he": {
		bytes: 123500,
		sha256: "b71ada2052cb01e36351512a3069963ab5e73ed9a4079b6eef862c9cf03a852e",
		keys: 1364,
	},
	"hi": {
		bytes: 172974,
		sha256: "9630718f7b3c62048bdc2124955a425d44e24f07d2b269cc988c5d86c029f8da",
		keys: 1364,
	},
	"hu": {
		bytes: 109687,
		sha256: "cae5e5e09dfcd926b2d4b82a4cc3c89236de3b38d7996de8bf4638d244480a19",
		keys: 1364,
	},
	"id": {
		bytes: 99226,
		sha256: "38af91a035e67eb0763f9aad1764ae5a7f08c4903a220a87b7c35da984ec31ea",
		keys: 1364,
	},
	"it": {
		bytes: 105118,
		sha256: "fb9189c047d5c23e0685732c4970b4188a984ce03526009636294063db0f30ff",
		keys: 1364,
	},
	"ja": {
		bytes: 120381,
		sha256: "1cbedac6cb16681323b2b446b1b1c0617d96c5a97b17b7f23c27d84f9c1e74ed",
		keys: 1364,
	},
	"ko": {
		bytes: 110460,
		sha256: "ad3cf6cab333a2cc6d5adf9daeb7a524b96bf47ba3d5c30be00b5ff2b4d38f9a",
		keys: 1364,
	},
	"ms": {
		bytes: 99463,
		sha256: "95e83f3e144b69e7304024a25bd68fde7cebbf47bfe0657a981c65651ef586ab",
		keys: 1364,
	},
	"nb": {
		bytes: 99757,
		sha256: "251f0df5223bf8311772844f71272e03be04220189003e75764717b7edbe0018",
		keys: 1364,
	},
	"nl": {
		bytes: 103297,
		sha256: "da7eb958fb309174fb5a4e84f49e6170771d32253f49e765cf78decea63475c9",
		keys: 1364,
	},
	"pl": {
		bytes: 103492,
		sha256: "ba48154c009d6ccf3d13f814ded008cf2d372ac60049fd052f604ea1e7eaf983",
		keys: 1364,
	},
	"pt": {
		bytes: 104695,
		sha256: "61062a6de00b482c3fa48a102502674aa96c0c34971333030ed6ab66d870ca3b",
		keys: 1364,
	},
	"ro": {
		bytes: 106873,
		sha256: "f592fcdafc9ad214301c58b2af3ec6f0d69e8a2369e74d724957aa9487222d87",
		keys: 1364,
	},
	"ru": {
		bytes: 145145,
		sha256: "be39817da3b6dd7d976ef275afd9268b8a3c26c8928db6d3f238af8158a70d13",
		keys: 1364,
	},
	"sv": {
		bytes: 101118,
		sha256: "f3940b2487cfab8deefbddcf12cfe5df7820d64131fe25d6000eb85aefb98427",
		keys: 1364,
	},
	"th": {
		bytes: 171656,
		sha256: "8450a73ad04e35d6ef2acf16cc60c77b843cd5d9a2224853ef62550cc0b3159d",
		keys: 1364,
	},
	"tr": {
		bytes: 102949,
		sha256: "8734c29673b29ddde14ed2bed9eaad8ae725c82f80960fce7874213fd152303b",
		keys: 1364,
	},
	"uk": {
		bytes: 142690,
		sha256: "486b84a1f87732f3abc1dd694209433aa0f13f9dce25452d1134b58e371d5c38",
		keys: 1364,
	},
	"vi": {
		bytes: 114552,
		sha256: "358c9e9f27c092112379abaa77fd5137ee2da449602f2d0c0b434579f22bf612",
		keys: 1364,
	},
	"zh": {
		bytes: 93712,
		sha256: "369db2026e9a06283951996f6719724557443f1debc558878122830898d59112",
		keys: 1364,
	},
	"zhTW": {
		bytes: 94021,
		sha256: "a35d475deb2c6d6463633a61c5f550bb3f68ba857c7d4c736bb3783312945d35",
		keys: 1364,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
