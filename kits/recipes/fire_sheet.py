"""Turns a simulated puff (`fire_sim.py`) into a flipbook: ``python3 fire_sheet.py <job.json> <sheet name> <in.npz> <out.png>``.

It looks through the gas from the side. Smoke is white with the light from above on it, so an emitter can give it any
colour; what burns has its own colour, from dark red to pale yellow, and is meant to be added to the picture. Beside the
picture it writes how large the puff is in each cell and how high it stands, in metres, for the emitters.
"""
import json
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates, shift

job_path, sheet_name, in_path, out_path = sys.argv[1:5]
job = json.load(open(job_path))
sheet, (wide, high) = job["sheets"][sheet_name], job["domain"]
columns, rows, cell = sheet["columns"], sheet["rows"], sheet["cell"]
grids = np.load(in_path)
picks = np.linspace(sheet.get("from", 1), sheet.get("to", len(grids["density"])), columns * rows)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def between(name, frame):
    """The grid at a frame that may lie between two, [up, away, across]."""
    values, low = grids[name], int(np.floor(frame)) - 1
    after, share = min(low + 1, len(values) - 1), frame - 1 - low
    return values[low].astype(np.float32) * (1 - share) + values[after].astype(np.float32) * share


def windows():
    """What each cell shows, in metres: `crop`, or a square that goes along with the gas and grows with it."""
    if "follow" not in sheet:
        x0, x1, z0, z1 = sheet["crop"]
        return [(x0, x1, z0, z1)] * len(picks)

    def ends(line, length):
        share = np.cumsum(line) / line.sum()
        return [np.interp(q, share, (np.arange(len(line)) + 0.5) / len(line)) * length for q in (0.015, 0.985)]

    found = []
    for frame in picks:
        gas = between(sheet.get("track", "density"), frame).sum(1)
        if gas.sum() < 1e-3:
            found.append(None)
            continue
        (left, right), (low, top) = ends(gas.sum(0), wide), ends(gas.sum(1), high)
        found.append(((left + right) / 2 - wide / 2, (low + top) / 2, max(right - left, top - low)))
    last = next(place for place in found if place)
    for k, place in enumerate(found):
        found[k] = last = place or last
    middle, height, size = (gaussian_filter1d(np.array([place[k] for place in found]), 2.5, mode="nearest") for k in range(3))
    half = np.maximum.accumulate(size) * sheet["follow"] / 2  # It only ever grows, so a particle does not breathe.
    if sheet.get("grounded"):  # The ground lies at the same place in every cell: a tenth above its lower edge.
        height = half * 0.8
    return list(zip(middle - half, middle + half, height - half, height + half))


def framed(volume, window):
    """What the window shows, at the cell's resolution across and up, and half of that away."""
    up, away, across = volume.shape
    x0, x1, z0, z1 = window
    middles = lambda count: (np.arange(count) + 0.5) / count
    z = (z0 + (z1 - z0) * middles(cell)) / high * up - 0.5
    x = ((x0 + (x1 - x0) * middles(cell)) / wide + 0.5) * across - 0.5
    y = middles(cell // 2) * away - 0.5
    return np.maximum(map_coordinates(volume, np.meshgrid(z, y, x, indexing="ij"), order=1, mode="constant"), 0)


def smoke(frame, window):
    gas, step = framed(between("density", frame), window) * sheet.get("thick", 9), 2 / cell
    # The light comes from above and a little from the left: how much gas lies on its way to each point.
    above = np.zeros_like(gas)
    for z in range(cell - 2, -1, -1):
        above[z] = shift(above[z + 1] + gas[z + 1] / cell, (0, 0.35), order=1, prefilter=False)
    lit = 0.5 + 0.5 * np.exp(-sheet.get("shade", 0.55) * above)
    through = np.exp(-np.cumsum(gas, 1) * step)
    seen = through * gas * step
    light = (seen * lit).sum(1) / np.maximum(seen.sum(1), 1e-6)
    return np.dstack([light, light, light]), 1 - through[:, -1]


def flame(frame, window):
    burning = framed(between("flame", frame), window) ** sheet.get("sharp", 1.4)
    heat = burning.mean(1) * sheet.get("glow", 9)
    # Thin and cool is a deep orange, thick and hot is yellow, never white: a white flame looks like a lamp.
    colour = np.dstack([1 - np.exp(-3.2 * heat), 0.88 * (1 - np.exp(-1.15 * heat**1.35)), 0.42 * (1 - np.exp(-0.4 * heat**1.9))])
    strongest = np.maximum(colour.max(-1), 1e-4)
    colour[..., 1] = np.maximum(colour[..., 1], 0.4 * strongest)
    colour[..., 2] = np.maximum(colour[..., 2], 0.07 * strongest)
    return colour / strongest[..., None], strongest


picture, shown = np.zeros((rows * cell, columns * cell, 4), np.float32), windows()
ramp = np.arange(cell) + 0.5
edge = smooth(np.minimum(ramp, cell - ramp) / (cell * 0.07) - 0.25)  # Nothing is cut off at a cell's edge.
for k, (frame, window) in enumerate(zip(picks, shown)):
    colour, alpha = (flame if sheet["what"] == "flame" else smoke)(frame, window)
    alpha *= edge[None, :] * edge[:, None]
    if not sheet.get("steady"):
        t, fade = k / (len(picks) - 1), sheet.get("fade", 0.75)
        alpha *= 1 - smooth((t - fade) / (1 - fade))
    row, column = divmod(k, columns)
    picture[row * cell:(row + 1) * cell, column * cell:(column + 1) * cell] = np.dstack([colour, alpha])[::-1]
# Where nothing is, the colour of what is near: filtering must not draw a dark rim.
weight = gaussian_filter(picture[..., 3], 3) + 1e-5
share = np.clip(picture[..., 3] * 12, 0, 1)
for channel in range(3):
    around = gaussian_filter(picture[..., channel] * picture[..., 3], 3) / weight
    picture[..., channel] = picture[..., channel] * share + around * (1 - share)
Image.fromarray((np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(out_path)
with open(out_path.replace(".png", ".json"), "w") as out:
    json.dump({"size": [round(float(w[1] - w[0]), 3) for w in shown], "middle": [round(float(w[2] + w[3]) / 2, 3) for w in shown]}, out)
print(f"{sheet_name}: densest cell {picture[..., 3].max():.2f}, from {shown[0][1] - shown[0][0]:.2f} m to {shown[-1][1] - shown[-1][0]:.2f} m")
