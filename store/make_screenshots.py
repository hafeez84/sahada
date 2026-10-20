"""Store screenshots and graphics from raw simulator captures.

Raw captures go in store/raw/<name>.png (iPhone 17 Pro Max simulator, 1320×2868, status bar
overridden to 9:41) and store/raw-android/<name>.png (Pixel 7 emulator, demo-mode status bar). Run from the repo root:  python3 store/make_screenshots.py
Writes store/ios/*.png (1320×2868, App Store 6.9"), store/android/*.png (1080×2160, Play phone),
store/android/feature-graphic.png (1024×500) and store/android/icon-512.png.
Colours and fonts are the app's own (apps/mobile/src/theme/tokens.ts, Barlow Condensed).
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

STORE = Path(__file__).resolve().parent
APP = STORE.parent / 'apps' / 'mobile'
FONT = APP / 'node_modules/@expo-google-fonts/barlow-condensed/800ExtraBold_Italic/BarlowCondensed_800ExtraBold_Italic.ttf'
FONT_BODY = APP / 'node_modules/@expo-google-fonts/barlow/600SemiBold/Barlow_600SemiBold.ttf'
# FIFA look (design/fifa): pitch ground, gold hairline frame, volt accent.
BG, TEXT, MUTED, ACCENT, GOLD, BORDER = '#07120D', '#F4F3F0', '#A9A8AE', '#C6F23A', '#F6DB8C', '#6B6440'
STRIPE = (11, 30, 20)  # stripe token rgba(46,140,80,0.10) flattened on bg

# (raw file, white line, accent line). Order = store order (8 = Google Play's maximum); captions mirror
# listing-tr.md. The first caption carries "halı saha": Apple indexes screenshot captions.
SHOTS = [
    ('01-kesfet', 'Yakınındaki halı saha', 'maçlarını bul'),
    ('02-takimlar', 'Boş yere dokun,', 'kadroya gir'),
    ('03-harita', 'Tüm halı sahalar', 'haritada'),
    ('04-olustur', 'Maçını 1 dakikada', 'kur'),
    ('05-gelenler', 'Gelen belli,', 'gelmeyen belli'),
    ('06-kart', 'Oyuncu kartın', 'her maçla gelişir'),
    ('07-ekip', 'Aynı ekiple', 'her hafta oyna'),
    ('08-saha', 'Sahayı önceden tanı:', 'puan, konum, iletişim'),
]


def upper_tr(s: str) -> str:
    return s.replace('i', 'İ').replace('ı', 'I').upper()


def pitch_background(w: int, h: int) -> Image.Image:
    img = Image.new('RGB', (w, h), BG)
    d = ImageDraw.Draw(img)
    band = h // 14
    for i in range(1, 14, 2):
        d.rectangle([0, i * band, w, (i + 1) * band], fill=STRIPE)
    return img


def rounded(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.width - 1, img.height - 1], radius, fill=255)
    out = img.convert('RGBA')
    out.putalpha(mask)
    return out


def compose(raw: Image.Image, size: tuple[int, int], white: str, accent: str, crop_status: bool) -> Image.Image:
    w, h = size
    canvas = pitch_background(w, h)
    d = ImageDraw.Draw(canvas)
    font = ImageFont.truetype(str(FONT), int(w * 0.088))
    top = int(h * 0.055)
    for i, (line, color) in enumerate([(upper_tr(white), TEXT), (upper_tr(accent), ACCENT)]):
        tw = d.textlength(line, font=font)
        d.text(((w - tw) / 2, top + i * font.size * 1.02), line, font=font, fill=color)
    # Android: no iOS status bar on Play screenshots.
    if crop_status:
        raw = raw.crop((0, int(raw.height * 0.045), raw.width, raw.height))
    shot_w = int(w * 0.80)
    shot = raw.resize((shot_w, int(raw.height * shot_w / raw.width)), Image.LANCZOS)
    y = int(top + font.size * 2.35)
    # The phone runs off the bottom edge, as on most store pages.
    shot = shot.crop((0, 0, shot.width, min(shot.height, h - y + int(w * 0.05))))
    radius = int(w * 0.055)
    border = Image.new('RGBA', (shot.width + 6, shot.height + 6), BORDER)
    canvas.paste(rounded(border, radius + 3), ((w - border.width) // 2, y - 3), rounded(border, radius + 3))
    canvas.paste(rounded(shot, radius), ((w - shot.width) // 2, y), rounded(shot, radius))
    return canvas


def feature_graphic() -> Image.Image:
    w, h = 1024, 500
    img = pitch_background(w, h)
    pin = Image.open(APP / 'assets/images/android-icon-foreground.png').convert('RGBA')
    pin = pin.crop(pin.getbbox()).resize((170, int(170 * pin.height / pin.width)), Image.LANCZOS) if pin.getbbox() else pin
    img.paste(pin, (90, (h - pin.height) // 2), pin)
    d = ImageDraw.Draw(img)
    title = ImageFont.truetype(str(FONT), 120)
    body = ImageFont.truetype(str(FONT_BODY), 38)
    d.text((310, 120), 'SAHADA', font=title, fill=TEXT)
    d.text((310, 260), 'Halı saha maçını bul,', font=body, fill=GOLD)
    d.text((310, 308), 'takımını seç, sahada tanış.', font=body, fill=ACCENT)
    return img


def main() -> None:
    for sub in ('ios', 'android'):
        (STORE / sub).mkdir(exist_ok=True)
    for name, white, accent in SHOTS:
        raw_path = STORE / 'raw' / f'{name}.png'
        if not raw_path.exists():
            print(f'missing {raw_path.relative_to(STORE.parent)} — skipped')
            continue
        raw = Image.open(raw_path).convert('RGB')
        compose(raw, (1320, 2868), white, accent, crop_status=False).save(STORE / 'ios' / f'{name}.png')
        # Play gets native Android captures (store/raw-android, Pixel 7 emulator) when there are any.
        android_raw = STORE / 'raw-android' / f'{name}.png'
        araw = Image.open(android_raw).convert('RGB') if android_raw.exists() else raw
        compose(araw, (1080, 2160), white, accent, crop_status=True).save(STORE / 'android' / f'{name}.png')
        print(f'{name}: ok')
    feature_graphic().save(STORE / 'android' / 'feature-graphic.png')
    Image.open(APP / 'assets/images/icon.png').convert('RGB').resize((512, 512), Image.LANCZOS).save(STORE / 'android' / 'icon-512.png')
    print('feature graphic + icon: ok')


if __name__ == '__main__':
    main()
