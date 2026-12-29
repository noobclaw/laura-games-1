"""Build Sunforge transparent textures. Pass a JPG directory or set REELLEGION_SPRITE_SOURCE."""
from os import environ
from pathlib import Path
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
UNITS = "aegis_pawn bolt_marksman lance_rider ember_weaver clockwork_blade alch_tinker".split()
SHEETS = {
    "evo_6a_1797760426009": ["ally_" + u for u in
        "bastion_golem gale_volley vanguard_charger sun_cleric shade_blink boom_sapper".split()],
    "evo_6b_1797760430254": ["ally_" + u for u in
        "cinder_zealot star_cannon volt_lancer nova_archmage twin_reaper gilded_forger".split()],
    "jester_4_1797760422921": ["ally_wild_jester", "ally_chaos_harlequin",
                               "ally_fortune_king", "enemy_wild_jester"],
    "allies_6_1797752767601": ["ally_" + u for u in UNITS],
    "enemies_6_1797752818398": ["enemy_" + u for u in UNITS],
    "bosses_4_1797752778058": ["boss_ram", "boss_furnace", "boss_weaver", "boss_sovereign"],
    "emblems_4_1797752909073": ["sir_rivet", "coin", "wild_gear", "crown"],
}


def cut(cell, size):
    w, h = cell.size
    r, g, b = cell.split()
    minimum = ImageChops.darker(r, ImageChops.darker(g, b))
    # The synthetic white perimeter connects all four edges, never enclosed highlights.
    mask = Image.new("L", (w + 2, h + 2), 255)
    mask.paste(minimum.point(lambda v: 255 if v >= 236 else 0), (1, 1))
    ImageDraw.floodfill(mask, (0, 0), 128)
    alpha = mask.crop((1, 1, w+1, h+1)).point(lambda v: 0 if v == 128 else 255)
    # An adjacent lance tip intrudes into the marksman cell. Discard only tiny
    # disconnected edge islands, with no changes to interior white regions.
    for x in (0, w-1):
        for y in range(h):
            if alpha.getpixel((x,y)):
                component = alpha.copy()
                ImageDraw.floodfill(component,(x,y),0)
                if ImageChops.subtract(alpha, component).histogram()[255] < 100:
                    alpha = component
    fringe = ImageChops.subtract(alpha, alpha.filter(ImageFilter.MinFilter(3)))
    inner = minimum.filter(ImageFilter.MinFilter(3))
    # Recover coverage from local ink and remove white matte only on the 1px boundary.
    for y in range(h):
        for x in range(w):
            if not fringe.getpixel((x, y)):
                continue
            point = x, y
            a = (255 - minimum.getpixel(point)) / max(60, 255 - inner.getpixel(point))
            a = min(1, a)
            cell.putpixel(point, tuple(max(0, round(255 - (255 - c) / a))
                                       for c in cell.getpixel(point)))
            alpha.putpixel(point, round(255 * a))
    cell.putalpha(alpha)
    tile = cell.crop(alpha.getbbox())
    scale = (size - 8) / max(tile.size)
    tile = tile.resize(tuple(round(d * scale) for d in tile.size), Image.Resampling.LANCZOS)
    square = Image.new("RGBA", (size, size))
    square.paste(tile, ((size-tile.width)//2, (size-tile.height)//2))
    return square


def main(source):
    output = ROOT / "public/assets/sprites"
    output.mkdir(parents=True, exist_ok=True)
    count = 0
    for sheet, names in SHEETS.items():
        image = Image.open(source / f"reellegion_sprites_{sheet}.jpg").convert("RGB")
        columns = len(names) // 2
        w, h = image.width // columns, image.height // 2
        assert (columns*w, 2*h) == image.size
        for i, name in enumerate(names):
            x, y = i % columns * w, i // columns * h
            size = 384 if name.startswith("boss_") else 256
            path = output / (name + ".webp")
            cut(image.crop((x,y,x+w,y+h)), size).save(path, lossless=True, method=6)
            with Image.open(path) as saved:
                alpha = saved.getchannel("A")
                corners = [alpha.getpixel((x,y)) for x in (0,size-1) for y in (0,size-1)]
                opaque = alpha.histogram()[255] / size**2
                l,t,r,b = alpha.getbbox()
                assert not any(corners) and .15 <= opaque <= .85, name
                assert abs(l+r-size) <= 1 and abs(t+b-size) <= 1, name
                assert alpha.crop((size//3,)*2 + (2*size//3,)*2).getextrema()[1] == 255
                print(f"{name:23} {size}px corners={corners} opaque={opaque:.1%} centered")
                count += 1
    assert count == 36


if __name__ == "__main__":
    source = sys.argv[1] if len(sys.argv) > 1 else environ.get("REELLEGION_SPRITE_SOURCE")
    if not source:
        sys.exit("Supply the source JPG directory or set REELLEGION_SPRITE_SOURCE")
    main(Path(source))
