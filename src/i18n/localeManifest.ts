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
		bytes: 124549,
		sha256: "e891fd814b5da12c0d77894b9aedbdd2f0539258b4cf7ecdd89cb39878e5be7b",
		keys: 1362,
	},
	"bg": {
		bytes: 148460,
		sha256: "6ff374f1993c4ecb1158500ade7fec172fe4f0d2e902dc319f6d1733e756dddf",
		keys: 1362,
	},
	"cs": {
		bytes: 102387,
		sha256: "6e0a266675971c40dd1dc2969d3459920d076e4df9576f3799b91683dfbd456d",
		keys: 1362,
	},
	"da": {
		bytes: 98888,
		sha256: "513008f4e5f31d1228de81a38e510b30859443d2a8a13d830e354c6b82c41976",
		keys: 1362,
	},
	"de": {
		bytes: 108384,
		sha256: "4bec261d640a91697554572bb068e7140144d904c64e1ad4d67e3367d58ce2ce",
		keys: 1362,
	},
	"el": {
		bytes: 157744,
		sha256: "35b526fe34ca25dd67757e2593a1737ee76b7762a68b1b65719ad98b9733263f",
		keys: 1362,
	},
	"es": {
		bytes: 104528,
		sha256: "39282dbdb9bb9ce45c056373158d188cb6bc0a1b1f6eee8e6cf2ce09ffc9ab52",
		keys: 1362,
	},
	"fa": {
		bytes: 137279,
		sha256: "c8ec85625642fe55d52d8e67744ba5563ea1e40840b1bc405b5e50172c6bfea4",
		keys: 1362,
	},
	"fi": {
		bytes: 102314,
		sha256: "e6e322fbb00b8c74389168bd8a1796362b233b4e7b9ab7dee4cefaba4899cf0e",
		keys: 1362,
	},
	"fr": {
		bytes: 109401,
		sha256: "20c23e94aab86b6ad927ce6d848fae42e40eaf9eabb19148f8650c5f5d9c5adc",
		keys: 1362,
	},
	"he": {
		bytes: 123390,
		sha256: "3111177f6a57094e17bc150676ed145eb2b639e7c37074753ef705531dbf30d2",
		keys: 1362,
	},
	"hi": {
		bytes: 172511,
		sha256: "9f2cf890587bb5f9d91cb67ebe3fc81c3ba0dbfd50118cc198297accfb9997af",
		keys: 1362,
	},
	"hu": {
		bytes: 109626,
		sha256: "a450b82e10e6400e9f7f4bc8abe4f6937edc8440f701af340e721ebdd9434815",
		keys: 1362,
	},
	"id": {
		bytes: 99096,
		sha256: "41c59ce56146d48697803432054eb78ae7478c7442c1a061fd3ac257fc805aa4",
		keys: 1362,
	},
	"it": {
		bytes: 104859,
		sha256: "62a174af25feea6c77380eb32f53c27afb68e3b609b2d482e511b1e5b46aa1b2",
		keys: 1362,
	},
	"ja": {
		bytes: 120197,
		sha256: "b4c97db42e00748878eb14e60281048d018964efaf8716051a054d5d9164b36f",
		keys: 1362,
	},
	"ko": {
		bytes: 110192,
		sha256: "c1778c34b1426e3c4f64dce0566b2af7de9ceecd89f18b06e8a567269e87a3a5",
		keys: 1362,
	},
	"ms": {
		bytes: 99312,
		sha256: "678cea7dd668b7a7f104481c15a19acdff1af2073d0746501079a9bfb73a92bc",
		keys: 1362,
	},
	"nb": {
		bytes: 99602,
		sha256: "98b24103620b96597d6041968a386a6b0625a8f12caad41545fa5e68490944de",
		keys: 1362,
	},
	"nl": {
		bytes: 103148,
		sha256: "47783d38eb1f162394c4eeeccbd93c1176a784926cbfdf12c42e2a6d58abc677",
		keys: 1362,
	},
	"pl": {
		bytes: 103281,
		sha256: "01e742c24188825f298651abb10e3137f9b36185e4891c38fbbb0997db4b5281",
		keys: 1362,
	},
	"pt": {
		bytes: 104519,
		sha256: "8548a13bff7d0efaf49d441ca49121b4f94e58710d18a0b9eb3b03ef462439ec",
		keys: 1362,
	},
	"ro": {
		bytes: 106678,
		sha256: "506d751b1100b3eeccaa45a8bc9e4e9792f6cfa6fc5759b2b241a876b326e0f6",
		keys: 1362,
	},
	"ru": {
		bytes: 144990,
		sha256: "ac360c81a65922c03711b0aaeef0de31eac6d7d632b1f97a8acbe5bfaa6c60c4",
		keys: 1362,
	},
	"sv": {
		bytes: 101008,
		sha256: "ebe1535a6b3fdf736fe4fbf8b72042da6fa3fa73674619ca1062e23c9987def8",
		keys: 1362,
	},
	"th": {
		bytes: 171344,
		sha256: "2356aee8d68a209e494a45d6c5eacc60c3189208133976b1d81aee6c611d24c1",
		keys: 1362,
	},
	"tr": {
		bytes: 102715,
		sha256: "3b2a02d497bc3dacf3b496ca42ec7e7bbaa43a1621617eac9b7b5f41e8266878",
		keys: 1362,
	},
	"uk": {
		bytes: 142513,
		sha256: "50e868dc75512c55f76946b678dfe62aa89b0b1269210fe611a1429954a7ff79",
		keys: 1362,
	},
	"vi": {
		bytes: 114417,
		sha256: "f93b561180249351440e6690e933d6ab5ad642e3f3707e7a7ac585208b2a5ab2",
		keys: 1362,
	},
	"zh": {
		bytes: 93595,
		sha256: "3871fda5683ef77b4fa362495fd4087c32515738d703086a0a6130a87dab770b",
		keys: 1362,
	},
	"zhTW": {
		bytes: 93953,
		sha256: "2379cb28e1e6312d82ac62643e4bb5a68439497199962d531959329283f9fddd",
		keys: 1362,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
