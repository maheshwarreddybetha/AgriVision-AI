import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(r"c:\AYVAM-AI\website")
RES = ROOT / "android/app/src/main/res"
LOGO = ROOT / "public/ayvam-ai-logo.png"
S = 4
N = 108 * S
DARK = (6, 95, 70)
BRIGHT = (16, 185, 129)
LIGHT = (110, 231, 183)
WHITE = (255, 255, 255)
INK = (6, 78, 59)

def p(x, y):
    return (x * S, y * S)

def poly(draw, pts, fill=None, outline=None, width=1):
    draw.polygon([p(x, y) for x, y in pts], fill=fill, outline=outline)
    if outline and width > 1:
        q = [p(x, y) for x, y in pts] + [p(*pts[0])]
        draw.line(q, fill=outline, width=int(width * S))

def line(draw, pts, fill, width):
    draw.line([p(x, y) for x, y in pts], fill=fill, width=max(1, int(width * S)), joint="curve")

def circle(draw, cx, cy, r, fill=None, outline=None, width=1):
    draw.ellipse([p(cx - r, cy - r), p(cx + r, cy + r)], fill=fill, outline=outline, width=max(1, int(width * S)))

def shield(draw, margin=3.0, fill=(255, 255, 255), outline=LIGHT, width=2.2):
    pts = [(54-margin, 18), (54+margin, 18), (78, 30), (84, 27),
           (84, 52), (80, 70), (70, 84), (54, 90), (38, 84),
           (28, 70), (24, 52), (24, 27), (30, 30)]
    poly(draw, pts, fill=fill, outline=outline, width=width)

def leaf(draw, cx, cy, length, angle_deg, width, fill):
    a = math.radians(angle_deg)
    ux, uy = math.cos(a), math.sin(a)
    px, py = -uy, ux
    tip = (cx + ux * length, cy + uy * length)
    base = (cx - ux * length * 0.15, cy - uy * length * 0.15)
    left = (cx + px * width, cy + py * width)
    right = (cx - px * width, cy - py * width)
    pts = []
    for t in [i / 16 for i in range(17)]:
        x = (1-t)**2 * base[0] + 2*(1-t)*t * left[0] + t**2 * tip[0]
        y = (1-t)**2 * base[1] + 2*(1-t)*t * left[1] + t**2 * tip[1]
        pts.append((x, y))
    for t in [i / 16 for i in range(15, -1, -1)]:
        x = (1-t)**2 * base[0] + 2*(1-t)*t * right[0] + t**2 * tip[0]
        y = (1-t)**2 * base[1] + 2*(1-t)*t * right[1] + t**2 * tip[1]
        pts.append((x, y))
    poly(draw, pts, fill=fill)
    return pts, tip, base

