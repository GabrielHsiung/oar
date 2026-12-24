"""
介紹頁用的「像照片」的圖（程式畫的，沒有人臉）：
景深模糊、光暈、暗角、底片顆粒、色調曲線，讓它看起來像手機隨手拍。
python3 -I gen.py <輸出資料夾>
"""
import sys, os, math
import numpy as np
import cv2

S = 900
rng = np.random.default_rng(7)
out = sys.argv[1]
os.makedirs(out, exist_ok=True)

def noise(h, w, scale, octaves=4, seed=0):
    r = np.random.default_rng(seed)
    acc = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        sh, sw = max(2, int(h / scale * 2 ** o)), max(2, int(w / scale * 2 ** o))
        n = r.random((sh, sw)).astype(np.float32)
        acc += cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC) * amp
        tot += amp; amp *= 0.5
    return acc / tot

def lerp(a, b, t):
    return a + (b - a) * t

def col(hexs):
    h = hexs.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255

def vgrad(h, w, stops):
    """stops: [(pos, hex)] 從上到下"""
    y = np.linspace(0, 1, h)[:, None]
    img = np.zeros((h, w, 3), np.float32)
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        m = ((y >= p0) & (y <= p1)).astype(np.float32)
        t = np.clip((y - p0) / max(1e-6, p1 - p0), 0, 1)
        img += m[..., None] * (col(c0) * (1 - t[..., None]) + col(c1) * t[..., None])
    return np.clip(img, 0, 1) * np.ones((1, w, 1), np.float32)

def blur(img, k):
    if k <= 0: return img
    k = int(k) | 1
    return cv2.GaussianBlur(img, (k, k), 0)

def glow(img, cx, cy, r, color, strength=0.8):
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    g = np.exp(-d ** 2)[..., None] * strength
    return img * (1 - g) + col(color) * g + g * 0.15

def screen(img, layer, a=1.0):
    return 1 - (1 - img) * (1 - layer * a)

