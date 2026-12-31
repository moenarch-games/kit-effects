// The listening page. sounds.json (site/build.ts) has the kits with their cues and takes; every take is fetched when it is first heard.

/** What a sound is, by the start of its name; it gives the colour. */
const HUES = [
  [/^ambience\.(brook|river|waterfall|surf|shore|marsh)|^water|^step\.(water|snow)/, "water"],
  [/^ambience\.(wind|rain)|^weather/, "sky"],
  [/^ambience\.(birds|forest|crickets)|^animal|^step\.(grass|leaves)/, "leaf"],
  [/^ambience\.(campfire|fire)/, "fire"],
  [/^step|^door|^work/, "earth"],
];
const hueOf = (kind) => HUES.find(([starts]) => starts.test(kind))?.[1] ?? "iron";

/** Places to start from: how loud each bed is, and what is heard there now and then. */
const PLACES = [
  { name: "Woods by day", beds: { forest: 0.8, birds: 0.7, brook: 0.8 }, now: ["animal.songbird", "animal.pigeon"] },
  { name: "River at night", beds: { river: 0.5, crickets: 0.8, marsh: 0.6, campfire: 0.9 }, now: ["animal.owl"] },
  { name: "Storm on the coast", beds: { "wind.storm": 0.9, "rain.heavy": 0.7, surf: 1 }, now: ["weather.thunder.near", "weather.thunder.far"] },
  { name: "Cabin in the rain", beds: { "rain.roof": 0.9, campfire: 1 }, now: ["weather.thunder.far"] },
  { name: "Harbour morning", beds: { shore: 1, "wind.open": 0.6 }, now: ["animal.gull"] },
  { name: "Winter pass", beds: { "wind.winter": 1, "wind.open": 0.4 }, now: ["animal.raven", "animal.hawk"] },
];
/** The grounds as the path shows them: their colour and the colour of the prints and the name on it. */
const GROUNDS = {
  grass: ["#6f9440", "#0f1f08"], leaves: ["#c08a3a", "#2a1804"], dirt: ["#7a5535", "#fbf1e6"], mud: ["#4d3a2b", "#f4e8dc"], gravel: ["#a9a79f", "#1f211f"],
  snow: ["#f2f6f8", "#33505c"], stone: ["#6c7680", "#ffffff"], paving: ["#c4beb2", "#26241f"], wood: ["#9a6a3c", "#fff5e8"], water: ["#2f8798", "#ffffff"],
};
const KIT_NAMES = { "nature-sounds": "Nature", "work-sounds": "Work and steps", "combat-sounds": "Fighting" };

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => { const element = Object.assign(document.createElement(tag), props); element.append(...children); return element; };
const upper = (text) => text[0].toUpperCase() + text.slice(1);
const pressed = (element, on) => element.setAttribute("aria-pressed", String(on));
const say = (text) => { $("status").textContent = text; };

// Sound

let audio, master;
const buffers = new Map();
/** What is heard now, by the button that started it. */
const playing = new Map();

function listen() {
  if (!audio) {
    audio = new AudioContext();
    master = new GainNode(audio, { gain: volume() });
    master.connect(audio.destination);
  }
  audio.resume();
}
const volume = () => ($("volume").value / 100) ** 2 * 1.5;

function load(take) {
  if (!buffers.has(take.file)) {
    const loaded = fetch(take.file).then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.arrayBuffer(); }).then((bytes) => audio.decodeAudioData(bytes));
    loaded.catch(() => buffers.delete(take.file));
    buffers.set(take.file, loaded);
  }
  return buffers.get(take.file);
}

/** The kits' own mix, brought up so that the quiet beds are clear on a desk. */
const level = (cue) => 10 ** (Math.min(cue.gainDb + 12, 0) / 20);

async function sound(take, { gain, loop = false, rate = 1 }) {
  listen();
  const buffer = await load(take), source = new AudioBufferSourceNode(audio, { buffer, loop, playbackRate: rate }), out = new GainNode(audio, { gain });
  source.connect(out).connect(master);
  return { source, out, buffer };
}

