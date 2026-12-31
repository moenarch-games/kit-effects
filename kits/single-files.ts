// The clips of a sound kit one by one, beside the archive: Ogg Vorbis, a tenth of the size, for a page that loads only what
// it plays. `<kit>.ogg.json` is the archive's sound manifest with the addresses of these files.
import path from "node:path";
import { writeFile } from "node:fs/promises";
import type { buildSoundBundle } from "asset-tooling/sound-bundle-build.ts";

type Built = Awaited<ReturnType<typeof buildSoundBundle>>;

/** Writes them into the build's folder and returns their names. */
export async function writeSingleFiles(built: Built, outDir: string): Promise<string[]> {
  const root = path.resolve(outDir), release = built.descriptor.release;
  const files: string[] = [], clips: { id: string; source: { url: string } }[] = [];
  for (const { id } of built.soundManifest.clips) {
    const file = `${release}.${id}.ogg`;
    const run = Bun.spawnSync(["ffmpeg", "-v", "error", "-y", "-i", path.join(root, "review", `${id}.wav`), "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "4", path.join(root, file)]);
    if (run.exitCode !== 0) throw new Error(`${file}: ${run.stderr.toString()}`);
    files.push(file);
    clips.push({ id, source: { url: file } });
  }
  const manifest = `${release}.ogg.json`;
  await writeFile(path.join(root, manifest), `${JSON.stringify({ ...built.soundManifest, clips }, null, 1)}\n`);
  return [manifest, ...files];
}

/** The files of a sound kit's release. */
export const releaseFiles = (release: string, singles: readonly string[]) =>
  [`${release}.tar`, `${release}.tar.sha256`, "export.ref.json", `${release}.descriptor.json`, "sound-manifest.json", ...singles];
