// The sounds of weather, water, birds, night and fire for every game outdoors (kits/nature-sounds.md), as a sound bundle
// recipe (asset-tooling's docs/sound-bundles.md).
//   bun kits/nature-sounds.ts
import path from "node:path";
import { runGameKit } from "asset-tooling/game-kit.ts";
import { buildSoundBundle } from "asset-tooling/sound-bundle-build.ts";
import { archiveMember, SOUND_RULES, type SoundBundleRecipe, type SoundClip, type SoundCue, type SoundSource } from "asset-tooling/sound-bundle.ts";
import { releaseFiles, writeSingleFiles } from "./single-files.ts";
import { tape, tapeRecordings, type Tape } from "./tapes.ts";

const TAPES = {
  windTrees: tape("GOLD_TAPE_55_56_Weather-Wind", "G55-03-Wind in Trees.flac", "a2d3012846a0d5990dabad3b96f181f2f3e9745a91ebd6f71669dba4c4d2f183"),
  windOpen: tape("GOLD_TAPE_55_56_Weather-Wind", "G56-31-Light Outdoor Wind.flac", "796493a30f3aae00c2d78a6bfee3963d2b3fa2fa294b57a44d45477ccd20d348"),
  windStorm: tape("GOLD_TAPE_55_56_Weather-Wind", "G55-08-Stormy Wind.flac", "5fad5ea281f8dadbce4df0983bed0d8d13f306d9ddb788618fd6822750cd05e8"),
  windWinter: tape("GOLD_TAPE_55_56_Weather-Wind", "G56-24-Winter Wind 2.flac", "026159627e2162b2a6d7998ec6db71bc008551c96d35ffb828f4cfa1cb771900"),
  rainRoof: tape("SSE_Library_RAIN", "INTERIOR/RAINInt_Rain on a flat roof_CS_USC.flac", "5455b1d368d6d08cf6ce16a887a45cdf73fdfb8660a851736198c1183bc34c09"),
  brook: tape("GOLD_TAPE_53_54_Water", "G53-19a-Brook or Creek.flac", "46d95a0ab4f90f4c9e61e435f848c34aef588d35126a6a201b295c0106166bae"),
  river: tape("GOLD_TAPE_53_54_Water", "G53-20-River Running.flac", "31241e7c6fdad8a3ba6ca09d688c940d6bba69ca2afb317cdaf1220d171880ad"),
  waterfall: tape("GOLD_TAPE_53_54_Water", "G53-24-River or Rapids or Waterfall.flac", "744a4ef84acdb16ea2b230c2cafb697220b632f8aaee5557e1b50b3b7ba6124c"),
  surf: tape("GOLD_TAPE_53_54_Water", "G53-02-Light to Medium Surf.flac", "386555128a0bd7c74c37665b52f229815ff03d168bff0bc3ab59e6ff65eb64b7"),
  lapping: tape("GOLD_TAPE_53_54_Water", "G54-31-Water Lapping.flac", "bd35531bbfbb13177a9f76a7ce2feae2ba2a86168145662cb9ffec6ca28a90b1"),
  crickets: tape("GOLD_TAPE_16_17_18_Ambience", "G16-07-Crickets Near and Far.flac", "734305f16ab7210e04fb186a3d4a86a62a14d0b577423750e0044b8c0bdaf20b"),
  birds: tape("Red_Library_Animals_Birds", "R01-24-Birds Chirping Outside.flac", "314339dd24a3afdac33f99ae3b37b020e1ac12ab3cfb4c112ad429790817e88a"),
  fireSmall: tape("Red_Library_Fire", "R09-67-Small Crackling Fire.flac", "32a5b7283da1f83f813819f1432fe293cf0c4f06669aa3f246dea2e3d61d5455"),
  fireLarge: tape("Red_Library_Fire", "R27-25-Large Fire Burning.flac", "ead951d95c52fcaad4f39e94a9a9101b25fa48d607846c4eaaa81157a923f29f"),
  thunderLong: tape("SSE_Library_WEATHER", "THUNDER/THUN_Thunder claps with long ring out; variation_CS_USC.flac", "d659cb3f0e6875cb100d51a38383e7afac4ee7551d4ff8a5a049f535fed77164"),
  thunderRumble: tape("SSE_Library_WEATHER", "THUNDER/THUN_Rolling thunder rumble_CS_USC.flac", "c7061df0a0bcca332d4bafce357858b308ec7bb1c57263b5bed922fc3118fd0e"),
  thunderDistant: tape("SSE_Library_WEATHER", "THUNDER/THUN_Thunder; long distant rolling sound_CS_USC.flac", "4e7035f07247a7dfab4773f3aa41ba2d1a721828d72159c7899ace570837a2a4"),
  owl: tape("Red_Library_Animals_Birds", "R01-27-Great Horned Owl Hoot.flac", "1a182381dea1c077a312f3bb849471fd13f94336e17a17ab9dace54224343d40"),
  hawk: tape("Red_Library_Animals_Birds", "R30-34-Red Tailed Hawk.flac", "2ce0371278d40ccdf641166f9df3387ce7727f3bc7b0fc774b1a632e6c7c56b2"),
  raven: tape("SSE_Library_BIRDS", "MISC/BIRDMisc_Raven scolding_CS_USC.flac", "055985814205fba7dee9d0143db2e59863ffa60c90523fad2e3a5ea8911cd7c7"),
  gulls: tape("Red_Library_Animals_Birds", "R04-46-Seagulls at Beach.flac", "8e2717e56d6324d75b6897e293f575d7346d636575cef5aa9fe8e2d620ec5b96"),
  songbird: tape("Red_Library_Animals_Birds", "R30-38-Small Bird Calling.flac", "7625b3060803e1c564036141be157e75d7fa37bc5ac30272e73e6e4d2ba9e4de"),
  lark: tape("Red_Library_Animals_Birds", "R30-40-Western Meadow Lark Calls.flac", "7e683e2ca0c43fc3fd520359370abd41f972b1832e8a961ea1de1973a749884c"),
  ducks: tape("Red_Library_Animals_Birds", "R30-32-Ducks Quack on Pond.flac", "73a43ffce66f0859081ab7c1a1c47cca6c560437a30ff45708641a279e8b742f"),
  pigeon: tape("Red_Library_Animals_Birds", "R01-28-Pigeon Coos.flac", "2b82e24bb5e53ea52c2e36964654600ded1504d950dc480e72b3b34010fecccb"),
  rooster: tape("Red_Library_Animals_Birds", "R01-73-Rooster Crowing.flac", "1c08cf03fa2dc578b87cab6345adabe7c6e9db959f1e0da396424556b22f57cc"),
  thunderDull: tape("SSE_Library_WEATHER", "THUNDER/THUN_Thunderclap; strong but dull; could be explo_CS_USC.flac", "87c112fa96ca3ed3fc20ef5a60ef3facde6cf8a3cba27e58ca53693ff4e8ffb5"),
  thunderClap: tape("SSE_Library_WEATHER", "THUNDER/THUN_Thunderclap; strong; distant; could be explo_CS_USC.flac", "02bf3eea35c636660305b01c71d617072499ad4258c2e97646fc8c8b9505092c"),
} satisfies Record<string, Tape>;
const FIELD = "opengameart.australwaves-ambience";
const RAIN = "opengameart.rain-loopable";
const field = (name: string) => archiveMember(FIELD, `AustralWaves_CC0_Ambience_Pack/${name}.mp3`);