/** Plays a take with its strip filling up, until it ends or `stop`. */
async function play(button, cue, take, share = 1) {
  if (playing.has(button)) return;
  const entry = { stopped: false };
  playing.set(button, entry);
  pressed(button, true);
  try {
    const { source, out, buffer } = await sound(take, { gain: cue.loop ? 0 : level(cue), loop: cue.loop });
    if (entry.stopped) return;
    if (cue.loop) out.gain.linearRampToValueAtTime(level(cue) * share, audio.currentTime + 0.8);
    Object.assign(entry, { source, out, buffer, from: audio.currentTime, cue });
    source.onended = () => { if (playing.get(button) === entry) stop(button); };
    source.start();
    requestAnimationFrame(draw);
  } catch {
    stop(button);
    say("That sound did not load. Reload the page and try again.");
  }
}
function stop(button) {
  const entry = playing.get(button);
  if (!entry) return;
  playing.delete(button);
  entry.stopped = true;
  pressed(button, false);
  button.style.removeProperty("--at");
  if (!entry.source) return;
  const over = entry.cue.loop ? 0.6 : 0.03;
  entry.out.gain.cancelScheduledValues(audio.currentTime);
  entry.out.gain.setTargetAtTime(0, audio.currentTime, over / 4);
  entry.source.stop(audio.currentTime + over);
}
let drawing = false;
function draw() {
  if (drawing) return;
  drawing = true;
  const next = () => {
    for (const [button, { from, buffer }] of playing) if (buffer) button.style.setProperty("--at", `${(100 * ((audio.currentTime - from) % buffer.duration)) / buffer.duration}%`);
    if (playing.size) requestAnimationFrame(next); else drawing = false;
  };
  next();
}

/** A take as a strip: thin bars, as loud as it is there. */
function wave(shape) {
  const path = shape.map((loud, bar) => { const half = Math.max(1.5, loud * 0.45); return `M${bar * 10 + 5} ${50 - half}V${50 + half}`; }).join("");
  const svg = `<svg viewBox="0 0 ${shape.length * 10} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/></svg>`;
  return make("span", { className: "wave", innerHTML: svg + svg });
}

// Make a place

const kits = await fetch("sounds.json").then((response) => response.json()), cues = new Map();
for (const kit of kits) for (const cue of kit.cues) cues.set(cue.kind, cue);

const beds = new Map();
for (const cue of cues.values()) {
  if (!cue.loop) continue;
  const share = make("input", { type: "range", min: 0, max: 100, value: 80, ariaLabel: `How loud: ${cue.sound}` });
  const button = make("button", { type: "button" }, make("span", { className: "name", textContent: upper(cue.sound) }), wave(cue.clips[0].shape));
  pressed(button, false);
  const loud = () => (share.value / 80) ** 2;
  button.onclick = () => { leavePlace(); if (playing.has(button)) stop(button); else play(button, cue, cue.clips[0], loud()); };
  share.oninput = () => { const entry = playing.get(button); if (entry?.out) { entry.out.gain.cancelScheduledValues(audio.currentTime); entry.out.gain.setTargetAtTime(level(cue) * loud(), audio.currentTime, 0.05); } };
  beds.set(cue.kind, { button, share, start: () => play(button, cue, cue.clips[0], loud()) });
  $("beds").append(make("div", { className: `bed ${hueOf(cue.kind)}` }, button, share));
}

let calling;
const placeButtons = [];
/** The place's own calls end, its beds go on: from here it is the listener's place. */
function leavePlace() { clearTimeout(calling); for (const button of placeButtons) pressed(button, false); }
function stopBeds() { for (const { button } of beds.values()) stop(button); }
for (const place of PLACES) {
  const button = make("button", { type: "button", textContent: place.name });
  pressed(button, false);
  placeButtons.push(button);
  button.onclick = () => {
    const was = button.getAttribute("aria-pressed") === "true";
    leavePlace();
    stopBeds();
    if (was) return;
    pressed(button, true);
    for (const [name, share] of Object.entries(place.beds)) {
      const bed = beds.get(`ambience.${name}`);
      if (!bed) continue;
      bed.share.value = 80 * share;
      bed.start();
    }
    const call = async () => {
      const cue = cues.get(place.now[Math.floor(Math.random() * place.now.length)]);
      if (cue) await sound(cue.clips[Math.floor(Math.random() * cue.clips.length)], { gain: level(cue) * 0.8, rate: 0.96 + Math.random() * 0.08 }).then(({ source }) => source.start(), () => {});
      calling = setTimeout(call, 6000 + Math.random() * 9000);
    };
    calling = setTimeout(call, 2500);
  };
  $("places").append(button);
}

// Walk on it

