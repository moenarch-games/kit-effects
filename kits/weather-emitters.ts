// The weathers of the weather effects (kits/weather-effects.md) as render-engine emitters: `src/particles.rs`, or
// three-lighting's `EmitterDescription`, whose field names these are. The wind always blows along +X.

type Vec2 = [number, number];
type Vec3 = [number, number, number];
type Vec4 = [number, number, number, number];
type Range<T> = { min: T; max: T };
type InitModifier =
  | { kind: "position" | "velocity"; value: Range<Vec3> }
  | { kind: "lifetime" | "age"; value: Range<number> }
  | { kind: "color"; value: Range<Vec4> };

/** three-lighting's `EmitterDescription`, except that `texture.sprite` names a sprite of this kit where that takes the texture. */
export type WeatherEmitter = {
  capacity: number;
  spawner: { count: number; spawnDuration: number; period: number; cycles: number };
  seed: number;
  init: InitModifier[];
  accel: Vec3;
  sizeOverLife: [number, Vec2][];
  colorOverLife: { gradient: [number, Vec4][]; blend: "multiply" };
  orient: "cameraPlane" | "alongVelocity";
  texture: { sprite: string; mapping: "modulate"; flipbook: { grid: Vec2; frames: number } | null };
  depthFade: number;
  lighting: { perceptualRoughness: number; metallic: number; reflectance: number } | null;
  fog: boolean;
  blend: "alpha" | "add";
  active: boolean;
  cosmetic: boolean;
};

/**
 * Where a layer belongs: `view` round the ground below what the camera looks at, `ground` on the ground there, `strike`
 * where a stroke of lightning meets the ground.
 */
export type WeatherLayer = { name: string; anchor: "view" | "ground" | "strike"; emitter: WeatherEmitter };
export type Weather = {
  key: string;
  description: string;
  layers: WeatherLayer[];
  /** What the scene needs beside the particles: linear fog, the share of the sun that comes through, the wind in m/s. */
  scene: { fog: { color: Vec3; visibility: number }; sun: number; wind: number };
  /** Cues of the kit `nature-sounds`. */
  sounds: string[];
  strikes?: typeof STRIKES;
};

/** Sprites that are flipbooks. */
const FLIPBOOKS: Record<string, Vec2> = { splash: [4, 4], flake: [8, 8], wisp: [8, 8], leaf: [8, 8], "bolt-1": [4, 1], "bolt-2": [4, 1], "bolt-3": [4, 1] };
const DIFFUSE = { perceptualRoughness: 1, metallic: 0, reflectance: 0 };
/** Half the width of the box that weather fills round the view, and its height, in metres. */
const HALF = 14, HEIGHT = 11;

type Fields = {
  /** Particles alive at once. */
  count: number;
  life: Vec2;
  sprite: string;
  size: [number, Vec2][];
  color: Vec3 | Range<Vec3>;
  /** Opacity over the life. */
  alpha: [number, number][];
  position?: Range<Vec3>;
  velocity: Range<Vec3>;
  seed: number;
} & Partial<Pick<WeatherEmitter, "accel" | "orient" | "depthFade" | "lighting" | "fog" | "blend" | "active" | "cosmetic">>;

function emitter({ count, life, sprite, size, color, alpha, position, velocity, seed, ...rest }: Fields): WeatherEmitter {
  const tint = "min" in color ? color : { min: color, max: color }, flipbook = FLIPBOOKS[sprite];
  return {
    // A margin, because spawns that find no place are lost.
    capacity: Math.ceil(count * 1.08), spawner: { count: count / ((life[0] + life[1]) / 2), spawnDuration: 1, period: 1, cycles: 0 }, seed,
    init: [
      { kind: "position", value: position ?? { min: [-HALF, 0, -HALF], max: [HALF, HEIGHT, HALF] } },
      { kind: "velocity", value: velocity },
      { kind: "lifetime", value: { min: life[0], max: life[1] } },
      { kind: "color", value: { min: [...tint.min, 1], max: [...tint.max, 1] } },
    ],
    accel: [0, 0, 0], sizeOverLife: size, colorOverLife: { gradient: alpha.map(([t, a]) => [t, [1, 1, 1, a]]), blend: "multiply" },
    orient: "cameraPlane", texture: { sprite, mapping: "modulate", flipbook: flipbook ? { grid: flipbook, frames: flipbook[0] * flipbook[1] } : null },
    depthFade: 0, lighting: DIFFUSE, fog: true, blend: "alpha", active: true, cosmetic: true, ...rest,
  };
}