/** How far the end of a bed runs over into its start. */
const CROSSFADE = 1000;
/** A bed that repeats without a seam: `seconds` of `source` from `from` on. */
function bed(kind: string, event: string, sound: string, source: SoundSource, from: number, seconds: number, gainDb: number): SoundCue {
  return {
    kind, event, sound, bus: "ambience", spatial: false, priority: 10, maxVoices: 1, cooldownMs: 0, pitchJitter: 0, gainDb, durationMs: [15_000, 40_000], loop: { fadeMs: 2000 },
    clips: [{ id: `${kind}.1`, layers: [{ source, regionMs: [from * 1000, (from + seconds) * 1000 + CROSSFADE + 500] }], loop: { regionMs: [250, seconds * 1000 + 250], crossfadeMs: CROSSFADE } }],
  };
}
type Span = readonly [source: SoundSource, fromMs: number, toMs: number];
/** Single sounds at a place, one of the `spans` each time. */
function calls(kind: string, event: string, sound: string, spans: readonly Span[], cue: Partial<SoundCue> = {}): SoundCue {
  const clips = spans.map(([source, from, to], k): SoundClip => ({ id: `${kind}.${k + 1}`, layers: [{ source, regionMs: [from, to] }] }));
  return { kind, event, sound, bus: "effects", spatial: true, priority: 20, maxVoices: 2, cooldownMs: 1000, pitchJitter: 0.04, gainDb: -12, durationMs: [200, 14_000], variants: "random", fades: { fadeInMs: 0, fadeOutMs: 60, cutFadeOutMs: 400 }, clips, ...cue };
}
const { windTrees, windOpen, windStorm, windWinter, rainRoof, brook, river, waterfall, surf, lapping, crickets, birds, fireSmall, fireLarge, thunderLong, thunderRumble, thunderDistant, thunderDull, thunderClap, owl, hawk, raven, gulls, songbird, lark, ducks, pigeon, rooster } =
  Object.fromEntries(Object.entries(TAPES).map(([name, { source }]) => [name, source])) as Record<keyof typeof TAPES, SoundSource>;