def finish(img, name, vignette=0.35, grain=0.035, warm=0.0, bloom=0.25, sat=1.05, contrast=1.06):
    h, w = img.shape[:2]
    img = np.clip(img, 0, 1)
    # bloom
    bright = np.clip(img - 0.72, 0, 1) * 2.5
    img = screen(img, blur(bright, S // 12 * 2 + 1), bloom)
    # 色調：S 曲線＋暖色
    img = np.clip((img - 0.5) * contrast + 0.5, 0, 1)
    img = img * img * (3 - 2 * img) * 0.35 + img * 0.65
    if warm:
        img[..., 0] *= 1 + warm; img[..., 2] *= 1 - warm * 0.8
    g = img.mean(axis=2, keepdims=True)
    img = g + (img - g) * sat
    # 暗角
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    img *= (1 - vignette * np.clip(d - 0.35, 0, 1) ** 1.6)[..., None]
    # 顆粒（亮度＋一點色彩）
    n = rng.normal(0, grain, (h, w, 1)).astype(np.float32) + rng.normal(0, grain * 0.35, (h, w, 3)).astype(np.float32)
    img = np.clip(img + n * (0.6 + 0.4 * (1 - img)), 0, 1)
    out8 = (img * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(os.path.join(out, name), cv2.cvtColor(out8, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 84])
    print(name)

def ellipse_mask(h, w, cx, cy, rx, ry, angle=0, soft=2):
    m = np.zeros((h, w), np.float32)
    cv2.ellipse(m, (int(cx), int(cy)), (int(rx), int(ry)), angle, 0, 360, 1.0, -1, cv2.LINE_AA)
    return blur(m, soft * 2 + 1) if soft else m

def poly_mask(h, w, pts, soft=2):
    m = np.zeros((h, w), np.float32)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 1.0, cv2.LINE_AA)
    return blur(m, soft * 2 + 1) if soft else m

def paint(img, mask, color, a=1.0):
    c = col(color) if isinstance(color, str) else color
    m = mask[..., None] * a
    return img * (1 - m) + c * m

# ───────────────────────────── 1. 早上的咖啡＋筆記本（俯拍、木桌） ─────────────────────────────
def coffee():
    h = w = S
    # 木紋：沿 x 拉長的噪聲
    base = noise(h, w, 260, 5, 1)
    grain_n = cv2.resize(rng.random((h // 2, 12)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    rings = np.sin((np.arange(w)[None, :] * 0.045 + base * 14 + grain_n * 3)) * 0.5 + 0.5
    wood = vgrad(h, w, [(0, '#b7825a'), (1, '#8c5a3a')])
    wood = wood * (0.82 + 0.18 * rings[..., None]) * (0.9 + 0.2 * base[..., None])
    # 木板縫
    for x in (300, 610):
        wood[:, x - 2:x + 2] *= 0.55
    img = wood
    # 窗光（左上斜斜的亮帶＋窗框影子）
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    band = np.clip(1 - np.abs((xx * 0.8 + yy) - 520) / 420, 0, 1) ** 1.5
    img = img * (0.78 + 0.5 * band[..., None])
    # 筆記本（右下、略斜）
    nb = poly_mask(h, w, [(420, 380), (860, 330), (900, 840), (470, 900)], 1)
    sh = blur(poly_mask(h, w, [(440, 400), (880, 350), (920, 860), (490, 920)], 0), 61)
    img = img * (1 - sh[..., None] * 0.45)
    img = paint(img, nb, '#f7f3ea')
    # 筆記本橫線＋手寫
    for i in range(12):
        y0 = 420 + i * 38
        line = np.zeros((h, w), np.float32)
        cv2.line(line, (440, y0 + 10 - i // 3), (880, y0 - 40 + 10 - i // 3 + int(0.02 * 0)), 1, 1, cv2.LINE_AA)
        img = paint(img, line * nb, '#a9c4dd', 0.6)
    ink = np.zeros((h, w), np.float32)
    r2 = np.random.default_rng(3)
    for i in range(7):
        y0 = 452 + i * 38
        x = 470
        while x < 820 - (i == 6) * 200:
            ww = int(r2.integers(18, 60))
            pts = np.array([(x + t, y0 - (x + t - 440) * 0.115 + math.sin(t * 0.5) * 3 - 6) for t in range(0, ww, 3)], np.int32)
            cv2.polylines(ink, [pts], False, 1, 2, cv2.LINE_AA)
            x += ww + int(r2.integers(10, 22))
    img = paint(img, ink * nb, '#2d3a55', 0.85)
    # 筆
    pen = poly_mask(h, w, [(372, 864), (398, 838), (712, 552), (686, 578)], 1)
    img = img * (1 - blur(poly_mask(h, w, [(392, 878), (410, 862), (716, 578), (700, 592)], 0), 21)[..., None] * 0.4)
    img = paint(img, pen, '#1f95f2')
    img = paint(img, poly_mask(h, w, [(380, 860), (395, 845), (410, 860), (392, 875)], 1), '#d8d8d8')
    # 咖啡杯（左上）：杯碟、杯子、咖啡、拉花
    cx, cy = 270, 330
    img = img * (1 - blur(ellipse_mask(h, w, cx + 30, cy + 40, 200, 190), 81)[..., None] * 0.5)
    img = paint(img, ellipse_mask(h, w, cx, cy, 190, 185, 0, 2), '#f1efe9')
    img = paint(img, ellipse_mask(h, w, cx, cy, 175, 170, 0, 6), '#e2ded6', 0.6)
    img = img * (1 - blur(ellipse_mask(h, w, cx + 16, cy + 20, 128, 126), 41)[..., None] * 0.35)
    img = paint(img, ellipse_mask(h, w, cx, cy, 130, 128, 0, 2), '#fbfaf7')
    # 把手
    img = paint(img, ellipse_mask(h, w, cx + 150, cy + 10, 42, 26, 10, 2), '#f6f4ef')
    img = paint(img, ellipse_mask(h, w, cx + 150, cy + 10, 24, 12, 10, 2), '#d9d3c9')
    cof = ellipse_mask(h, w, cx, cy, 108, 106, 0, 2)
    cofc = vgrad(h, w, [(0, '#6b3f22'), (1, '#4a2914')])
    img = img * (1 - cof[..., None]) + cofc * cof[..., None]
    # 拉花（愛心）
    heart = np.zeros((h, w), np.float32)
    cv2.circle(heart, (cx - 22, cy - 12), 30, 1, -1, cv2.LINE_AA)
    cv2.circle(heart, (cx + 22, cy - 12), 30, 1, -1, cv2.LINE_AA)
    cv2.fillPoly(heart, [np.array([(cx - 50, cy - 2), (cx + 50, cy - 2), (cx, cy + 52)], np.int32)], 1, cv2.LINE_AA)
    crema = blur(heart, 9) * cof
    img = paint(img, crema, '#e8d2b4', 0.92)
    img = paint(img, blur(ellipse_mask(h, w, cx - 40, cy - 50, 40, 18, -30, 0), 21) * cof, '#ffffff', 0.25)
    # 杯緣高光
    rim = np.zeros((h, w), np.float32)
    cv2.ellipse(rim, (cx, cy), (128, 126), 0, 200, 290, 1, 4, cv2.LINE_AA)
    img = paint(img, blur(rim, 7), '#ffffff', 0.8)
    # 盆栽葉子一角（右上，失焦）
    leaf = np.zeros((h, w), np.float32)
    for (a, l) in [(200, 260), (230, 300), (255, 240), (280, 200)]:
        x2 = int(900 + l * math.cos(math.radians(a))); y2 = int(-40 - l * math.sin(math.radians(a)) * -1)
        cv2.ellipse(leaf, ((900 + x2) // 2, (y2 - 40) // 2 + 40), (l // 2, 46), -a, 0, 360, 1, -1, cv2.LINE_AA)
    leaf = blur(leaf, 41)
    img = paint(img, leaf, '#2f7a46', 0.95)
    img = paint(img, leaf * noise(h, w, 80, 3, 9), '#7cc27a', 0.4)
    img = glow(img, 120, 80, 420, '#fff2d8', 0.25)
    finish(img, 'p1-coffee.jpg', vignette=0.45, warm=0.05)

# ───────────────────────────── 2. 清晨的跑道（低角度透視、逆光） ─────────────────────────────
def track():
    h = w = S
    horizon = 360
    img = vgrad(h, w, [(0, '#8fb9e6'), (0.28, '#f6c99a'), (0.4, '#ffd9a8'), (1, '#ffd9a8')])
    # 遠方樹林（失焦）
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    tree_line = horizon - 70 - noise(1, w, 60, 4, 4)[0] * 120
    trees = (yy < horizon + 4) & (yy > tree_line[None, :])
    tm = blur(trees.astype(np.float32), 15)
    img = paint(img, tm, '#55705a', 0.9)
    img = paint(img, tm * noise(h, w, 40, 3, 5), '#8aa06f', 0.35)
    # 太陽＋光暈（在樹林後方）
    img = glow(img, 640, horizon - 40, 240, '#fff1c9', 0.85)
    img = glow(img, 640, horizon - 40, 70, '#ffffff', 0.9)
    # 跑道（紅色，透視）
    vx = 640
    track_poly = [(vx - 40, horizon), (vx + 60, horizon), (w + 600, h), (-500, h)]
    tmask = poly_mask(h, w, track_poly, 1)
    tex = noise(h, w, 6, 2, 11)
    red = vgrad(h, w, [(0, '#b85a45'), (1, '#c4503a')]) * (0.85 + 0.25 * tex[..., None])
    # 遠處偏亮偏霧
    fog = np.clip(1 - (yy - horizon) / (h - horizon), 0, 1) ** 2
    red = red * (1 - fog[..., None] * 0.5) + col('#f0c5a5') * fog[..., None] * 0.5
    img = img * (1 - tmask[..., None]) + red * tmask[..., None]
    # 白色分道線
    lines = np.zeros((h, w), np.float32)
    for k in np.linspace(-1.6, 1.8, 7):
        x_b = vx + k * 700
        cv2.line(lines, (int(vx + k * 10), horizon), (int(x_b), h), 1, 1, cv2.LINE_AA)
    thick = np.clip((yy - horizon) / (h - horizon), 0, 1)
    lines = cv2.dilate(lines, np.ones((3, 3), np.uint8)) * (0.3 + thick * 0.7)
    lines = blur(lines * tmask, 3)
    img = paint(img, np.clip(lines * 1.6, 0, 1), '#fff7ee', 0.9)
    # 跑道號碼（近處）
    num = np.zeros((h, w), np.uint8)
    cv2.putText(num, '3', (520, 820), cv2.FONT_HERSHEY_DUPLEX, 3.2, 255, 10, cv2.LINE_AA)
    numf = cv2.warpPerspective(num, cv2.getPerspectiveTransform(np.float32([[480, 700], [640, 700], [640, 840], [480, 840]]), np.float32([[470, 740], [640, 740], [700, 860], [420, 860]])), (w, h)).astype(np.float32) / 255
    img = paint(img, blur(numf, 3), '#fff7ee', 0.8)
    # 逆光光條
    rays = np.zeros((h, w), np.float32)
    for a in np.linspace(-0.9, 0.9, 9):
        cv2.line(rays, (640, horizon - 40), (int(640 + math.sin(a) * 1400), int(horizon - 40 + math.cos(a) * 1400)), 1, 26, cv2.LINE_AA)
    rays = blur(rays, 81) * np.clip((yy - horizon + 40) / 500, 0, 1) * 0.18
    img = screen(img, rays[..., None] * col('#fff0cc'))
    # 前景景深：最下面模糊
    near = np.clip((yy - 700) / 200, 0, 1)[..., None]
    img = img * (1 - near) + blur(img, 31) * near
    # 鏡頭光斑
    for (x, y, r, a) in [(520, 470, 26, 0.15), (430, 560, 44, 0.1), (300, 700, 70, 0.07)]:
        img = screen(img, ellipse_mask(h, w, x, y, r, r, 0, 6)[..., None] * col('#ffd59a'), a)
    finish(img, 'p2-track.jpg', vignette=0.4, warm=0.04, bloom=0.4)

# ───────────────────────────── 3. 山頂雲海（抵達） ─────────────────────────────
def summit():
    h = w = S
    img = vgrad(h, w, [(0, '#6d93c9'), (0.35, '#f2b98f'), (0.5, '#ffd6a3'), (1, '#ffe3bf')])
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = glow(img, 300, 410, 260, '#fff0cf', 0.8)
    img = glow(img, 300, 410, 60, '#ffffff', 0.95)
    def ridge(base, amp, scale, seed):
        n = noise(1, w, scale, 5, seed)[0]
        return base - n * amp
    layers = [(430, 120, 200, 21, '#9aa7c4', 0.0), (490, 150, 160, 22, '#7d87ab', 0.0), (560, 110, 130, 23, '#5f6a8f', 0.0)]
    for base, amp, scale, seed, cc, _ in layers:
        r = ridge(base, amp, scale, seed)
        m = blur((yy > r[None, :]).astype(np.float32), 5)
        img = paint(img, m, cc, 0.95)
        # 雲海：在每層山腳
        cloud = noise(h, w, 90, 5, seed + 50)
        band = np.exp(-((yy - (base + 30)) / 40) ** 2)
        cm = np.clip((cloud - 0.45) * 3, 0, 1) * band
        img = screen(img, blur(cm, 21)[..., None] * col('#fff3e6'), 0.85)
    # 前景岩石（暗、清楚）＋插旗
    r = ridge(700, 140, 220, 31)
    rock = blur((yy > r[None, :]).astype(np.float32), 3)
    rt = noise(h, w, 30, 4, 32)
    img = img * (1 - rock[..., None]) + (col('#4a4f68') * (0.7 + 0.45 * rt[..., None]) * (1 - 0.35 * np.clip((yy - 700) / 200, 0, 1)[..., None])) * rock[..., None]
    rim = np.clip(blur(rock, 9) - rock * 0.9, 0, 1)
    img = screen(img, rim[..., None] * col('#ffcf9c'), 0.6)
    # 旗子（剪影＋布料）
    px = 660; py = int(r[px]) + 6
    pole = np.zeros((h, w), np.float32); cv2.line(pole, (px, py), (px + 6, py - 240), 1, 5, cv2.LINE_AA)
    img = paint(img, pole, '#20222e')
    flag = poly_mask(h, w, [(px + 6, py - 238), (px + 120, py - 222), (px + 100, py - 186), (px + 112, py - 160), (px + 4, py - 170)], 1)
    img = paint(img, flag, '#ff6b5e')
    img = paint(img, flag * np.clip((xx - px) / 120, 0, 1), '#c2372b', 0.45)
    # 背包（剪影，靠在旗杆旁）
    # 飛鳥
    for (bx, by, s) in [(470, 300, 1), (500, 285, 0.7), (540, 310, 0.8)]:
        b = np.zeros((h, w), np.float32)
        cv2.ellipse(b, (int(bx - 8 * s), by), (int(9 * s), int(5 * s)), 0, 200, 340, 1, 2, cv2.LINE_AA)
        cv2.ellipse(b, (int(bx + 8 * s), by), (int(9 * s), int(5 * s)), 0, 200, 340, 1, 2, cv2.LINE_AA)
        img = paint(img, b, '#3b3d52', 0.8)
    finish(img, 'p3-summit.jpg', vignette=0.38, warm=0.03, bloom=0.35)

# ───────────────────────────── 4. 夜裡寫程式（筆電螢幕光、散景） ─────────────────────────────
def laptop():
    h = w = S
    img = vgrad(h, w, [(0, '#141a2c'), (0.6, '#1d2438'), (1, '#2a2522')])
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # 背景散景燈（暖色＋藍色）
    r2 = np.random.default_rng(12)
    bok = np.zeros((h, w, 3), np.float32)
    for i in range(26):
        x, y = r2.integers(0, w), r2.integers(30, 420)
        rr = int(r2.integers(16, 46))
        c = col(['#ffcc7a', '#ff9f6b', '#7fb8ff', '#ffe3a3'][i % 4])
        m = ellipse_mask(h, w, x, y, rr, rr, 0, 4)
        ring = np.clip(m - ellipse_mask(h, w, x, y, rr * 0.8, rr * 0.8, 0, 6), 0, 1)
        bok += (m * 0.35 + ring * 0.25)[..., None] * c * float(r2.uniform(0.4, 1))
    img = screen(img, np.clip(bok, 0, 1), 0.9)
    # 桌面（木頭，暗）
    desk = (yy > 600).astype(np.float32)
    dt = noise(h, w, 200, 4, 13)
    dcol = col('#3a2a20') * (0.8 + 0.4 * dt[..., None])
    img = img * (1 - desk[..., None]) + dcol * desk[..., None]
    # 筆電：底座＋螢幕（透視）
    base = poly_mask(h, w, [(170, 640), (730, 640), (860, 800), (40, 800)], 1)
    img = paint(img, base, '#a8adb8')
    img = paint(img, poly_mask(h, w, [(260, 660), (640, 660), (700, 740), (200, 740)], 1), '#8d929e', 0.8)
    # 鍵盤格
    kb = np.zeros((h, w), np.float32)
    for row in range(4):
        y0 = 668 + row * 18
        x0 = 262 - row * 15; x1 = 638 + row * 15
        for k in range(14):
            kx = int(x0 + (x1 - x0) * k / 14)
            cv2.rectangle(kb, (kx + 2, y0), (kx + int((x1 - x0) / 14) - 2, y0 + 12), 1, -1, cv2.LINE_AA)
    img = paint(img, blur(kb, 1), '#2b2e36', 0.85)
    screenm = poly_mask(h, w, [(190, 230), (710, 230), (730, 640), (170, 640)], 1)
    img = paint(img, screenm, '#2b2f38')
    inner = poly_mask(h, w, [(208, 248), (692, 248), (710, 622), (190, 622)], 1)
    scol = vgrad(h, w, [(0.2, '#1b2233'), (0.7, '#151b29')])
    img = img * (1 - inner[..., None]) + scol * inner[..., None]
    # 程式碼行
    code = np.zeros((h, w, 3), np.float32)
    colors = [col('#84cbff'), col('#8fe0b6'), col('#ffcc1a'), col('#ff6b5e'), col('#e6edf7')]
    r3 = np.random.default_rng(5)
    y = 280; indent = 0
    while y < 600:
        indent = int(np.clip(indent + r3.integers(-1, 2), 0, 3))
        x = 236 + indent * 34
        for seg in range(int(r3.integers(1, 4))):
            ww = int(r3.integers(30, 120))
            if x + ww > 670: break
            m = np.zeros((h, w), np.float32)
            cv2.rectangle(m, (x, y), (x + ww, y + 9), 1, -1, cv2.LINE_AA)
            code += (m * inner)[..., None] * colors[int(r3.integers(0, 5))] * 0.9
            x += ww + 14
        y += 22
    img = screen(img, np.clip(code, 0, 1), 1)
    # 螢幕發光到桌面與周圍
    img = glow(img, 450, 600, 520, '#4f86d6', 0.18)
    # 咖啡杯（右，冒熱氣）
    img = paint(img, ellipse_mask(h, w, 790, 720, 64, 18, 0, 2), '#1b1410', 0.6)
    cup = poly_mask(h, w, [(740, 600), (840, 600), (830, 716), (750, 716)], 1)
    img = paint(img, cup, '#e9e5de')
    img = paint(img, cup * np.clip((xx - 740) / 100, 0, 1), '#9b958c', 0.5)
    img = paint(img, ellipse_mask(h, w, 790, 600, 50, 12, 0, 1), '#3b2414')
    steam = np.zeros((h, w), np.float32)
    for k, ox in enumerate((-14, 12)):
        pts = np.array([(790 + ox + int(10 * math.sin(t / 18 + k)), 590 - t) for t in range(0, 150, 4)], np.int32)
        cv2.polylines(steam, [pts], False, 1, 6, cv2.LINE_AA)
    img = screen(img, blur(steam, 21)[..., None] * col('#cfd8e6'), 0.35)
    # 便利貼（螢幕邊）
    img = paint(img, poly_mask(h, w, [(706, 260), (770, 252), (776, 318), (712, 324)], 1), '#ffd84d')
    finish(img, 'p4-laptop.jpg', vignette=0.5, grain=0.05, warm=0.0, bloom=0.35, sat=1.1)

# ───────────────────────────── 5. 陽光下打開的書 ─────────────────────────────
def book():
    h = w = S
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # 亞麻桌布
    lin = noise(h, w, 4, 2, 21)
    img = vgrad(h, w, [(0, '#e8dccb'), (1, '#d8c7b0')]) * (0.92 + 0.12 * lin[..., None])
    # 書（兩頁、中間凹）
    L = poly_mask(h, w, [(110, 260), (450, 300), (450, 760), (90, 720)], 1)
    R = poly_mask(h, w, [(450, 300), (800, 250), (820, 710), (450, 760)], 1)
    img = img * (1 - blur(poly_mask(h, w, [(90, 280), (820, 270), (850, 760), (450, 800), (70, 750)], 0), 71)[..., None] * 0.4)
    img = paint(img, poly_mask(h, w, [(100, 272), (450, 312), (812, 262), (832, 724), (450, 776), (80, 734)], 1), '#b9442f')
    paper = col('#fbf7ef')
    for m, side in ((L, -1), (R, 1)):
        shade = np.clip(1 - np.abs(xx - 450) / 120, 0, 1) ** 2 * 0.28
        pg = paper * (1 - shade[..., None])
        img = img * (1 - m[..., None]) + pg * m[..., None]
    # 文字行
    txt = np.zeros((h, w), np.float32)
    r2 = np.random.default_rng(8)
    for side in (-1, 1):
        for i in range(17):
            t = i / 16
            y0 = int(340 + t * 360 + (1 if side > 0 else 0) * -10 - (side > 0) * t * 30)
            x0 = 140 if side < 0 else 480
            x1 = 420 if side < 0 else 780
            x = x0
            while x < x1 - 20:
                ww = int(r2.integers(10, 42))
                yy0 = y0 + (x - x0) * (0.11 if side < 0 else -0.14)
                cv2.line(txt, (x, int(yy0)), (min(x1, x + ww), int(yy0 + ww * (0.11 if side < 0 else -0.14))), 1, 3, cv2.LINE_AA)
                x += ww + int(r2.integers(6, 12))
    img = paint(img, blur(txt, 3) * (L + R), '#4a4744', 0.55)
    # 窗格影子＋陽光（斜）
    light = np.ones((h, w), np.float32)
    for k in range(-3, 6):
        off = k * 260
        cv2.line(light, (off - 300, -100), (off + 600, 1100), 0, 26, cv2.LINE_AA)
    for k in range(-2, 5):
        cv2.line(light, (-100, k * 300 + 100), (1100, k * 300 - 300), 0, 22, cv2.LINE_AA)
    light = blur(light, 41)
    win = poly_mask(h, w, [(0, 60), (720, 0), (900, 0), (900, 700), (300, 900), (0, 900)], 0)
    win = blur(win, 201)
    lm = (light * win)[..., None]
    img = img * (0.72 + 0.42 * lm) + col('#ffdca0') * lm * 0.08
    # 乾燥花＋眼鏡一角
    img = paint(img, blur(ellipse_mask(h, w, 800, 820, 170, 40, -25, 0), 21), '#000000', 0.12)
    gl = np.zeros((h, w), np.float32)
    cv2.ellipse(gl, (730, 810), (70, 52), -15, 0, 360, 1, 6, cv2.LINE_AA)
    cv2.ellipse(gl, (880, 770), (70, 52), -15, 0, 360, 1, 6, cv2.LINE_AA)
    cv2.line(gl, (798, 790), (812, 786), 1, 6, cv2.LINE_AA)
    img = paint(img, blur(gl, 3), '#2a2420', 0.9)
    stem = np.zeros((h, w), np.float32)
    for k in range(5):
        cv2.line(stem, (40 + k * 8, 900), (120 + k * 30, 640 + k * 18), 1, 3, cv2.LINE_AA)
    img = paint(img, blur(stem, 3), '#7a6a3a', 0.9)
    for k in range(5):
        img = paint(img, ellipse_mask(h, w, 120 + k * 30, 640 + k * 18, 16, 12, k * 30, 3), ['#e9b0b8', '#f3d27a', '#e9b0b8', '#c9d8a8', '#f3d27a'][k], 0.95)
    finish(img, 'p5-book.jpg', vignette=0.35, warm=0.06, bloom=0.2)

# ───────────────────────────── 6. 海邊夕陽（抵達、收工） ─────────────────────────────
def sunset():
    h = w = S
    horizon = 520
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = vgrad(h, w, [(0, '#3d5d9e'), (0.3, '#c88aa0'), (0.5, '#ffb37a'), (0.578, '#ffd29a'), (0.58, '#5a6f9a'), (1, '#22355e')])
    # 雲（暖色邊）
    cl = noise(h, w, 120, 5, 40)
    band = np.exp(-((yy - 260) / 110) ** 2)
    cm = np.clip((cl - 0.5) * 3, 0, 1) * band
    img = paint(img, blur(cm, 9), '#7a5a85', 0.6)
    img = screen(img, blur(np.clip(cm - 0.3, 0, 1), 15)[..., None] * col('#ffc28a'), 0.6)
    # 太陽（一半在海平面下）
    sun = ellipse_mask(h, w, 450, horizon, 62, 62, 0, 2) * (yy < horizon + 1)
    img = glow(img, 450, horizon - 10, 300, '#ffcf8f', 0.6)
    img = paint(img, sun, '#fff1cf')
    # 海面倒影：波紋條
    sea = (yy > horizon).astype(np.float32)
    wv = noise(h, w, 30, 3, 41)
    stripes = (np.sin(yy * 0.35 + wv * 12) * 0.5 + 0.5)
    refl = np.exp(-((xx - 450) / (70 + np.clip(yy - horizon, 0, None) * 0.5)) ** 2) * sea * stripes
    img = screen(img, blur(refl, 3)[..., None] * col('#ffd39a'), 0.85)
    img = img * (1 - sea[..., None] * 0.06 * wv[..., None])
    # 遠方小船剪影
    boat = poly_mask(h, w, [(650, horizon - 4), (720, horizon - 4), (708, horizon + 6), (662, horizon + 6)], 1)
    img = paint(img, boat, '#1d2440')
    mast = np.zeros((h, w), np.float32); cv2.line(mast, (684, horizon - 4), (684, horizon - 60), 1, 2, cv2.LINE_AA)
    img = paint(img, mast, '#1d2440')
    img = paint(img, poly_mask(h, w, [(686, horizon - 58), (712, horizon - 10), (686, horizon - 10)], 1), '#1d2440')
    # 前景：沙灘＋一雙拖鞋（俯一點）
    beach_top = 760 - noise(1, w, 200, 3, 42)[0] * 40
    beach = blur((yy > beach_top[None, :]).astype(np.float32), 9)
    st = noise(h, w, 5, 2, 43)
    bcol = col('#c79a72') * (0.75 + 0.35 * st[..., None])
    img = img * (1 - beach[..., None]) + bcol * beach[..., None]
    foam = np.clip(blur(beach, 41) - beach, 0, 1) * 2.5
    img = screen(img, foam[..., None] * col('#fff6ea'), 0.7)
    for (x, y, a) in [(330, 860, -12), (420, 870, -4)]:
        img = paint(img, ellipse_mask(h, w, x + 6, y + 6, 34, 66, a, 8), '#3a2a20', 0.35)
        img = paint(img, ellipse_mask(h, w, x, y, 32, 64, a, 1), '#1f95f2')
        img = paint(img, ellipse_mask(h, w, x, y + 8, 24, 52, a, 1), '#84cbff', 0.7)
        strap = np.zeros((h, w), np.float32)
        cv2.ellipse(strap, (x, y - 18), (26, 18), a, 180, 360, 1, 6, cv2.LINE_AA)
        img = paint(img, strap, '#ffcc1a')
    near = np.clip((yy - 820) / 80, 0, 1)[..., None]
    img = img * (1 - near * 0.5) + blur(img, 15) * near * 0.5
    finish(img, 'p6-sunset.jpg', vignette=0.42, warm=0.03, bloom=0.4, sat=1.08)

# ───────────────────────────── 7. 林間步道（光線穿過樹） ─────────────────────────────
def forest():
    h = w = S
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    img = vgrad(h, w, [(0, '#d8ecd0'), (0.5, '#9cc28f'), (1, '#3f5e35')])
    img = glow(img, 520, 220, 300, '#fff6d6', 0.75)
    r2 = np.random.default_rng(50)
    # 三層樹幹：遠（淡、模糊）→ 近（深、清楚）
    for layer, (n, wmin, wmax, colr, bl) in enumerate([(14, 10, 22, '#8fa882', 9), (9, 22, 40, '#5d6e4c', 5), (5, 50, 80, '#2c3424', 1)]):
        m = np.zeros((h, w), np.float32)
        for i in range(n):
            x = int(r2.integers(0, w)); tw = int(r2.integers(wmin, wmax))
            if layer == 2 and 330 < x < 600: x = x + 300 if x > 465 else x - 300
            cv2.rectangle(m, (x, 0), (x + tw, h), 1, -1)
        m = blur(m, bl * 2 + 1)
        img = paint(img, m, colr, 0.95)
    # 光束
    rays = np.zeros((h, w), np.float32)
    for a in np.linspace(-0.5, 0.6, 7):
        cv2.line(rays, (520, 200), (int(520 + math.sin(a) * 1300), int(200 + math.cos(a) * 1300)), 1, 40, cv2.LINE_AA)
    rays = blur(rays, 61) * 0.25
    img = screen(img, rays[..., None] * col('#fff3c4'))
    # 步道（透視、碎石）
    path = poly_mask(h, w, [(470, 470), (530, 470), (760, h), (230, h)], 9)
    pt = noise(h, w, 6, 2, 51)
    pt = blur(pt, 5)
    pcol = col('#b39a74') * (0.88 + 0.16 * pt[..., None]) * (0.75 + 0.3 * np.clip((yy - 470) / 430, 0, 1)[..., None])
    img = img * (1 - path[..., None]) + pcol * path[..., None]
    # 兩側蕨類（前景、失焦）
    fern = np.zeros((h, w), np.float32)
    for (bx, by, s) in [(80, 900, 1.2), (860, 920, 1.3), (180, 840, 0.8), (760, 860, 0.9)]:
        for k in range(9):
            a = math.radians(-160 + k * 18)
            L = int(220 * s)
            cv2.ellipse(fern, (int(bx + math.cos(a) * L / 2), int(by + math.sin(a) * L / 2)), (L // 2, int(22 * s)), math.degrees(a), 0, 360, 1, -1, cv2.LINE_AA)
    fern = blur(fern, 25)
    img = paint(img, fern, '#2e5a2a', 0.95)
    img = screen(img, (fern * noise(h, w, 30, 3, 52))[..., None] * col('#8fd06a'), 0.35)
    # 空中的光點
    for i in range(30):
        x, y = r2.integers(200, 800), r2.integers(150, 600)
        img = screen(img, ellipse_mask(h, w, x, y, 3, 3, 0, 2)[..., None] * col('#fff7d0'), 0.6)
    finish(img, 'p7-forest.jpg', vignette=0.45, warm=0.03, bloom=0.3)

# ───────────────────────────── 8. 窗邊盆栽＋筆記本（晨光、淺景深） ─────────────────────────────
def plant():
    h = w = S
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # 背景：窗外失焦的城市＋天空
    img = vgrad(h, w, [(0, '#bcd8f2'), (0.55, '#eaf2f6'), (0.56, '#e8e2d8'), (1, '#d6cbbb')])
    r2 = np.random.default_rng(60)
    bld = np.zeros((h, w), np.float32)
    x = 0
    while x < w:
        bw = int(r2.integers(50, 130)); bh = int(r2.integers(120, 300))
        cv2.rectangle(bld, (x, 500 - bh), (x + bw, 500), float(r2.uniform(0.4, 0.8)), -1)
        x += bw + int(r2.integers(4, 20))
    bld = blur(bld, 41)
    img = img * (1 - bld[..., None] * 0.35) + col('#9fb3c8') * bld[..., None] * 0.35
    img = glow(img, 760, 140, 300, '#fffaf0', 0.6)
    # 窗台
    sill = (yy > 500).astype(np.float32)
    st = noise(h, w, 200, 3, 61)
    img = img * (1 - sill[..., None]) + (col('#efe7da') * (0.9 + 0.12 * st[..., None])) * sill[..., None]
    # 盆栽
    pot = poly_mask(h, w, [(250, 520), (450, 520), (430, 760), (270, 760)], 1)
    img = paint(img, blur(ellipse_mask(h, w, 380, 770, 140, 26, 0, 0), 31), '#000000', 0.25)
    pc = col('#d9785e') * (1 - np.clip((xx - 250) / 200, 0, 1)[..., None] * 0.35)
    img = img * (1 - pot[..., None]) + pc * pot[..., None]
    img = paint(img, poly_mask(h, w, [(240, 505), (460, 505), (456, 545), (244, 545)], 1), '#e48b70')
    leaves = np.zeros((h, w), np.float32)
    for (a, L, wd) in [(-150, 300, 60), (-125, 340, 64), (-100, 360, 62), (-75, 330, 60), (-50, 300, 58), (-30, 240, 50), (-170, 230, 50)]:
        r = math.radians(a)
        cx, cy = 350 + math.cos(r) * L / 2, 510 + math.sin(r) * L / 2
        cv2.ellipse(leaves, (int(cx), int(cy)), (L // 2, wd), a, 0, 360, 1, -1, cv2.LINE_AA)
    leaves = blur(leaves, 5)
    lt = noise(h, w, 40, 3, 62)
    lcol = col('#2f7d47') * (0.7 + 0.5 * lt[..., None]) * (0.75 + 0.35 * np.clip((760 - xx) / 600, 0, 1)[..., None])
    img = img * (1 - leaves[..., None]) + lcol * leaves[..., None]
    # 葉脈高光
    vein = np.zeros((h, w), np.float32)
    for (a, L) in [(-125, 320), (-100, 340), (-75, 310)]:
        r = math.radians(a)
        cv2.line(vein, (350, 510), (int(350 + math.cos(r) * L), int(510 + math.sin(r) * L)), 1, 3, cv2.LINE_AA)
    img = screen(img, blur(vein * leaves, 3)[..., None] * col('#c9f0b0'), 0.4)
    # 前景筆記本＋筆（近、稍失焦）
    nb = poly_mask(h, w, [(520, 660), (900, 600), (900, 900), (560, 900)], 1)
    img = paint(img, nb, '#ffffff')
    img = paint(img, poly_mask(h, w, [(520, 660), (548, 656), (590, 900), (560, 900)], 1), '#1f95f2')
    lines = np.zeros((h, w), np.float32)
    for i in range(6):
        cv2.line(lines, (600, 720 + i * 30), (880, 680 + i * 30), 1, 2, cv2.LINE_AA)
    img = paint(img, lines * nb, '#a9c4dd', 0.7)
    near = np.clip((yy - 620) / 200, 0, 1)[..., None] * (xx[..., None] > 500)
    img = img * (1 - near * 0.7) + blur(img, 21) * near * 0.7
    finish(img, 'p8-plant.jpg', vignette=0.3, warm=0.03, bloom=0.3)

for f in (coffee, track, summit, laptop, book, sunset, forest, plant):
    f()