/** What falls or flies fades in and out: it is born and ends anywhere in the box, so the box stays full when the camera moves. */
const inAndOut = (peak: number): [number, number][] => [[0, 0], [0.12, peak], [0.88, peak], [1, 0]];
const around = (at: Vec3, by: Vec3): Range<Vec3> => ({ min: [at[0] - by[0], at[1] - by[1], at[2] - by[2]], max: [at[0] + by[0], at[1] + by[1], at[2] + by[2]] });
const view = (name: string, fields: Fields): WeatherLayer => ({ name, anchor: "view", emitter: emitter(fields) });

const rain = (count: number, fall: number, wind: number, size: Vec2, alpha: number, seed: number) => view("drops", {
  count, life: [0.6, 0.6], sprite: "drop", size: [[0, size]], color: [0.62, 0.67, 0.73], alpha: inAndOut(alpha), orient: "alongVelocity", seed,
  velocity: around([wind, -fall, 0], [0.12 * wind + 0.15, 0.9, 0.12 * wind + 0.15]),
});
/** On level ground. Anywhere else a game leaves the spawner off and calls bursts at points it knows. */
const splashes = (perSecond: number, size: number, seed: number): WeatherLayer => ({ name: "splashes", anchor: "ground", emitter: emitter({
  count: perSecond * 0.26, life: [0.2, 0.32], sprite: "splash", size: [[0, [size, size]]], color: [0.72, 0.77, 0.82], alpha: [[0, 0.75], [1, 0.75]],
  // The ground lies at three tenths of the sprite's half height, so it has to stand that much above it.
  position: { min: [-HALF * 0.8, size * 0.3, -HALF * 0.8], max: [HALF * 0.8, size * 0.32, HALF * 0.8] }, velocity: around([0, 0, 0], [0, 0, 0]), seed,
}) });
const flakes = (count: number, wind: number, size: number, seed: number) => view("flakes", {
  count, life: [3.4, 4.6], sprite: "flake", size: [[0, [size, size]]], color: [0.94, 0.96, 1], alpha: inAndOut(0.95), seed,
  velocity: around([wind, -1.15 - wind * 0.12, 0], [0.3 + wind * 0.2, 0.3, 0.3 + wind * 0.2]),
});
type Drift = { name: string; count: number; size: number; high: number; wind: number; color: Vec3; alpha: number; seed: number };
/** Low, wide wisps: spray, mist, fog, or the dust that the wind carries. */
const drift = ({ name, count, size, high, wind, color, alpha, seed }: Drift) => view(name, {
  count, life: [6, 9], sprite: "wisp", size: [[0, [size * 0.75, size * 0.5]], [1, [size * 1.3, size * 0.8]]], color, alpha: [[0, 0], [0.3, alpha], [0.7, alpha], [1, 0]],
  position: { min: [-HALF * 1.4 - wind * 3, 0, -HALF * 1.4], max: [HALF * 1.4 - wind * 3, high, HALF * 1.4] }, velocity: around([wind + 0.05, 0.02, 0], [0.1 + wind * 0.2, 0.04, 0.1]), depthFade: 1.5, seed,
});

