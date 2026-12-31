// Build the baked combat flipbooks (kits/combat-effects.md) from the deterministic 2D recipe in combat-effect-flipbooks.ts:
//   bun kits/combat-effects.ts
// Each effect is one 256×256 atlas PNG (4×4 cells of 64 px, 16 frames), exported as a static-glb-png-v1 package and
// packed to combat-effects.tar (+ .sha256), next to the combat-effects-descriptor-v1 (combat-effects.descriptor.json)
// carrying each atlas layout and its BurstPresets, export.ref.json and, in target/kits/combat-effects/review, a board of
// each flipbook on three backgrounds.
import path from "node:path";
import { runGameKit } from "asset-tooling/game-kit.ts";
import { burstPresetErrors, checkerboard } from "asset-tooling/effect-flipbook-raster.ts";
import { buildEffectFlipbookRelease } from "asset-tooling/effect-flipbook-release.ts";
import {
  COMBAT_EFFECT_KINDS, COMBAT_EFFECT_LAYOUT, COMBAT_EFFECT_RECIPES, rasterizeCombatEffectAtlas, transparentRgb, type CombatEffectKind,
} from "./combat-effect-flipbooks.ts";

export const COMBAT_EFFECTS_DESCRIPTOR_SCHEMA = "combat-effects-descriptor-v1";
export const COMBAT_EFFECTS_DESCRIPTOR_FILE = "combat-effects.descriptor.json";
export const COMBAT_EFFECTS_RELEASE = "combat-effects";
export const COMBAT_EFFECT_VARIANT = "arpg";
/** Bundle keys are lowercase tokens, so the camelCase kinds become kebab-case: `blockSpark` is `block-spark.flipbook`. */
export const combatEffectName = (kind: CombatEffectKind) => kind.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
export const combatEffectKey = (kind: CombatEffectKind) => `${combatEffectName(kind)}.flipbook`;

/** Review backgrounds: checkerboard, arpg's stone floor and its near-black scene background. */
const REVIEW_BACKGROUNDS = [checkerboard, () => [92, 84, 72], () => [17, 16, 15]];

export async function buildCombatEffects({ outDir, log = () => {} }: { outDir: string; log?: (line: string) => void }) {
  const { cell, columns, rows, frameCount, width, height, filter } = COMBAT_EFFECT_LAYOUT;
  const parts = COMBAT_EFFECT_KINDS.map((kind) => {
    const recipe = COMBAT_EFFECT_RECIPES[kind];
    for (const [name, preset] of Object.entries(recipe.presets)) {
      const errors = burstPresetErrors(preset);
      if (errors.length) throw new Error(`${kind}/${name} preset: ${errors.join("; ")}`);
    }
    log(`bake ${kind} flipbook (${columns}×${rows}, ${frameCount} frames)`);
    return {
      name: combatEffectName(kind), key: combatEffectKey(kind), variant: COMBAT_EFFECT_VARIANT, layout: COMBAT_EFFECT_LAYOUT,
      pixels: rasterizeCombatEffectAtlas(kind), reviewBackgrounds: REVIEW_BACKGROUNDS,
      describe: (png: { sha256: string; byteLength: number }) => ({
        key: combatEffectKey(kind), variant: COMBAT_EFFECT_VARIANT, role: combatEffectName(kind), description: recipe.description,
        atlas: { width, height, columns, rows, frameCount, filter, cell, colorSpace: "srgb", alpha: "straight", rowOrder: "top-first", transparentRgb: [...transparentRgb(kind)] },
        png, scale: recipe.scale, presets: recipe.presets, ...(recipe.instances ? { instances: recipe.instances } : {}),
      }),
    };
  });
  return buildEffectFlipbookRelease({
    outDir, release: COMBAT_EFFECTS_RELEASE, recipeSource: "kits/combat-effect-flipbooks.ts", recipeRoot: path.join(import.meta.dirname, ".."), descriptorFile: COMBAT_EFFECTS_DESCRIPTOR_FILE, parts, log,
    descriptor: (effects) => ({
      schema: COMBAT_EFFECTS_DESCRIPTOR_SCHEMA, units: { time: "second", distance: "metre" }, up: "+Y",
      renderer: "three-d-renderer frame.effects", effects,
    }),
  });
}

/** The files of the release: the archive, and the flipbooks one by one for a page. */
export const releaseFiles = () => [
  `${COMBAT_EFFECTS_RELEASE}.tar`, `${COMBAT_EFFECTS_RELEASE}.tar.sha256`, "export.ref.json", COMBAT_EFFECTS_DESCRIPTOR_FILE, ...COMBAT_EFFECT_KINDS.map((kind) => `${combatEffectName(kind)}.png`),
];

if (import.meta.main) {
  await runGameKit({ repository: path.join(import.meta.dirname, ".."), name: COMBAT_EFFECTS_RELEASE, files: releaseFiles(), build: buildCombatEffects });
}
