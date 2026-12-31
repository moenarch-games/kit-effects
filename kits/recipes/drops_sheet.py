"""Draws what flies instead of rising (kits/fire-effects.md): the splash, the sparks, an ember and a lump of earth or stone.
``python3 drops_sheet.py <folder>``. Everything is white or grey but the sparks, and the emitters colour it.
"""
import json
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

folder, rng = sys.argv[1], np.random.default_rng(7)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def save(name, cells, columns, info=None):
    size = cells[0].shape[0]
    rows = -(-len(cells) // columns)
    picture = np.zeros((rows * size, columns * size, 4), np.float32)
    for k, cell in enumerate(cells):
        row, column = divmod(k, columns)
        picture[row * size:(row + 1) * size, column * size:(column + 1) * size] = cell
    weight, share = gaussian_filter(picture[..., 3], 2) + 1e-5, np.clip(picture[..., 3] * 12, 0, 1)
    for channel in range(3):
        around = gaussian_filter(picture[..., channel] * picture[..., 3], 2) / weight
        picture[..., channel] = np.where(weight < 2e-5, picture[..., channel], picture[..., channel] * share + around * (1 - share))
    Image.fromarray((np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(f"{folder}/{name}.png")
    with open(f"{folder}/{name}.json", "w") as out:
        json.dump(info or {}, out)


def splash(size=128, frames=32):
    """Something falls into water: a ring of drops goes up and out, a column follows from the middle, and all of it falls back."""
    ring, column, mist = 3000, 1300, 1500
    around = rng.uniform(0, 2 * np.pi, ring + mist)
    fingers = 0.62 + 0.38 * np.abs(np.cos(around * 5.5 + 0.6)) ** 3  # The crown has teeth.
    strength = rng.beta(2.2, 1.6, ring + mist)
    out, up = (0.45 + 0.95 * strength) * fingers, (0.7 + 2.5 * strength) * fingers
    rise = rng.beta(2.4, 1.3, column)
    start = np.concatenate([rng.uniform(0, 0.05, ring + mist), 0.09 + 0.13 * (1 - rise)])
    place = np.concatenate([np.cos(around) * rng.uniform(0.1, 0.16, ring + mist), rng.normal(0, 0.022, column)])
    sideways = np.concatenate([np.cos(around) * out, rng.normal(0, 0.13, column) * (1.2 - rise)])
    upwards = np.concatenate([up, 0.6 + 2.7 * rise])
    large = np.concatenate([rng.lognormal(-5.15, 0.38, ring), rng.uniform(0.012, 0.024, mist), rng.lognormal(-4.75, 0.35, column)])
    thick = np.concatenate([np.full(ring, 1.0), np.full(mist, 0.05), np.full(column, 0.9)])
    slow = np.concatenate([np.full(ring, 0.4), np.full(mist, 2.4), np.full(column, 0.3)])  # The air stops mist first.
    wide, last = 1.75, 0.72  # Metres that a cell shows, and seconds.
    pixel = wide / size
    cells = []
    for k in range(frames):
        now = np.maximum((k + 0.5) / frames * last - start, 0)
        path = (1 - np.exp(-slow * now)) / slow
        x, z = place + sideways * path, upwards * path - 4.9 * now * path
        fall = upwards * np.exp(-slow * now) - 9.8 * now
        cover, light = np.zeros((size, size), np.float32), np.zeros((size, size), np.float32)
        for i in np.flatnonzero((now > 0) & (z > 0)):
            speed = np.hypot(sideways[i], fall[i]) + 1e-6
            ux, uz = sideways[i] / speed, fall[i] / speed
            across = max(large[i], pixel * 0.45)
            length = across * (1 + min(speed * 0.5, 1.4))
            column_at, row_at = (x[i] / wide + 0.5) * size, (0.9 - z[i] / wide) * size
            r = int(length / pixel * 2.2) + 1
            c0, c1, r0, r1 = max(int(column_at) - r, 0), min(int(column_at) + r + 1, size), max(int(row_at) - r, 0), min(int(row_at) + r + 1, size)
            if c0 >= c1 or r0 >= r1:
                continue
            dx, dz = (np.arange(c0, c1) + 0.5 - column_at) * pixel, (row_at - np.arange(r0, r1)[:, None] - 0.5) * pixel
            drop = thick[i] * np.exp(-(((dx * ux + dz * uz) / length) ** 2 + ((dx * uz - dz * ux) / across) ** 2)) * min(1, (large[i] / across) ** 2 * 1.6)
            cover[r0:r1, c0:c1] += drop
            light[r0:r1, c0:c1] += drop * (0.78 + 0.22 * np.sin(i * 2.4))
        # The water foams where it was hit.
        foam = 0.8 * smooth(k / 3) * (1 - smooth((k - 8) / 22))
        zs, xs = (0.9 - (np.arange(size) + 0.5) / size)[:, None] * wide, ((np.arange(size) + 0.5) / size - 0.5) * wide
        cover += foam * np.exp(-((zs / 0.016) ** 2)) * np.exp(-((xs / (0.2 + 0.011 * k)) ** 6))
        light += 0.85 * foam * np.exp(-((zs / 0.016) ** 2)) * np.exp(-((xs / (0.2 + 0.011 * k)) ** 6))
        shade = np.clip(light / np.maximum(cover, 1e-4), 0, 1) * (1 - 0.28 * smooth(cover / 5) * smooth(1 - zs / 0.35))
        rim = np.arange(size) + 0.5
        rim = smooth(np.minimum(rim, size - rim) / 7)
        alpha = (1 - np.exp(-1.05 * cover)) * rim * rim[:, None] ** 0.3 * (1 - smooth((k - frames * 0.8) / (frames * 0.2)))
        cells.append(np.dstack([shade, shade, shade, alpha]))
    save("splash", cells, 8, {"size": [wide] * frames, "middle": [0.4 * wide] * frames})


def spark(size=64):
    at = (np.arange(size) + 0.5) / size * 2 - 1
    x, y = np.meshgrid(at, -at)
    # A streak along +Y, brighter in front.
    line = np.exp(-((x / 0.13) ** 2)) * smooth((y + 0.95) / 1.3) * (1 - smooth((y - 0.72) / 0.22))
    core = np.exp(-((x / 0.055) ** 2)) * smooth((y + 0.6) / 1.2) * (1 - smooth((y - 0.68) / 0.2))
    save("spark", [np.dstack([np.ones_like(line), 0.55 + 0.4 * core, 0.16 + 0.55 * core, np.clip(line * 0.8 + core * 0.4, 0, 1)])], 1)


def ember(size=32):
    at = (np.arange(size) + 0.5) / size * 2 - 1
    x, y = np.meshgrid(at, -at)
    far = np.hypot(x, y)
    glow, core = np.exp(-((far / 0.42) ** 2)) * (1 - smooth((far - 0.7) / 0.28)), np.exp(-((far / 0.2) ** 2))
    save("ember", [np.dstack([np.ones_like(far), 0.38 + 0.5 * core, 0.08 + 0.35 * core, np.clip(glow * 0.75 + core * 0.3, 0, 1)])], 1)


def lump(size=64, frames=16):
    """A clod that turns over once: a rough ball, cut to facets, lit from above."""
    normals = rng.normal(size=(26, 3))
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    reach = rng.uniform(0.5, 0.78, len(normals))
    axis = np.array([0.5, 0.75, 0.43]) / np.linalg.norm([0.5, 0.75, 0.43])
    at = ((np.arange(size * 2) + 0.5) / (size * 2) * 2 - 1) * 1.02
    x, y = np.meshgrid(at, -at)
    cells = []
    for k in range(frames):
        angle = 2 * np.pi * k / frames
        turned = normals * np.cos(angle) + np.cross(axis, normals) * np.sin(angle) + np.outer(normals @ axis, axis) * (1 - np.cos(angle))
        # The body is what lies behind all the facets' planes: find where a look along -Z goes in and out.
        enter, leave, facet = np.full(x.shape, 9.0), np.full(x.shape, -9.0), np.zeros(x.shape, int)
        for i, (n, r) in enumerate(zip(turned, reach)):
            depth = (r - n[0] * x - n[1] * y) / (n[2] if abs(n[2]) > 1e-4 else 1e-4)
            if n[2] > 0:
                closer = depth < enter
                enter, facet = np.where(closer, depth, enter), np.where(closer, i, facet)
            else:
                leave = np.maximum(leave, depth)
        light = 0.42 + 0.58 * np.clip(turned[facet] @ (np.array([-0.35, 0.85, 0.4]) / 1.0), 0, 1)
        cover = (enter > leave).astype(np.float32)
        half = lambda values: values.reshape(size, 2, size, 2).mean((1, 3))
        cells.append(np.dstack([half(light * cover) / np.maximum(half(cover), 1e-3)] * 3 + [half(cover)]))
    save("lump", cells, 4)


splash()
spark()
ember()
lump()
