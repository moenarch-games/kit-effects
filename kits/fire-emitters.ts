// The fire effects (kits/fire-effects.md) as render-engine emitters, in the form of the weather effects. Every effect starts at
// the origin and goes along +Y: turn the emitter for a hit on a wall or for a gun. Gravity and lift stay vertical.
import type { FireSprite } from "./fire-sprites.ts";
import type { WeatherEmitter } from "./weather-emitters.ts";

type Vec2 = [number, number];
type Vec3 = [number, number, number];
type Vec4 = [number, number, number, number];
type Span<T> = { min: T; max: T };
type Init =
  | { kind: "position" | "velocity"; value: Span<Vec3> }
  | { kind: "velocityCone"; direction: Vec3; spread: number; speed: Span<number> }
  | { kind: "lifetime" | "age"; value: Span<number> }
  | { kind: "color"; value: Span<Vec4> };
export type FireEmitter = Omit<WeatherEmitter, "init"> & { init: Init[] };

/** `burst`: how many particles an effect that happens once lets go. */
export type FireLayer = { name: string; burst?: number; emitter: FireEmitter };
export type FireLight = {
  /** Linear, metres above the effect's origin, metres. */
  color: Vec3; at: number; range: number;
  /** Lumens over the seconds of an effect that happens once, or `lumens` that waver by the share `flicker`, `perSecond` times. */
  over?: Vec2[]; lumens?: number; flicker?: number; perSecond?: number;
};
export type FireEffect = {
  key: string; description: string;
  /** `lasts`: it runs until the game stops it. `once`: the game calls `burst` on every layer. */
  runs: "lasts" | "once";
  layers: FireLayer[]; light?: FireLight;
  /** Cues of the sound kits. */
  sounds: { kit: "nature-sounds" | "work-sounds" | "combat-sounds"; cue: string }[];
};

const DIFFUSE = { perceptualRoughness: 1, metallic: 0, reflectance: 0 };
const around = (at: Vec3, by: Vec3): Span<Vec3> => ({ min: [at[0] - by[0], at[1] - by[1], at[2] - by[2]], max: [at[0] + by[0], at[1] + by[1], at[2] + by[2]] });
const square = (keys: [number, number][]): [number, Vec2][] => keys.map(([t, size]) => [t, [size, size]]);
/** In and out softly, for what is born and ends all the time. */
const breath = (peak: number, rise = 0.2, fall = 0.55): Vec2[] => [[0, 0], [rise, peak], [fall, peak], [1, 0]];

type Fields = {
  sprite: string; life: Vec2; size: [number, Vec2][]; color: Vec3 | Span<Vec3>; alpha: Vec2[]; seed: number;
  position?: Span<Vec3>; motion: Span<Vec3> | { spread: number; speed: Vec2 };
  /** One of the two: particles alive at once, or let go at once. */
  alive?: number; burst?: number;
} & Partial<Pick<FireEmitter, "accel" | "orient" | "depthFade" | "lighting" | "fog" | "blend" | "cosmetic">>;

