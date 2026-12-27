"""Compose itch artwork from the shipped art and verified Chrome captures."""
from hashlib import sha256
import json
from pathlib import Path
from shutil import copyfile

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist/itch'
KIT = DIST / 'store-kit'
QA = DIST / 'qa-evidence'
SIZE = (630, 500)
RESAMPLE = Image.Resampling.LANCZOS
SHOTS = {
    'desktop_1280_title': '01_title_1280x720.png',
    'desktop_1280_pact': '02_pact_1280x720.png',
    'desktop_1280_gameplay': '03_duel_1280x720.png',
    'desktop_1280_settings': '04_settings_ios_1280x720.png',
    'mobile_390_gameplay': '05_mobile_390x844.png',
}


def font(size):
    for face in ('/System/Library/Fonts/Supplemental/Georgia Bold Italic.ttf',
                 'DejaVuSerif-BoldItalic.ttf'):
        try:
            return ImageFont.truetype(face, size)
        except OSError:
            continue
    raise RuntimeError('Install Georgia or DejaVu Serif Bold Italic')


def logo_on(canvas, logo, width, x, y):
    layer = logo.resize((width, round(width*logo.height/logo.width)), RESAMPLE)
    shadow = Image.new('L', canvas.size)
    shadow.paste(layer.getchannel('A'), (x, y+4))
    canvas.paste('#100714', (0, 0, *SIZE), shadow.filter(ImageFilter.GaussianBlur(5)))
    canvas.paste(layer, (x, y), layer)


def caption(canvas, words, x, y, size):
    # Supersample the small type and the two gold flourishes.
    ink = Image.new('RGBA', (SIZE[0]*3, SIZE[1]*3))
    draw = ImageDraw.Draw(ink)
    face = font(size*3)
    draw.text((3*x, 3*y), words, anchor='mm', font=face, fill='#ffefc5',
              stroke_width=5, stroke_fill='#180f18')
    for sign in (-1, 1):
        cx, cy = int(3*x + sign*(face.getlength(words)/2+52)), y*3
        draw.polygon([(cx-13, cy), (cx, cy-21), (cx+13, cy), (cx, cy+21)], '#ffcd6b')
    ink = ink.resize(SIZE, RESAMPLE)
    canvas.paste(ink, (0, 0), ink)


def artwork():
    title = Image.open(ROOT / 'assets/hd/title.png').convert('RGB')
    logo = Image.open(QA / 'logo.png').convert('RGBA')
    hall = Image.open(ROOT / 'assets/hd/hall.png').convert('RGB')
    bg = ImageOps.fit(hall, SIZE, RESAMPLE, centering=(0, .5)).filter(ImageFilter.GaussianBlur(3))
    bg = ImageEnhance.Brightness(bg).enhance(.48)
    hero = bg.copy()
    # Fade just the left edge of the painting into the tavern behind the lettering.
    width = 474
    painting = title.resize((width, round(title.height*width/title.width)), RESAMPLE)
    painting = painting.crop((0, 236, width, 736))
    mask = Image.new('L', (width, 1))
    mask.putdata([min(255, round(255*(x/180)**1.5)) for x in range(width)])
    # Keep all four bottles bright below the headline.
    lower = Image.new('L', (width, 1))
    lower.putdata([min(255, round(255*x/74)) for x in range(width)])
    ramp = Image.new('L', (1, 500))
    ramp.putdata([min(255, max(0, (y-274)*3)) for y in range(500)])
    alpha = Image.composite(lower.resize(painting.size), mask.resize(painting.size),
                            ramp.resize(painting.size))
    hero.paste(painting, (630-width, 0), alpha)
    logo_on(hero, logo, 346, 8, 63)
    caption(hero, 'Drink it or pass it?', 175, 258, 26)

    # Close-up of the tutorial's revealed rack, followed by the next live deal.
    reveal = Image.open(QA / 'desktop_1280_reveal.png').convert('RGB')
    rack = bg.copy()
    # Clear the tutorial panel's gold outline and feather both sides into the hall.
    strip = reveal.crop((329, 92, 959, 492))
    sides = Image.new('L', (strip.width, 1), 255)
    feather = 18
    for x in range(feather):
        t = x / feather
        opacity = round(255 * t*t * (3 - 2*t))
        sides.putpixel((x, 0), opacity)
        sides.putpixel((strip.width-1-x, 0), opacity)
    rack.paste(strip, (0, 93), sides.resize(strip.size))
    fade = Image.new('L', (1, 500))
    fade.putdata([min(255, max(0, (152-y)*8, (y-421)*5)) for y in range(500)])
    rack.paste(bg, (0, 0), fade.resize(SIZE))
    logo_on(rack, logo, 280, 175, 6)
    caption(rack, 'Two Hex. Two Elixir.', 315, 466, 27)

    duel = bg.copy()
    logo_on(duel, logo, 296, 167, 6)
    game = Image.open(QA / 'desktop_1280_gameplay.png').convert('RGB')
    duel.paste(game.resize((630, 354), RESAMPLE), (0, 146))
    ImageDraw.Draw(duel).line((0, 145, 630, 145), '#c3974a')
    return [hero, rack, duel]