/** How high a stroke is and how wide its sprite, in metres. */
const BOLT = { high: 300, wide: 75 };
/** Three strokes to choose from. Each waits for the game: `burst(1)` at the place that it hits. */
const bolts = (): WeatherLayer[] => [1, 2, 3].map((k) => ({ name: `bolt-${k}`, anchor: "strike", emitter: {
  ...emitter({
    count: 1, life: [0.42, 0.42], sprite: `bolt-${k}`, size: [[0, [BOLT.wide, BOLT.high]]], color: [1, 1, 1], alpha: [[0, 1], [0.75, 1], [1, 0]],
    position: { min: [0, BOLT.high / 2, 0], max: [0, BOLT.high / 2, 0] }, velocity: around([0, 0, 0], [0, 0, 0]), lighting: null, fog: false, blend: "add", active: false, cosmetic: false, seed: 90 + k,
  }),
  capacity: 2, spawner: { count: 0, spawnDuration: 1, period: 1, cycles: 0 }, colorOverLife: { gradient: [[0, [9, 10, 14, 1]], [0.75, [9, 10, 14, 1]], [1, [4, 5, 8, 0]]], blend: "multiply" },
} }));
/** When lightning strikes, how far off, and what the sky's light does meanwhile: it flares up twice, never three times in a second. */
const STRIKES = {
  everySeconds: [7, 25] as Vec2, distance: [250, 900] as Vec2,
  /** `[seconds, light]`: added to the ambient light, as a multiple of the ambient light by day. */
  light: [[0, 0], [0.02, 1], [0.12, 0.35], [0.2, 0.35], [0.23, 0.8], [0.45, 0]] as [number, number][],
  /** The sound comes later by this much for each metre, and the near cue plays up to `nearDistance`. */
  thunder: { near: "weather.thunder.near", far: "weather.thunder.far", nearDistance: 500, secondsPerMetre: 1 / 343 },
};

const GREY: Vec3 = [0.36, 0.39, 0.43], DARK: Vec3 = [0.17, 0.19, 0.225], WHITE: Vec3 = [0.6, 0.64, 0.69], SAND: Vec3 = [0.5, 0.36, 0.21];
const LEAVES: Range<Vec3> = { min: [0.36, 0.13, 0.025], max: [0.75, 0.36, 0.05] };

