#!/usr/bin/env python3
"""示範模式（EXPO_PUBLIC_DEMO=1）用的範例照片：程式畫的風景／漸層，沒有真人。
輸出 mobile/assets/demo/photo-1.jpg … photo-8.jpg（720×720 JPEG）。需要 Pillow：
    python3 mobile/scripts/gen-demo-photos.py
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

S = 720
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "demo")


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def vgrad(top, bottom, h=S, w=S, stops=None):
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / (h - 1)
        if stops:
            for i in range(len(stops) - 1):
                (t0, c0), (t1, c1) = stops[i], stops[i + 1]
                if t0 <= t <= t1:
                    col = lerp(c0, c1, (t - t0) / max(1e-6, t1 - t0))
                    break
        else:
            col = lerp(top, bottom, t)
        d.line([(0, y), (w, y)], fill=col)
    return img


def ridge(d, base, amp, color, seed, freq=3.0):
    rnd = random.Random(seed)
    phases = [rnd.random() * 6.28 for _ in range(4)]
    pts = [(0, S)]
    for x in range(0, S + 8, 8):
        y = base
        for k, ph in enumerate(phases):
            y -= amp / (k + 1) * math.sin(x / S * freq * (k + 1) * 3.14 + ph)
        pts.append((x, y))
    pts.append((S, S))
    d.polygon(pts, fill=color)


def glow(img, cx, cy, r, color, alpha=170):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (alpha,))
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.6))
    img.paste(layer, (0, 0), layer)
    ImageDraw.Draw(img).ellipse([cx - r * 0.45, cy - r * 0.45, cx + r * 0.45, cy + r * 0.45], fill=color)


def sunrise_sea():
    img = vgrad(None, None, stops=[(0, (255, 183, 120)), (0.45, (255, 214, 170)), (0.58, (120, 170, 215)), (1, (30, 80, 140))])
    glow(img, 360, 400, 120, (255, 236, 190))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 418, S, S], fill=(56, 112, 170))
    for i in range(26):
        y = 430 + i * 11
        w = 40 + i * 9
        d.line([(360 - w, y), (360 + w, y)], fill=(255, 220, 170), width=2)
    return img


def mountains():
    img = vgrad((150, 200, 240), (230, 240, 250))
    glow(img, 520, 170, 70, (255, 250, 230), 120)
    d = ImageDraw.Draw(img)
    ridge(d, 360, 90, (120, 150, 190), 1, 2.2)
    ridge(d, 450, 70, (80, 115, 160), 2, 2.8)
    ridge(d, 560, 50, (50, 85, 120), 3, 3.5)
    return img


def forest():
    img = vgrad((200, 230, 210), (90, 150, 120))
    d = ImageDraw.Draw(img)
    rnd = random.Random(7)
    for layer, (col, base, size) in enumerate([((110, 165, 135), 430, 70), ((70, 130, 100), 520, 95), ((40, 90, 70), 640, 120)]):
        for _ in range(14):
            x = rnd.randint(-40, S + 40)
            h = size * (0.8 + rnd.random() * 0.6)
            d.polygon([(x, base - h * 2), (x - h * 0.55, base + 20), (x + h * 0.55, base + 20)], fill=col)
        d.rectangle([0, base + 10, S, S], fill=col)
    return img.filter(ImageFilter.SMOOTH)


def dunes():
    img = vgrad((255, 200, 150), (255, 235, 200))
    glow(img, 200, 200, 80, (255, 245, 220), 140)
    d = ImageDraw.Draw(img)
    ridge(d, 420, 40, (230, 160, 100), 11, 1.6)
    ridge(d, 520, 45, (210, 130, 80), 12, 1.9)
    ridge(d, 630, 35, (180, 105, 65), 13, 2.3)
    return img


def night_sky():
    img = vgrad(None, None, stops=[(0, (15, 20, 60)), (0.7, (60, 50, 120)), (1, (140, 90, 140))])
    d = ImageDraw.Draw(img)
    rnd = random.Random(3)
    for _ in range(220):
        x, y = rnd.randint(0, S), rnd.randint(0, 520)
        r = rnd.choice([1, 1, 1, 2])
        b = rnd.randint(170, 255)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(b, b, 255))
    glow(img, 540, 150, 46, (250, 245, 220), 120)
    ridge(d, 600, 50, (25, 25, 50), 5, 2.4)
    return img


def lake():
    img = vgrad((170, 215, 245), (220, 240, 250), h=S)
    d = ImageDraw.Draw(img)
    ridge(d, 380, 80, (90, 140, 120), 21, 2.5)
    top = img.crop((0, 0, S, 400))
    refl = top.transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(3))
    refl = Image.blend(refl, Image.new("RGB", refl.size, (80, 140, 190)), 0.35)
    img.paste(refl.crop((0, 0, S, S - 400)), (0, 400))
    for i in range(12):
        y = 420 + i * 25
        d.line([(80 + i * 7, y), (S - 80 - i * 11, y)], fill=(235, 245, 255), width=1)
    return img


def warm_desk():
    # 抽象的「桌上的咖啡」：暖色漸層＋圓形杯子俯視
    img = vgrad((245, 225, 200), (215, 180, 150))
    d = ImageDraw.Draw(img)
    for i in range(0, S, 48):
        d.line([(0, i), (S, i + 30)], fill=(225, 195, 165), width=3)
    d.rounded_rectangle([90, 120, 360, 540], 18, fill=(252, 250, 245))
    for i in range(9):
        d.line([(120, 170 + i * 38), (330 - (i % 3) * 40, 170 + i * 38)], fill=(190, 200, 215), width=6)
    d.ellipse([410, 300, 630, 520], fill=(255, 255, 255))
    d.ellipse([435, 325, 605, 495], fill=(120, 75, 45))
    d.ellipse([480, 370, 560, 450], fill=(170, 115, 75))
    d.ellipse([615, 385, 665, 435], outline=(255, 255, 255), width=14)
    return img.filter(ImageFilter.SMOOTH_MORE)


def city_dusk():
    img = vgrad(None, None, stops=[(0, (90, 110, 190)), (0.55, (240, 150, 160)), (1, (255, 200, 150))])
    d = ImageDraw.Draw(img)
    rnd = random.Random(9)
    x = 0
    while x < S:
        w = rnd.randint(40, 90)
        h = rnd.randint(140, 380)
        d.rectangle([x, S - h, x + w, S], fill=(50, 45, 80))
        for wy in range(S - h + 16, S - 10, 26):
            for wx in range(x + 8, x + w - 8, 18):
                if rnd.random() < 0.45:
                    d.rectangle([wx, wy, wx + 7, wy + 10], fill=(255, 220, 140))
        x += w + rnd.randint(2, 10)
    return img


SCENES = [sunrise_sea, mountains, forest, dunes, night_sky, lake, warm_desk, city_dusk]

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for i, fn in enumerate(SCENES, 1):
        p = os.path.join(OUT, f"photo-{i}.jpg")
        fn().save(p, "JPEG", quality=80, optimize=True, progressive=True)
        print(p, os.path.getsize(p))
