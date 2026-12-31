"""Simulates one puff of gas with Blender's fluid solver and keeps, per frame, its density, its flame and its heat seen
from the side (kits/fire-effects.md). ``blender -b --factory-startup --python fire_sim.py -- <job.json> <out.npz>``.

The job says what is let go and how the air moves; `fire-sprites.ts` holds the jobs. The voxels are read straight from the
solver, so nothing is rendered: `fire_sheet.py` looks through them.
"""
import json
import sys
import time

import bpy
import numpy as np

job_path, out_path = sys.argv[sys.argv.index("--") + 1:][:2]
job = json.load(open(job_path))
scene = bpy.context.scene
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob)
scene.render.fps = 24
frames = job["frames"]
scene.frame_start, scene.frame_end = 1, frames

wide, high = job["domain"]
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, high / 2))
domain = bpy.context.object
domain.scale = (wide, wide * job.get("deep", 1), high)
bpy.ops.object.transform_apply(scale=True)
domain.modifiers.new("Fluid", "FLUID").fluid_type = "DOMAIN"
d = domain.modifiers["Fluid"].domain_settings
d.domain_type = "GAS"
d.resolution_max = job["resolution"]
d.cache_type = "REPLAY"
d.cache_frame_start, d.cache_frame_end = 1, frames
d.cache_directory = job["cache"]
d.use_adaptive_domain = False
d.time_scale = job.get("speed", 1)
d.alpha, d.beta = job["buoyancy"]
d.vorticity = job["curl"]
d.use_dissolve_smoke = "dissolve" in job
if d.use_dissolve_smoke:
    d.dissolve_speed, d.use_dissolve_smoke_log = job["dissolve"], True
for side in ("front", "back", "left", "right", "top"):
    setattr(d, f"use_collision_border_{side}", False)
d.use_collision_border_bottom = job.get("floor", False)
if "fire" in job:
    f = job["fire"]
    d.burning_rate, d.flame_smoke, d.flame_vorticity, d.flame_max_temp, d.flame_ignition = f["rate"], f["smoke"], f["curl"], f["hot"], f["cool"]

rng = np.random.default_rng(job["seed"])
sources = list(job.get("sources", []))
if "flares" in job:  # Small spots that flare up one after the other, so that a fire has tongues.
    f, between = job["flares"], lambda ends: float(rng.uniform(*ends))
    for k in range(f["count"]):
        first = max(1, round((k / f["count"]) * (frames + 8)) - 8)
        turn, away = rng.uniform(0, 2 * np.pi), f["within"] * np.sqrt(rng.random())
        sources.append({
            "what": "FIRE", "at": (away * np.cos(turn), away * np.sin(turn), f["at"]), "size": (between(f["wide"]), between(f["wide"]), 0.05), "rough": 0.8,
            "open": (first, first + round(between(f["lasts"]))), "fuel": between(f["fuel"]), "heat": f["heat"], "velocity": (0, 0, between(f["up"])),
        })
for source in sources:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1, location=source["at"])
    ob = bpy.context.object
    ob.scale = source["size"]
    for v in ob.data.vertices:  # A lump instead of a ball, so that the puff is not round.
        v.co *= 1 + source.get("rough", 0.25) * (rng.random() - 0.5)
    ob.modifiers.new("Fluid", "FLUID").fluid_type = "FLOW"
    s = ob.modifiers["Fluid"].flow_settings
    s.flow_type, s.flow_behavior = source["what"], "INFLOW"
    s.density, s.fuel_amount, s.temperature = source.get("density", 1), source.get("fuel", 1), source.get("heat", 1)
    s.use_initial_velocity = True
    s.velocity_coord = source.get("velocity", (0, 0, 0))
    s.velocity_normal = source.get("burst", 0)
    first, last = source["open"]
    s.use_inflow = True
    s.keyframe_insert("use_inflow", frame=first)
    s.use_inflow = False
    s.keyframe_insert("use_inflow", frame=last)
if job.get("turbulence"):
    bpy.ops.object.effector_add(type="TURBULENCE", location=(0, 0, high / 3))
    field = bpy.context.object.field
    field.strength, field.size, field.seed = job["turbulence"], job.get("eddy", 0.4), int(job["seed"])

start, kept = time.time(), {"density": [], "flame": [], "heat": []}
for frame in range(1, frames + 1):
    scene.frame_set(frame)
    settings = domain.evaluated_get(bpy.context.evaluated_depsgraph_get()).modifiers["Fluid"].domain_settings
    size = tuple(settings.domain_resolution)
    for name, grid in (("density", "density_grid"), ("flame", "flame_grid"), ("heat", "temperature_grid")):
        values = np.array(getattr(settings, grid), np.float32)
        kept[name].append((values.reshape(size[::-1]) if values.size == size[0] * size[1] * size[2] else np.zeros(size[::-1], np.float32)).astype(np.float16))
print(f"SIMULATED {frames} frames at {size} in {time.time() - start:.0f} s, densest {max(k.max() for k in kept['density']):.2f}, flame {max(k.max() for k in kept['flame']):.2f}")
np.savez_compressed(out_path, **{name: np.stack(grids) for name, grids in kept.items()})
