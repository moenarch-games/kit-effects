// The page of fire.mjs. It takes the descriptor as a web game would: `emitterOf`, a burst for what happens once, and a light.
import {
  BoxGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, RGBAFormat, RepeatWrapping, SRGBColorSpace, Scene, TextureLoader, UnsignedByteType,
  Vector3, WebGLRenderTarget, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { DEFAULT_SUN_SHADOWS, FogFalloff, Lighting, LitMaterial, ParticleEmitter, loadToneMappingLuts } from "/engine/packages/three-lighting/dist/index.js";

const WIDTH = 480, HEIGHT = 480, DT = 1 / 60;
/** How far off the camera stands, how high it looks and where the effect is, in metres: [distance, look at, turn, place]. */
const STAGES = {
  "fire.torch": [1.8, 0.2], "fire.camp": [4.2, 0.9], "fire.large": [15, 4.2], "smoke.chimney": [11, 3], "smoke.black": [32, 9], "steam.jet": [6, 1.4],
  "blast.large": [15, 2.6], "blast.muzzle": [9, 0.6, "sideways"], "hit.stone": [2.4, 0.5, "wall"], "hit.earth": [3, 0.5], "hit.wood": [2, 0.5, "wall"], "hit.metal": [2.2, 0.6, "high"],
  "dust.step": [2.2, 0.3], "dust.fall": [5, 0.6], "dust.collapse": [21, 3.4], "splash.small": [2, 0.3, "water"], "splash.large": [6.4, 1.2, "water"],
};

const renderer = new WebGLRenderer({ canvas: document.createElement("canvas"), antialias: false, alpha: false });
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT, false);
const target = new WebGLRenderTarget(WIDTH, HEIGHT, { type: UnsignedByteType, format: RGBAFormat, colorSpace: SRGBColorSpace, depthBuffer: false });
const picture = Object.assign(document.createElement("canvas"), { width: WIDTH, height: HEIGHT });

const loader = new GLTFLoader().setKTX2Loader(new KTX2Loader().setTranscoderPath("/engine/node_modules/three/examples/jsm/libs/basis/").detectSupport(renderer));
const scenery = new Scene();
let grass;
(await loader.loadAsync("/scenery/greyhaven-terrain/scenes/greyhaven.terrain.grass/default.gltf")).scene.traverse((part) => { grass ??= part.material?.map; });
grass.wrapS = grass.wrapT = RepeatWrapping;
const flat = (size, repeat, material) => {
  const plane = new PlaneGeometry(size, size).rotateX(-Math.PI / 2);
  plane.attributes.uv.array.forEach((value, k, all) => { all[k] = value * repeat; });
  return new Mesh(plane, new LitMaterial(material));
};
const meadow = flat(400, 130, { baseColorTexture: grass, perceptualRoughness: 0.95 }), water = flat(400, 1, { baseColor: [0.02, 0.05, 0.06, 1], perceptualRoughness: 0.12 });
const wall = new Mesh(new BoxGeometry(6, 5, 0.4), new LitMaterial({ baseColor: [0.36, 0.34, 0.3, 1], perceptualRoughness: 0.9 }));
wall.position.set(0, 2.5, -0.2);
scenery.add(meadow, water, wall);
for (const [name, x, z, turn] of [["oak", -26, -34, 0.4], ["beech", 9, -44, 2.8], ["birch-2", -7, -52, 3], ["beech-2", 30, -40, 0.2]]) {
  const { scene: tree } = await loader.loadAsync(`/scenery/greyhaven-trees/scenes/greyhaven-trees.kit.${name}/lod1.gltf`);
  tree.traverse((part) => { if (part.isMesh) { const { map, alphaTest, side, roughness } = part.material; part.material = new LitMaterial({ baseColorTexture: map, perceptualRoughness: roughness, alphaMode: alphaTest ? "mask" : "opaque", alphaCutoff: alphaTest || 0.5, doubleSided: side === 2 }); } });
  tree.position.set(x, 0, z);
  tree.rotation.y = turn;
  scenery.add(tree);
}

