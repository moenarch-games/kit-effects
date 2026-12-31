// Shows the built weather effects in render-engine's web renderer, among trees: a picture of each weather, or a clip.
//   bun kits/weather-effects.ts && heavy --gpu node kits/review/weather.mjs [--clip] [--view game|eye] [weather...]
// `--software` draws on the CPU, slowly, for a machine whose GPU is busy or missing.
// It needs a checkout of render-engine beside this repository with `bun install` done, and `gh` and FFmpeg. It writes to
// target/review/weather.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const repository = path.resolve(import.meta.dirname, "../.."), engine = path.resolve(repository, "../render-engine");
const { chromium } = createRequire(path.join(engine, "package.json"))("playwright");
const args = process.argv.slice(2), clip = args.includes("--clip"), software = args.includes("--software");
const view = args.includes("--view") ? args[args.indexOf("--view") + 1] : "game";
const wanted = args.filter((arg, k) => !arg.startsWith("--") && args[k - 1] !== "--view");
const out = path.join(repository, "target/review/weather"), scenery = path.join(repository, "target/review/scenery");

execFileSync("node", [path.join(engine, "packages/three-lighting/build.mjs")]);
for (const kit of ["greyhaven-trees", "greyhaven-terrain"]) {
  const folder = path.join(scenery, kit);
  if (existsSync(path.join(folder, "manifest.json"))) continue;
  await mkdir(folder, { recursive: true });
  execFileSync("gh", ["release", "download", kit, "--repo", "moenarch-games/kit-nature", "--pattern", "*.tar", "--dir", folder, "--clobber"]);
  execFileSync("tar", ["xf", `${kit === "greyhaven-terrain" ? "greyhaven.terrain" : `${kit}.kit`}.tar`], { cwd: folder });
}

const roots = { "/engine/": engine, "/scenery/": scenery, "/kit/": path.join(repository, "target/kits/weather-effects"), "/review/": import.meta.dirname };
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm" };
const server = createServer(async (request, response) => {
  const address = decodeURIComponent(new URL(request.url, "http://x").pathname);
  const prefix = Object.keys(roots).find((start) => address.startsWith(start));
  const file = prefix && path.join(roots[prefix], address.slice(prefix.length));
  if (!file?.startsWith(roots[prefix])) return response.writeHead(404).end();
  try {
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const browser = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=vulkan", "--enable-features=Vulkan", "--use-vulkan=native"], env: { ...process.env, ...(software ? { VK_ICD_FILENAMES: "/usr/share/vulkan/icd.d/lvp_icd.json" } : {}) } });
try {
  const page = await browser.newPage();
  page.on("console", (message) => { if (message.type() === "error") console.error(message.text()); });
  page.on("pageerror", (error) => console.error(error));
  await page.goto(`http://127.0.0.1:${server.address().port}/review/weather.html`);
  await page.waitForFunction(() => window.review, null, { timeout: 60_000 });
  await mkdir(out, { recursive: true });
  const save = async (file, url) => writeFile(file, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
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
} finally {
  await browser.close();
  server.close();
}
