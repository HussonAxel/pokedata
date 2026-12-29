#!/usr/bin/env python3
"""
Prépare les images du Foyer : décors et bâtiments de Pokémon Pokopia, sols générés ici,
fonds de combat de Pokémon Showdown.

Les images de Pokopia viennent d'un dépôt public qui les rassemble
(deeneydigital/pokopia-assets-cdn), lu à un commit figé pour que le résultat soit
reproductible. Le script retire le badge « maison » posé sur les kits de construction,
rogne le vide autour de chaque objet, et tire de quelques maisons une variante de toit
pour les bâtiments que Pokopia n'a pas (Centre Pokémon, Pension, Laboratoire, Filature).

Le jeu est privé ; ces images appartiennent à Nintendo / Creatures / Game Freak / The
Pokémon Company et ne doivent pas servir hors de cet usage.

Les sols (herbe, prairie sauvage, sable, pavés) sont dessinés par ce script, en textures qui
se répètent sans jointure ; les Balls aussi, que Pokopia n'a pas en objet.

Usage : python3 scripts/foyer-assets.py   (demande Pillow et NumPy)
Sortie : apps/web/public/foyer/ (decor, icons et ground en .webp, battle en .png)
Après un changement d'image, incrémenter FOYER_ASSETS_VERSION dans
apps/web/src/features/foyer/assets.ts.
"""

from __future__ import annotations

import colorsys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

COMMIT = "89edb9368a259f0113c632c0690a3781d97eabeb"
RAW = (
    "https://raw.githubusercontent.com/deeneydigital/pokopia-assets-cdn/"
    f"{COMMIT}/pokopia-assets/items"
)
OUT = Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "foyer"
CACHE = Path(__file__).resolve().parent / ".cache" / "pokopia" / COMMIT[:12]

# Kits de construction : une maison vue de face, avec un badge posé en bas à gauche.
KITS = {
    **{f"{style}-{stage}": f"{style}-{stage}-kit"
       for style in ("leaf", "stone", "sand", "city")
       for stage in ("den", "hut", "cottage", "house")},
    "furnace": "furnace-kit",
    "windmill": "windmill-kit",
    "waterwheel": "waterwheel-kit",
}

# Objets repris tels quels.
ITEMS = (
    # Verger et nature
    "leppa-tree", "pecha-tree", "aspear-tree", "rawst-tree", "chesto-tree", "lum-tree",
    "pointy-tree", "large-palm-tree", "tall-grass", "yellow-tall-grass", "berry-basket",
    "wildflowers", "wildflowers-blue", "mountain-flowers", "dandy-flowers",
    "adorable-hedge", "healthy-hedge", "stylish-hedge", "damp-hedge", "flowering-duckweed",
    # Carrière, forge, générateur
    "stone", "smooth-rock", "iron-ore", "copper-ore", "excavation-tools", "cart", "handcar",
    "smelting-furnace", "metallic-smelting-furnace", "iron-ingot", "metal-drum",
    "mini-generator", "control-unit",
    # Laboratoire et filature
    "science-experiment", "microscope", "computer", "bookcase", "knitting-supplies", "fluff",
    "twine",
    # Cuisine et entrepôt
    "bread-oven", "cooking-pot", "kitchen-table", "table-setting", "menu-board",
    "wooden-crate", "barrel", "storage-box", "big-storage-box", "cardboard-boxes",
    # Pension, Centre
    "straw-bed", "berry-bed", "poke-ball-light", "information-board", "mailbox",
    # Loisirs
    "campfire", "bonfire", "sideways-log", "hot-spring-spout", "water-basin", "beach-chair",
    "slide", "sandbox", "tire-toy", "punching-bag", "beach-parasol", "picnic-basket",
    # Décor
    "town-streetlight", "mushroom-streetlight", "garden-light", "wooden-bench", "pinwheels",
    "wooden-birdhouse", "garden-flowers", "extravagant-flowers", "horsea-fountain",
    "mysterious-statue", "signpost", "wooden-fencing", "lantern",
)

