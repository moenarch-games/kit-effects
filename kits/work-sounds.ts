// Footsteps by ground, tools, doors and splashes for every game with people in it (kits/work-sounds.md), as a sound
// bundle recipe (asset-tooling's docs/sound-bundles.md).
//   bun kits/work-sounds.ts
import path from "node:path";
import { runGameKit } from "asset-tooling/game-kit.ts";
import { buildSoundBundle } from "asset-tooling/sound-bundle-build.ts";
import { archiveMember, kenneyImpact, oneShot, SOUND_RULES, type SoundBundleRecipe, type SoundClip, type SoundCue, type SoundSource } from "asset-tooling/sound-bundle.ts";
import { releaseFiles, writeSingleFiles } from "./single-files.ts";
import { tape, tapeRecordings, type Tape } from "./tapes.ts";

const TAPES = {
  gravel: tape("Red_Library_Footsteps_3", "R11-01-Footsteps on Gravel.flac", "285b817406dcf5be6fa222737d12fca7a3ead7e422e8da5aaa87a67e9e852eea"),
  leaves: tape("Red_Library_Footsteps_2", "R10-44-Footsteps in Leaves.flac", "6eb58a753891788b04d9256c9658b74bd2f11d3549ab9868b6d9a583883c7c7a"),
  snow: tape("Red_Library_Footsteps_2", "R10-35-Footsteps in Deep Snow.flac", "0d582368838e7d37e8629d719a0778a7bcb4e7572cb5934375f7eee203b33d8d"),
  dirt: tape("Red_Library_Footsteps_4", "R19-19-Slow Footsteps Deep Dirt.flac", "74eb4495d7af1cfca45986eb57a97795639fa2e39055f149e1fc5c4ace028fba"),
  wood: tape("Red_Library_Footsteps_4", "R19-07-Footsteps on wood with Leather.flac", "7a33d7a0f9079e4fac0a8fe5f9e6de1055f4303f883b3335f6cd5468dda77576"),
  stone: tape("Red_Library_Footsteps_2", "R10-50-Footsteps On Hard Stone.flac", "00c92f8110a813f478bfbcfbe728c6b9934c89e8a824b1fccb61ef2add9a4360"),
  water: tape("Red_Library_Footsteps_2", "R10-31-Walking in Water.flac", "15bd5a955ecd479d1ab1567d066e77a74e22248e65dbf683f2a7759ea54b5221"),
  mud: tape("Red_Library_Footsteps_4", "R25-21-Muddy Footsteps with Bridle Rattles.flac", "7ade004c10c7d5b1175486f8850df26064d144c5ab379f4e86c1f332858c31e6"),
  axes: tape("SSE_Library_WOOD", "IMPACT/WOODImpt_Two people chopping a tree with axes_CS_USC.flac", "c2f3d7ce3d12203e00f2443053d02eb15cd544411c7610de6114ba2d54277c9a"),
  shovel: tape("Red_Library_Tools", "R08-57-Digging with Shovel.flac", "af78311f2498386e68265a33e1e32a8c6a9227ac9e90db6be5446ec42eb17b51"),
  chisel: tape("SSE_Library_TOOLS", "HAND/TOOLHand_Chiseling; Striking chisel with wooden hammer_CS_USC.flac", "cb572429c3dee077fcb4e5166c5715a98a92a4350d389a88555e0ce1885ed6fd"),
  pick: tape("Red_Library_Tools", "R26-21-Metal Hand Tools on Stone.flac", "82c5047b7a118622510df0528e8fd7054809855b0c8fa739ab81b0996c440a58"),
  hammer: tape("Red_Library_Tools", "R28-41-Hammer Metal Stakes or Nails.flac", "24f73a863ca855e8e5eb60bd4d0cc8d09808470debaa28f4cff264308362e2d7"),
  stones: tape("SSE_Library_ROCKS", "CRASH & DEBRIS/ROCKCrsh_Heavy stone falling onto stone_CS_USC.flac", "62e515a9d6146a0d5050bb88bbd7615f42341535f1251f44ff9b75ee8147a97e"),
  door: tape("SSE_Library_DOORS", "WOOD/DOORWood_Wooden door opens and closes_CS_USC.flac", "1b2922f831e372d42850428edb242f83c4fc5d303f361b283c921c372d5468e5"),
  lightDoor: tape("SSE_Library_DOORS", "WOOD/DOORWood_Light wooden door open & close_CHS_USC.flac", "5559952376c02c54217d53ece8a98d323ef6fa11ac3896f20af75ebc5075dd7b"),
  latch: tape("SSE_Library_DOORS", "HARDWARE/DOORHdwr_Short door latch_CS_USC.flac", "3b582e8dbd786ad6faf0e20f772b910865b5f6bd188f1ca0e7c8e25c2214cc86"),
  gate: tape("Red_Library_Doors", "R26-04-Castle Door or Gate.flac", "7aafb243da569220e41cd3ae595bfad0ea4cc6176cb2ba4f36d9bcefa248d267"),
  knocks: tape("Red_Library_Doors", "R09-25-Door Knocks.flac", "2ceaf7d848896a8cd82fd16a5a3cf055fafe6989d3643b61128b92995e83442b"),
} satisfies Record<string, Tape>;
const SPLASHES = "opengameart.water-splash-slime-sfx";