const descriptor = await (await fetch("/kit/fire-effects.descriptor.json")).json();
const textures = Object.fromEntries(await Promise.all(descriptor.sprites.map(async ({ name, file }) => {
  const texture = await new TextureLoader().loadAsync(`/kit/${file}`);
  // Straight alpha, the top row first, as the emitters read their flipbooks.
  Object.assign(texture, { colorSpace: SRGBColorSpace, flipY: false, premultiplyAlpha: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  return [name, texture];
})));
const emitterOf = ({ texture, ...emitter }) => new ParticleEmitter({ ...emitter, texture: { ...texture, texture: textures[texture.sprite] } });

const lighting = new Lighting(await loadToneMappingLuts()), camera = new PerspectiveCamera(42, WIDTH / HEIGHT, 0.05, 2000);
let running = [], effect, time, place;

const between = (keys, t) => {
  const after = keys.findIndex(([at]) => at > t);
  if (after < 1) return 0;
  const [[t0, a], [t1, b]] = [keys[after - 1], keys[after]];
  return a + ((b - a) * (t - t0)) / (t1 - t0);
};
/** A wavering light: two slow waves that never meet, no flashing. */
const lumens = ({ over, lumens: steady, flicker, perSecond }, t) => (over ? between(over, t) : steady * (1 - flicker + flicker * (0.6 * Math.sin(t * perSecond * 2.1) + 0.4 * Math.sin(t * perSecond * 3.7 + 1))));

function draw() {
  const { light } = effect, at = new Vector3(0, light?.at ?? 0, 0).applyMatrix4(place).toArray();
  lighting.pointLights = light ? [{ position: at, color: light.color, intensity: Math.max(0, lumens(light, time)), range: light.range, shadows: null }] : [];
  for (const { emitter } of running) scenery.add(emitter);
  lighting.render(renderer, scenery, camera, target);
  for (const { emitter } of running) scenery.remove(emitter);
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4), row = WIDTH * 4, image = new ImageData(WIDTH, HEIGHT);
  renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
  for (let y = 0; y < HEIGHT; y += 1) image.data.set(pixels.subarray((HEIGHT - 1 - y) * row, (HEIGHT - y) * row), y * row);
  picture.getContext("2d").putImageData(image, 0, 0);
  return picture.toDataURL("image/png");
}
function step() { for (const { emitter } of running) emitter.step(DT); time += DT; }

window.review = {
  keys: descriptor.effects.map(({ key }) => key),
  start(key, night) {
    for (const { emitter } of running) { emitter.geometry.dispose(); emitter.material.dispose(); }
    effect = descriptor.effects.find((candidate) => candidate.key === key);
    const [far, height, stage] = STAGES[key];
    water.visible = stage === "water";
    meadow.visible = !water.visible;
    wall.visible = stage === "wall";
    place = new Matrix4();
    if (stage === "wall") place.makeRotationX(Math.PI / 2).setPosition(0, 0.55, 0.01);
    if (stage === "sideways") place.makeRotationZ(-Math.PI / 2).setPosition(-2.6, 0.7, 0);
    if (stage === "high") place.setPosition(0, 0.6, 0);
    lighting.ev100 = night ? 4.5 : 13;
    lighting.ambient = { color: night ? [0.55, 0.68, 1] : [0.93, 0.97, 1], brightness: night ? 2.2 : 5000 };
    lighting.sun = { direction: new Vector3(-0.5, -1, -0.45).normalize().toArray(), color: night ? [0.6, 0.72, 1] : [1, 0.95, 0.88], illuminance: night ? 2 : 60_000, shadows: DEFAULT_SUN_SHADOWS };
    const sky = night ? [0.012, 0.018, 0.035] : [0.42, 0.56, 0.74];
    lighting.clearColor = sky;
    lighting.fog = { color: [...sky, 1], falloff: FogFalloff.fromVisibility(900) };
    camera.position.set(0, height + far * 0.12, far * 0.72);
    camera.lookAt(0, height, 0);
    running = effect.layers.map(({ name, burst, emitter }) => {
      const made = emitterOf(emitter);
      made.applyMatrix4(place);
      if (burst) made.burst(burst, place);
      return { name, emitter: made };
    });
    // What lasts is shown when it has burnt for a while.
    time = effect.runs === "lasts" ? -12 : 0;
    while (time < -1e-6) step();
  },
  /** When an effect that happens once is worth a look, by its longest life. */
  moments() {
    const longest = Math.max(...effect.layers.map(({ emitter: { init } }) => init.find(({ kind }) => kind === "lifetime").value.max));
    return effect.runs === "lasts" ? [0, 0.4, 0.8, 1.2, 1.6] : [0.03, 0.1, 0.24, 0.45, 0.75].map((share) => share * longest);
  },
  at(moment) { while (time < moment) step(); return draw(); },
};
