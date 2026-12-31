// The sprites of the fire effects (kits/fire-effects.md). Blender's fluid solver simulates the fire, the smoke and the dust
// (recipes/fire_sim.py, with the jobs of recipes/fire_jobs.json), recipes/fire_sheet.py turns them into flipbooks, and
// recipes/drops_sheet.py draws what flies. A simulation takes minutes, so what has not changed comes from target/fire.
import path from "node:path";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import type { EffectFlipbookLayout } from "asset-tooling/effect-flipbook-raster.ts";
import { decodePng } from "asset-tooling/lod-bake.ts";

const RECIPES = path.join(import.meta.dirname, "recipes"), STORE = path.join(import.meta.dirname, "../target/fire");
type Sheet = { columns: number; rows: number; cell: number; from?: number; to?: number };
type Job = { frames: number; sheets: Record<string, Sheet> };

export type FireSprite = {
  name: string; description: string; layout: EffectFlipbookLayout; pixels: Uint8Array;
  /** Simulated ones: how many seconds the flipbook lasts, and per frame how wide the cell is and how high its middle stands, in metres. */
  seconds?: number; size?: number[]; middle?: number[];
};

const DESCRIPTIONS: Record<string, string> = {
  "puff-1": "a puff of smoke that rolls up and dissolves", "puff-2": "another puff, from two sides", fire: "a fire that burns steadily, from its foot up",
  blast: "the fireball of an explosion", "blast-smoke": "the smoke of the same explosion", dust: "dust that is thrown out over the ground and settles",
  splash: "a crown of drops and the column in its middle", spark: "a glowing streak", ember: "a glowing dot", lump: "a lump of stone or earth that turns over",
};
const DRAWN: Record<string, readonly [columns: number, rows: number]> = { splash: [8, 4], spark: [1, 1], ember: [1, 1], lump: [4, 4] };

function run(command: string[], what: string) {
  const { exitCode, stdout, stderr } = Bun.spawnSync(command);
  if (exitCode !== 0) throw new Error(`${what}: ${stderr.toString().slice(-600)}${stdout.toString().slice(-600)}`);
}
/** The folder of what `make` writes, made once for each `key`. */
async function kept(name: string, key: string, make: (folder: string) => Promise<void>): Promise<string> {
  const folder = path.join(STORE, `${name}-${createHash("sha256").update(key).digest("hex").slice(0, 16)}`);
  if (!existsSync(folder)) {
    const part = `${folder}.part`;
    await rm(part, { recursive: true, force: true });
    await mkdir(part, { recursive: true });
    await make(part);
    await rename(part, folder);
  }
  return folder;
}
async function sprite(folder: string, name: string, columns: number, rows: number, seconds?: number): Promise<FireSprite> {
  const { width, height, pixels } = decodePng(await readFile(path.join(folder, `${name}.png`))), { size, middle } = JSON.parse(await readFile(path.join(folder, `${name}.json`), "utf8"));
  return {
    name, description: DESCRIPTIONS[name]!, pixels: new Uint8Array(pixels), ...(seconds ? { seconds } : {}), ...(size ? { size, middle } : {}),
    layout: { width, height, columns, rows, frameCount: columns * rows, cell: width / columns, filter: "linear" },
  };
}

/** Every sprite, simulated or drawn. Needs Blender for what is not in the store, and Python with NumPy, SciPy and Pillow. */
export async function fireSprites(log: (line: string) => void = () => {}): Promise<FireSprite[]> {
  const read = (file: string) => readFile(path.join(RECIPES, file), "utf8");
  const [jobs, simulate, look, draw] = await Promise.all([read("fire_jobs.json"), read("fire_sim.py"), read("fire_sheet.py"), read("drops_sheet.py")]);
  const sprites: FireSprite[] = [];
  for (const [name, job] of Object.entries(JSON.parse(jobs) as Record<string, Job>)) {
    const { sheets, ...physics } = job;
    const simulated = await kept(name, JSON.stringify(physics) + simulate, async (folder) => {
      const blender = process.env.ASSET_TOOLING_BLENDER;
      if (!blender) throw new Error("set ASSET_TOOLING_BLENDER to a Blender");
      log(`simulate ${name}, which takes some minutes`);
      const cache = path.join(folder, "cache");
      await writeFile(path.join(folder, "job.json"), JSON.stringify({ ...physics, cache }));
      run([blender, "-b", "--factory-startup", "--python-exit-code", "1", "--python", path.join(RECIPES, "fire_sim.py"), "--", path.join(folder, "job.json"), path.join(folder, "gas.npz")], name);
      await rm(cache, { recursive: true, force: true });
    });
    for (const [key, sheet] of Object.entries(sheets)) {
      const folder = await kept(key, JSON.stringify([physics, sheet]) + simulate + look, async (into) => {
        log(`look through ${key}`);
        await writeFile(path.join(into, "job.json"), JSON.stringify(job));
        run(["python3", path.join(RECIPES, "fire_sheet.py"), path.join(into, "job.json"), key, path.join(simulated, "gas.npz"), path.join(into, `${key}.png`)], key);
      });
      sprites.push(await sprite(folder, key, sheet.columns, sheet.rows, ((sheet.to ?? job.frames) - (sheet.from ?? 1) + 1) / 24));
    }
  }
  const drawn = await kept("drawn", draw, async (folder) => run(["python3", path.join(RECIPES, "drops_sheet.py"), folder], "drops"));
  for (const [name, [columns, rows]] of Object.entries(DRAWN)) sprites.push(await sprite(drawn, name, columns, rows));
  return sprites;
}
