// The weather effects (kits/weather-effects.md): the emitters a renderer can run, the sounds they name, and a real build.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NATURE_SOUNDS } from "../nature-sounds.ts";
import { WEATHER_EFFECTS_DESCRIPTOR, buildWeatherEffects, releaseFiles } from "../weather-effects.ts";
import { WEATHERS, emitterErrors } from "../weather-emitters.ts";
import { SPRITE_NAMES, weatherSprites } from "../weather-sprites.ts";

test("every emitter is one that render-engine runs, and every sprite is drawn by one", () => {
  const drawn = new Set<string>();
  for (const { key, layers } of WEATHERS) for (const { name, emitter } of layers) {
    assert.deepEqual(emitterErrors(emitter, new Set(SPRITE_NAMES)), [], `${key}/${name}`);
    drawn.add(emitter.texture.sprite);
  }
  assert.deepEqual([...drawn].sort(), [...SPRITE_NAMES].sort());
});

test("an emitter that asks for more than it has room for is refused", () => {
  const { emitter } = WEATHERS[0]!.layers[0]!;
  assert.deepEqual(emitterErrors({ ...emitter, capacity: 10 }, new Set(SPRITE_NAMES)), ["more particles than its capacity"]);
});

test("the sounds are cues of nature-sounds", () => {
  const cues = new Set(NATURE_SOUNDS.cues.map(({ kind }) => kind));
  for (const { key, sounds, strikes } of WEATHERS) for (const sound of [...sounds, ...(strikes ? [strikes.thunder.near, strikes.thunder.far] : [])]) assert.ok(cues.has(sound), `${key}: ${sound}`);
});

test("lightning flares up at most twice in a second", () => {
  for (const { strikes } of WEATHERS) {
    if (!strikes) continue;
    const { light, everySeconds } = strikes, peaks = light.filter(([, now], k) => now > (light[k - 1]?.[1] ?? 0) && now > (light[k + 1]?.[1] ?? 0));
    assert.ok(peaks.length <= 2 && everySeconds[0] > 1);
  }
});

test("the cells of a sprite are clear at their edge, and every frame that shows something shows enough", () => {
  for (const { name, layout, pixels } of weatherSprites()) {
    const { width, height, columns, rows } = layout, cell = [width / columns, height / rows] as const;
    const most = new Array<number>(columns * rows).fill(0);
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const alpha = pixels[(y * width + x) * 4 + 3]!, inX = x % cell[0], inY = y % cell[1], frame = Math.floor(y / cell[1]) * columns + Math.floor(x / cell[0]);
      if (inX === 0 || inY === 0 || inX === cell[0] - 1 || inY === cell[1] - 1) assert.equal(alpha, 0, `${name}: pixel ${x}, ${y}`);
      most[frame] = Math.max(most[frame]!, alpha);
    }
    for (const [frame, alpha] of most.entries()) assert.ok(alpha > (name === "splash" ? 10 : 60), `${name}: frame ${frame} is empty`);
  }
});

test("a second build gives the same archive, with every file of the release", { timeout: 120_000 }, async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "weather-effects-"));
  try {
    const [first, second] = [await buildWeatherEffects({ outDir: path.join(folder, "a") }), await buildWeatherEffects({ outDir: path.join(folder, "b") })];
    assert.equal(first.tarSha256, second.tarSha256);
    for (const file of releaseFiles()) await readFile(path.join(folder, "a", file));
    const { sprites, weathers } = JSON.parse(await readFile(path.join(folder, "a", WEATHER_EFFECTS_DESCRIPTOR), "utf8"));
    assert.deepEqual([sprites.length, weathers.length], [SPRITE_NAMES.length, WEATHERS.length]);
  } finally {
    await rm(folder, { recursive: true });
  }
});
