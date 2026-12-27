"""Build the store kit from verified production screenshots and project art."""
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist-itch'
EVIDENCE = DIST / 'qa-evidence'
KIT = DIST / 'store-kit'
ART = ROOT / 'public/assets'
FONT = os.getenv('ITCH_FONT', '/System/Library/Fonts/Supplemental/Arial Black.ttf')
SIZE = (630, 500)
NAVY = (12, 13, 38)
LANCZOS = Image.Resampling.LANCZOS
SHOTS = [
    ('desktop_1280_title', '01_title_1280x720.png'),
    ('desktop_1280_reel', '02_reel_1280x720.png'),
    ('desktop_1280_battle', '03_battle_1280x720.png'),
    ('desktop_1280_settings_ios', '04_settings_ios_1280x720.png'),
    ('mobile_390_formation', '05_mobile_390x844.png'),
]


def verified_shots():
    report = json.loads((EVIDENCE / 'itch-verify-report.json').read_text())
    archive = DIST / 'reellegion-itch-v1.0.0.zip'
    if not report['passed'] or report['zip']['sha256'] != sha256(archive.read_bytes()).hexdigest():
        raise ValueError('Run verify:itch against this ZIP first')
    checks = {s['file']: s for run in report['runs'] if run['kind'] == 'production'
              for s in run['screenshots']}
    dest = KIT / 'screenshots'
    dest.mkdir(parents=True, exist_ok=True)
    images = []
    for key, name in SHOTS:
        src = EVIDENCE / f'production_{key}.png'
        record = checks[src.name]
        if record['variance'] <= 300 or record['sha256'] != sha256(src.read_bytes()).hexdigest():
            raise ValueError(src)
        im = Image.open(src).convert('RGB')
        if im.size != ((390, 844) if 'mobile' in key else (1280, 720)):
            raise ValueError(name)
        shutil.copyfile(src, dest / name)
        images.append(im)
    return images


def lettering(text, width, height):
    font = ImageFont.truetype(FONT, 240)
    mask = Image.new('L', (int(font.getlength(text)) + 60, 400))
    ImageDraw.Draw(mask).text((26, 0), text, font=font, fill=255)
    return mask.crop(mask.getbbox()).resize((width, height), LANCZOS)


def branded(art):
    # Fade only the edges of one opaque scene into navy. No other frame is sampled.
    image = Image.new('RGB', SIZE, NAVY)
    mask = Image.new('L', art.size)
    draw = ImageDraw.Draw(mask)
    w, h = art.size
    for y in range(h):
        strength = min(1, (h - y - 1) / 90)
        draw.line((0, y, w - 1, y), fill=round(255 * strength**2 * (3 - 2 * strength)))
    image.paste(art, (0, 0), mask)
    title = lettering('REELLEGION', 548, 73)
    outline = ImageOps.expand(title, 8).filter(ImageFilter.MaxFilter(13))
    image.paste('#070714', (33, 349), outline)
    image.paste('#692716', (33, 345), outline)
    image.paste('#160f28', (33, 342), outline)
    fill = Image.new('RGB', title.size)
    for y in range(73):
        t = y / 72
        color = (255, int(252 - 126*t), int(181*(1-t)**2 + 12))
        ImageDraw.Draw(fill).line((0, y, 548, y), color)
    image.paste(fill, (41, 350), title)
    image.paste('#fff3c5', (150, 446), lettering('SPIN & SUMMON', 330, 29))
    d = ImageDraw.Draw(image)
    for x, end in [(118, 38), (512, 592)]:
        d.line((x, 460, end, 460), fill='#af6d28', width=2)
        d.polygon([(x, 450), (x+8, 460), (x, 470), (x-8, 460)], fill='#ffc455')
    return image


