// The sprites of the weather effects (kits/weather-effects.md): white, so that an emitter's colour tints them. Each is a
// formula over its cell, without a source picture, so the same recipe always gives the same bytes.
import { clamp01, smoothstep, type EffectFlipbookLayout } from "asset-tooling/effect-flipbook-raster.ts";
import { fbm } from "asset-tooling/procedural-materials.ts";

/** Brightness and coverage at a point of a cell: x to the right and y up, both -1..1, at the time t of the flipbook, 0..1. */
type Paint = (x: number, y: number, t: number) => readonly [light: number, alpha: number];
type Rgba = readonly [number, number, number, number];

export type WeatherSprite = {
  name: string;
  description: string;
  layout: EffectFlipbookLayout;
  pixels: Uint8Array;
};

const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The same numbers for the same seed (mulberry32). */
function numbers(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let z = Math.imul(state ^ (state >>> 15), state | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** `columns` × `rows` cells of `width` × `height` px, read row by row from the top left. */
const grid = (width: number, height: number, columns = 1, rows = 1): EffectFlipbookLayout & { cellHeight: number } =>
  ({ cell: width, cellHeight: height, columns, rows, frameCount: columns * rows, width: width * columns, height: height * rows, filter: "linear" });

/** Fills an atlas from `at(frame, column, row)`, a pixel of a cell. The outermost pixels of a cell stay clear, so that linear filtering never reads the next frame. */
function atlas(layout: ReturnType<typeof grid>, at: (frame: number, px: number, py: number) => Rgba): Uint8Array {
  const { cell, cellHeight, columns, width, height, frameCount } = layout;
  const pixels = new Uint8Array(width * height * 4);
  for (let frame = 0; frame < frameCount; frame += 1) for (let py = 0; py < cellHeight; py += 1) for (let px = 0; px < cell; px += 1) {
    const clear = px === 0 || py === 0 || px === cell - 1 || py === cellHeight - 1;
    const [r, g, b, a] = clear ? [1, 1, 1, 0] : at(frame, px, py);
    const alpha = Math.round(clamp01(a) * 255), to = ((Math.floor(frame / columns) * cellHeight + py) * width + (frame % columns) * cell + px) * 4;
    // What cannot be seen is white: filtering brings in no dark fringe.
    pixels.set(alpha ? [r, g, b, 1].map((c) => Math.round(clamp01(c) * 255)) : [255, 255, 255, 0], to);
    pixels[to + 3] = alpha;
  }
  return pixels;
}

/** Paints every cell, `samples` × `samples` points a pixel. */
function painted(name: string, description: string, layout: ReturnType<typeof grid>, paint: Paint, samples = 3): WeatherSprite {
  const { cell, cellHeight, frameCount } = layout;
  const pixels = atlas(layout, (frame, px, py) => {
    let light = 0, alpha = 0;
    for (let sy = 0; sy < samples; sy += 1) for (let sx = 0; sx < samples; sx += 1) {
      const [l, a] = paint(((px + (sx + 0.5) / samples) / cell) * 2 - 1, 1 - ((py + (sy + 0.5) / samples) / cellHeight) * 2, (frame + 0.5) / frameCount);
      light += l * a; alpha += a;
    }
    const l = alpha > 0 ? light / alpha : 1;
    return [l, l, l, alpha / samples ** 2];
  });
  return { name, description, layout, pixels };
}

// --- the sprites ----------------------------------------------------------------------------------------------------

/** A falling drop, smeared along u, the way it flies. */
const drop = () => painted("drop", "a falling drop, smeared along the way it flies", grid(128, 16), (x, y) =>
  [1, smoothstep(-1, 0.5, x) * (1 - smoothstep(0.8, 1, x)) * Math.exp(-((y / 0.6) ** 2))]);

/** Where the ground lies in the cell of a splash. */
const SPLASH_GROUND = -0.6;
function splash(): WeatherSprite {
  const next = numbers(7);
  // Evenly round the ring, in an order that gives neighbours different heights.
  const drops = Array.from({ length: 12 }, (_, k) => ({ angle: ((k * 5) % 12 + next() * 0.6) / 12 * TAU, out: mix(0.5, 0.9, next()), up: mix(0.35, 1.2, next()), size: mix(0.035, 0.07, next()) }));
  return painted("splash", "a drop that hits the ground: a ring that widens, and droplets that jump", grid(64, 64, 4, 4), (x, y, t) => {
    const radius = 0.1 + 0.62 * Math.sqrt(t), ring = Math.abs(Math.hypot(x, (y - SPLASH_GROUND) / 0.34) - radius);
    let alpha = 0.55 * (1 - smoothstep(0.02, 0.14, ring)) * (1 - t) ** 1.2;
    for (const { angle, out, up, size } of drops) {
      const dx = x - Math.cos(angle) * out * t, dy = y - (SPLASH_GROUND + up * 4 * t * (1 - t) * 0.9 + Math.sin(angle) * out * t * 0.34);
      alpha = Math.max(alpha, (1 - smoothstep(0.55, 1, Math.hypot(dx, dy) / (size * (1.25 - 0.5 * t)))) * (1 - smoothstep(0.75, 1, t)));
    }
    return [1, alpha];
  });
}

/** Snow falls as clumps of crystals: soft balls in space, seen as they turn. */
function flake(): WeatherSprite {
  const next = numbers(19);
  // One large ball holds it together; the small ones make its outline ragged.
  const balls = [{ x: 0, y: 0, z: 0, size: 0.42 }, ...Array.from({ length: 14 }, (_, k) => {
    const height = 1 - ((k + 0.5) / 14) * 2, angle = k * 2.4 + next(), far = mix(0.34, 0.66, next()), flat = Math.sqrt(1 - height ** 2);
    return { x: Math.cos(angle) * flat * far, y: height * far, z: Math.sin(angle) * flat * far, size: mix(0.12, 0.24, next()) };
  })];
  return painted("flake", "a clump of snow that turns once", grid(32, 32, 8, 8), (x, y, t) => {
    const s = Math.sin(t * TAU), c = Math.cos(t * TAU);
    let through = 1;
    for (const ball of balls) through *= 1 - 0.85 * Math.exp(-((Math.hypot(x - (ball.x * c + ball.z * s), y - ball.y) / ball.size) ** 2) * 1.6);
    const alpha = (1 - through) * (1 - smoothstep(0.78, 0.98, Math.hypot(x, y)));
    return [mix(0.86, 1, alpha), alpha];
  });
}

/** Mist, fog and dust: a ragged wisp whose folds move slowly. */
const wisp = () => painted("wisp", "a ragged wisp of mist, fog or dust that changes slowly", grid(64, 64, 8, 8), (x, y, t) => {
  // Two layers of noise that drift apart by a whole tile: what they make together never stands still.
  const u = x / 2 + 0.5, v = y / 2 + 0.5;
  const folds = 0.5 + 0.8 * (fbm(u + 0.13 + t, v + 0.37, 2, 2, 4, 11) + fbm(u + 0.71 - t, v + 0.21, 3, 3, 4, 29));
  // It reaches the edge of the cell and only the folds make holes: a round falloff alone would show as a ball.
  const body = 1 - smoothstep(0.35, 1, Math.hypot(x, y));
  return [mix(0.8, 1, clamp01(folds)), 0.95 * body * mix(0.3, 1, smoothstep(0.2, 0.85, folds + (body - 1) * 0.35))];
}, 2);

/** A leaf that tumbles twice while it turns once, flat, seen from straight ahead. */
const leaf = () => painted("leaf", "a leaf that tumbles", grid(64, 64, 8, 8), (x, y, t) => {
  const roll = t * TAU * 2, turn = t * TAU, tilt = 0.5 + 0.35 * Math.sin(t * TAU);
  // The leaf's own axes as they look on the screen: p along the midrib, q across it.
  const px = Math.cos(turn) * Math.cos(tilt), py = Math.sin(turn) * Math.cos(tilt);
  const qx = -Math.sin(turn) * Math.cos(roll) + Math.cos(turn) * Math.sin(tilt) * Math.sin(roll);
  const qy = Math.cos(turn) * Math.cos(roll) + Math.sin(turn) * Math.sin(tilt) * Math.sin(roll);
  const facing = px * qy - py * qx, area = Math.abs(facing) < 0.09 ? Math.sign(facing || 1) * 0.09 : facing;
  const p = (x * qy - y * qx) / area / 0.86, q = (y * px - x * py) / area / 0.86;
  if (Math.abs(p) >= 1) return [1, Math.abs(q) < 0.03 && p > -1.12 && p < 0 ? 0.9 : 0];
  const wide = 0.52 * Math.sqrt(1 - p * p) * (1 - 0.35 * p) * (1 + 0.025 * Math.sin(p * 41 + 2 * Math.sin(p * 7)));
  const vein = Math.min(Math.abs(q), Math.abs(Math.sin((p - Math.abs(q) * 0.9) * 13)) * 0.09 + 0.012);
  return [mix(0.62, 1, Math.abs(facing)) * (facing > 0 ? 1 : 0.84) * mix(0.72, 1, smoothstep(0, 0.045, vein)), Math.abs(q) < wide ? 1 : 0];
});

type Segment = { x0: number; y0: number; x1: number; y1: number; width: number; branch: number };
/** A jagged way from one point to another, in pixels: each half bends aside in turn. */
function jagged(next: () => number, from: readonly [number, number], to: readonly [number, number], bend: number): [number, number][] {
  let points: [number, number][] = [[...from], [...to]];
  for (let size = bend; size > 0.6; size *= 0.6) {
    points = points.flatMap((point, k): [number, number][] => {
      const after = points[k + 1];
      return after ? [point, [(point[0] + after[0]) / 2 + (next() * 2 - 1) * size, (point[1] + after[1]) / 2 + (next() * 2 - 1) * size * 0.35]] : [point];
    });
  }
  return points;
}

/** How bright the four frames of a stroke are, and how much of its branches is left. */
const STROKE = [{ main: 1, branches: 1 }, { main: 0.5, branches: 0.45 }, { main: 0.9, branches: 0.15 }, { main: 0.35, branches: 0 }] as const;
function bolt(name: string, seed: number): WeatherSprite {
  const next = numbers(seed), width = 128, height = 512;
  const main = jagged(next, [width * mix(0.4, 0.6, next()), 2], [width * mix(0.35, 0.65, next()), height - 4], 26);
  const lines: { points: [number, number][]; width: number; branch: number }[] = [{ points: main, width: 1.5, branch: 0 }];
  for (let k = 0; k < 7; k += 1) {
    const start = main[Math.floor(main.length * mix(0.12, 0.78, (k + next()) / 7))]!, side = next() < 0.5 ? -1 : 1, long = mix(40, 125, next());
    const end: [number, number] = [Math.min(width - 6, Math.max(6, start[0] + side * long * mix(0.3, 0.6, next()))), Math.min(height - 8, start[1] + long)];
    const points = jagged(next, start, end, long * 0.13);
    lines.push({ points, width: 0.8, branch: 1 });
    const fork = points[Math.floor(points.length / 2)]!;
    lines.push({ points: jagged(next, fork, [Math.min(width - 6, Math.max(6, fork[0] - side * long * 0.2)), Math.min(height - 8, fork[1] + long * 0.45)], long * 0.07), width: 0.5, branch: 1 });
  }
  const segments = lines.flatMap(({ points, width: wide, branch }) => points.slice(1).map(([x1, y1], k): Segment => ({ x0: points[k]![0], y0: points[k]![1], x1, y1, width: wide, branch })));
  // The core and the glow of the main channel and of the branches: the brightest segment near a pixel counts.
  const [core, glow] = [0, 1].map(() => [new Float32Array(width * height), new Float32Array(width * height)]) as [Float32Array[], Float32Array[]];
  for (const { x0, y0, x1, y1, width: wide, branch } of segments) {
    const reach = wide * 16, ex = x1 - x0, ey = y1 - y0, long = ex * ex + ey * ey || 1;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - reach)); y < Math.min(height, Math.max(y0, y1) + reach); y += 1) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - reach)); x < Math.min(width, Math.max(x0, x1) + reach); x += 1) {
      const along = clamp01(((x + 0.5 - x0) * ex + (y + 0.5 - y0) * ey) / long), far = Math.hypot(x + 0.5 - x0 - along * ex, y + 0.5 - y0 - along * ey), at = y * width + x;
      core[branch]![at] = Math.max(core[branch]![at]!, Math.exp(-((far / wide) ** 2)) * (branch ? 0.75 : 1));
      glow[branch]![at] = Math.max(glow[branch]![at]!, 0.3 * Math.exp(-far / (wide * 3.6)));
    }
  }
  const layout = grid(width, height, 4, 1);
  const pixels = atlas(layout, (frame, px, py) => {
    const at = py * width + px, { main: whole, branches } = STROKE[frame]!;
    const hot = Math.max(core[0]![at]! * whole, core[1]![at]! * branches), halo = Math.max(glow[0]![at]! * whole, glow[1]![at]! * branches);
    // It comes out of the cloud, and its glow ends before the edge of the cell and at the ground.
    const edge = smoothstep(0, 0.1, py / height) * smoothstep(0, 22, height - 1 - py) * smoothstep(0, 14, Math.min(px, width - 1 - px));
    const white = clamp01(hot * 1.4);
    return [mix(0.6, 1, white), mix(0.68, 1, white), 1, Math.max(hot, halo) * edge];
  });
  return { name, description: "a stroke of lightning that flares up twice and loses its branches", layout, pixels };
}

const SPRITES = { drop, splash, flake, wisp, leaf, "bolt-1": () => bolt("bolt-1", 3), "bolt-2": () => bolt("bolt-2", 41), "bolt-3": () => bolt("bolt-3", 58) };
export const SPRITE_NAMES = Object.keys(SPRITES);
/** Every sprite, painted: takes a few seconds. */
export const weatherSprites = (): WeatherSprite[] => Object.values(SPRITES).map((paint) => paint());
