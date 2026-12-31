// The work sounds (kits/work-sounds.md): what every recipe must name, and a real build with FFmpeg.
import test from "node:test";
import assert from "node:assert/strict";
import { WORK_SOUNDS } from "../work-sounds.ts";
import { assertBundleBuild, assertRecipeCatalog, buildSkipReason } from "../../../asset-tooling/test/sound-bundle-checks.ts";

test("nobody's steps repeat one sound, and each recording is pinned", () => {
  for (const { kind, clips } of WORK_SOUNDS.cues.filter(({ kind }) => kind.startsWith("step."))) assert.ok(clips.length >= 2, kind);
  assertRecipeCatalog(WORK_SOUNDS);
});

test("the build packs a verified, repeatable bundle", { skip: await buildSkipReason(WORK_SOUNDS), timeout: 300_000 }, async () => {
  await assertBundleBuild(WORK_SOUNDS);
});