/** All effects, made for the sprites as they came out of the simulation. */
export function fireEffects(sprites: readonly FireSprite[]): FireEffect[] {
  const byName = new Map(sprites.map((sprite) => [sprite.name, sprite]));

  function layer(name: string, { sprite, life, size, color, alpha, seed, position, motion, alive, burst, ...rest }: Fields): FireLayer {
    const { layout } = byName.get(sprite)!, tint = "min" in color ? color : { min: color, max: color }, mean = (life[0] + life[1]) / 2;
    const init: Init[] = [
      { kind: "position", value: position ?? around([0, 0, 0], [0, 0, 0]) },
      "spread" in motion ? { kind: "velocityCone", direction: [0, 1, 0], spread: motion.spread, speed: { min: motion.speed[0], max: motion.speed[1] } } : { kind: "velocity", value: motion },
      { kind: "lifetime", value: { min: life[0], max: life[1] } },
      { kind: "color", value: { min: [...tint.min, 1], max: [...tint.max, 1] } },
    ];
    return {
      name, ...(burst ? { burst } : {}),
      emitter: {
        // Room for a few of the same at a time, and a margin, because spawns that find no place are lost.
        capacity: burst ? burst * 6 : Math.ceil(alive! * 1.25) + 1,
        spawner: burst ? { count: 0, spawnDuration: 1, period: 1, cycles: 0 } : { count: alive! / mean, spawnDuration: 1, period: 1, cycles: 0 }, seed, init,
        accel: [0, 0, 0], sizeOverLife: size, colorOverLife: { gradient: alpha.map(([t, a]) => [t, [1, 1, 1, a]]), blend: "multiply" },
        orient: "cameraPlane", texture: { sprite, mapping: "modulate", flipbook: layout.frameCount > 1 ? { grid: [layout.columns, layout.rows], frames: layout.frameCount } : null },
        depthFade: 0, lighting: DIFFUSE, fog: true, blend: "alpha", active: !burst, cosmetic: false, ...rest,
      },
    };
  }

  /**
   * One particle that is the whole simulated cloud, at `scale` times its size: it grows as the cell does, and its middle
   * rises as the gas did.
   */
  function cloud(name: string, spriteName: string, scale: number, look: Pick<Fields, "color" | "alpha" | "seed"> & Partial<Fields>, pace = 1): FireLayer {
    const { size, middle, seconds } = byName.get(spriteName)!, life = seconds! * pace, last = size!.length - 1, keys = [0, 0.08, 0.16, 0.28, 0.42, 0.6, 0.8, 1];
    // Least squares: where the middle starts, how fast it goes and how that changes.
    const rows = middle!.map((_, k) => { const t = (k / last) * life; return [1, t, (t * t) / 2]; }), sums = [0, 1, 2].map((i) => [...[0, 1, 2].map((j) => rows.reduce((sum, row) => sum + row[i]! * row[j]!, 0)), rows.reduce((sum, row, k) => sum + row[i]! * middle![k]!, 0)]);
    for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) if (i !== j) { const share = sums[j]![i]! / sums[i]![i]!; for (let k = 0; k < 4; k += 1) sums[j]![k]! -= share * sums[i]![k]!; }
    const [start, speed, change] = sums.map((row, i) => (row[3]! / row[i]!) * scale) as Vec3;
    return layer(name, {
      sprite: spriteName, life: [life, life], burst: 1, size: square(keys.map((t) => [t, size![Math.round(t * last)]! * scale])),
      position: around([0, start, 0], [0, 0, 0]), motion: around([0, speed, 0], [0, 0, 0]), accel: [0, change, 0], depthFade: 0.3 * scale, ...look,
    });
  }

  // Fire has its own colour; the emitter only says how strong it is. Above 1 it glows. Flames cover what is behind them: added
  // to a bright day they would turn pink. Sparks are added.
  const BURNS = { lighting: null, fog: false }, GLOWS = { ...BURNS, blend: "add" as const };
  /** Flames of `high` metres that stand on `foot`: two or three over each other at any time, each at another moment. */
  const flames = (high: number, foot: Vec3, alive: number, strength: number, pace: number, seed: number) => layer("flames", {
    sprite: "fire", life: [2.6 * pace, 3 * pace], alive, size: square([[0, high * 0.85], [0.3, high], [1, high]]), color: { min: [strength * 0.85, strength * 0.85, strength * 0.85], max: [strength, strength, strength] },
    alpha: [[0, 0], [0.22, 1], [0.78, 1], [1, 0]], position: around([0, high * 0.47, 0], foot), motion: around([0, 0, 0], [0.02, 0.02, 0.02]), depthFade: high * 0.12, seed, ...BURNS,
  });
  const embers = (alive: number, from: Vec3, speed: Vec2, seed: number) => layer("embers", {
    sprite: "ember", life: [0.9, 2.2], alive, size: square([[0, 0.028], [1, 0.012]]), color: [5, 5, 5], alpha: [[0, 1], [0.6, 0.9], [1, 0]], position: around([0, from[1], 0], from),
    motion: { spread: 0.55, speed }, accel: [0.25, 0.5, 0], cosmetic: true, seed, ...GLOWS,
  });
  /** Smoke that rises and goes with a light wind along +X. */
  const smoke = (name: string, sprite: string, { alive, life, from, to, foot, rise, wind, color, alpha, seed }: { alive: number; life: Vec2; from: number; to: number; foot: Span<Vec3>; rise: number; wind: number; color: Span<Vec3> | Vec3; alpha: number; seed: number }) =>
    layer(name, { sprite, life, alive, size: square([[0, from], [0.35, from + (to - from) * 0.5], [1, to]]), color, alpha: breath(alpha, 0.16, 0.5), position: foot, motion: around([wind * 0.4, rise, 0], [0.12, rise * 0.2, 0.12]), accel: [wind * 0.16, -rise * 0.07, 0], depthFade: from * 0.5, seed });
  const puffs = (sprite: string, burst: number, from: number, to: number, life: Vec2, motion: Fields["motion"], color: Fields["color"], alpha: number, seed: number, rest: Partial<Fields> = {}) =>
    layer(sprite, { sprite, burst, life, size: square([[0, from], [0.2, from + (to - from) * 0.55], [1, to]]), color, alpha: [[0, alpha], [0.4, alpha], [1, 0]], motion, depthFade: to * 0.15, seed, ...rest });
  /** Lumps that fly off and fall. */
  const lumps = (burst: number, size: number, speed: Vec2, spread: number, color: Span<Vec3>, seed: number, rest: Partial<Fields> = {}) =>
    layer("lumps", { sprite: "lump", burst, life: [0.5, 1], size: square([[0, size], [1, size]]), color, alpha: [[0, 1], [0.8, 1], [1, 0]], motion: { spread, speed }, accel: [0, -9.8, 0], cosmetic: true, seed, ...rest });
  const sparks = (burst: number, speed: Vec2, spread: number, long: number, life: Vec2, seed: number) =>
    layer("sparks", { sprite: "spark", burst, life, size: [[0, [long * 0.22, long]], [1, [long * 0.12, long * 0.3]]], color: [7, 7, 7], alpha: [[0, 1], [0.6, 1], [1, 0]], motion: { spread, speed }, accel: [0, -9.8, 0], orient: "alongVelocity", cosmetic: true, seed, ...GLOWS });

  const WHITE: Vec3 = [0.85, 0.85, 0.84], EARTH: Span<Vec3> = { min: [0.17, 0.115, 0.07], max: [0.26, 0.185, 0.12] }, STONE: Span<Vec3> = { min: [0.36, 0.35, 0.32], max: [0.5, 0.48, 0.44] }, STONE_DUST: Span<Vec3> = { min: [0.62, 0.6, 0.55], max: [0.78, 0.75, 0.69] }, DRY: Vec3 = [0.66, 0.56, 0.42];
  const nature = (cue: string) => ({ kit: "nature-sounds" as const, cue }), work = (cue: string) => ({ kit: "work-sounds" as const, cue });
  const FIRELIGHT: Vec3 = [1, 0.48, 0.16];

  return [
    { key: "fire.torch", description: "a torch or a brazier", runs: "lasts", sounds: [nature("ambience.campfire")],
      layers: [flames(0.42, [0.012, 0.01, 0.012], 2.2, 1.45, 0.5, 201), embers(3, [0.04, 0.12, 0.04], [0.3, 0.8], 202)],
      light: { color: FIRELIGHT, at: 0.25, range: 9, lumens: 1400, flicker: 0.18, perSecond: 7 } },
    { key: "fire.camp", description: "a camp fire or a hearth", runs: "lasts", sounds: [nature("ambience.campfire")],
      layers: [
        smoke("smoke", "puff-1", { alive: 7, life: [3, 4.4], from: 0.35, to: 1.7, foot: around([0, 1.05, 0], [0.08, 0.1, 0.08]), rise: 0.85, wind: 0.5, color: [0.42, 0.41, 0.4], alpha: 0.2, seed: 211 }),
        flames(1.05, [0.07, 0.02, 0.07], 2.7, 1.4, 0.8, 212), embers(9, [0.14, 0.3, 0.14], [0.6, 1.7], 213),
      ],
      light: { color: FIRELIGHT, at: 0.5, range: 16, lumens: 6000, flicker: 0.14, perSecond: 6 } },
    { key: "fire.large", description: "a cart, a roof or a stack that burns: about three metres of it, set side by side for more", runs: "lasts", sounds: [nature("ambience.fire")],
      layers: [
        smoke("smoke", "puff-2", { alive: 26, life: [5, 7.5], from: 1.6, to: 6.5, foot: around([0, 2.1, 0], [1, 0.3, 0.4]), rise: 2.3, wind: 1, color: { min: [0.035, 0.033, 0.03], max: [0.085, 0.08, 0.075] }, alpha: 0.8, seed: 221 }),
        flames(3.1, [1.15, 0.15, 0.35], 10.5, 1.35, 1.1, 222), embers(34, [1.3, 1, 0.5], [1.2, 3.6], 223),
      ],
      light: { color: FIRELIGHT, at: 1.6, range: 34, lumens: 42_000, flicker: 0.12, perSecond: 5 } },
    { key: "smoke.chimney", description: "the hearth of a house, from its chimney", runs: "lasts", sounds: [],
      layers: [smoke("smoke", "puff-1", { alive: 16, life: [5, 7.5], from: 0.45, to: 2.6, foot: around([0, 0.1, 0], [0.05, 0.05, 0.05]), rise: 0.95, wind: 0.8, color: { min: [0.5, 0.5, 0.5], max: [0.64, 0.64, 0.63] }, alpha: 0.42, seed: 231 })] },
    { key: "smoke.black", description: "the column over something that has burnt, seen from far", runs: "lasts", sounds: [],
      layers: [smoke("smoke", "puff-2", { alive: 30, life: [8, 11], from: 1.4, to: 8.5, foot: around([0, 0.6, 0], [0.4, 0.3, 0.4]), rise: 2.1, wind: 1.2, color: { min: [0.04, 0.038, 0.036], max: [0.11, 0.105, 0.1] }, alpha: 0.85, seed: 241 })] },
    { key: "steam.jet", description: "steam from a valve, a cylinder or a crack, along +Y", runs: "lasts", sounds: [],
      layers: [layer("steam", { sprite: "puff-1", alive: 26, life: [0.7, 1.2], size: square([[0, 0.12], [0.4, 0.6], [1, 1.2]]), color: WHITE, alpha: [[0, 0.5], [0.4, 0.4], [1, 0]], motion: { spread: 0.13, speed: [2.6, 4] }, accel: [0, 0.6, 0], depthFade: 0.15, seed: 251 })] },

    { key: "blast.large", description: "an explosion that throws earth about: a barrel of powder, a shell", runs: "once", sounds: [work("work.stone")],
      layers: [
        cloud("dust", "dust", 2.1, { color: DRY, alpha: [[0, 0.75], [0.5, 0.6], [1, 0]], seed: 260 }, 1.3),
        cloud("smoke", "blast-smoke", 2, { color: [0.13, 0.12, 0.11], alpha: [[0, 1], [0.6, 0.9], [1, 0.5]], seed: 261 }, 1.35),
        cloud("fire", "blast", 2, { color: [2.6, 2.6, 2.6], alpha: [[0, 1], [1, 1]], seed: 262, ...BURNS }, 0.75),
        lumps(26, 0.13, [5, 13], 0.95, EARTH, 263, { life: [1.1, 2.2] }), sparks(26, [6, 16], 1.15, 0.4, [0.4, 1], 264),
      ],
      light: { color: [1, 0.55, 0.22], at: 1, range: 45, over: [[0, 0], [0.04, 900_000], [0.16, 420_000], [0.5, 60_000], [0.9, 0]] } },
    { key: "blast.muzzle", description: "a cannon fires along +Y", runs: "once", sounds: [work("work.stone")],
      layers: [
        puffs("puff-2", 9, 0.35, 2.7, [1.6, 3.2], { spread: 0.2, speed: [0.6, 4.6] }, WHITE, 0.72, 271, { accel: [0.15, 0.12, 0] }),
        cloud("flash", "blast", 0.42, { color: [3, 3, 3], alpha: [[0, 1], [1, 0.6]], seed: 272, position: around([0, 0.45, 0], [0, 0, 0]), motion: around([0, 3, 0], [0, 0, 0]), accel: [0, 0, 0], ...BURNS }, 0.24),
        sparks(12, [7, 17], 0.16, 0.3, [0.12, 0.35], 273),
      ],
      light: { color: [1, 0.6, 0.28], at: 0.6, range: 22, over: [[0, 0], [0.02, 160_000], [0.12, 40_000], [0.22, 0]] } },
    { key: "hit.stone", description: "a ball, an arrow or a pick hits stone", runs: "once", sounds: [work("work.mine")],
      layers: [puffs("puff-1", 5, 0.12, 0.85, [0.6, 1.3], { spread: 0.75, speed: [0.3, 1.3] }, STONE_DUST, 0.7, 281), lumps(9, 0.035, [1.5, 4.2], 0.8, STONE, 282)] },
    { key: "hit.earth", description: "something strikes the ground and throws it up", runs: "once", sounds: [work("work.dig")],
      layers: [puffs("puff-2", 4, 0.18, 1, [0.6, 1.2], { spread: 0.5, speed: [0.5, 1.6] }, { min: [0.3, 0.23, 0.16], max: [0.4, 0.32, 0.23] }, 0.5, 291), lumps(16, 0.045, [2, 4.6], 0.5, EARTH, 292)] },
    { key: "hit.wood", description: "an axe or an arrow hits wood", runs: "once", sounds: [work("work.chop")],
      layers: [
        puffs("puff-1", 2, 0.1, 0.45, [0.4, 0.7], { spread: 0.7, speed: [0.2, 0.7] }, [0.55, 0.43, 0.28], 0.3, 301),
        lumps(10, 0.05, [1.4, 3.8], 0.85, { min: [0.4, 0.26, 0.13], max: [0.62, 0.44, 0.24] }, 302, { size: [[0, [0.014, 0.075]], [1, [0.014, 0.075]]], orient: "alongVelocity" }),
      ] },
    { key: "hit.metal", description: "blades that meet, or a hammer on an anvil", runs: "once", sounds: [{ kit: "combat-sounds", cue: "combat.blocked" }],
      layers: [sparks(18, [2, 6.5], 1.25, 0.13, [0.18, 0.5], 311), layer("glint", { sprite: "ember", burst: 1, life: [0.09, 0.09], size: square([[0, 0.3], [1, 0.12]]), color: [5, 5, 5], alpha: [[0, 1], [1, 0]], motion: around([0, 0, 0], [0, 0, 0]), seed: 312, ...GLOWS })],
      light: { color: [1, 0.7, 0.35], at: 0.1, range: 4, over: [[0, 900], [0.1, 0]] } },
    { key: "dust.step", description: "a foot, a hoof or a wheel on dry ground", runs: "once", sounds: [work("step.dirt")],
      layers: [cloud("dust", "dust", 0.3, { color: DRY, alpha: [[0, 0.8], [0.4, 0.55], [1, 0]], seed: 321, cosmetic: true }, 0.5)] },
    { key: "dust.fall", description: "a body or a crate falls down", runs: "once", sounds: [],
      layers: [cloud("dust", "dust", 0.95, { color: DRY, alpha: [[0, 0.7], [0.4, 0.5], [1, 0]], seed: 331 }, 0.75)] },
    { key: "dust.collapse", description: "a wall or a tower comes down", runs: "once", sounds: [work("work.stone")],
      layers: [
        cloud("dust", "dust", 3.2, { color: STONE_DUST.max, alpha: [[0, 0.9], [0.5, 0.75], [1, 0]], seed: 341 }, 2),
        puffs("puff-2", 16, 1.4, 6.5, [3, 6.5], { min: [-1.6, 0.4, -1.6], max: [1.6, 2.2, 1.6] }, STONE_DUST, 0.75, 342, { position: around([0, 0.8, 0], [1.4, 0.7, 1.4]) }),
        lumps(30, 0.14, [2, 7], 0.9, STONE, 343, { life: [0.9, 1.7], position: around([0, 1, 0], [1.3, 0.8, 1.3]) }),
      ] },
    { key: "splash.small", description: "a stone, a fish or a foot in water", runs: "once", sounds: [work("water.splash")],
      layers: [cloudOfWater("splash", 0.75, 351)] },
    { key: "splash.large", description: "somebody jumps in, or a ball strikes the water", runs: "once", sounds: [work("water.splash")],
      layers: [cloudOfWater("splash", 2.9, 361), puffs("puff-1", 4, 0.5, 2.1, [0.6, 1.1], { spread: 0.45, speed: [1, 2.6] }, [0.8, 0.86, 0.9], 0.24, 362)] },
  ];

  /** The splash, `wide` metres across. Its ground lies a tenth above the lower edge of the cell. */
  function cloudOfWater(name: string, wide: number, seed: number): FireLayer {
    const life = 0.55 + wide * 0.17;
    return layer(name, { sprite: "splash", burst: 1, life: [life, life], size: square([[0, wide], [1, wide]]), color: [1.05, 1.15, 1.2], alpha: [[0, 1], [1, 1]], position: around([0, wide * 0.4, 0], [0, 0, 0]), motion: around([0, 0, 0], [0, 0, 0]), seed });
  }
}
