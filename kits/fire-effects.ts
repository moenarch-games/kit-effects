// Fire, smoke, blasts, dust, sparks and splashes for every game where something burns or breaks (kits/fire-effects.md): the
// sprites (fire-sprites.ts) and the emitters that draw them (fire-emitters.ts).
//   ASSET_TOOLING_BLENDER=<blender> bun kits/fire-effects.ts
import path from "node:path";
import { runGameKit } from "asset-tooling/game-kit.ts";
import { buildEffectFlipbookRelease } from "asset-tooling/effect-flipbook-release.ts";
import { fireEffects, type FireEffect } from "./fire-emitters.ts";
import { fireSprites } from "./fire-sprites.ts";

export const FIRE_EFFECTS = "fire-effects";
export const FIRE_EFFECTS_DESCRIPTOR = `${FIRE_EFFECTS}.descriptor.json`;
export const SPRITE_NAMES = ["puff-1", "puff-2", "fire", "blast", "blast-smoke", "dust", "splash", "spark", "ember", "lump"] as const;
const VARIANT = "default";
/** What the sprites are looked at on: a meadow, an overcast sky and the night. */
const BACKGROUNDS = [() => [58, 70, 44], () => [128, 134, 142], () => [16, 19, 26]];

/** render-engine's limits, and what an effect must not do. */
export function effectErrors({ runs, layers, light }: FireEffect, sprites: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  for (const { name, burst, emitter: { capacity, spawner, init, sizeOverLife, colorOverLife, texture, active } } of layers) {
    const say = (text: string) => errors.push(`${name}: ${text}`), life = init.find((modifier) => modifier.kind === "lifetime")!;
    if ((runs === "once") !== (burst !== undefined) || active !== (runs === "lasts")) say("an effect that happens once waits for a burst, any other runs by itself");
    if (!Number.isInteger(capacity) || capacity < Math.max(1, burst ?? 0)) say("no room for its particles");
    if (life.kind === "lifetime" && spawner.count * ((life.value.min + life.value.max) / 2) > capacity) say("more particles than its capacity");
    for (const modifier of init) {
      const { min, max } = modifier.kind === "velocityCone" ? modifier.speed : modifier.value, [low, high] = [[min].flat(), [max].flat()];
      if (low.some((value, k) => !(value <= high[k]!))) say(`${modifier.kind}: min above max`);
    }
    for (const keys of [sizeOverLife, colorOverLife.gradient]) if (keys.length < 1 || keys.length > 8 || keys.some(([t], k) => t < 0 || t > 1 || (k > 0 && t <= keys[k - 1]![0]))) say("a gradient takes 1 to 8 keys that rise from 0 to 1");
    if (!sprites.has(texture.sprite)) say(`no sprite ${texture.sprite}`);
  }
  if (light && (runs === "once") !== (light.over !== undefined)) errors.push("the light of an effect that happens once goes out, any other wavers");
  return errors;
}

export async function buildFireEffects({ outDir, log = () => {} }: { outDir: string; log?: (line: string) => void }) {
  const sprites = await fireSprites(log), names = new Set(sprites.map(({ name }) => name)), effects = fireEffects(sprites);
  for (const effect of effects) {
    const errors = effectErrors(effect, names);
    if (errors.length) throw new Error(`${effect.key}: ${errors.join("; ")}`);
  }
  const built = await buildEffectFlipbookRelease({
    outDir, release: FIRE_EFFECTS, recipeSource: "kits/fire-sprites.ts", recipeRoot: path.join(import.meta.dirname, ".."), descriptorFile: FIRE_EFFECTS_DESCRIPTOR, log,
    parts: sprites.map(({ name, description, layout, pixels, seconds }) => ({
      name, key: `${name}.sprite`, variant: VARIANT, layout, pixels, reviewBackgrounds: BACKGROUNDS,
      describe: (png) => ({
        name, key: `${name}.sprite`, variant: VARIANT, description, file: `${name}.png`, png, ...(seconds ? { seconds: Math.round(seconds * 1000) / 1000 } : {}),
        atlas: { width: layout.width, height: layout.height, columns: layout.columns, rows: layout.rows, frameCount: layout.frameCount, filter: layout.filter, colorSpace: "srgb", alpha: "straight", rowOrder: "top-first" },
      }),
    })),
    descriptor: (parts) => ({
      schema: "fire-effects-descriptor-v1", units: { time: "second", distance: "metre", light: "lumen" }, up: "+Y", wind: "+X", color: "linear",
      emitters: "render-engine Emitter, three-lighting EmitterDescription", sprites: parts, effects,
    }),
  });
  return { ...built, lineage: { ...built.lineage, provenance: "simulated with Blender's fluid solver or drawn by the scripts in kits/recipes, without anyone else's work" } };
}

/** The files of the release: the archive, and the sprites one by one for a page. */
export const releaseFiles = () => [
  `${FIRE_EFFECTS}.tar`, `${FIRE_EFFECTS}.tar.sha256`, "export.ref.json", FIRE_EFFECTS_DESCRIPTOR, ...SPRITE_NAMES.map((name) => `${name}.png`),
];

if (import.meta.main) {
  await runGameKit({ repository: path.join(import.meta.dirname, ".."), name: FIRE_EFFECTS, files: releaseFiles(), build: buildFireEffects });
}