export const WEATHERS: readonly Weather[] = [
  {
    key: "rain.light", description: "light rain with single drops",
    layers: [rain(5_000, 7, 0.4, [0.3, 0.008], 0.4, 11), splashes(260, 0.1, 12)],
    scene: { fog: { color: GREY, visibility: 220 }, sun: 0.3, wind: 0.4 }, sounds: ["ambience.rain.light"],
  },
  {
    key: "rain.heavy", description: "it pours, and spray stands over the ground",
    layers: [rain(22_000, 9, 1, [0.5, 0.01], 0.45, 21), splashes(1_400, 0.15, 22), drift({ name: "spray", count: 90, size: 5, high: 0.6, wind: 0.6, color: [0.62, 0.66, 0.71], alpha: 0.16, seed: 23 })],
    scene: { fog: { color: GREY, visibility: 90 }, sun: 0.12, wind: 1 }, sounds: ["ambience.rain.heavy"],
  },
  {
    key: "storm", description: "rain that the wind drives, with lightning",
    layers: [rain(26_000, 9, 5, [0.6, 0.011], 0.45, 31), splashes(1_600, 0.16, 32), drift({ name: "spray", count: 90, size: 5.5, high: 1, wind: 3, color: [0.55, 0.6, 0.66], alpha: 0.18, seed: 33 }), ...bolts()],
    scene: { fog: { color: DARK, visibility: 120 }, sun: 0.04, wind: 6 }, sounds: ["ambience.rain.heavy", "ambience.wind.storm"], strikes: STRIKES,
  },
  {
    key: "snow.light", description: "large flakes that sink slowly",
    layers: [flakes(7_000, 0.2, 0.05, 41)],
    scene: { fog: { color: WHITE, visibility: 200 }, sun: 0.35, wind: 0.2 }, sounds: ["ambience.wind.winter"],
  },
  {
    key: "snow.heavy", description: "a snowstorm: thick flakes in the wind, and snow that blows over the ground",
    layers: [flakes(26_000, 4, 0.045, 51), drift({ name: "snowdrift", count: 130, size: 6, high: 1.4, wind: 4, color: [0.86, 0.9, 0.96], alpha: 0.24, seed: 52 })],
    scene: { fog: { color: WHITE, visibility: 45 }, sun: 0.15, wind: 6 }, sounds: ["ambience.wind.storm", "ambience.wind.winter"],
  },
  {
    key: "hail", description: "hailstones that bounce off the ground",
    layers: [
      view("stones", {
        count: 2_600, life: [0.5, 0.5], sprite: "drop", size: [[0, [0.13, 0.022]]], color: [0.88, 0.92, 0.96], alpha: inAndOut(0.95), orient: "alongVelocity", seed: 61,
        velocity: around([0.8, -13, 0], [0.4, 1.5, 0.4]),
      }),
      { name: "bounces", anchor: "ground", emitter: emitter({
        count: 420, life: [0.26, 0.44], sprite: "flake", size: [[0, [0.034, 0.034]]], color: [0.92, 0.95, 0.98], alpha: [[0, 1], [0.8, 1], [1, 0]], accel: [0, -9.81, 0], seed: 62,
        position: { min: [-HALF * 0.8, 0.02, -HALF * 0.8], max: [HALF * 0.8, 0.02, HALF * 0.8] }, velocity: { min: [-0.7, 1.3, -0.7], max: [0.9, 2.2, 0.7] },
      }) },
      rain(5_000, 8, 0.8, [0.35, 0.009], 0.35, 63),
    ],
    scene: { fog: { color: GREY, visibility: 140 }, sun: 0.15, wind: 1 }, sounds: ["ambience.rain.roof"],
  },
  {
    key: "fog", description: "banks of fog that drift between the trees",
    layers: [drift({ name: "banks", count: 170, size: 7, high: 1.6, wind: 0.25, color: [0.74, 0.78, 0.82], alpha: 0.24, seed: 71 })],
    scene: { fog: { color: [0.5, 0.54, 0.58], visibility: 40 }, sun: 0.25, wind: 0.2 }, sounds: [],
  },
  {
    key: "dust", description: "a dust storm: grains that shoot past, and clouds of dust",
    layers: [
      view("grains", {
        count: 9_000, life: [0.8, 1.4], sprite: "drop", size: [[0, [0.16, 0.007]]], color: { min: [0.5, 0.35, 0.18], max: [0.8, 0.62, 0.4] }, alpha: inAndOut(0.6), orient: "alongVelocity", seed: 81,
        position: { min: [-HALF * 1.6, 0, -HALF], max: [HALF * 0.7, 5, HALF] }, velocity: around([10, -0.1, 0], [3, 0.7, 1.4]),
      }),
      drift({ name: "clouds", count: 150, size: 7, high: 3.2, wind: 5, color: [0.72, 0.53, 0.32], alpha: 0.3, seed: 82 }),
    ],
    scene: { fog: { color: SAND, visibility: 45 }, sun: 0.3, wind: 10 }, sounds: ["ambience.wind.storm"],
  },
  {
    key: "leaves", description: "a gust that carries leaves along",
    layers: [view("leaves", {
      count: 130, life: [3.5, 5.5], sprite: "leaf", size: [[0, [0.13, 0.13]]], color: LEAVES, alpha: inAndOut(1), seed: 91, accel: [0, -0.12, 0],
      position: { min: [-HALF * 1.4, 0.4, -HALF], max: [HALF * 0.6, 7, HALF] }, velocity: around([2.6, -0.55, 0], [1.2, 0.5, 0.9]),
    })],
    scene: { fog: { color: [0.5, 0.55, 0.6], visibility: 600 }, sun: 0.8, wind: 4 }, sounds: ["ambience.wind.trees"],
  },
];

/** render-engine's limits, and what an emitter must not do: ask for more particles than it has room for. */
export function emitterErrors({ capacity, spawner, init, sizeOverLife, colorOverLife, texture }: WeatherEmitter, sprites: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  const life = init.find((modifier) => modifier.kind === "lifetime")?.value as Range<number>;
  if (!Number.isInteger(capacity) || capacity < 1) errors.push("capacity must be a positive whole number");
  if (spawner.count * ((life.min + life.max) / 2) > capacity) errors.push("more particles than its capacity");
  if (init.length > 8) errors.push("more than 8 init modifiers");
  for (const { kind, value: { min, max } } of init) if ([min].flat().some((low, k) => !(low <= [max].flat()[k]!))) errors.push(`${kind}: min above max`);
  for (const keys of [sizeOverLife, colorOverLife.gradient]) {
    if (keys.length < 1 || keys.length > 8) errors.push("a gradient takes 1 to 8 keys");
    if (keys.some(([t], k) => t < 0 || t > 1 || (k > 0 && t <= keys[k - 1]![0]))) errors.push("a gradient's keys must rise from 0 to 1");
  }
  if (!sprites.has(texture.sprite)) errors.push(`no sprite ${texture.sprite}`);
  return errors;
}
