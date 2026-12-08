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
		bytes: 124893,
		sha256: "3fddf2d4df0fc02f2285c616de282e0690f4c8dcb0f2c5b44e14ddd2ea440d4a",
		keys: 1365,
	},
	"bg": {
		bytes: 148845,
		sha256: "858201b98a64b1c5bd6b8aa7723aba356a54de7f875154f2e97d27faa4519453",
		keys: 1365,
	},
	"cs": {
		bytes: 102621,
		sha256: "271b5bcccb349fbeef635e4d22aaf14bdc2c2e230c8b395a4b20540f37111a05",
		keys: 1365,
	},
	"da": {
		bytes: 99188,
		sha256: "9b9386462e0998e5844b44aef659f570dab8c2614d1bfa0263bb501273dd3399",
		keys: 1365,
	},
	"de": {
		bytes: 108689,
		sha256: "ddb7919979c16e5a320ab9561606b303ce6a12b8690fa81a39cd62f9789e35ce",
		keys: 1365,
	},
	"el": {
		bytes: 158193,
		sha256: "ad3053c949b3cf74d1fd487b2fee96b512f4084a7a06be3ebfd248a9261b1c12",
		keys: 1365,
	},
	"es": {
		bytes: 104874,
		sha256: "57756f871817d9a88545b63411c47003434ffd0e765c6c91a0e288b8fc6ce97e",
		keys: 1365,
	},
	"fa": {
		bytes: 137628,
		sha256: "490010b450e0bad17905a0a961c96fc5acb70cf314b0ed70df43fc0dbc846dd9",
		keys: 1365,
	},
	"fi": {
		bytes: 102542,
		sha256: "6e72bb35d93c9f10945ee3d6f4ef0adbcfdaf48b326cf7afc31106137683f6e5",
		keys: 1365,
	},
	"fr": {
		bytes: 109704,
		sha256: "61ab486d86876e7b0d228c3104ff1a9d25c503cd371daecf6dd7ef01cdd58b48",
		keys: 1365,
	},
	"he": {
		bytes: 123659,
		sha256: "af21c58288e8ca01f68059ab9883f604cc24c068eaffdb99e0d2a1f675bb5375",
		keys: 1365,
	},
	"hi": {
		bytes: 173228,
		sha256: "ef57d1b1004f28e54a48f735b6f398b141baa891a0755f17557fee56653f769c",
		keys: 1365,
	},
	"hu": {
		bytes: 109819,
		sha256: "c45d43c4e604068a093be20a1e583313105185676283cf2e520ecbf8a6297655",
		keys: 1365,
	},
	"id": {
		bytes: 99341,
		sha256: "9ecc9101ab8b1d5187cbf1eff6770bc73570b3ca487883e3bda175053d6736d1",
		keys: 1365,
	},
	"it": {
		bytes: 105232,
		sha256: "b0edeac09e3bdc8f6e660fd10a2fe588aeba3602d0fa0b0e2895086adde72506",
		keys: 1365,
	},
	"ja": {
		bytes: 120568,
		sha256: "1ac34e47281d17c24617cd5e820e93ed263fcc103c21ddf3b8b50dbba366fd6d",
		keys: 1365,
	},
	"ko": {
		bytes: 110605,
		sha256: "bbc779876d0349b35d06524781d43d07f090f3066732bf9cd8c4ec5a9d434663",
		keys: 1365,
	},
	"ms": {
		bytes: 99579,
		sha256: "24359213c1607901ce4f5a8ec403f1cda2b6b2a9dd4a4d72777f84172415f03a",
		keys: 1365,
	},
	"nb": {
		bytes: 99888,
		sha256: "b52c4dedf80c9bdc1cbbc917e76f9f4d2efb78a8e5c90296d09cb8515ad5f4fa",
		keys: 1365,
	},
	"nl": {
		bytes: 103415,
		sha256: "b645f0fa58dd9c538bf8c4719cba480dbe6dfea1ae09f6240d8548be914426e2",
		keys: 1365,
	},
	"pl": {
		bytes: 103615,
		sha256: "583c9b0a00352cc306ee9fa51542ce280bacc77f6025018bfffec210df05349a",
		keys: 1365,
	},
	"pt": {
		bytes: 104818,
		sha256: "13d03d7a498ab4ce448ccbf5d185e15a004f57b4c6bc593233fde3ad83ca1834",
		keys: 1365,
	},
	"ro": {
		bytes: 107008,
		sha256: "693075324f32b60e5f81f7fef076122fd861a40e7e73d1364cd009cdb330d75a",
		keys: 1365,
	},
	"ru": {
		bytes: 145349,
		sha256: "1b8d9fc9c8a64ee916bd96ce1b6f7f7257f502283f4982c026347843be8000b9",
		keys: 1365,
	},
	"sv": {
		bytes: 101249,
		sha256: "de1a2962a62da6b902963546641d63a8f4cc3a32fb8ac5a194a598bd93aa0274",
		keys: 1365,
	},
	"th": {
		bytes: 171958,
		sha256: "0c032fc6419edab7f501dd632799846e83a27aac197e971a21cc3ee0bcad209d",
		keys: 1365,
	},
	"tr": {
		bytes: 103068,
		sha256: "10a5fd7fa2e55a440e68cff52e1c710c9461934853639938330e677f3a3cf3c2",
		keys: 1365,
	},
	"uk": {
		bytes: 142898,
		sha256: "1ece8a253c0a80327427dfe1aca88c6d4b36a0468d2e4f2975fc51cc58810647",
		keys: 1365,
	},
	"vi": {
		bytes: 114709,
		sha256: "595485eb3ff649a21b0c9a2bc6ba42fe3187002d9d61317a0d8902f2b1ea69b9",
		keys: 1365,
	},
	"zh": {
		bytes: 93827,
		sha256: "9b142d7e268203f5cd1b7c02c404db39d74828dbe451aae521b9634daadda352",
		keys: 1365,
	},
	"zhTW": {
		bytes: 94136,
		sha256: "234c75ae8dfe47c74aba3a4f4c9251593e9f0df73d77c103bf7d5dff03e8a594",
		keys: 1365,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
