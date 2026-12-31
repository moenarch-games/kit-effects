// The fire effects (kits/fire-effects.md): the emitters a renderer can run, the sounds they name, lights that do not flash, and,
// with a Blender or a filled store, a real build.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { COMBAT_SOUNDS } from "../combat-sounds.ts";
import { FIRE_EFFECTS_DESCRIPTOR, SPRITE_NAMES, buildFireEffects, effectErrors, releaseFiles } from "../fire-effects.ts";
import { fireEffects } from "../fire-emitters.ts";
import type { FireSprite } from "../fire-sprites.ts";
import { NATURE_SOUNDS } from "../nature-sounds.ts";
import { WORK_SOUNDS } from "../work-sounds.ts";

/** Sprites without a simulation: enough to make the emitters. */
const frames = Array.from({ length: 64 }, (_, k) => k / 63);
const stand = SPRITE_NAMES.map((name): FireSprite => ({ name, description: name, pixels: new Uint8Array(), seconds: 2.7, size: frames.map((t) => 0.7 + 2 * t), middle: frames.map((t) => 0.4 + 1.5 * t - 0.4 * t * t), layout: { width: 1024, height: 1024, columns: 8, rows: 8, frameCount: 64, cell: 128, filter: "linear" } }));
const EFFECTS = fireEffects(stand);

test("every emitter is one that render-engine runs, and every sprite is drawn by one", () => {
  const drawn = new Set<string>();
  for (const effect of EFFECTS) {
    assert.deepEqual(effectErrors(effect, new Set(SPRITE_NAMES)), [], effect.key);
    for (const { emitter } of effect.layers) drawn.add(emitter.texture.sprite);
  }
  assert.deepEqual([...drawn].sort(), [...SPRITE_NAMES].sort());
  assert.equal(new Set(EFFECTS.map(({ key }) => key)).size, EFFECTS.length);
});

test("an effect that happens once and would run by itself is refused", () => {
  const { layers, ...hit } = EFFECTS.find(({ key }) => key === "hit.stone")!;
  assert.equal(effectErrors({ ...hit, layers: layers.map((layer) => ({ ...layer, emitter: { ...layer.emitter, active: true } })) }, new Set(SPRITE_NAMES)).length, layers.length);
});

test("a cloud follows its simulation: its middle goes where the gas went", () => {
  const { init, accel } = EFFECTS.find(({ key }) => key === "dust.fall")!.layers[0]!.emitter, value = (kind: string) => (init.find((modifier) => modifier.kind === kind) as { value: { min: number[] } }).value.min[1]!;
  const seconds = 2.7 * 0.75, scale = 0.95, at = (t: number) => value("position") + value("velocity") * t + (accel[1] * t * t) / 2;
  for (const share of [0, 0.5, 1]) assert.ok(Math.abs(at(share * seconds) - scale * (0.4 + 1.5 * share - 0.4 * share * share)) < 1e-6, `${share}`);
});

test("the sounds are cues of the sound kits", () => {
  const kits = Object.fromEntries([NATURE_SOUNDS, WORK_SOUNDS, COMBAT_SOUNDS].map(({ release, cues }) => [release, new Set(cues.map(({ kind }) => kind))]));
  for (const { key, sounds } of EFFECTS) for (const { kit, cue } of sounds) assert.ok(kits[kit]!.has(cue), `${key}: ${cue}`);
});

test("a light flares up once and goes out, or wavers softly", () => {
  for (const { key, light } of EFFECTS) {
    if (!light) continue;
    const { over, flicker = 0 } = light;
    if (over) assert.ok(over.at(-1)![1] === 0 && over.filter(([, now], k) => now > (over[k - 1]?.[1] ?? 0) && now > (over[k + 1]?.[1] ?? 0)).length === 1, key);
    assert.ok(flicker < 0.2, key);
  }
});

test("a second build gives the same archive, with clear edges and every file of the release", { skip: process.env.ASSET_TOOLING_BLENDER ? false : "set ASSET_TOOLING_BLENDER to a Blender", timeout: 3_600_000 }, async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "fire-effects-"));
  try {
    const [first, second] = [await buildFireEffects({ outDir: path.join(folder, "a") }), await buildFireEffects({ outDir: path.join(folder, "b") })];
    assert.equal(first.tarSha256, second.tarSha256);
    for (const file of releaseFiles()) await readFile(path.join(folder, "a", file));
    const { sprites, effects } = JSON.parse(await readFile(path.join(folder, "a", FIRE_EFFECTS_DESCRIPTOR), "utf8"));
    assert.deepEqual(sprites.map(({ name }: { name: string }) => name).sort(), [...SPRITE_NAMES].sort());
    assert.equal(effects.length, EFFECTS.length);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