def covers(reel, battle):
    hero = Image.open(ART / 'icon-1024.png').convert('RGB').resize((630, 630), LANCZOS)
    hero = branded(hero.crop((0, 0, 630, 437)))
    hero.save(KIT / 'cover-630x500.png', optimize=True)

    # The desktop reel occupies the left panel. Trim the surrounding controls.
    board = reel.crop((3, 164, 321, 502))
    stage = ImageOps.fit(Image.open(ART / 'arena-bg.webp').convert('RGB'), (630, 424))
    stage = stage.filter(ImageFilter.GaussianBlur(5))
    stage.paste(NAVY, (0, 0, 630, 424), Image.new('L', stage.size, 108))
    rounded = Image.new('L', board.size)
    ImageDraw.Draw(rounded).rounded_rectangle((4, 5, 314, 331), 24, fill=255)
    stage.paste(board, (156, 5), rounded.filter(ImageFilter.GaussianBlur(2)))
    for x, unit in [(0, 'ally_bolt_marksman'), (431, 'ally_aegis_pawn')]:
        sprite = Image.open(ART / 'sprites' / (unit + '.webp')).convert('RGBA')
        sprite = ImageOps.contain(sprite, (199, 221), LANCZOS)
        stage.paste(sprite, (x, 134), sprite)

    action = ImageOps.fit(battle.crop((49, 74, 969, 615)), (630, 406), LANCZOS)
    frames = [im.quantize(256, dither=Image.Dither.NONE)
              for im in (hero, branded(stage), branded(action))]
    gif = KIT / 'cover-630x500.gif'
    frames[0].save(gif, save_all=True, append_images=frames[1:], duration=[1500, 1050, 1200],
                   loop=0, disposal=2, optimize=False)
    with Image.open(gif) as decoded:
        if (gif.stat().st_size > 1_500_000 or decoded.size != SIZE or
                decoded.n_frames != 3 or decoded.info['loop'] != 0):
            raise ValueError('Invalid GIF metadata or size')
        for i, source in enumerate(frames):
            decoded.seek(i)
            if (decoded.disposal_method != 2 or
                    decoded.convert('RGB').tobytes() != source.convert('RGB').tobytes()):
                raise ValueError(f'Composited or damaged frame {i}')
    print(gif, gif.stat().st_size, 'bytes, three independent frames verified')


COPY = """# ReelLegion: Spin & Summon

## itch.io fields

- Title: ReelLegion: Spin & Summon
- Slug: reellegion
- Project URL: https://chrisevan1992.itch.io/reellegion
- Short description: Spin for recruits, fuse allies to strengthen your front line and hold the gates through 20 waves of clockwork combat.
- Kind: HTML
- Embed: 1280 × 720
- Click to play ON · Mobile friendly ON · Fullscreen ON · SharedArrayBuffer OFF
- Genre: Strategy
- Tags: roguelike, auto-battler, strategy, singleplayer, fantasy, deckbuilding, synergy, turn-based, mouse-only, touch-friendly

## Generative AI disclosure

Yes. Select Code and Graphics.

AI tools assisted with programming and visual assets, including the hero artwork, backgrounds and unit illustrations. The music and sound effects use procedural synthesis in Python and Web Audio.

## Description (HTML)

```html
<p><strong>One nudge can turn a missed spin into a full front line.</strong></p>
<p>In ReelLegion, your recruiting hall is a set of three reels. Spin for new units, then slide a column up or down to complete another line. Spend your gold on one more spin or save it to reforge the symbols you’ll see next.</p>
<p>When the bench fills up, decide who stays. Fuse a reserve into a knight to help it hold the gate, or give your marksman the extra damage. Set your formation and hit <strong>Battle</strong> to watch the two armies clash.</p>
<ul>
<li>Face 20 waves, with a boss every fifth wave. Survive the campaign to unlock Endless play.</li>
<li>Combine faction bonuses, relics and promotions. Spend Ember Shards in the Forge Tree between runs.</li>
<li>Try the daily seed for a shared starting challenge.</li>
</ul>
<p><strong>Controls</strong> — Click or tap to play. Select a reserve and then an ally to fuse them. You can also drag a reserve onto its target. On desktop, Space spins the reels and Enter starts battle.</p>
<p>This browser edition has no ads or in-game purchases. Progress saves in your browser when local storage is available. If your browser blocks storage, progress lasts until the page closes or reloads.</p>
<p><a href="https://apps.apple.com/app/id6849845120" target="_blank" rel="noopener noreferrer">Play ReelLegion on the iOS App Store ↗</a></p>
```
"""


if __name__ == '__main__':
    _, reel, battle, _, _ = verified_shots()
    covers(reel, battle)
    (KIT / 'ITCH_STORE_COPY.md').write_text(COPY, encoding='utf-8')
    print(KIT, '5 verified screenshots and store copy')
