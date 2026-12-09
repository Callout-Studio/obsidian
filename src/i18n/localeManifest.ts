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
		bytes: 124669,
		sha256: "52ed76a0c0cf95d284ac1b27ea862754c9c1472acc501f772f2a92eb9be168f1",
		keys: 1364,
	},
	"bg": {
		bytes: 148520,
		sha256: "3c780c0ffd4ce01b1b4ac48ba49f6e563c9c9575062b75df3cd3adc701988e44",
		keys: 1364,
	},
	"cs": {
		bytes: 102432,
		sha256: "fb208974bfd852a34ebec039440f9b8f654e3c709a98ce711d8eaf5534b49bc8",
		keys: 1364,
	},
	"da": {
		bytes: 98999,
		sha256: "6b682129a8d1c87f2ea8281ac18714cef799ff756db9e60a8f4e669b0138d9e6",
		keys: 1364,
	},
	"de": {
		bytes: 108494,
		sha256: "e093882bd905ef4a25175a17600824e64330fe53e97a56de92834829f1893f65",
		keys: 1364,
	},
	"el": {
		bytes: 157863,
		sha256: "14a51d72f2bcfca62f27719037336104483f0b00919c0167144b6aa1e79bfe76",
		keys: 1364,
	},
	"es": {
		bytes: 104683,
		sha256: "279e249b4d2915cfd6f2d91a69385914eb028b0a367250b8712624b7518372e0",
		keys: 1364,
	},
	"fa": {
		bytes: 137313,
		sha256: "47f191de8b39ca51e154549a0819300116ccf006851c7d21595f8c0f620a6473",
		keys: 1364,
	},
	"fi": {
		bytes: 102362,
		sha256: "07d7f7e860f0204e9bfb97551fa450eff8fbabeb5c281e698e232a99dd71650a",
		keys: 1364,
	},
	"fr": {
		bytes: 109495,
		sha256: "dd113dcc07753ac7286306378813d24821ede7c3144c64a46b58d430d56debb9",
		keys: 1364,
	},
	"he": {
		bytes: 123409,
		sha256: "5a7ba6b5ccbce738d2fd47e15e83043795a9be10adae3587794f9f25cd668083",
		keys: 1364,
	},
	"hi": {
		bytes: 172847,
		sha256: "a2cd2c7faf2dd851d9ad7855a3df82f2f1a5fa940bfb4c587be13fdc73384f7a",
		keys: 1364,
	},
	"hu": {
		bytes: 109598,
		sha256: "130a674c39990c4d42e0793a0ed277a08678bce18b8841721a1067254acf544e",
		keys: 1364,
	},
	"id": {
		bytes: 99147,
		sha256: "ea1f3edf87b159c9d15fc41e867177eeaa69fad110ce572a55f04a80bcd874ac",
		keys: 1364,
	},
	"it": {
		bytes: 105033,
		sha256: "2f1f8f14de987dad0ae93483d6ba0a2b229e1c3e2d89153989550fc79480499b",
		keys: 1364,
	},
	"ja": {
		bytes: 120363,
		sha256: "0912e3d7cfab134deb44f060ec7f59da82813b3710de4b1d2a96064ac791f34c",
		keys: 1364,
	},
	"ko": {
		bytes: 110391,
		sha256: "8024ebd308d7124b04e7a4b77656b29987ec59335d516152d3267b1d3b7078d2",
		keys: 1364,
	},
	"ms": {
		bytes: 99383,
		sha256: "ea32a6dff4f3270ffca7c04858e00dce0e56d2ae57759676a2ad2382a7d90dba",
		keys: 1364,
	},
	"nb": {
		bytes: 99696,
		sha256: "9e7783c1c2f256359d79cf7120121fe4074f59230fde586fe95260d539365289",
		keys: 1364,
	},
	"nl": {
		bytes: 103233,
		sha256: "69e8b56ffca730d2c70db16fd0d988c0a9718efb4013f6089c73d75372d64e33",
		keys: 1364,
	},
	"pl": {
		bytes: 103406,
		sha256: "083cfe83192c59adde033969975da4c40b20abaff40cb7d666545063ea4a3e79",
		keys: 1364,
	},
	"pt": {
		bytes: 104624,
		sha256: "44742b575ff592f0e496f8603e936b85b288735f26f1165ad2bd46331b40be09",
		keys: 1364,
	},
	"ro": {
		bytes: 106804,
		sha256: "bd0683ca9d666120c7e8324d593639336ed1fa6d3cfeac372e48afb78f0726b3",
		keys: 1364,
	},
	"ru": {
		bytes: 145038,
		sha256: "63aae5c9e49be1de985d800086bb8b6bddaf433d70e5b021c82fba600d117370",
		keys: 1364,
	},
	"sv": {
		bytes: 101073,
		sha256: "0179aa46aa076510635af3f1c766cdc05ff5e57079b496890e5646d524a10dc1",
		keys: 1364,
	},
	"th": {
		bytes: 171586,
		sha256: "30b837dbb36bd6a25985a461ecbc2ea21198d65176d43e7b0c781cfcd4ecf1f1",
		keys: 1364,
	},
	"tr": {
		bytes: 102854,
		sha256: "8186843a6095cc89844e12d18704406236a3f95adceca5b3bd202d6f0d6d87fa",
		keys: 1364,
	},
	"uk": {
		bytes: 142574,
		sha256: "1166e220e8640c48724efde4092f4dba9ee74608716335bc7a3cb812df6615d1",
		keys: 1364,
	},
	"vi": {
		bytes: 114466,
		sha256: "21e580e20dd7921af15790683d2c31ed9c2d2509127a36cd2065f7526bb1e112",
		keys: 1364,
	},
	"zh": {
		bytes: 93658,
		sha256: "0effcb1a82e068b7b164e2734d5c03a69540b9c48980624ac47ff66e740ae431",
		keys: 1364,
	},
	"zhTW": {
		bytes: 93967,
		sha256: "5bfd5e57ceef3a2262afebb6a0bf57fce38f119fda77db2b942b483739a43bb4",
		keys: 1364,
	},
} as const satisfies Record<string, LocaleManifestEntry>;