const thunder = { spatial: false, bus: "ambience" as const, priority: 40, maxVoices: 2, cooldownMs: 3000, pitchJitter: 0.05, fades: { fadeInMs: 0, fadeOutMs: 400, cutFadeOutMs: 3000 } };

/** For sounds that are cut out of the middle of a noise: without it they would start with a click. */
const CUT_IN = { fadeInMs: 40, fadeOutMs: 60, cutFadeOutMs: 400 };

const cues: SoundCue[] = [
  bed("ambience.wind.trees", "in or beside a wood", "wind in leaves", windTrees, 36, 22, -16),
  bed("ambience.wind.open", "on a meadow or plain", "a light, steady wind", windOpen, 4, 21, -16),
  bed("ambience.wind.storm", "a storm, or high up on a mountain", "gusts that rise and fall", windStorm, 6, 32, -19),
  bed("ambience.wind.winter", "in snow, or at night in the open", "a low, cold wind", windWinter, 6, 24, -21),
  bed("ambience.rain.light", "it rains a little", "light rain with single drops", archiveMember(RAIN, "4.ogg"), 4, 24, -17),
  bed("ambience.rain.heavy", "it pours", "heavy, even rain", archiveMember(RAIN, "2.ogg"), 0.5, 23, -20),
  bed("ambience.rain.roof", "it rains and one is indoors", "rain on a flat roof", rainRoof, 0.5, 21, -20),
  bed("ambience.brook", "beside a small stream", "a brook over stones", brook, 20, 24, -14),
  bed("ambience.river", "beside a river", "water that runs fast", river, 10, 24, -21),
  bed("ambience.waterfall", "at a waterfall or weir", "a wide, even rush", waterfall, 20, 24, -21),
  bed("ambience.surf", "at the sea", "waves that break on a beach, one every nine seconds", surf, 9, 36, -16),
  bed("ambience.shore", "at a lake or a harbour", "water that laps at the edge", lapping, 15, 24, -15),
  bed("ambience.birds", "outdoors by day", "songbirds near a garden", birds, 2, 17, -16),
  bed("ambience.forest", "in a wood by day", "a wood in autumn", field("08_Autumn_Forest_Morasko"), 45, 24, -21),
  bed("ambience.crickets", "outdoors by night in summer", "crickets, near and far", crickets, 30, 24, -16),
  bed("ambience.marsh", "at water by night", "crickets and frogs at a river", field("09_Night_River_Crickets_Frogs"), 10, 24, -17),
  bed("ambience.campfire", "beside a camp fire, hearth or torch", "a small fire that crackles", fireSmall, 3, 23, -18),
  bed("ambience.fire", "something large burns", "a big fire", fireLarge, 10, 24, -16),
  calls("weather.thunder.near", "lightning close by", "a clap that rolls away", [[thunderLong, 0, 14_000], [thunderDull, 0, 10_000]], { ...thunder, gainDb: -6 }),
  calls("weather.thunder.far", "lightning far off", "a long roll", [[thunderClap, 0, 10_000], [thunderDistant, 0, 11_500], [thunderRumble, 1_000, 12_500]], { ...thunder, gainDb: -13, fades: { ...thunder.fades, fadeInMs: 500 } }),
  calls("animal.owl", "at night, now and then", "a great horned owl", [[owl, 2_400, 5_300], [owl, 5_800, 9_000]], { gainDb: -17 }),
  calls("animal.raven", "ruins, gallows, winter", "a raven", [[raven, 18_000, 18_900], [raven, 32_650, 33_000], [raven, 39_300, 40_500], [raven, 41_600, 42_000]], { gainDb: -10, fades: { ...CUT_IN, fadeInMs: 2 } }),
  calls("animal.hawk", "cliffs and open country", "the long cry of a hawk", [[hawk, 2_300, 5_000], [hawk, 7_300, 10_000], [hawk, 11_700, 14_300]], { gainDb: -15 }),
  calls("animal.gull", "at the sea", "gulls", [[gulls, 0, 1_150], [gulls, 1_700, 3_300], [gulls, 3_600, 5_300]], { gainDb: -14, fades: CUT_IN }),
  calls("animal.songbird", "by day, from a tree", "one small bird", [[songbird, 3_050, 4_900], [songbird, 5_300, 7_100], [songbird, 8_500, 10_400], [lark, 2_600, 5_000], [lark, 6_650, 8_400], [lark, 10_600, 12_700]], { gainDb: -16 }),
  calls("animal.duck", "on a pond", "ducks", [[ducks, 500, 6_000], [ducks, 6_000, 13_300]], { gainDb: -9, fades: CUT_IN }),
  calls("animal.pigeon", "roofs and squares", "a pigeon", [[pigeon, 2_900, 5_500], [pigeon, 5_800, 8_100], [pigeon, 8_400, 11_000]], { gainDb: -18 }),
  calls("animal.rooster", "at dawn on a farm", "a rooster", [[rooster, 200, 3_000], [rooster, 5_300, 8_000], [rooster, 10_300, 13_100]], { gainDb: -16 }),
];

