// Rain, storm, snow, hail, fog, dust and leaves for every game outdoors (kits/weather-effects.md): the sprites
// (weather-sprites.ts) and the emitters that draw them (weather-emitters.ts).
//   bun kits/weather-effects.ts
import path from "node:path";
import { runGameKit } from "asset-tooling/game-kit.ts";
import { buildEffectFlipbookRelease } from "asset-tooling/effect-flipbook-release.ts";
import { WEATHERS, emitterErrors } from "./weather-emitters.ts";
import { SPRITE_NAMES, weatherSprites } from "./weather-sprites.ts";

export const WEATHER_EFFECTS = "weather-effects";
export const WEATHER_EFFECTS_DESCRIPTOR = `${WEATHER_EFFECTS}.descriptor.json`;
const VARIANT = "default";
/** What the sprites are looked at on: a wood, an overcast sky and the night. */
const BACKGROUNDS = [() => [58, 70, 44], () => [128, 134, 142], () => [16, 19, 26]];

export async function buildWeatherEffects({ outDir, log = () => {} }: { outDir: string; log?: (line: string) => void }) {
  const sprites = weatherSprites(), names = new Set(SPRITE_NAMES);
  for (const { key, layers } of WEATHERS) for (const { name, emitter } of layers) {
    const errors = emitterErrors(emitter, names);
    if (errors.length) throw new Error(`${key}/${name}: ${errors.join("; ")}`);
  }
  const built = await buildEffectFlipbookRelease({
    outDir, release: WEATHER_EFFECTS, recipeSource: "kits/weather-sprites.ts", recipeRoot: path.join(import.meta.dirname, ".."), descriptorFile: WEATHER_EFFECTS_DESCRIPTOR, log,
    parts: sprites.map(({ name, description, layout, pixels }) => ({
      name, key: `${name}.sprite`, variant: VARIANT, layout, pixels, reviewBackgrounds: BACKGROUNDS,
      describe: (png) => ({
        name, key: `${name}.sprite`, variant: VARIANT, description, file: `${name}.png`, png,
        atlas: { width: layout.width, height: layout.height, columns: layout.columns, rows: layout.rows, frameCount: layout.frameCount, filter: layout.filter, colorSpace: "srgb", alpha: "straight", rowOrder: "top-first" },
      }),
    })),
    descriptor: (parts) => ({
      schema: "weather-effects-descriptor-v1", units: { time: "second", distance: "metre" }, up: "+Y", wind: "+X", color: "linear",
      emitters: "render-engine Emitter, three-lighting EmitterDescription", soundKit: "nature-sounds", sprites: parts, weathers: WEATHERS,
    }),
  });
  return { ...built, lineage: { ...built.lineage, provenance: "procedural: every sprite is a formula in kits/weather-sprites.ts, without anyone else's work" } };
}

/** The files of the release: the archive, and the sprites one by one for a page. */
export const releaseFiles = () => [
  `${WEATHER_EFFECTS}.tar`, `${WEATHER_EFFECTS}.tar.sha256`, "export.ref.json", WEATHER_EFFECTS_DESCRIPTOR, ...SPRITE_NAMES.map((name) => `${name}.png`),
];

if (import.meta.main) {
  await runGameKit({ repository: path.join(import.meta.dirname, ".."), name: WEATHER_EFFECTS, files: releaseFiles(), build: buildWeatherEffects });
}
