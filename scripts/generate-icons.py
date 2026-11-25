"""
Generates the app icon set from geometry (no external assets):
the "Dispensa" jar with three layers (bresaola, semola, olio) and the dashed goal line.

Usage: python scripts/generate-icons.py
Requires: numpy (PNG encoding is done with zlib, no Pillow needed).
"""
import os
import struct
import zlib

import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'images')

GROUND = (0x14, 0x10, 0x17)
INK = (0xF4, 0xEF, 0xE7)
LINE = (0x3A, 0x32, 0x40)
SURFACE = (0x1C, 0x17, 0x20)
BRESAOLA = (0xE0, 0x67, 0x7C)
SEMOLA = (0xE9, 0xB9, 0x49)
OLIO = (0x9D, 0xB2, 0x4C)

SS = 3  # supersampling factor


def write_png(path, rgba):
    h, w, _ = rgba.shape
    raw = b''.join(b'\x00' + rgba[y].astype(np.uint8).tobytes() for y in range(h))
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def rounded_rect_mask(h, w, x0, y0, x1, y1, r):
    yy, xx = np.mgrid[0:h, 0:w]
    inside = (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
    # carve the corners
    for cx, cy in ((x0 + r, y0 + r), (x1 - r, y0 + r), (x0 + r, y1 - r), (x1 - r, y1 - r)):
        corner = ((xx < x0 + r) | (xx >= x1 - r)) & ((yy < y0 + r) | (yy >= y1 - r))
        near = (np.abs(xx - cx) <= r) & (np.abs(yy - cy) <= r)
        outside = (xx - cx) ** 2 + (yy - cy) ** 2 > r * r
        inside &= ~(corner & near & outside)
    return inside


def render(size, scale, background, monochrome=False):
    """scale: jar height as a fraction of the canvas."""
    n = size * SS
    img = np.zeros((n, n, 4), dtype=np.float64)
    if background is not None:
        img[..., :3] = background
        img[..., 3] = 255

    jar_h = n * scale
    jar_w = jar_h * 0.56
    x0 = (n - jar_w) / 2
    y0 = (n - jar_h) / 2
    x1, y1 = x0 + jar_w, y0 + jar_h
    r = jar_w * 0.2
    stroke = jar_w * 0.055

    def paint(mask, color, alpha=255):
        img[mask, :3] = color
        img[mask, 3] = alpha

    outer = rounded_rect_mask(n, n, x0, y0, x1, y1, r)
    inner = rounded_rect_mask(n, n, x0 + stroke, y0 + stroke, x1 - stroke, y1 - stroke, r - stroke)
    ink = (255, 255, 255) if monochrome else INK

    if not monochrome:
        paint(inner, SURFACE)
    # layers, bottom-up, clipped to the inner shape
    inner_h = (y1 - stroke) - (y0 + stroke)
    yy = np.mgrid[0:n, 0:n][0]
    bottom = y1 - stroke
    shares = [(0.18, BRESAOLA), (0.30, SEMOLA), (0.22, OLIO)]
    acc = 0.0
    for share, color in shares:
        top = bottom - inner_h * (acc + share)
        band = inner & (yy >= top) & (yy < bottom - inner_h * acc)
        if monochrome:
            # monochrome icon: layers as solid fill with thin gaps between them
            gap = inner_h * 0.025
            band = inner & (yy >= top + gap) & (yy < bottom - inner_h * acc)
            paint(band, ink)
        else:
            paint(band, color)
        acc += share
    # dashed goal line
    goal_y = bottom - inner_h * 0.86
    dash = jar_w * 0.12
    xx = np.mgrid[0:n, 0:n][1]
    line_t = jar_w * 0.035
    dashes = ((xx - x0) // dash) % 2 == 0
    goal = inner & (np.abs(yy - goal_y) <= line_t / 2) & dashes
    paint(goal, ink)
    # jar outline
    paint(outer & ~inner, ink if monochrome else LINE if background is None else ink)

    # downsample (box filter) for anti-aliasing
    out = img.reshape(size, SS, size, SS, 4).mean(axis=(1, 3))
    # un-premultiply-ish: keep colour where alpha > 0
    return out


def main():
    os.makedirs(ROOT, exist_ok=True)
    write_png(os.path.join(ROOT, 'icon.png'), render(1024, 0.62, GROUND))
    # Adaptive icon: foreground inside the 66% safe zone, transparent background
    write_png(os.path.join(ROOT, 'android-icon-foreground.png'), render(1024, 0.46, None))
    bg = np.zeros((1024, 1024, 4))
    bg[..., :3] = GROUND
    bg[..., 3] = 255
    write_png(os.path.join(ROOT, 'android-icon-background.png'), bg)
    write_png(os.path.join(ROOT, 'android-icon-monochrome.png'), render(1024, 0.46, None, monochrome=True))
    write_png(os.path.join(ROOT, 'splash-icon.png'), render(512, 0.8, None))
    write_png(os.path.join(ROOT, 'favicon.png'), render(96, 0.7, GROUND))
    print('icons written to', os.path.abspath(ROOT))


if __name__ == '__main__':
    main()
