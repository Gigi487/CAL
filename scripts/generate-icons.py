"""
Generates the app icon set from geometry (no external assets).

The icon is the "Dispensa" jar drawn as a real pantry jar: a wide glass body with
rounded shoulders, a mozzarella rim and a semola lid. Inside, the three macro layers
(bresaola, semola, olio) sit bottom-up with gently waved tops, as if just poured, under
the dashed goal line. Flat shapes only, in the app palette (DESIGN.md).

Usage: python scripts/generate-icons.py
Requires: numpy (PNG encoding is done with zlib, no Pillow needed).
"""
import math
import os
import struct
import zlib

import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'images')

GROUND = (0x14, 0x10, 0x17)
INK = (0xF4, 0xEF, 0xE7)
SURFACE = (0x1C, 0x17, 0x20)
BRESAOLA = (0xE0, 0x67, 0x7C)
SEMOLA = (0xE9, 0xB9, 0x49)
OLIO = (0x9D, 0xB2, 0x4C)
WHITE = (0xFF, 0xFF, 0xFF)

SS = 3  # supersampling factor


def write_png(path, rgba):
    h, w, _ = rgba.shape
    data = np.clip(np.rint(rgba), 0, 255).astype(np.uint8)
    raw = b''.join(b'\x00' + data[y].tobytes() for y in range(h))

    def chunk(tag, payload):
        return struct.pack('>I', len(payload)) + tag + payload + struct.pack('>I', zlib.crc32(tag + payload) & 0xFFFFFFFF)

    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def rrect(xx, yy, x0, y0, x1, y1, r_top, r_bottom):
    """Rounded rectangle with its own radius for the top and the bottom corners."""
    inside = (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
    for cx, cy, r, top in ((x0 + r_top, y0 + r_top, r_top, True), (x1 - r_top, y0 + r_top, r_top, True), (x0 + r_bottom, y1 - r_bottom, r_bottom, False), (x1 - r_bottom, y1 - r_bottom, r_bottom, False)):
        if r <= 0:
            continue
        in_x = (xx < cx) if cx < (x0 + x1) / 2 else (xx > cx)
        in_y = (yy < cy) if top else (yy > cy)
        outside = (xx - cx) ** 2 + (yy - cy) ** 2 > r * r
        inside &= ~(in_x & in_y & outside)
    return inside


def render(size, scale, background, monochrome=False):
    """scale: jar height (lid included) as a fraction of the canvas."""
    n = size * SS
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    rgb = np.zeros((n, n, 3), dtype=np.float32)
    alpha = np.zeros((n, n), dtype=np.float32)
    if background is not None:
        rgb[...] = background
        alpha[...] = 255

    def paint(mask, color):
        rgb[mask] = color
        alpha[mask] = 255

    ink = WHITE if monochrome else INK
    H = n * scale
    W = H * 0.84
    cx = n / 2
    top = (n - H) / 2
    stroke = W * 0.06

    # Lid, then the rim (the glass neck), then the body.
    lid_h = H * 0.14
    lid_w = W * 0.68
    lid = rrect(xx, yy, cx - lid_w / 2, top, cx + lid_w / 2, top + lid_h, lid_h * 0.34, lid_h * 0.22)
    rim_top = top + lid_h + H * 0.025
    rim_h = H * 0.095
    rim_w = W * 0.50
    shoulder = W * 0.27
    rim = rrect(xx, yy, cx - rim_w / 2, rim_top, cx + rim_w / 2, rim_top + rim_h, rim_h * 0.3, 0)
    # The rim sinks into the body outline so neck and shoulders join without a step.
    body_top = rim_top + rim_h - stroke
    bx0, bx1, by1 = cx - W / 2, cx + W / 2, top + H
    body = rrect(xx, yy, bx0, body_top, bx1, by1, shoulder, W * 0.22)
    inner = rrect(xx, yy, bx0 + stroke, body_top + stroke, bx1 - stroke, by1 - stroke, shoulder - stroke, W * 0.22 - stroke)

    if not monochrome:
        paint(inner, SURFACE)

    # Layers bottom-up. Each top edge is a soft wave, the poured surface the highest.
    inner_top, inner_bottom = body_top + stroke, by1 - stroke
    inner_h = inner_bottom - inner_top
    waves = [
        (0.24, BRESAOLA, 0.010, 0.4),
        (0.47, SEMOLA, 0.013, 2.1),
        (0.63, OLIO, 0.018, 3.6),
    ]
    period = W * 0.62
    below = inner_bottom + 1
    gap = inner_h * 0.03 if monochrome else 0
    for level, color, amp, phase in waves:
        edge = inner_bottom - inner_h * level + inner_h * amp * np.sin(2 * math.pi * (xx - bx0) / period + phase)
        band = inner & (yy >= edge + gap) & (yy < below)
        paint(band, ink if monochrome else color)
        below = edge

    # The dashed goal line: three dashes with round ends, inset from the walls.
    goal_y = inner_bottom - inner_h * 0.82
    t = W * 0.05
    span_x0, span_x1 = bx0 + stroke + W * 0.13, bx1 - stroke - W * 0.13
    dash_n, gap_ratio = 3, 0.55
    dash_w = (span_x1 - span_x0) / (dash_n + (dash_n - 1) * gap_ratio)
    for i in range(dash_n):
        d0 = span_x0 + i * dash_w * (1 + gap_ratio)
        paint(rrect(xx, yy, d0, goal_y - t / 2, d0 + dash_w, goal_y + t / 2, t / 2, t / 2), ink)

    # Glass outline, rim and lid on top.
    paint(body & ~inner, ink)
    paint(rim, ink)
    paint(lid, ink if monochrome else SEMOLA)

    out = np.concatenate([rgb, alpha[..., None]], axis=-1)
    # Box-filter downsampling; colour is averaged with alpha weights so edges stay clean on transparency.
    out = out.reshape(size, SS, size, SS, 4)
    a = out[..., 3].mean(axis=(1, 3))
    weighted = (out[..., :3] * out[..., 3:4]).sum(axis=(1, 3)) / np.maximum(out[..., 3:4].sum(axis=(1, 3)), 1e-6)
    return np.concatenate([weighted, a[..., None]], axis=-1)


def main():
    os.makedirs(ROOT, exist_ok=True)
    write_png(os.path.join(ROOT, 'icon.png'), render(1024, 0.64, GROUND))
    # Adaptive icon: foreground inside the 66 dp safe circle, on its own background layer.
    write_png(os.path.join(ROOT, 'android-icon-foreground.png'), render(1024, 0.48, None))
    bg = np.zeros((1024, 1024, 4), dtype=np.float32)
    bg[..., :3] = GROUND
    bg[..., 3] = 255
    write_png(os.path.join(ROOT, 'android-icon-background.png'), bg)
    write_png(os.path.join(ROOT, 'android-icon-monochrome.png'), render(1024, 0.48, None, monochrome=True))
    write_png(os.path.join(ROOT, 'splash-icon.png'), render(512, 0.8, None))
    write_png(os.path.join(ROOT, 'favicon.png'), render(96, 0.74, GROUND))
    print('icons written to', os.path.abspath(ROOT))


if __name__ == '__main__':
    main()
