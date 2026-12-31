// Recordings that the sound kits here take from the USC sound effects library: the film sound effects of Sunset Editorial
// and others, kept by the USC School of Cinematic Arts and given away under CC0 at https://archive.org/details/usc-sound-effect-archive.
// Most takes start with a voice that names them, so a kit always cuts its span out of one.
import type { SoundRecording, SoundSource } from "asset-tooling/sound-bundle.ts";

export type Tape = { source: SoundSource; recording: SoundRecording };

/** One file of the library: the item of archive.org that holds it, its path there and its checksum. */
export function tape(item: string, file: string, sha256: string): Tape {
  const title = file.split("/").pop()!.replace(/\.flac$/, ""), id = `usc.${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
  return {
    source: { id, path: file },
    recording: {
      title, author: "USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith", page: `https://archive.org/details/${item}`,
      url: `https://archive.org/download/${item}/${file.split("/").map(encodeURIComponent).join("/")}`, sha256,
    },
  };
}

/** The recipe's `recordings` for the tapes its clips use. */
export const tapeRecordings = (tapes: Readonly<Record<string, Tape>>): Record<string, SoundRecording> =>
  Object.fromEntries(Object.values(tapes).map(({ source, recording }) => [source.id, recording]));