# Variantes : maison d'origine, teinte de son toit (en degrés) et teinte voulue.
VARIANTS = {
    "center": ("city-house", (12, 48), 356),
    "daycare": ("sand-cottage", (150, 230), 335),
    "lab": ("stone-house", (255, 300), 205),
    "spinnery": ("leaf-cottage", (70, 150), 42),
}

# Fonds de combat Showdown, choisis par région et type de salle (battle-screen.tsx).
BATTLE_BACKGROUNDS = (
    "meadow", "forest", "route", "river", "beach", "mountain",
    "volcanocave", "icecave", "desert", "deepsea",
)


# Icône de chaque ressource (public/foyer/icons), tirée des mêmes objets.
RESOURCE_ICONS = {
    "berries": "leppa-berry",
    "water": "fresh-water",
    "meals": "curry-and-rice",
    "ore": "iron-ore",
    "ingots": "iron-ingot",
    "energy": "crystal-fragment",
    "fibers": "twine",
    "knowledge": "open-book",
    "candy": "common-candy",
}


def fetch(name: str) -> Path:
    target = CACHE / f"{name}.png"
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(f"{RAW}/{name}.png", timeout=30) as response:
            target.write_bytes(response.read())
    return target


def trim(image: Image.Image) -> Image.Image:
    """Rogne le vide : le bas de l'image devient la ligne de sol."""
    alpha = image.getchannel("A").point(lambda value: 255 if value > 24 else 0)
    return image.crop(alpha.getbbox())


def without_badge(image: Image.Image) -> Image.Image:
    """
    Efface le badge orange et blanc des kits. Les maisons sont vues de face et presque
    symétriques : la partie cachée se reconstruit avec le reflet du côté droit.
    """
    pixels = np.array(image.convert("RGBA"))
    height, width = pixels.shape[:2]
    red, green, blue, alpha = (pixels[..., i].astype(int) for i in range(4))
    corner = np.zeros((height, width), bool)
    corner[int(height * 0.6):, : int(width * 0.4)] = True
    orange = corner & (alpha > 200) & (red > 235) & (green > 90) & (green < 150) & (blue < 90)
    ys, xs = np.nonzero(orange)
    x0, x1 = max(0, xs.min() - 9), min(width, xs.max() + 10)
    y0, y1 = max(0, ys.min() - 9), min(height, ys.max() + 10)
    badge = np.zeros((height, width), bool)
    badge[y0:y1, x0:x1] = True
    body = np.nonzero((alpha > 120) & ~badge)[1]
    axis = body.min() + body.max()
    result = pixels.copy()
    for x in range(x0, x1):
        mirror = axis - x
        inside = 0 <= mirror < width
        result[y0:y1, x] = pixels[y0:y1, mirror] if inside else 0
    return Image.fromarray(result)


def recolour(image: Image.Image, source: tuple[int, int], target: int) -> Image.Image:
    """Déplace une plage de teintes (le toit) vers une autre, sans toucher au reste."""
    pixels = np.array(image.convert("RGBA"))
    for y, x in np.argwhere(pixels[..., 3] > 0):
        r, g, b = (value / 255 for value in pixels[y, x, :3])
        hue, light, saturation = colorsys.rgb_to_hls(r, g, b)
        if saturation > 0.22 and source[0] <= hue * 360 <= source[1]:
            r, g, b = colorsys.hls_to_rgb(target / 360, light, saturation)
            pixels[y, x, :3] = [round(value * 255) for value in (r, g, b)]
    return Image.fromarray(pixels)


def noise(size: int, cells: int, rng: np.random.Generator) -> np.ndarray:
    """Bruit doux qui se répète sans jointure, entre 0 et 1."""
    grid = rng.random((cells, cells)).astype("float32")
    tiled = np.tile(grid, (3, 3))
    image = Image.fromarray(tiled, "F").resize((size * 3, size * 3), Image.BICUBIC)
    return np.clip(np.array(image)[size : size * 2, size : size * 2], 0, 1)


