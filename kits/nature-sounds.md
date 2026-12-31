# Nature sounds

Weather, water, birds, night and fire for any game that is played outdoors: 18 beds that repeat without a seam, and 31 single sounds of thunder and animals.

[Listen to them](https://moenarch-games.github.io/kit-effects/).

## Using it

The kit is made for [game-audio](https://github.com/moritzbrantner/game-audio). Take one of the two forms:

- **On a page:** `nature-sounds.ogg.json` with the `nature-sounds.<clip>.ogg` files it names, 3.3 MB in all. Fetch only the clips that the game plays.
- **In a native game:** `nature-sounds.tar`, 24 MB of WAV, with `sound-manifest.json` inside. It is an [audio package](https://github.com/moritzbrantner/asset-tooling/blob/main/docs/asset-bundles.md#audio-wav-profile).

Both manifests are what `SoundManifest::from_json` reads. Every clip peaks at −3 dBFS, and the manifest's `gain_db` makes the mix. `nature-sounds.descriptor.json` says for each clip which part of which recording it is.

**Beds** (`ambience.…`) play on the ambience bus until the game stops them, then fade out over two seconds. Two or three together make a place: `ambience.forest`, `ambience.brook` and now and then an `animal.songbird`. They are equally loud, near −38 dBFS, so that steps and blows stay in front.

**Single sounds** come from a place in the world, except thunder. One of the clips is picked each time. The game decides when: an owl every minute or two is enough.

## Sounds

| Cue | When | What | Clips | Gain in dB |
| --- | --- | --- | ---: | ---: |
| `ambience.wind.trees` | in or beside a wood | wind in leaves | 1 | -16 |
| `ambience.wind.open` | on a meadow or plain | a light, steady wind | 1 | -16 |
| `ambience.wind.storm` | a storm, or high up on a mountain | gusts that rise and fall | 1 | -19 |
| `ambience.wind.winter` | in snow, or at night in the open | a low, cold wind | 1 | -21 |
| `ambience.rain.light` | it rains a little | light rain with single drops | 1 | -17 |
| `ambience.rain.heavy` | it pours | heavy, even rain | 1 | -20 |
| `ambience.rain.roof` | it rains and one is indoors | rain on a flat roof | 1 | -20 |
| `ambience.brook` | beside a small stream | a brook over stones | 1 | -14 |
| `ambience.river` | beside a river | water that runs fast | 1 | -21 |
| `ambience.waterfall` | at a waterfall or weir | a wide, even rush | 1 | -21 |
| `ambience.surf` | at the sea | waves that break on a beach, one every nine seconds | 1 | -16 |
| `ambience.shore` | at a lake or a harbour | water that laps at the edge | 1 | -15 |
| `ambience.birds` | outdoors by day | songbirds near a garden | 1 | -16 |
| `ambience.forest` | in a wood by day | a wood in autumn | 1 | -21 |
| `ambience.crickets` | outdoors by night in summer | crickets, near and far | 1 | -16 |
| `ambience.marsh` | at water by night | crickets and frogs at a river | 1 | -17 |
| `ambience.campfire` | beside a camp fire, hearth or torch | a small fire that crackles | 1 | -18 |
| `ambience.fire` | something large burns | a big fire | 1 | -16 |
| `weather.thunder.near` | lightning close by | a clap that rolls away | 2 | -6 |
| `weather.thunder.far` | lightning far off | a long roll | 3 | -13 |
| `animal.owl` | at night, now and then | a great horned owl | 2 | -17 |
| `animal.raven` | ruins, gallows, winter | a raven | 4 | -10 |
| `animal.hawk` | cliffs and open country | the long cry of a hawk | 3 | -15 |
| `animal.gull` | at the sea | gulls | 3 | -14 |
| `animal.songbird` | by day, from a tree | one small bird | 6 | -16 |
| `animal.duck` | on a pond | ducks | 2 | -9 |
| `animal.pigeon` | roofs and squares | a pigeon | 3 | -18 |
| `animal.rooster` | at dawn on a farm | a rooster | 3 | -16 |

Mono, 22.05 kHz: most of the recordings hold nothing above 10 kHz, and half the rate makes room for longer beds.

## Changing it

`bun kits/nature-sounds.ts` needs FFmpeg. It fetches the recordings once, checks them against the checksums in [`nature-sounds.ts`](nature-sounds.ts), cuts and levels them, and writes each clip to `target/kits/nature-sounds/review/` for listening. The takes of the film library start with a voice that names them, so look before you cut.

## Sources

All recordings are CC0. The cutting and the mix are under this repository's licence.

| Recording | By |
| --- | --- |
| [Rain (loopable)](https://opengameart.org/content/rain-loopable) | Ylmir |
| [CC0 Nature, Rain & Water Ambiences](https://opengameart.org/content/cc0-nature-rain-water-ambiences-11-long-field-recordings-%C2%B7-52-min) | yorgen |
| [G55-03-Wind in Trees](https://archive.org/details/GOLD_TAPE_55_56_Weather-Wind) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G56-31-Light Outdoor Wind](https://archive.org/details/GOLD_TAPE_55_56_Weather-Wind) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G55-08-Stormy Wind](https://archive.org/details/GOLD_TAPE_55_56_Weather-Wind) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G56-24-Winter Wind 2](https://archive.org/details/GOLD_TAPE_55_56_Weather-Wind) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [RAINInt_Rain on a flat roof_CS_USC](https://archive.org/details/SSE_Library_RAIN) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G53-19a-Brook or Creek](https://archive.org/details/GOLD_TAPE_53_54_Water) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G53-20-River Running](https://archive.org/details/GOLD_TAPE_53_54_Water) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G53-24-River or Rapids or Waterfall](https://archive.org/details/GOLD_TAPE_53_54_Water) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G53-02-Light to Medium Surf](https://archive.org/details/GOLD_TAPE_53_54_Water) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G54-31-Water Lapping](https://archive.org/details/GOLD_TAPE_53_54_Water) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [G16-07-Crickets Near and Far](https://archive.org/details/GOLD_TAPE_16_17_18_Ambience) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R01-24-Birds Chirping Outside](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R09-67-Small Crackling Fire](https://archive.org/details/Red_Library_Fire) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R27-25-Large Fire Burning](https://archive.org/details/Red_Library_Fire) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [THUN_Thunder claps with long ring out; variation_CS_USC](https://archive.org/details/SSE_Library_WEATHER) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [THUN_Rolling thunder rumble_CS_USC](https://archive.org/details/SSE_Library_WEATHER) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [THUN_Thunder; long distant rolling sound_CS_USC](https://archive.org/details/SSE_Library_WEATHER) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R01-27-Great Horned Owl Hoot](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R30-34-Red Tailed Hawk](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [BIRDMisc_Raven scolding_CS_USC](https://archive.org/details/SSE_Library_BIRDS) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R04-46-Seagulls at Beach](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R30-38-Small Bird Calling](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R30-40-Western Meadow Lark Calls](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R30-32-Ducks Quack on Pond](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R01-28-Pigeon Coos](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [R01-73-Rooster Crowing](https://archive.org/details/Red_Library_Animals_Birds) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [THUN_Thunderclap; strong but dull; could be explo_CS_USC](https://archive.org/details/SSE_Library_WEATHER) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
| [THUN_Thunderclap; strong; distant; could be explo_CS_USC](https://archive.org/details/SSE_Library_WEATHER) | USC School of Cinematic Arts and Sunset Editorial, digitised by Craig Smith |
