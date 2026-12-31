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
		bytes: 125624,
		sha256: "2d82dd0e9b53a52949974bf7b09a79bd9e5d4d433566bed1d539ac0eae7bfa65",
		keys: 1370,
	},
	"bg": {
		bytes: 149672,
		sha256: "3ad43c391d172189057ac01dc5dfe087108cacda3b9f9b1066e571c86e72dbdc",
		keys: 1370,
	},
	"cs": {
		bytes: 103215,
		sha256: "5289071f1c829fd6ef9e31c17310fb40b61158c794deb4237d15562927478de9",
		keys: 1370,
	},
	"da": {
		bytes: 99710,
		sha256: "7106bd4ccd45367b88652bc5deec4ed29c8f4ca75e0144631591feb726e51b9e",
		keys: 1370,
	},
	"de": {
		bytes: 109289,
		sha256: "5baf45d94daeb1e44493e9b198ff8a2a5b6215748c9a0cfaf142d32a69394a19",
		keys: 1370,
	},
	"el": {
		bytes: 159084,
		sha256: "21330a8796b51be441b7794b98e8a629e2664708186bacd1ac2488aed1d40c31",
		keys: 1370,
	},
	"es": {
		bytes: 105450,
		sha256: "aaa559aec20abea7cc2611e1d19e4dfe048944a6d932827e102e3b0615b7967a",
		keys: 1370,
	},
	"fa": {
		bytes: 138456,
		sha256: "24aaa2b37444844e723a2ce1ccae95a655f4970ed049577cb9517eaa541ee772",
		keys: 1370,
	},
	"fi": {
		bytes: 103187,
		sha256: "ced580968ef7342567e4569dcaaab3422752d690e3c70bbb02e492cf1bf23f6d",
		keys: 1370,
	},
	"fr": {
		bytes: 110325,
		sha256: "2bf14a8cf106938ff33d3a203c9d0f8423ca7d2c07769c7c31072feda8e84922",
		keys: 1370,
	},
	"he": {
		bytes: 124331,
		sha256: "f6f55a6f62966c0fe64418b914b9cb75538d16dea89bf02e7cc03833afec042b",
		keys: 1370,
	},
	"hi": {
		bytes: 174208,
		sha256: "97063d0f0853f9e505ea85781a8296c251b713cba04cb7fd93913e4e9ca34903",
		keys: 1370,
	},
	"hu": {
		bytes: 110509,
		sha256: "032950c065d8522e5e07c1660e6fa170255592a8a9d51a771c714cbff9d985e7",
		keys: 1370,
	},
	"id": {
		bytes: 99887,
		sha256: "17fa428585c70a5969fc05337145aa2501bb07037422e511f161503e08c295ea",
		keys: 1370,
	},
	"it": {
		bytes: 105728,
		sha256: "30fce1ea5b966fe8405b862fe9f48493c664a4debc8ad17cb83f4a700477de82",
		keys: 1370,
	},
	"ja": {
		bytes: 121271,
		sha256: "019c322df400314ec0cd762b5b3be1112d7856d9f8019287de0bc680bb808a4d",
		keys: 1370,
	},
	"ko": {
		bytes: 111176,
		sha256: "214c5f7ab8def3be25a603472f1a182ab99cdfb1b71b9bbe689c5323902984aa",
		keys: 1370,
	},
	"ms": {
		bytes: 100107,
		sha256: "49e8a7bb214f489e9b06aa361289ef641fa7bcf59c1a1c7d01d6c51dcc499891",
		keys: 1370,
	},
	"nb": {
		bytes: 100411,
		sha256: "ad0a5a3e5084a257ee4bab26b97b4cba8b2274b292d927aad4539702b4926bbf",
		keys: 1370,
	},
	"nl": {
		bytes: 103988,
		sha256: "19d773725bf8c93b81544b94d1c7f12bb7dedadd9c823afaf397254fc72fb9cd",
		keys: 1370,
	},
	"pl": {
		bytes: 104137,
		sha256: "464e880d77d1e682a2adf7602ad01f6a60015836d8f5a02a6deca0d7fc794cf5",
		keys: 1370,
	},
	"pt": {
		bytes: 105404,
		sha256: "afee963d998b410afeaf3ccb109bd94b41f02f540af59902a50488b4dddf77bf",
		keys: 1370,
	},
	"ro": {
		bytes: 107582,
		sha256: "03a8b8abe762e094a4f2acfc07bbe77d4a996f644db6f1afbf89ca6a963533df",
		keys: 1370,
	},
	"ru": {
		bytes: 146139,
		sha256: "2d4e03b7c671fd5b2c3cd6abb9149e446d6f6e4b65277788ef3bcf773b2e9465",
		keys: 1370,
	},
	"sv": {
		bytes: 101845,
		sha256: "8ad041275015948cc6a1f0a95a859116e96961d4c33d7341fc34aafbc1843b14",
		keys: 1370,
	},
	"th": {
		bytes: 172761,
		sha256: "1122948bd2362dc6e50cae70f70c4335a92610122e327a29e6477dc853e0382a",
		keys: 1370,
	},
	"tr": {
		bytes: 103639,
		sha256: "4542f4a6c8ce92869417409921a73a7c488604c8c0782dd33fe1b99917afc86f",
		keys: 1370,
	},
	"uk": {
		bytes: 143634,
		sha256: "bac5b858efda688173fc5bb2cf464cc4ac7e9a76da2da9db4b3093bd234a7dc3",
		keys: 1370,
	},
	"vi": {
		bytes: 115348,
		sha256: "b1bc6944eff27b99321530e1dba123af7c12cb5864a317efcecec5325050986a",
		keys: 1370,
	},
	"zh": {
		bytes: 94349,
		sha256: "a4711a7d6753040d17dd06d34899f862354d87d5c8a76fa583b859662150af2c",
		keys: 1370,
	},
	"zhTW": {
		bytes: 94694,
		sha256: "613fba1fe42411ca94fe995376c0ba16a1577c929e620052a3b0f6543e118890",
		keys: 1370,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