def ground(base, light, dark, blades: int, dots, seed: int, size: int = 768) -> Image.Image:
    """Herbe peinte : grandes taches douces, touffes de brins et petites fleurs."""
    rng = np.random.default_rng(seed)
    mix = 0.65 * noise(size, 5, rng) + 0.35 * noise(size, 13, rng)
    # Trois tons francs plutôt qu'un dégradé, comme les aplats de Pokopia.
    step = np.digitize(mix, [0.4, 0.62])
    colours = np.array([dark, base, light], "uint8")[step]
    image = Image.fromarray(colours).filter(ImageFilter.GaussianBlur(2.2))
    scale = 3
    layer = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    def wrapped(paint, x, y):
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                if -30 < x + dx < size + 30 and -30 < y + dy < size + 30:
                    paint((x + dx) * scale, (y + dy) * scale)

    for _ in range(blades):
        x, y = rng.random(2) * size
        tone = (*(light if rng.random() < 0.5 else dark), 200)
        lean = rng.uniform(-2, 2)

        def tuft(cx, cy, tone=tone, lean=lean):
            for offset, tall in ((-4, 5), (0, 8), (4, 5.5)):
                draw.line(
                    [(cx + offset * scale * 0.7, cy), (cx + (offset + lean) * scale, cy - tall * scale)],
                    fill=tone, width=int(scale * 1.7), joint="curve",
                )

        wrapped(tuft, x, y)
    for colour, count in dots:
        for _ in range(count):
            x, y = rng.random(2) * size
            radius = rng.uniform(1.3, 2.3) * scale
            wrapped(
                lambda cx, cy, colour=colour, radius=radius: draw.ellipse(
                    (cx - radius, cy - radius, cx + radius, cy + radius), fill=(*colour, 235)
                ),
                x, y,
            )
    image = image.convert("RGBA")
    image.alpha_composite(layer.resize((size, size), Image.LANCZOS))
    return image.convert("RGB")


def bare(base, light, dark, pebbles: int, seed: int, size: int = 512) -> Image.Image:
    """Terre battue : les mêmes taches douces que l'herbe, avec quelques galets."""
    rng = np.random.default_rng(seed)
    mix = 0.6 * noise(size, 6, rng) + 0.4 * noise(size, 17, rng)
    colours = np.array([dark, base, light], "uint8")[np.digitize(mix, [0.36, 0.66])]
    image = Image.fromarray(colours).filter(ImageFilter.GaussianBlur(3)).convert("RGBA")
    scale = 3
    layer = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for _ in range(pebbles):
        x, y = rng.random(2) * size
        rx, ry = rng.uniform(2, 4.5) * scale, rng.uniform(1.6, 3) * scale
        tone = light if rng.random() < 0.5 else dark
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                cx, cy = (x + dx) * scale, (y + dy) * scale
                draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(*tone, 220))
    image.alpha_composite(layer.resize((size, size), Image.LANCZOS))
    return image.convert("RGB")