def covers():
    scenes = artwork()
    scenes[0].save(KIT / 'cover-630x500.png', optimize=True)
    gif = KIT / 'cover-630x500.gif'
    scenes[0].save(gif, save_all=True, append_images=scenes[1:], loop=0,
                   duration=[2100, 1500, 1800], disposal=2, optimize=True)
    with Image.open(gif) as im:
        if (im.size != SIZE or im.n_frames != len(scenes) or im.info['loop'] != 0
                or gif.stat().st_size > 3_500_000):
            raise ValueError('Invalid animated cover')


COPY = """# HexVial · Alchemist Duel

## Page setup

- Title — HexVial · Alchemist Duel
- Slug — `hexvial` under `chrisevan1992.itch.io`
- Short description — Two Hex, two Elixir. Count the vials, read the odds and decide who drinks next in a turn-based alchemy duel.
- Classification — Game
- Kind — HTML. Mark the release upload as playable in the browser.
- Embed — 1280 × 720, Click to play on, Mobile friendly on, Fullscreen button on, SharedArrayBuffer off.
- Genre — Strategy
- Tags (10) — Turn-Based, Strategy, Singleplayer, Fantasy, Roguelite, Alchemy, Magic, Turn-Based Combat, Mouse only, Touch-Friendly
- Pricing — Free to play. Select “$0 or donate” for optional tips. No browser content requires a purchase.
- Cover — Use the looping GIF or the static PNG. Add the five screenshots in numerical order.
- Generative AI disclosure — Yes. Select Graphics and Code. Generative AI was used for character portraits, environments, potion and table art, and assistance with the HTML5 adaptation and store materials. The game synthesizes its audio procedurally. The gameplay captures show the running browser build.

## Description (paste in HTML mode)

```html
<p><strong>Two purple Hex. Two golden Elixir. The rack spins, and the labels vanish.</strong></p>
<p>Your Truth Lens tells you the first vial is safe. Drink it and you get another turn. Now two of the three remaining vials are cursed. Spend your Catalyst to double the damage and make Pip drink, or save it until you know for sure?</p>
<h3>The Midnight Pact</h3>
<p>Press your seal into the wax and take a seat across from four rival alchemists. Each brings a new rule to the table. Win a duel and choose a relic to carry into the next act. Bring the last flame home before dawn.</p>
<ul>
<li><strong>Story</strong> — Four acts, ten items and 24 relics. Clear the story to start climbing ten Ascension levels.</li>
<li><strong>Daily</strong> — Try today's seeded duel and build a streak.</li>
<li><strong>Endless</strong> — Cash out between racks or risk your winnings on another round.</li>
</ul>
<h3>How to play</h3>
<p>Click or tap to choose a seal. Count the vials before you mix them. A Hex hurts whoever drinks it. An Elixir is safe and gives you another turn if you drink it yourself.</p>
<p>Select an item and tap <strong>Use</strong> to play it without spending your turn. Choose <strong>Drink Self</strong> or <strong>Force Foe</strong> to resolve the next vial. Empty your rival's health gems to win.</p>
<p>All four acts, Daily and Endless are free in your browser. You can switch languages, reduce motion or change colorblind symbols in Settings. Progress saves in this browser when local storage is available. If your browser blocks storage, keep the tab open to continue your run.</p>
<p><a href="https://apps.apple.com/app/id6849784490" target="_blank" rel="noopener noreferrer">Get HexVial on the iOS App Store ↗</a></p>
```
"""


def main():
    report = json.loads((QA / 'itch-verify-report.json').read_text())
    archive = DIST / 'hexvial-itch-v1.2.0.zip'
    if not report['passed'] or report['zip']['sha256'] != sha256(archive.read_bytes()).hexdigest():
        raise ValueError('Run verify_itch.mjs on the current ZIP first')
    shots = KIT / 'screenshots'
    shots.mkdir(parents=True, exist_ok=True)
    for source, name in SHOTS.items():
        file = source+'.png'
        if file not in report['lumaVariance']:
            raise ValueError('Unverified capture '+file)
        copyfile(QA / file, shots / name)
    covers()
    (KIT / 'ITCH_STORE_COPY.md').write_text(COPY, encoding='utf8')
    for path in sorted(KIT.rglob('*')):
        if path.is_file():
            print(path.relative_to(ROOT), path.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