/** Where in a tape its sounds are, in milliseconds. */
type Spans = readonly (readonly [number, number])[];
const effect = { bus: "effects" as const, spatial: true, variants: "random" as const };
/** `louder` is for a tape whose sounds are too quiet to be brought up in one go. */
const cut = (kind: string, { source }: Tape, spans: Spans, louder = 1): SoundClip[] =>
  spans.map(([from, to], k) => ({ id: `${kind}.${k + 1}`, layers: [{ source, regionMs: [from, to], ...(louder === 1 ? {} : { gain: [louder, 1] as const }) }] }));
const whole = (kind: string, sources: readonly SoundSource[]): SoundClip[] => sources.map((source, k) => oneShot(`${kind}.${k + 1}`, source));

/** One foot put down. The game plays one per step, quieter for a walk than for a run. */
const step = (ground: string, sound: string, clips: (kind: string) => SoundClip[]): SoundCue => ({
  kind: `step.${ground}`, event: `a foot comes down on ${ground}`, sound, ...effect, priority: 20, maxVoices: 6, cooldownMs: 60, pitchJitter: 0.08, gainDb: -12, durationMs: [50, 700], fades: { fadeInMs: 2, fadeOutMs: 20, cutFadeOutMs: 80 }, clips: clips(`step.${ground}`),
});
/** One blow or one movement of somebody at work. */
const work = (kind: string, event: string, sound: string, clips: (kind: string) => SoundClip[], longest = 900, gainDb = -8): SoundCue => ({
  kind, event, sound, ...effect, priority: 40, maxVoices: 4, cooldownMs: 60, pitchJitter: 0.06, gainDb, durationMs: [50, longest], fades: { fadeInMs: 2, fadeOutMs: 20, cutFadeOutMs: 120 }, clips: clips(kind),
});

