// The page of weather.mjs. It takes the descriptor as a web game would: `emitterOf` is all that a game needs to do with it.
import {
  LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, RGBAFormat, RepeatWrapping, SRGBColorSpace, Scene, TextureLoader, UnsignedByteType,
  Vector3, WebGLRenderTarget, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { DEFAULT_SUN_SHADOWS, FogFalloff, Lighting, LitMaterial, ParticleEmitter, loadToneMappingLuts } from "/engine/packages/three-lighting/dist/index.js";

const WIDTH = 1280, HEIGHT = 720, DT = 1 / 60;
/** mmorpg's shoulder camera, 12 m behind at 0.42 rad, and the eyes of somebody who stands there. */
const VIEWS = { game: { eye: [0, 6.4, 11], target: [0, 1.5, 0] }, eye: { eye: [0, 1.7, 8], target: [0, 3.4, 0] } };
/** cd/m² of the sky by day. */
const DAYLIGHT = 5000;

const canvas = document.createElement("canvas");
const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false });
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);
const target = new WebGLRenderTarget(WIDTH, HEIGHT, { type: UnsignedByteType, format: RGBAFormat, colorSpace: SRGBColorSpace, depthBuffer: false });
const picture = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });

// --- the wood ---
const loader = new GLTFLoader().setKTX2Loader(new KTX2Loader().setTranscoderPath("/engine/node_modules/three/examples/jsm/libs/basis/").detectSupport(renderer));
const lit = ({ map, alphaTest, side, roughness }) => new LitMaterial({ baseColorTexture: map, perceptualRoughness: roughness, alphaMode: alphaTest ? "mask" : "opaque", alphaCutoff: alphaTest || 0.5, doubleSided: side === 2 });
const scenery = new Scene();
const ground = await loader.loadAsync("/scenery/greyhaven-terrain/scenes/greyhaven.terrain.grass/default.gltf");
let grass;
ground.scene.traverse((part) => { grass ??= part.material?.map; });
grass.wrapS = grass.wrapT = RepeatWrapping;
const plane = new PlaneGeometry(400, 400).rotateX(-Math.PI / 2);
plane.attributes.uv.array.forEach((value, k, all) => { all[k] = value * 130; });
scenery.add(new Mesh(plane, new LitMaterial({ baseColorTexture: grass, perceptualRoughness: 0.95 })));
const TREES = [["oak", -9, -9, 0.4], ["birch", 7, -6, 1.9], ["beech", 13, -17, 2.8], ["alder", -18, -20, 1.1], ["oak-2", 2, -30, 5], ["birch-2", -5, -21, 3], ["beech-2", -30, -38, 0.2], ["oak-3", 25, -36, 4], ["alder-2", 14, -52, 2], ["beech-3", -10, -58, 1], ["sapling", -4.5, -2, 0], ["dead-oak", 18, -3, 2.2]];
for (const [name, x, z, turn] of TREES) {
  const { scene: tree } = await loader.loadAsync(`/scenery/greyhaven-trees/scenes/greyhaven-trees.kit.${name}/${Math.hypot(x, z) > 25 ? "lod1" : "default"}.gltf`);
  tree.traverse((part) => { if (part.isMesh) part.material = lit(part.material); });
  tree.position.set(x, 0, z);
  tree.rotation.y = turn;
  scenery.add(tree);
}

// --- the kit ---
const descriptor = await (await fetch("/kit/weather-effects.descriptor.json")).json();
const textures = Object.fromEntries(await Promise.all(descriptor.sprites.map(async ({ name, file }) => {
  const texture = await new TextureLoader().loadAsync(`/kit/${file}`);
  // Straight alpha, the top row first, as the emitters read their flipbooks.
  Object.assign(texture, { colorSpace: SRGBColorSpace, flipY: false, premultiplyAlpha: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  return [name, texture];
})));
const emitterOf = ({ texture, ...emitter }) => new ParticleEmitter({ ...emitter, texture: { ...texture, texture: textures[texture.sprite] } });

const lighting = new Lighting(await loadToneMappingLuts());
const camera = new PerspectiveCamera(50, WIDTH / HEIGHT, 0.1, 5000);
let running = [];

function draw() {
  for (const { emitter } of running) scenery.add(emitter);
  lighting.render(renderer, scenery, camera, target);
  for (const { emitter } of running) scenery.remove(emitter);
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4), row = WIDTH * 4, image = new ImageData(WIDTH, HEIGHT);
  renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
  for (let y = 0; y < HEIGHT; y += 1) image.data.set(pixels.subarray((HEIGHT - 1 - y) * row, (HEIGHT - y) * row), y * row);
  picture.getContext("2d").putImageData(image, 0, 0);
  return picture.toDataURL("image/png");
}

let time = 0, calm = 0, weather;
const light = (keys, t) => {
  const after = keys.findIndex(([at]) => at > t);
  if (after < 1) return 0;
  const [[t0, a], [t1, b]] = [keys[after - 1], keys[after]];
  return a + ((b - a) * (t - t0)) / (t1 - t0);
};
/** One step of 1/60 s. Lightning strikes 0.1 s into a clip and again after 1.6 s. */
function step() {
  const strikes = running.filter(({ anchor }) => anchor === "strike"), at = [0.1, 1.6];
  at.forEach((second, k) => { if (strikes[k] && time < second && time + DT >= second) strikes[k].emitter.burst(1, new Matrix4().makeTranslation(...[[-70, 0, -330], [120, 0, -480]][k])); });
  for (const { emitter } of running) emitter.step(DT);
  time += DT;
  lighting.ambient.brightness = calm + (weather.strikes ? DAYLIGHT * Math.max(...at.map((second) => light(weather.strikes.light, time - second))) : 0);
}

window.review = {
  keys: descriptor.weathers.map(({ key }) => key),
  start(key, view) {
    for (const { emitter } of running) { emitter.geometry.dispose(); emitter.material.dispose(); }
    weather = descriptor.weathers.find((candidate) => candidate.key === key);
    const { fog, sun } = weather.scene, grey = (fog.color[0] + fog.color[1] + fog.color[2]) / 3;
    lighting.ev100 = 13;
    calm = DAYLIGHT * Math.min(1, grey * 2.2);
    lighting.ambient = { color: [0.93, 0.97, 1], brightness: calm };
    lighting.sun = { direction: new Vector3(-0.5, -1, -0.45).normalize().toArray(), color: [1, 0.95, 0.88], illuminance: 60_000 * sun, shadows: DEFAULT_SUN_SHADOWS };
    lighting.clearColor = fog.color;
    lighting.fog = { color: [...fog.color, 1], falloff: FogFalloff.fromVisibility(fog.visibility) };
    camera.position.set(...VIEWS[view].eye);
    camera.lookAt(...VIEWS[view].target);
    running = weather.layers.map(({ name, anchor, emitter }) => ({ name, anchor, emitter: emitterOf(emitter) }));
    // Longer than the longest life, so that every layer is full.
    time = -10;
    while (time < 0.14) step();
    return { url: draw(), alive: Object.fromEntries(running.map(({ name, emitter }) => [name, emitter.aliveCount])) };
  },
  next() { step(); step(); return draw(); },
};