def emblem_on(img, cx, cy, half):
    """Draw shield+leaf+circuit emblem centred at (cx,cy) in image coords."""
    sc = (2 * half) / 108.0
    base = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    def q(x, y):
        return (cx + (x - 54) * sc, cy + (y - 54) * sc)
    def qp(pts):
        return [q(x, y) for x, y in pts]
    def pl(pts, fill=None, outline=None, w=1):
        d.polygon(qp(pts), fill=fill, outline=outline)
        if outline and w > 1:
            qq = qp(pts) + [qp(pts)[0]]
            d.line(qq, fill=outline, width=max(1, int(w * sc)))
    def ln(pts, fill, w):
        d.line(qp(pts), fill=fill, width=max(1, int(w * sc)), joint="curve")
    def ci(x, y, r, fill=None, outline=None, w=1):
        a = q(x - r, y - r); b = q(x + r, y + r)
        d.ellipse([a, b], fill=fill, outline=outline, width=max(1, int(w * sc)))
    shield_pts = [(27,18),(81,18),(84,27),(84,52),(80,70),(70,84),(54,90),(38,84),(28,70),(24,52),(24,27)]
    pl(shield_pts, fill=WHITE+(255,), outline=LIGHT+(255,), w=2.2)
    ln([(40, 30), (40, 48), (54, 62)], BRIGHT+(255,), 2.2)
    ln([(68, 30), (68, 48), (54, 62)], DARK+(255,), 2.2)
    ln([(54, 62), (54, 76)], BRIGHT+(255,), 2.2)
    for (x, y) in [(40, 30), (68, 30), (54, 76)]:
        ci(x, y, 4.2, fill=BRIGHT+(255,))
        ci(x, y, 1.7, fill=WHITE+(255,))
    # leaf (crisp, centred on hub)
    import math as _m
    a = _m.radians(-90)
    ux, uy = _m.cos(a), _m.sin(a)
    px_, py_ = -uy, ux
    tip = (54, 38); basep = (54, 62); c1 = (66, 50); c2 = (42, 50)
    pts = []
    for i in range(17):
        t = i / 16
        pts.append(((1-t)**2*basep[0] + 2*(1-t)*t*c1[0] + t**2*tip[0],
                    (1-t)**2*basep[1] + 2*(1-t)*t*c1[1] + t**2*tip[1]))
    for i in range(15, -1, -1):
        t = i / 16
        pts.append(((1-t)**2*basep[0] + 2*(1-t)*t*c2[0] + t**2*tip[0],
                    (1-t)**2*basep[1] + 2*(1-t)*t*c2[1] + t**2*tip[1]))
    pl(pts, fill=BRIGHT+(255,))
    ln([(54, 62), (54, 40)], WHITE+(255,), 1.6)
    try:
        fp = r"C:\Windows\Fonts\segoeuib.ttf"
        f = ImageFont.truetype(fp, max(7, int(12 * sc)))
        txt = "AI"
        bb = d.textbbox((0, 0), txt, font=f)
        tw, th = bb[2]-bb[0], bb[3]-bb[1]
        hx, hy = q(54, 54)
        d.text((hx - tw/2 - bb[0], hy - th/2 - bb[1]), txt, font=f, fill=DARK+(255,))
    except Exception:
        pass
    img.alpha_composite(base)


def gradient(size, top=DARK, bottom=BRIGHT):
    w, h = size
    img = Image.new("RGB", (w, h), top)
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (w, y)], fill=c)
    return img.convert("RGBA")

def mask_circle(im):
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).ellipse([0, 0, im.size[0], im.size[1]], fill=255)
    im2 = im.copy(); im2.putalpha(m)
    return im2

densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
fg_sizes = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}

fg = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
emblem_on(fg, 216, 216, 30/108*432)
master_bg = gradient((432, 432))

for name, px in densities.items():
    folder = RES / f"mipmap-{name}"
    folder.mkdir(parents=True, exist_ok=True)
    legacy = master_bg.resize((px, px), Image.LANCZOS).copy()
    emblem_on(legacy, px/2, px/2, px * 0.30)
    legacy.convert("RGBA").save(folder / "ic_launcher.png")
    rnd = mask_circle(master_bg.resize((px, px), Image.LANCZOS).convert("RGBA"))
    tmp = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    tmp.alpha_composite(rnd)
    emblem_on(tmp, px/2, px/2, px * 0.30)
    tmp.save(folder / "ic_launcher_round.png")
    fg.resize((fg_sizes[name], fg_sizes[name]), Image.LANCZOS).save(folder / "ic_launcher_foreground.png")
    print("icon", name, px)

splashes = {
    "drawable": (480, 320),
    "drawable-land-mdpi": (480, 320), "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720), "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
    "drawable-port-mdpi": (320, 480), "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280), "drawable-port-xxhdpi": (960, 1600),
    "drawable-port-xxxhdpi": (1280, 1920),
}
for folder_name, (w, h) in splashes.items():
    folder = RES / folder_name
    folder.mkdir(parents=True, exist_ok=True)
    canvas = gradient((w, h))
    emblem_on(canvas, w/2, h/2 - int(min(w, h) * 0.08), int(min(w, h) * 0.20))
    try:
        f = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", max(10, int(min(w, h) * 0.055)))
        d = ImageDraw.Draw(canvas)
        txt = "AYVAM AI"
        bb = d.textbbox((0, 0), txt, font=f)
        y = int(h/2 + min(w, h) * 0.16)
        d.text(((w-(bb[2]-bb[0]))/2 - bb[0], y - bb[1]), txt, font=f, fill=(255, 255, 255, 255))
    except Exception as e:
        print("font fail", e)
    canvas.convert("RGB").save(folder / "splash.png")
    print("splash", folder_name, w, h)
print("DONE")
