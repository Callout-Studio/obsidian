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
		bytes: 124545,
		sha256: "d335aa13eb0133253df7457265a7e3ce67e6a6ce1a1b422c6bb4621b1faaf485",
		keys: 1362,
	},
	"bg": {
		bytes: 148363,
		sha256: "4c7e204655d5424df62726c8d4312e27afedce2c9e71db3ec23c8c400973dbb9",
		keys: 1362,
	},
	"cs": {
		bytes: 102341,
		sha256: "9113e2616dc3cdc1083d974f1aceeea2d5d840be79432161c35cf9c9b92d6393",
		keys: 1362,
	},
	"da": {
		bytes: 98929,
		sha256: "2c1dfe526de29dc925a865dd3cb8c5f73b200c9b2fbd9d31c73068b1eacb99a2",
		keys: 1362,
	},
	"de": {
		bytes: 108391,
		sha256: "8a93d894419345675d0e5d29535b084fe45ba798b0bff2146c64a171a18da142",
		keys: 1362,
	},
	"el": {
		bytes: 157720,
		sha256: "535b2e4dbfd51f9c3ceddd9d17152f44c445a2028bde0bfb82b31b2203759785",
		keys: 1362,
	},
	"es": {
		bytes: 104570,
		sha256: "6b3f0f253ebff1bd7ec803eea1cc448fcbbe490fa83122ada095f32f2bb59734",
		keys: 1362,
	},
	"fa": {
		bytes: 137202,
		sha256: "627d38940f869c21d36178b431025a91de6d927d21dab4cf6091a20a1259006a",
		keys: 1362,
	},
	"fi": {
		bytes: 102296,
		sha256: "4718e93d8e6c8478e11b326b508f9607d885b8a5371bd1399afdc6a66e614355",
		keys: 1362,
	},
	"fr": {
		bytes: 109376,
		sha256: "0e4fcd57f091b3fbba34589ac91078022e2b75991183c3ea5cb2add1caee04e5",
		keys: 1362,
	},
	"he": {
		bytes: 123294,
		sha256: "f028e685a79c4f0a7a4f1e23a27d576b9d083a8493d02f19c36b8e8f91db55f3",
		keys: 1362,
	},
	"hi": {
		bytes: 172726,
		sha256: "7d7e68434271f2a4e60c2ec5eb2354d452a4922ec76a71f8e93a9be78125ba26",
		keys: 1362,
	},
	"hu": {
		bytes: 109530,
		sha256: "e2ee9f5da6451418a4cfab0d8a2f00416b6030f9c51e0d04495ea0e06b6b668f",
		keys: 1362,
	},
	"id": {
		bytes: 99056,
		sha256: "420386fd3827a9ee5da59141620f33b00f4ecfbe7441e3121661bc4ef5ed3861",
		keys: 1362,
	},
	"it": {
		bytes: 104913,
		sha256: "10624fa2f6b2f00651a0b8e9980dfef1b1e236b239247d7e607edf6c557f5590",
		keys: 1362,
	},
	"ja": {
		bytes: 120270,
		sha256: "c41ee6529087c66a0f5e390dbaf2e2ca61a01e73b1c97011ded2f0106a483128",
		keys: 1362,
	},
	"ko": {
		bytes: 110277,
		sha256: "11cf45780f6d4b58938e4073ebf6cc5122da0f25666318c0fc0824924a72ba7f",
		keys: 1362,
	},
	"ms": {
		bytes: 99287,
		sha256: "00ee14d1686340011bf399dc9f3fe0a8efdc27708745b1b6284e37721df88bc9",
		keys: 1362,
	},
	"nb": {
		bytes: 99617,
		sha256: "a2ff0939e82f694595c7915d514a47142a0feab716b6002204926c6f12b3709f",
		keys: 1362,
	},
	"nl": {
		bytes: 103141,
		sha256: "fdc5d39d34bf4383a9d059b8e52dfc13790cd9a01a0d13f50a8e590522e0ca60",
		keys: 1362,
	},
	"pl": {
		bytes: 103301,
		sha256: "cb0e675aa2e613afb48f9c352c978855332d18df49904200949ce3a326ad101c",
		keys: 1362,
	},
	"pt": {
		bytes: 104525,
		sha256: "77d5c5ac045964b4a8fe9a7e5b1f86b578c8190319ddd2e69cca7d05004ee8cb",
		keys: 1362,
	},
	"ro": {
		bytes: 106693,
		sha256: "3410d6edb1498d5e4e652ed580de672a5c9145449a12daa476e6c69b39c580df",
		keys: 1362,
	},
	"ru": {
		bytes: 144881,
		sha256: "978137cbbf936e49ec20537acdb09dbcef2abe8f739ad508e522a08e226c6935",
		keys: 1362,
	},
	"sv": {
		bytes: 100989,
		sha256: "4385d59d2a29de4c8ad9bcae24f1b733e6fcafeb37d541f6c8f2165a75af4e4e",
		keys: 1362,
	},
	"th": {
		bytes: 171415,
		sha256: "9dd106ebad3571a965f38ccbc881a9bf84ec7b3a2ff05dfea8ab94111f7f68ed",
		keys: 1362,
	},
	"tr": {
		bytes: 102775,
		sha256: "3e835bfc0d3f4dfda49f007a9f387c162c49914fb709a757c6fa7113b3f728f5",
		keys: 1362,
	},
	"uk": {
		bytes: 142427,
		sha256: "df97afe764558c23da744b16c0a3b5ba151ff843049cc9a6787b2f119c80fa60",
		keys: 1362,
	},
	"vi": {
		bytes: 114358,
		sha256: "66fb5d6ca560f0cc676baaa034ca36268b8ef64f3eb03e0d9a61232ae70637ee",
		keys: 1362,
	},
	"zh": {
		bytes: 93572,
		sha256: "fadea7ee17ca1b7a7bd61863125e3b9c2fcb37511137d732fbf29c3141bb2b9a",
		keys: 1362,
	},
	"zhTW": {
		bytes: 93884,
		sha256: "c51aaf2205bb1e89aa23660d9f4636c1232051c8c25600b5082a14026a35e309",
		keys: 1362,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
