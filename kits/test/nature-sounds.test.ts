// The nature sounds (kits/nature-sounds.md): what every recipe must name, and a real build with FFmpeg.
import test from "node:test";
import assert from "node:assert/strict";
import { NATURE_SOUNDS } from "../nature-sounds.ts";
import { assertBundleBuild, assertRecipeCatalog, buildSkipReason } from "../../../asset-tooling/test/sound-bundle-checks.ts";

test("every bed repeats, everything else does not, and each recording is pinned", () => {
  for (const { kind, loop, bus } of NATURE_SOUNDS.cues) assert.equal(Boolean(loop), kind.startsWith("ambience."), `${kind} on ${bus}`);
  assertRecipeCatalog(NATURE_SOUNDS);
});

test("the build packs a verified, repeatable bundle whose beds have no seam", { skip: await buildSkipReason(NATURE_SOUNDS), timeout: 300_000 }, async () => {
  await assertBundleBuild(NATURE_SOUNDS);
});
