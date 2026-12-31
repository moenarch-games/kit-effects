// Shows the built fire effects in render-engine's web renderer: each effect at five moments, by day and at night.
//   ASSET_TOOLING_BLENDER=<blender> bun kits/fire-effects.ts && heavy --gpu node kits/review/fire.mjs [--clip] [--night] [effect...]
// `--software` draws on the CPU, slowly, for a machine whose GPU is busy or missing.
// It needs what viewer.mjs says, and FFmpeg. It writes to target/review/fire.
import { spawnSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { save, view } from "./viewer.mjs";

const args = process.argv.slice(2), clip = args.includes("--clip"), night = args.includes("--night"), wanted = args.filter((arg) => !arg.startsWith("--"));
const ffmpeg = (...rest) => spawnSync("ffmpeg", ["-v", "error", "-y", ...rest], { stdio: "inherit" });

await view({ kit: "fire-effects", page: "fire", software: args.includes("--software") }, async (page, out) => {
  for (const key of await page.evaluate(() => window.review.keys)) {
    if (wanted.length && !wanted.includes(key)) continue;
    const name = `${key}.${night ? "night" : "day"}`, frames = path.join(out, `${name}.frames`);
    await rm(frames, { recursive: true, force: true });
    await mkdir(frames);
    await page.evaluate(([effect, dark]) => window.review.start(effect, dark), [key, night]);
    const times = clip ? Array.from({ length: 90 }, (_, k) => k / 30) : await page.evaluate(() => window.review.moments());
    for (const [k, time] of times.entries()) await save(path.join(frames, `${String(k).padStart(3, "0")}.png`), await page.evaluate((at) => window.review.at(at), time));
    if (clip) ffmpeg("-framerate", "30", "-i", path.join(frames, "%03d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", path.join(out, `${name}.mp4`));
    else ffmpeg("-i", path.join(frames, "%03d.png"), "-vf", `tile=${times.length}x1`, "-frames:v", "1", path.join(out, `${name}.png`));
    await rm(frames, { recursive: true });
    console.log(name);
  }
});
