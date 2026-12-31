// Shows the built weather effects in render-engine's web renderer, among trees: a picture of each weather, or a clip.
//   bun kits/weather-effects.ts && heavy --gpu node kits/review/weather.mjs [--clip] [--view game|eye] [weather...]
// `--software` draws on the CPU, slowly, for a machine whose GPU is busy or missing.
// It needs what viewer.mjs says, and FFmpeg for clips. It writes to target/review/weather.
import { spawnSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { save, view as open } from "./viewer.mjs";

const args = process.argv.slice(2), clip = args.includes("--clip"), software = args.includes("--software");
const view = args.includes("--view") ? args[args.indexOf("--view") + 1] : "game";
const wanted = args.filter((arg, k) => !arg.startsWith("--") && args[k - 1] !== "--view");

await open({ kit: "weather-effects", page: "weather", software }, async (page, out) => {
  for (const key of await page.evaluate(() => window.review.keys)) {
    if (wanted.length && !wanted.includes(key)) continue;
    const { alive, url } = await page.evaluate(([name, from]) => window.review.start(name, from), [key, view]);
    console.log(`${key}: ${Object.entries(alive).map(([layer, count]) => `${layer} ${count}`).join(", ")}`);
    await save(path.join(out, `${key}.${view}.png`), url);
    if (!clip) continue;
    const frames = path.join(out, `${key}.frames`);
    await rm(frames, { recursive: true, force: true });
    await mkdir(frames);
    for (let k = 0; k < 90; k += 1) await save(path.join(frames, `${String(k).padStart(3, "0")}.png`), await page.evaluate(() => window.review.next()));
    spawnSync("ffmpeg", ["-v", "error", "-y", "-framerate", "30", "-i", path.join(frames, "%03d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", path.join(out, `${key}.${view}.mp4`)], { stdio: "inherit" });
    await rm(frames, { recursive: true });
  }
});
