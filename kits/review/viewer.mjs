// Opens a review page of this folder in render-engine's web renderer: what weather.mjs and fire.mjs share. It needs a checkout
// of render-engine beside this repository with `bun install` done, and `gh`.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const repository = path.resolve(import.meta.dirname, "../.."), engine = path.resolve(repository, "../render-engine");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm" };

/** `use(page, out)` gets the page with its `window.review`, and the folder for pictures. `software` draws on the CPU. */
export async function view({ kit, page: name, software }, use) {
  const { chromium } = createRequire(path.join(engine, "package.json"))("playwright");
  const out = path.join(repository, "target/review", name), scenery = path.join(repository, "target/review/scenery");
  execFileSync("node", [path.join(engine, "packages/three-lighting/build.mjs")]);
  for (const nature of ["greyhaven-trees", "greyhaven-terrain"]) {
    const folder = path.join(scenery, nature);
    if (existsSync(path.join(folder, "manifest.json"))) continue;
    await mkdir(folder, { recursive: true });
    execFileSync("gh", ["release", "download", nature, "--repo", "moenarch-games/kit-nature", "--pattern", "*.tar", "--dir", folder, "--clobber"]);
    execFileSync("tar", ["xf", `${nature === "greyhaven-terrain" ? "greyhaven.terrain" : `${nature}.kit`}.tar`], { cwd: folder });
  }
  const roots = { "/engine/": engine, "/scenery/": scenery, "/kit/": path.join(repository, "target/kits", kit), "/review/": import.meta.dirname };
  const server = createServer(async (request, response) => {
    const address = decodeURIComponent(new URL(request.url, "http://x").pathname);
    const prefix = Object.keys(roots).find((start) => address.startsWith(start));
    const file = prefix && path.join(roots[prefix], address.slice(prefix.length));
    if (!file?.startsWith(roots[prefix])) return response.writeHead(404).end();
    try {
      const body = await readFile(file);
      response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  const browser = await chromium.launch({
    args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=vulkan", "--enable-features=Vulkan", "--use-vulkan=native"],
    env: { ...process.env, ...(software ? { VK_ICD_FILENAMES: "/usr/share/vulkan/icd.d/lvp_icd.json" } : {}) },
  });
  try {
    const page = await browser.newPage();
    page.on("console", (message) => { if (message.type() === "error") console.error(message.text()); });
    page.on("pageerror", (error) => console.error(error));
    await page.goto(`http://127.0.0.1:${server.address().port}/review/${name}.html`);
    await page.waitForFunction(() => window.review, null, { timeout: 180_000 });
    await mkdir(out, { recursive: true });
    await use(page, out);
  } finally {
    await browser.close();
    server.close();
  }
}

/** Writes a picture that the page gave as a data address. */
export const save = (file, url) => writeFile(file, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
