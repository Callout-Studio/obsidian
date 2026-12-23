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
		bytes: 124722,
		sha256: "c4811bc222420da12771972f7d64a1d853b25de860b08987fa8fa1fb75d6be4c",
		keys: 1364,
	},
	"bg": {
		bytes: 148613,
		sha256: "3342b5444dea76c11c0cb454e17c6d221787b75bc0368ae8a97ed607bcbbd024",
		keys: 1364,
	},
	"cs": {
		bytes: 102502,
		sha256: "0d5da12968b268053ac1c41912462f53a69280f5540a6d3d6e665cee7a4b1393",
		keys: 1364,
	},
	"da": {
		bytes: 99082,
		sha256: "f945daa5c7de27cad200f62d7374f029c6909e792e472fdbc8ee0a8436895017",
		keys: 1364,
	},
	"de": {
		bytes: 108579,
		sha256: "96d22c8ed183eb39bcad9e393e51d08a107af30c0683342dd2cb2182f3ebafc0",
		keys: 1364,
	},
	"el": {
		bytes: 157971,
		sha256: "99a895551dbaeace5b925db94d01d7da57f807fae04480833e0cd88fd555d9c4",
		keys: 1364,
	},
	"es": {
		bytes: 104737,
		sha256: "aa5cc290cf1d5e4e18b8987e1902f245590c61771093571c682e22ea4de2e495",
		keys: 1364,
	},
	"fa": {
		bytes: 137407,
		sha256: "6e25ef4bac6c71d7ee21c7060cffd4eae1b3887796094810cf0ffbae31149f69",
		keys: 1364,
	},
	"fi": {
		bytes: 102460,
		sha256: "3a9be0cedbcb107d0712b0e44618cb92df29801e43f04e51e8dc3cbe3eda4ae3",
		keys: 1364,
	},
	"fr": {
		bytes: 109557,
		sha256: "6c77c6148096790c04b3b3cdbfc2ac90a0f2a6a66017b2881695b827f345c49f",
		keys: 1364,
	},
	"he": {
		bytes: 123482,
		sha256: "3f3e1e7111f57096b80799782e1c88aad55925f85252c357cc2e53d87fc68a9a",
		keys: 1364,
	},
	"hi": {
		bytes: 172956,
		sha256: "9fae41ecdf8548c32971990dbc88f5fcd668deb5075119d2164b3dd8761bc175",
		keys: 1364,
	},
	"hu": {
		bytes: 109700,
		sha256: "2eb91919c22a6e4cc0029fec1c220b79616eb79bcc0b5fa24ce1ecce37abcf2f",
		keys: 1364,
	},
	"id": {
		bytes: 99213,
		sha256: "7f600d0a1e2f15a3a63dcf5edef36106384b6dad2a67b9b0107a5fb1d8bda6e2",
		keys: 1364,
	},
	"it": {
		bytes: 105089,
		sha256: "54efd8239d4590773a272df08c67e7cabcd6d58a8fbc28693809cd36f6131dc3",
		keys: 1364,
	},
	"ja": {
		bytes: 120470,
		sha256: "06aae195a3420eeb266931f510a8fa4bc71dab02ce9c8edff09b782c819098ea",
		keys: 1364,
	},
	"ko": {
		bytes: 110444,
		sha256: "83bfdef74c97891cd041aca50357cc109e2270be31c77e2c8683d7cf2110d8fe",
		keys: 1364,
	},
	"ms": {
		bytes: 99442,
		sha256: "dbfb46ff1e269ebe1835589bfd71b871b56cd1f478d57159c7fc417168a15572",
		keys: 1364,
	},
	"nb": {
		bytes: 99773,
		sha256: "c6cb14cc29347318077b0a57630594cf3d8aaef7477b9adf985a5d2d7bc723a7",
		keys: 1364,
	},
	"nl": {
		bytes: 103308,
		sha256: "ff3d626f2cc66083be54a6065408b20d16a89bf894f71fe10108fc3b8a31fd6a",
		keys: 1364,
	},
	"pl": {
		bytes: 103466,
		sha256: "06ff80dbb31f9c493fb7b2691fc210e28a228113edd0ad357698f16833cb4d31",
		keys: 1364,
	},
	"pt": {
		bytes: 104691,
		sha256: "7a424e587b1c1d767d0b1ace86fa9b12f8f8cf7934e27346dfa3d93131c187f6",
		keys: 1364,
	},
	"ro": {
		bytes: 106867,
		sha256: "837537f91fb8e5c2a5d909bf90172f074a2189c731e36d8ee6f2a9eeaf522b57",
		keys: 1364,
	},
	"ru": {
		bytes: 145108,
		sha256: "6e55991257b99687620f46efd42064b3d513c044595ffeb073fb5467ca05fcee",
		keys: 1364,
	},
	"sv": {
		bytes: 101150,
		sha256: "fa85f5caa95cf8df9a2a6271d0119ab7b94d98d129c1fab0dfd9fed88f181007",
		keys: 1364,
	},
	"th": {
		bytes: 171671,
		sha256: "4230624d8ad9238a3d495059092289e188c91f2b062a04cbe108e72b9372953b",
		keys: 1364,
	},
	"tr": {
		bytes: 102928,
		sha256: "4a57d637cdb735ae7b4752352ec048b7d775061808511d238fd91e55b286c0f8",
		keys: 1364,
	},
	"uk": {
		bytes: 142662,
		sha256: "03b3403d79465882cfc4e0293a6ef46fb88e0c9238f90133279c3560dde254e9",
		keys: 1364,
	},
	"vi": {
		bytes: 114525,
		sha256: "1aaa9389f4ebbbd749d5d93d1fcc310ca0eef5a7b8c1e5d61e1f45382c96903c",
		keys: 1364,
	},
	"zh": {
		bytes: 93722,
		sha256: "7f9fc8578c15ef500522ae21703718f749fc28d12d5546b8742e4ff6d5fff53d",
		keys: 1364,
	},
	"zhTW": {
		bytes: 94034,
		sha256: "9f3a3d805a7041e2c965787a0e6e031e540b9075ceb52b6d7583b3f6f52c7e51",
		keys: 1364,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
