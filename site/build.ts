// Builds the listening page (https://moenarch-games.github.io/kit-effects/) from the published sound kits:
//   bun site/build.ts           takes the newest release of each kit
//   bun site/build.ts --local   takes a kit that is built in assets/kits from there, to hear it before it is published
// It writes dist/: the page, sounds.json and the clips. .github/workflows/pages.yml publishes it.
import path from "node:path";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";

/** The sound kits, in the order of the page. */
const KITS = ["nature-sounds", "work-sounds", "combat-sounds"];
const RELEASES = "https://github.com/moenarch-games/kit-effects/releases/download";
/** How many bars draw a clip. */
const BARS = 56;

const ROOT = path.resolve(import.meta.dirname, ".."), OUT = path.join(ROOT, "dist"), local = process.argv.includes("--local");

type Clip = { id: string; path: string; durationMs: number };
type Cue = { kind: string; event: string; sound: string; gainDb: number; loop?: unknown; clips: Clip[] };

/** A file of the kit, or undefined where the kit has none of that name. */
async function file(kit: string, name: string): Promise<Uint8Array | undefined> {
  const built = path.join(ROOT, "assets/kits", kit);
  if (local && existsSync(built)) return readFile(path.join(built, name)).catch(() => undefined);
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(`${RELEASES}/${kit}/${name}`).catch(() => undefined);
    if (response?.ok) return new Uint8Array(await response.arrayBuffer());
    if (response?.status === 404) return undefined;
    if (attempt === 4) throw new Error(`${kit}/${name}: ${response?.status ?? "no answer"}`);
    await Bun.sleep(1000 * 2 ** attempt);
  }
}
async function needed(kit: string, name: string): Promise<Uint8Array> {
  const bytes = await file(kit, name);
  if (!bytes) throw new Error(`${kit} has no ${name}`);
  return bytes;
}

/** How loud a WAV of the kits (mono, 16 bit, a header of 44 bytes) is along its length, 0 to 100. */
function shape(wav: Uint8Array): number[] {
  const samples = new Int16Array(new Uint8Array(wav).slice(44).buffer), step = samples.length / BARS;
  const loud = Array.from({ length: BARS }, (_, bar) => {
    let sum = 0;
    const from = Math.floor(bar * step), to = Math.max(from + 1, Math.floor((bar + 1) * step));
    for (let i = from; i < to; i += 1) sum += (samples[i] ?? 0) ** 2;
    return Math.sqrt(sum / (to - from));
  });
  const most = Math.max(...loud, 1);
  return loud.map((value) => Math.round((100 * value) / most));
}

await rm(OUT, { recursive: true, force: true });
await mkdir(path.join(OUT, "sounds"), { recursive: true });
const kits = [];
for (const kit of KITS) {
  const text = new TextDecoder(), unpacked = path.join(OUT, `.${kit}`);
  const descriptor = JSON.parse(text.decode(await needed(kit, `${kit}.descriptor.json`))) as { cues: Cue[] };
  await mkdir(unpacked);
  await writeFile(`${unpacked}.tar`, await needed(kit, `${kit}.tar`));
  if (Bun.spawnSync(["tar", "xf", `${unpacked}.tar`, "-C", unpacked]).exitCode !== 0) throw new Error(`${kit}.tar cannot be unpacked`);
  const singles = await file(kit, `${kit}.ogg.json`);
  const addresses = new Map<string, string>(singles ? JSON.parse(text.decode(singles)).clips.map((clip: { id: string; source: { url: string } }) => [clip.id, clip.source.url]) : []);
  const cues = [];
  for (const { kind, event, sound, gainDb, loop, clips } of descriptor.cues) {
    const shown = [];
    for (const clip of clips) {
      const wav = await readFile(path.join(unpacked, clip.path)), single = addresses.get(clip.id), name = single ?? `${kit}.${clip.id}.wav`;
      await writeFile(path.join(OUT, "sounds", name), single ? await needed(kit, single) : wav);
      shown.push({ id: clip.id, file: `sounds/${name}`, ms: Math.round(clip.durationMs), shape: shape(wav) });
    }
    cues.push({ kind, event, sound, gainDb, loop: Boolean(loop), clips: shown });
  }
  await rm(unpacked, { recursive: true });
  await rm(`${unpacked}.tar`);
  kits.push({ name: kit, cues });
  console.log(`${kit}: ${cues.length} cues, ${cues.reduce((sum, { clips }) => sum + clips.length, 0)} clips`);
}
await writeFile(path.join(OUT, "sounds.json"), JSON.stringify(kits));
for (const entry of await readdir(import.meta.dirname)) if (entry !== "build.ts") await cp(path.join(import.meta.dirname, entry), path.join(OUT, entry), { recursive: true });
