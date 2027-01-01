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
		bytes: 124368,
		sha256: "18a268c2c10fd7a668fbecc5b8a65bba3b007aa65be1a179c44ade9ff8a41e19",
		keys: 1361,
	},
	"bg": {
		bytes: 148264,
		sha256: "0c3cbc8fa2b9c9a53d3fdaaec1251ad4ac0284db1daa95a7cf377410698ca418",
		keys: 1361,
	},
	"cs": {
		bytes: 102265,
		sha256: "2e2184465d7de23f99c00ce1b9ee9ac4050f3a8e66c19c64a6beacfa7fbf8d29",
		keys: 1361,
	},
	"da": {
		bytes: 98736,
		sha256: "a7f9ba33f023a3786e317660c7dfbf2e6087dea396b11dc9257e9e1a9bfe1ae0",
		keys: 1361,
	},
	"de": {
		bytes: 108237,
		sha256: "c8ba579503dfbd8e29c5bf60279078ac0d04b65078e9f2bda908d8e650433b6e",
		keys: 1361,
	},
	"el": {
		bytes: 157491,
		sha256: "615502446dd3f1cc9fb8b2c6bf5eaf825937bd4cca910164c881a17384dcf35a",
		keys: 1361,
	},
	"es": {
		bytes: 104360,
		sha256: "82b5ea56a9fbe87d74d6f3098afdb8ce4fda2e587daa5485640705512ce68016",
		keys: 1361,
	},
	"fa": {
		bytes: 137091,
		sha256: "e611a49a40d7c83d58a0c1dc3282155f95ebeccf80a4e2530d908e594d122447",
		keys: 1361,
	},
	"fi": {
		bytes: 102141,
		sha256: "e2517d31b105b2354b838ef054cd240272a26a983b975d1f4bb5865d56a6a542",
		keys: 1361,
	},
	"fr": {
		bytes: 109240,
		sha256: "90f807fae94429519e514e432302a469d210f4945c14c4dd7b43fa7cc7394c2e",
		keys: 1361,
	},
	"he": {
		bytes: 123204,
		sha256: "b0a04077a3b5ba19e86f23e949eceed9bc58b7e2c91aa5d96a68bfdb5d60797d",
		keys: 1361,
	},
	"hi": {
		bytes: 172240,
		sha256: "d7017115e96636defcd17df90aab1a7e4bd90ac3e943fcccca865d077750fe81",
		keys: 1361,
	},
	"hu": {
		bytes: 109488,
		sha256: "8eb6a27658376ab09ee1986e3acc5d28530511bb575829a2c86246b74c5225ae",
		keys: 1361,
	},
	"id": {
		bytes: 98959,
		sha256: "a81a9b081fc25449bd8be3a52514696433ec6d03bd83283e9fcba0606691ef1c",
		keys: 1361,
	},
	"it": {
		bytes: 104725,
		sha256: "b83f73737145a55d3074b319c73662b22bfe61b461e887f660a0b922434f8689",
		keys: 1361,
	},
	"ja": {
		bytes: 119990,
		sha256: "853ee9c3dffd759697c5a58fe420395ce6da1ddc104431cff925d64426a2c966",
		keys: 1361,
	},
	"ko": {
		bytes: 110029,
		sha256: "7e9759769dd15da3ca512dd69ec22d7597f97139b6908e303f825222e6d16584",
		keys: 1361,
	},
	"ms": {
		bytes: 99177,
		sha256: "f8d929c70f65c665b844110769d2a8d9e93eb98b6d12f71b8a1f601cc823689b",
		keys: 1361,
	},
	"nb": {
		bytes: 99454,
		sha256: "a5615a15079c47dc38fa590e362fb40cd79fdaaed99d300a692678fbd12ac8ec",
		keys: 1361,
	},
	"nl": {
		bytes: 103006,
		sha256: "893515b5b2c419676cdda0c87bd0c0233179c941786535fb9a3c4b7228f0ca47",
		keys: 1361,
	},
	"pl": {
		bytes: 103118,
		sha256: "e249c51fd23d59de2339e35a584c8236df5f48d54fbfb26a6245d6c0470e9a56",
		keys: 1361,
	},
	"pt": {
		bytes: 104382,
		sha256: "4ee60b755ef47bc56ff53b804a3230f65a0c399556fd3678bfd42899efd50e7b",
		keys: 1361,
	},
	"ro": {
		bytes: 106536,
		sha256: "6d053c4fb334e3e6ed93b6264ecbe7cd6e7840d63cf966e5f828d2b65e82909a",
		keys: 1361,
	},
	"ru": {
		bytes: 144778,
		sha256: "85d5f19174e91523ff5b8094155d9a628f75bb25140809ee321880c0be37e716",
		keys: 1361,
	},
	"sv": {
		bytes: 100847,
		sha256: "4cfc640a6944ad380ce9ea83f8c696bfd5f549dee2a1f1b387a006bbecfc668b",
		keys: 1361,
	},
	"th": {
		bytes: 171074,
		sha256: "e6d9798863bae82c3c96ba97cc1c86c983d91b289773e41065b7992ad12f75b3",
		keys: 1361,
	},
	"tr": {
		bytes: 102580,
		sha256: "4b69f74294230e62e3a844f23a9144f4549b7c64c452dab9dd2f24b34670c528",
		keys: 1361,
	},
	"uk": {
		bytes: 142300,
		sha256: "13af7fd200d1810594f2bd3314b1591d3ee8cf1218e0e68c9590e91e2d6983ba",
		keys: 1361,
	},
	"vi": {
		bytes: 114247,
		sha256: "56c1c2be87147576f29f84681ccfa8fe0a4ec10ef22a4178db62aaf646bdeddf",
		keys: 1361,
	},
	"zh": {
		bytes: 93472,
		sha256: "6a0e0f43f2a93b914c494cdded19834ec58d7b93fb7ac160da7705e06d4cbe48",
		keys: 1361,
	},
	"zhTW": {
		bytes: 93830,
		sha256: "e3a5b6a00c7cb5b000e9ad69f2d36802a1e959a57f06c7b39fe285cbe3cc86d5",
		keys: 1361,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