export const NATURE_SOUNDS: SoundBundleRecipe = {
  release: "nature-sounds",
  recipeSource: "kits/nature-sounds.ts", recipeRoot: path.join(import.meta.dirname, ".."),
  descriptorSchema: "sound-bundle-descriptor-v2",
  // The old tapes hold nothing above 10 kHz, and half the rate makes room for longer beds.
  rules: { ...SOUND_RULES, sampleRate: 22_050 },
  origins: [RAIN, FIELD, ...Object.values(TAPES).map(({ source }) => source.id)],
  recordings: {
    [FIELD]: {
      title: "CC0 Nature, Rain & Water Ambiences", author: "yorgen", page: "https://opengameart.org/content/cc0-nature-rain-water-ambiences-11-long-field-recordings-%C2%B7-52-min",
      url: "https://opengameart.org/sites/default/files/australwaves_cc0_ambience_pack.zip", sha256: "0c68fff106689aa62317f1428361564ebc54b32284d07465e76947d5c8a9985d",
    },
    [RAIN]: {
      title: "Rain (loopable)", author: "Ylmir", page: "https://opengameart.org/content/rain-loopable",
      url: "https://opengameart.org/sites/default/files/Rain%20OGG.zip", sha256: "e68f3e1c77493cf43bec84cebff5043bff6be9ce16d59b24caa988cd460aa75b",
    },
    ...tapeRecordings(TAPES),
  },
  cues,
};

if (import.meta.main) {
  let singles: string[] = [];
  await runGameKit({
    repository: path.join(import.meta.dirname, ".."), name: NATURE_SOUNDS.release, files: () => releaseFiles(NATURE_SOUNDS.release, singles),
    build: async (options) => {
      const built = await buildSoundBundle(NATURE_SOUNDS, options);
      singles = await writeSingleFiles(built, options.outDir);
      return built;
    },
  });
}
