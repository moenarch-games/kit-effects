# Fire effects

Fire, smoke, blasts, dust, sparks and splashes for any game where something burns, breaks or falls into water: 17 effects, made of ten sprites and the emitters that draw them.

![Every effect at five moments](fire-effects.jpg)

The fire, the smoke, the blast and the dust are simulated: Blender's fluid solver lets go of some gas, and each sprite is what one sees of it from the side.

## Using it

The kit has the form of the [weather effects](weather-effects.md) and is made for [render-engine](https://github.com/moritzbrantner/render-engine)'s particles:

- **On a page:** `fire-effects.descriptor.json` with the PNG files that it names.
- **In a native game:** `fire-effects.tar`, an [asset bundle](https://github.com/moritzbrantner/asset-tooling/blob/main/docs/asset-bundles.md) of the same sprites, and the descriptor beside it.

Each `emitter` in the descriptor is an `EmitterDescription` of three-lighting, and field by field an `Emitter` of render-engine. Only `texture.sprite` has to be replaced by the texture of that name.

Every effect starts at its origin and goes along +Y. Turn it for a hit on a wall or for a cannon: +Y is then the wall's normal or the barrel. Gravity and rising smoke stay vertical.

- **`runs: "lasts"`** burns until the game stops it. Set `active: false` then, and what is in the air fades out.
- **`runs: "once"`** waits: make its emitters once and call `burst(layer.burst, place)` on each layer when it happens. There is room for six at a time; make a second set for more.

**Light:** `light` belongs to a point light at the height `at` over the origin, with a `range` in metres. A fire has `lumens` that waver by the share `flicker`; a blast has `over`, its lumens over the seconds. [`review/fire.js`](review/fire.js) shows both. Without the light a fire at night looks pasted in.

**Sounds:** `sounds` are cues of the sound kits here. There is no sound of an explosion yet.

**Weaker machines:** embers, sparks and flying lumps are `cosmetic`, so the renderer's quality profiles thin them out.

## Effects

| Effect | What | Runs | Layers |
| --- | --- | --- | --- |
| `fire.torch` | a torch or a brazier | lasts | embers, flames |
| `fire.camp` | a camp fire or a hearth | lasts | embers, flames, smoke |
| `fire.large` | a cart, a roof or a stack that burns: about three metres of it, set side by side for more | lasts | embers, flames, smoke |
| `smoke.chimney` | the hearth of a house, from its chimney | lasts | smoke |
| `smoke.black` | the column over something that has burnt, seen from far | lasts | smoke |
| `steam.jet` | steam from a valve, a cylinder or a crack, along +Y | lasts | steam |
| `blast.large` | an explosion that throws earth about: a barrel of powder, a shell | once | dust, fire, lumps, smoke, sparks |
| `blast.muzzle` | a cannon fires along +Y | once | flash, puffs, sparks |
| `hit.stone` | a ball, an arrow or a pick hits stone | once | lumps, puffs |
| `hit.earth` | something strikes the ground and throws it up | once | lumps, puffs |
| `hit.wood` | an axe or an arrow hits wood | once | lumps, puffs |
| `hit.metal` | blades that meet, or a hammer on an anvil | once | glint, sparks |
| `dust.step` | a foot, a hoof or a wheel on dry ground | once | dust |
| `dust.fall` | a body or a crate falls down | once | dust |
| `dust.collapse` | a wall or a tower comes down | once | dust, lumps, puffs |
| `splash.small` | a stone, a fish or a foot in water | once | splash |
| `splash.large` | somebody jumps in, or a ball strikes the water | once | puffs, splash |

A cloud that is one particle (`blast.large`, the `dust.*` effects) plays its simulation as it was: the particle grows with the gas and rises as it did.

**Light and eyes:** a blast flares up once and goes out. Do not set off more than three in a second near the camera, because flashes can harm people with photosensitive epilepsy. Offer a setting that leaves the lights of blasts out.

## Changing it

- [`fire-emitters.ts`](fire-emitters.ts) holds the effects: colours, sizes, numbers, lights. A change there builds in seconds.
- [`recipes/fire_jobs.json`](recipes/fire_jobs.json) says what is let go in each simulation, how the air moves, and which part of it a sprite shows. [`recipes/fire_sim.py`](recipes/fire_sim.py) runs it, [`recipes/fire_sheet.py`](recipes/fire_sheet.py) looks through the gas and lights it.
- [`recipes/drops_sheet.py`](recipes/drops_sheet.py) draws the splash, the sparks, the ember and the lump.

`ASSET_TOOLING_BLENDER=<blender> bun kits/fire-effects.ts` builds the kit. It also needs Python with NumPy, SciPy and Pillow. The first build simulates for 10 to 40 minutes on the CPU; what has not changed comes from `target/fire` after that.

Then look at it in render-engine's web renderer: `node kits/review/fire.mjs [--night] [--clip] [effect…]`. `--software` draws on the CPU when the GPU is busy.

## Not in it

Rain, fog, wind-blown dust and leaves are in the [weather effects](weather-effects.md). Scorched ground, wet ground and debris that stays lying belong to the game. Cartoon games such as zoo and my-farm have flat effects of their own; these here are for a natural look.

## Sources

Everything here is simulated or drawn by these recipes, without anyone else's work.