def paving(base, light, dark, joint, seed: int, size: int = 512, cell: int = 64) -> Image.Image:
    """Dalles arrondies en quinconce, pour les places et les ateliers."""
    rng = np.random.default_rng(seed)
    scale = 3
    image = Image.new("RGB", (size * scale, size * scale), joint)
    draw = ImageDraw.Draw(image)
    rows = size // (cell // 2)
    for row in range(rows):
        shift = cell // 2 if row % 2 else 0
        for col in range(size // cell):
            tone = (base, light, dark)[int(rng.choice(3, p=(0.6, 0.22, 0.18)))]
            x0, y0 = col * cell + shift + 2, row * cell // 2 + 2
            for dx in (0, -size):
                draw.rounded_rectangle(
                    ((x0 + dx) * scale, y0 * scale, (x0 + dx + cell - 4) * scale,
                     (y0 + cell // 2 - 4) * scale),
                    radius=9 * scale, fill=tone,
                )
    return image.resize((size, size), Image.LANCZOS)


def ball(top, stripes=None, size: int = 96) -> Image.Image:
    """Poké Ball dessinée comme les objets de Pokopia : aplats, reflet et contour doux."""
    scale = 6
    full = size * scale
    image = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    box = (full * 0.06, full * 0.06, full * 0.94, full * 0.94)
    outline = (66, 58, 62)
    draw.ellipse(box, fill=(246, 244, 240))
    draw.pieslice(box, 180, 360, fill=top)
    if stripes:
        for side in (-1, 1):
            cx = full * (0.5 + side * 0.27)
            draw.polygon(
                [(cx - full * 0.07, full * 0.5), (cx + full * 0.07, full * 0.5),
                 (cx + full * 0.05 - side * full * 0.06, full * 0.14),
                 (cx - full * 0.05 - side * full * 0.06, full * 0.1)],
                fill=stripes,
            )
    shade = Image.new("RGBA", image.size, (0, 0, 0, 0))
    ImageDraw.Draw(shade).ellipse(box, fill=(70, 40, 60, 55))
    ImageDraw.Draw(shade).ellipse((0, -full * 0.06, full * 0.86, full * 0.82), fill=(0, 0, 0, 0))
    image.alpha_composite(shade)
    draw.rectangle((full * 0.07, full * 0.47, full * 0.93, full * 0.53), fill=outline)
    draw.ellipse((full * 0.37, full * 0.37, full * 0.63, full * 0.63), fill=outline)
    draw.ellipse((full * 0.42, full * 0.42, full * 0.58, full * 0.58), fill=(250, 248, 246))
    glare = Image.new("RGBA", image.size, (0, 0, 0, 0))
    ImageDraw.Draw(glare).ellipse(
        (full * 0.2, full * 0.16, full * 0.4, full * 0.29), fill=(255, 255, 255, 150)
    )
    image.alpha_composite(glare)
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).ellipse(box, fill=255)
    image.putalpha(mask)
    ImageDraw.Draw(image).ellipse(box, outline=outline, width=int(full * 0.035))
    return image.resize((size, size), Image.LANCZOS)


def save(image: Image.Image, path: Path, quality: int = 88):
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "WEBP", quality=quality, method=6)


def main():
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(fetch, [*KITS.values(), *ITEMS, *RESOURCE_ICONS.values()]))

    images = {name: Image.open(fetch(name)).convert("RGBA") for name in ITEMS}
    for name, kit in KITS.items():
        images[name] = without_badge(Image.open(fetch(kit)).convert("RGBA"))
    for name, (origin, source, target) in VARIANTS.items():
        images[name] = recolour(images[origin], source, target)
    for name, image in images.items():
        save(trim(image), OUT / "decor" / f"{name}.webp")

    for name, item in RESOURCE_ICONS.items():
        icon = trim(Image.open(fetch(item)).convert("RGBA"))
        icon.thumbnail((96, 96), Image.LANCZOS)
        save(icon, OUT / "icons" / f"{name}.webp")
    save(ball((226, 72, 70)), OUT / "icons" / "pokeball.webp")
    save(ball((70, 128, 206), (226, 72, 70)), OUT / "icons" / "superball.webp")

    save(
        ground((146, 204, 98), (160, 214, 110), (131, 192, 90), 210,
               [((255, 255, 255), 16), ((255, 224, 120), 14)], 7),
        OUT / "ground" / "grass.webp", 84,
    )
    save(
        ground((92, 158, 84), (104, 170, 90), (79, 143, 78), 420, [((214, 236, 150), 12)], 11),
        OUT / "ground" / "wild.webp", 84,
    )
    save(
        bare((226, 197, 140), (236, 211, 160), (211, 180, 123), 60, 3),
        OUT / "ground" / "sand.webp", 86,
    )
    save(
        paving((214, 205, 190), (224, 217, 204), (203, 193, 177), (184, 173, 155), 5),
        OUT / "ground" / "paving.webp", 86,
    )

    (OUT / "battle").mkdir(parents=True, exist_ok=True)
    for name in BATTLE_BACKGROUNDS:
        target = OUT / "battle" / f"{name}.png"
        if not target.exists():
            request = urllib.request.Request(
                f"https://play.pokemonshowdown.com/fx/bg-{name}.png",
                # Le serveur refuse l'agent par défaut de Python.
                headers={"User-Agent": "Mozilla/5.0 (compatible; foyer-assets)"},
            )
            with urllib.request.urlopen(request) as response:
                target.write_bytes(response.read())
    print(f"{len(images)} décors, {len(RESOURCE_ICONS) + 2} icônes, 4 sols et {len(BATTLE_BACKGROUNDS)} fonds de combat dans {OUT}")


if __name__ == "__main__":
    main()
