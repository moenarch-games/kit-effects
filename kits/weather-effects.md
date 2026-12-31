# Weather effects

Rain, storm, snow, hail, fog, dust and leaves for any game that is played outdoors: nine weathers, made of eight sprites and the emitters that draw them.

![All nine weathers: light rain, heavy rain and storm; light snow, snowstorm and hail; fog, dust and leaves](weather-effects.jpg)

## Using it

The kit is made for [render-engine](https://github.com/moritzbrantner/render-engine)'s particles. Take one of the two forms:

- **On a page:** `weather-effects.descriptor.json` with the PNG files that it names.
- **In a native game:** `weather-effects.tar`, an [asset bundle](https://github.com/moritzbrantner/asset-tooling/blob/main/docs/asset-bundles.md) of the same sprites, and the descriptor beside it.

Each `emitter` in the descriptor is an `EmitterDescription` of three-lighting, and field by field an `Emitter` of render-engine. Only `texture.sprite` has to be replaced by the texture of that name. [`review/weather.js`](review/weather.js) does it in one line (`emitterOf`).

A weather is a list of `layers`, and `anchor` says where each belongs:

| Anchor | Where the emitter goes |
| --- | --- |
| `view` | on the ground below what the camera looks at; move it along with the camera |
| `ground` | the same place, at the height of the ground. It suits level ground. On a slope, set `active: false` and call `burst` at points whose height the game knows |
| `strike` | where lightning meets the ground. These wait for `burst(1)` |

- **Wind** blows along +X. Turn the emitters about Y for another direction.
- **Indoors** nothing stops the rain: the particles do not know about roofs. Switch the emitters off when the player goes in.
- **Weaker machines:** every layer except lightning is `cosmetic`, so the renderer's quality profiles thin it out.

`scene` says what the picture needs besides particles: the fog's linear colour and visibility in metres, the share of the sunlight that comes through, and the wind in m/s for trees and grass. Rain under a blue sky looks wrong.

`sounds` are cues of [`nature-sounds`](nature-sounds.md).

## Weathers

| Weather | What | Layers |
| --- | --- | --- |
| `rain.light` | light rain with single drops | drops, splashes |
| `rain.heavy` | it pours, and spray stands over the ground | drops, splashes, spray |
| `storm` | rain that the wind drives, with lightning | drops, splashes, spray, three bolts |
| `snow.light` | large flakes that sink slowly | flakes |
| `snow.heavy` | a snowstorm, and snow that blows over the ground | flakes, snowdrift |
| `hail` | hailstones that bounce off the ground | stones, bounces, drops |
| `fog` | banks of fog that drift between the trees | banks |
| `dust` | grains that shoot past, and clouds of dust | grains, clouds |
| `leaves` | a gust that carries leaves along | leaves |

**Lightning:** `strikes` says how often it strikes and how far off. Pick one of the bolts, burst it there, add `light` to the ambient light for half a second, and play the thunder `secondsPerMetre` later for each metre. It flares up twice. Keep it at that: more than three flashes in a second can harm people with photosensitive epilepsy. Offer a setting that leaves the flash out.

## Changing it

- [`weather-emitters.ts`](weather-emitters.ts) holds the weathers. A new one is an entry in `WEATHERS`, made with the same few functions.
- [`weather-sprites.ts`](weather-sprites.ts) paints the sprites. They are white, and the emitters colour them.

`bun kits/weather-effects.ts` builds the kit; it needs neither Blender nor FFmpeg. Then look at it among trees, in render-engine's web renderer: `node kits/review/weather.mjs [--clip] [--view eye] [weather…]`. `--software` draws on the CPU when the GPU is busy.

## Not in it

Wet ground, puddles with ripples, and snow that lies are the work of a game's ground material, not of particles.

## Sources

Everything here is made by this recipe.