const grounds = [...cues.values()].filter(({ kind }) => kind.startsWith("step."));
let ground, walking, prints = 0, last;
for (const cue of grounds) {
  const name = cue.kind.slice("step.".length), [tone, on] = GROUNDS[name] ?? ["var(--earth)", "var(--cloud)"];
  const button = make("button", { type: "button", className: "ground" }, make("span", { className: "prints", ariaHidden: "true" }, ...Array.from({ length: 6 }, () => make("i"))), make("span", { textContent: upper(name) }));
  button.style.setProperty("--tone", tone);
  button.style.setProperty("--on", on);
  pressed(button, false);
  button.onclick = () => { stand(button, cue); if (!walking) step(1); };
  $("path").append(button);
  if (!ground) stand(button, cue);
}
function stand(button, cue) {
  if (ground) { pressed(ground.button, false); for (const print of ground.button.querySelectorAll("i")) print.className = ""; }
  ground = { button, cue };
  pressed(button, true);
}
/** One foot comes down: another take than the last one, a little higher or lower. */
async function step(force) {
  const { button, cue } = ground, others = cue.clips.filter((take) => take !== last), take = others[Math.floor(Math.random() * others.length)] ?? cue.clips[0];
  last = take;
  const marks = [...button.querySelectorAll("i")], mark = marks[[4, 3, 0, 5, 2, 1][prints++ % 6]];
  try {
    const { source } = await sound(take, { gain: level(cue) * force * (0.85 + Math.random() * 0.15), rate: 0.94 + Math.random() * 0.12 });
    source.start();
  } catch { say("That step did not load. Reload the page and try again."); }
  mark.className = "now";
  setTimeout(() => { mark.className = ""; }, 420);
}
function halt() { clearInterval(walking); walking = undefined; for (const button of $("gait").children) pressed(button, false); }
for (const button of $("gait").children) button.onclick = () => {
  const on = button.getAttribute("aria-pressed") === "true";
  halt();
  if (on) return;
  pressed(button, true);
  const perSecond = Number(button.dataset.steps), force = perSecond > 2 ? 1 : 0.7;
  step(force);
  walking = setInterval(() => step(force), 1000 / perSecond);
};

// All sounds

const KEY = "kit-effects-list";
let list = new Set();
try { list = new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { /* the list starts empty */ }
function listed() {
  say(list.size ? `${list.size} on your list` : "Your list is empty");
  $("copy").hidden = $("clear").hidden = !list.size;
  try { localStorage.setItem(KEY, JSON.stringify([...list])); } catch { /* it is kept until the page closes */ }
}
const rows = [], keeps = new Map();
// The beds come last in their kit: they are above already.
for (const kit of kits) for (const cue of kit.cues.toSorted((a, b) => a.loop - b.loop)) {
  const takes = make("div", { className: "takes" });
  cue.clips.forEach((take, k) => {
    const button = make("button", { type: "button", className: "play", ariaLabel: `${cue.sound}, take ${k + 1}, ${(take.ms / 1000).toFixed(1)} seconds` }, wave(take.shape));
    pressed(button, false);
    button.onclick = () => (playing.has(button) ? stop(button) : play(button, cue, take));
    const keep = make("button", { type: "button", className: "keep", textContent: `Take ${k + 1}, ${(take.ms / 1000).toFixed(1)} s`, title: take.id });
    pressed(keep, list.has(take.id));
    keep.onclick = () => { if (!list.delete(take.id)) list.add(take.id); pressed(keep, list.has(take.id)); listed(); };
    keeps.set(take.id, keep);
    takes.append(make("div", { className: "take" }, button, keep));
  });
  const row = make("div", { className: `cue ${hueOf(cue.kind)}` }, make("div", {}, make("div", { className: "name", textContent: upper(cue.sound) }), make("div", { className: "when", textContent: `${upper(cue.event)}. In the kit: ${cue.kind}` })), takes);
  rows.push({ row, kit: kit.name, text: `${cue.kind} ${cue.sound} ${cue.event}`.toLowerCase() });
  $("all").append(row);
}
let kitShown = "";
function filter() {
  const words = $("find").value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const { row, kit, text } of rows) { row.hidden = (kitShown !== "" && kit !== kitShown) || !words.every((word) => text.includes(word)); if (!row.hidden) shown += 1; }
  $("nothing").hidden = shown > 0;
}
for (const name of ["", ...kits.map((kit) => kit.name)]) {
  const button = make("button", { type: "button", textContent: name ? (KIT_NAMES[name] ?? name) : "All kits" });
  pressed(button, name === "");
  button.onclick = () => { kitShown = name; for (const other of $("kits").children) pressed(other, other === button); filter(); };
  $("kits").append(button);
}
$("find").oninput = filter;

// The desk

$("volume").oninput = () => { if (audio) master.gain.setTargetAtTime(volume(), audio.currentTime, 0.03); };
$("stop").onclick = () => { leavePlace(); halt(); for (const button of [...playing.keys()]) stop(button); };
$("copy").onclick = async () => { const text = [...list].join("\n"); try { await navigator.clipboard.writeText(text); say("Copied"); } catch { say(text); } };
$("clear").onclick = () => { for (const id of list) if (keeps.has(id)) pressed(keeps.get(id), false); list.clear(); listed(); };
listed();