const cues: SoundCue[] = [
  step("grass", "a soft step in grass", (kind) => whole(kind, [kenneyImpact("footstep_grass_000"), kenneyImpact("footstep_grass_002")])),
  step("leaves", "dry leaves", (kind) => cut(kind, TAPES.leaves, [[11_430, 12_080], [37_465, 38_040], [63_500, 64_090]])),
  step("dirt", "a boot on earth", (kind) => cut(kind, TAPES.dirt, [[2_460, 3_030], [5_680, 6_345], [6_665, 7_330], [9_765, 10_390]])),
  step("mud", "a boot in mud", (kind) => cut(kind, TAPES.mud, [[14_380, 15_030], [16_840, 17_530], [28_780, 29_330], [29_600, 29_920]])),
  step("gravel", "gravel under a shoe", (kind) => cut(kind, TAPES.gravel, [[6_910, 7_450], [13_880, 14_560], [28_750, 29_245], [29_970, 30_505], [47_235, 47_620]])),
  step("snow", "deep snow", (kind) => cut(kind, TAPES.snow, [[7_765, 8_445], [25_670, 26_345], [27_585, 28_175], [32_360, 33_040], [52_940, 53_695]])),
  step("stone", "a hard heel on stone", (kind) => cut(kind, TAPES.stone, [[5_025, 5_245], [12_810, 13_345], [14_275, 14_875], [15_160, 15_530]])),
  step("paving", "a shoe on paving", (kind) => whole(kind, ["000", "001", "002", "003"].map((n) => kenneyImpact(`footstep_concrete_${n}`)))),
  step("wood", "leather soles on boards", (kind) => cut(kind, TAPES.wood, [[13_385, 13_580], [14_575, 14_780], [17_785, 18_015], [37_420, 37_805]], 2)),
  step("water", "a foot in shallow water", (kind) => cut(kind, TAPES.water, [[15_450, 15_965], [18_340, 18_815], [19_030, 19_575], [28_160, 28_690]])),
  work("work.chop", "an axe hits a tree or a log", "an axe in wood", (kind) => cut(kind, TAPES.axes, [[4_280, 4_885], [9_060, 9_310], [11_685, 12_050], [13_360, 13_620], [14_955, 15_620]])),
  work("work.hammer", "a hammer hits a nail or a stake", "iron on iron", (kind) => cut(kind, TAPES.hammer, [[15_525, 15_770], [17_840, 18_100], [18_985, 19_260], [31_095, 31_295], [32_125, 32_315]])),
  work("work.chisel", "a chisel is struck", "a mallet on a chisel", (kind) => cut(kind, TAPES.chisel, [[16_580, 17_040], [18_085, 18_725], [19_080, 19_235], [22_215, 22_880]])),
  work("work.mine", "a pick hits rock", "iron on stone", (kind) => cut(kind, TAPES.pick, [[2_010, 2_460], [4_605, 4_895], [10_500, 10_815], [20_085, 20_425], [24_490, 24_930]])),
  work("work.dig", "a spade goes in and throws", "a shovel in earth", (kind) => cut(kind, TAPES.shovel, [[2_230, 3_420], [11_940, 13_340], [17_550, 18_460], [22_450, 23_265]]), 1_400),
  work("work.stone", "a stone is dropped or a wall falls", "stone on stone", (kind) => cut(kind, TAPES.stones, [[100, 970], [2_610, 3_290], [4_120, 5_140]]), 1_200),
  work("door.open", "a door opens", "a wooden door", (kind) => [...cut(kind, TAPES.door, [[330, 1_600]]), { id: `${kind}.2`, layers: [{ source: TAPES.lightDoor.source, regionMs: [200, 1_300] }] }], 1_400),
  work("door.close", "a door closes", "a wooden door falls shut", (kind) => [...cut(kind, TAPES.door, [[3_400, 4_540]]), { id: `${kind}.2`, layers: [{ source: TAPES.lightDoor.source, regionMs: [2_650, 3_800] }] }], 1_400),
  work("door.latch", "a door is locked or will not open", "a latch", (kind) => cut(kind, TAPES.latch, [[0, 640]])),
  work("door.knock", "somebody knocks", "knuckles on a door", (kind) => cut(kind, TAPES.knocks, [[250, 1_800], [2_650, 4_100], [6_200, 7_000]]), 1_700),
  work("door.gate", "a heavy gate moves", "a big wooden gate", (kind) => cut(kind, TAPES.gate, [[2_600, 12_500], [12_900, 22_400]]), 10_000),
  work("water.splash", "something falls or jumps into water", "a splash", (kind) => whole(kind, ["01", "04", "08", "11", "15"].map((n) => archiveMember(SPLASHES, `splash_${n}.ogg`))), 1_500),
];

export const WORK_SOUNDS: SoundBundleRecipe = {
  release: "work-sounds",
  recipeSource: "kits/work-sounds.ts", recipeRoot: path.join(import.meta.dirname, ".."),
  descriptorSchema: "sound-bundle-descriptor-v2",
  rules: SOUND_RULES,
  origins: ["kenney.impact-sounds", SPLASHES, ...Object.values(TAPES).map(({ source }) => source.id)],
  recordings: {
    [SPLASHES]: {
      title: "40 CC0 water / splash / slime SFX", author: "rubberduck", page: "https://opengameart.org/content/40-cc0-water-splash-slime-sfx",
      url: "https://opengameart.org/sites/default/files/water-splash-slime-sfx.zip", sha256: "7cd39abb49d4362a37ba18dc0e454c7dc1d08029d4e5b683149046bc237b2eba",
    },
    ...tapeRecordings(TAPES),
  },
  cues,
};

if (import.meta.main) {
  let singles: string[] = [];
  await runGameKit({
    repository: path.join(import.meta.dirname, ".."), name: WORK_SOUNDS.release, files: () => releaseFiles(WORK_SOUNDS.release, singles),
    build: async (options) => {
      const built = await buildSoundBundle(WORK_SOUNDS, options);
      singles = await writeSingleFiles(built, options.outDir);
      return built;
    },
  });
}
