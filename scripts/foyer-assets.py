#!/usr/bin/env python3
"""
Génère les décors du Foyer à partir des graphismes officiels de Pokémon Émeraude.

Source : la décompilation pret/pokeemerald, à un commit figé pour que le résultat
soit reproductible. Les tuiles y sont stockées en PNG 4 bits indexés, les palettes
à part (JASC) et l'assemblage des « metatiles » 16×16 dans metatiles.bin : ce script
recompose chaque metatile en RGBA, puis assemble les bâtiments.

Le jeu est privé ; ces graphismes appartiennent à Nintendo / Game Freak / The Pokémon
Company et ne doivent pas servir hors de cet usage.

Les fonds de combat viennent de Pokémon Showdown (play.pokemonshowdown.com/fx), copiés
tels quels plutôt que chargés depuis leur site à chaque combat.

Usage : python3 scripts/foyer-assets.py   (demande Pillow : pip install pillow)
Sortie : apps/web/public/foyer/ (tiles.png, buildings/*.png, battle/*.png)
"""

from __future__ import annotations

import struct
import urllib.request
from pathlib import Path

from PIL import Image

COMMIT = "d08b589ac5dd459a3779beeb5787b2d687d05d56"
RAW = f"https://raw.githubusercontent.com/pret/pokeemerald/{COMMIT}/data/tilesets"
OUT = Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "foyer"
CACHE = Path(__file__).resolve().parent / ".cache" / "pokeemerald" / COMMIT[:12]
PRIMARY_TILES = 512
# Fonds de combat Showdown, choisis par région et type de salle (battle-screen.tsx).
BATTLE_BACKGROUNDS = (
    "meadow", "forest", "route", "river", "beach", "mountain",
    "volcanocave", "icecave", "desert", "deepsea",
)


def fetch(path: str) -> Path:
    target = CACHE / path
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(f"{RAW}/{path}") as response:
            target.write_bytes(response.read())
    return target


def load_palette(path: Path) -> list[tuple[int, int, int]]:
    words = path.read_text().split()
    count = int(words[2])
    values = list(map(int, words[3 : 3 + count * 3]))
    colours = [tuple(values[i * 3 : i * 3 + 3]) for i in range(count)]
    return colours + [(0, 0, 0)] * (16 - count)


class Tileset:
    def __init__(self, folder: str):
        image = Image.open(fetch(f"{folder}/tiles.png"))
        self.width = image.size[0]
        self.pixels = list(image.getdata())
        self.count = (image.size[0] // 8) * (image.size[1] // 8)
        self.metatiles = fetch(f"{folder}/metatiles.bin").read_bytes()
        self.palettes = {}
        for index in range(16):
            try:
                self.palettes[index] = load_palette(fetch(f"{folder}/palettes/{index:02d}.pal"))
            except Exception:
                pass

    def tile(self, index: int) -> list[list[int]]:
        per_row = self.width // 8
        x0, y0 = (index % per_row) * 8, (index // per_row) * 8
        return [
            [self.pixels[(y0 + y) * self.width + x0 + x] & 15 for x in range(8)] for y in range(8)
        ]


class Sheet:
    """Les metatiles d'un tileset secondaire (ou du primaire seul), prêtes à découper."""

    def __init__(self, primary: Tileset, secondary: Tileset | None):
        self.primary, self.secondary = primary, secondary
        self.palettes = dict(primary.palettes)
        if secondary:
            # Les palettes 6 à 12 viennent du tileset secondaire.
            for index in range(6, 13):
                if index in secondary.palettes:
                    self.palettes[index] = secondary.palettes[index]
        self.source = secondary or primary

    def resolve(self, tile: int):
        if tile < PRIMARY_TILES:
            return (self.primary, tile) if tile < self.primary.count else (None, 0)
        tile -= PRIMARY_TILES
        if self.secondary and tile < self.secondary.count:
            return self.secondary, tile
        return None, 0

    def metatile(self, index: int) -> Image.Image:
        entries = struct.unpack("<8H", self.source.metatiles[index * 16 : index * 16 + 16])
        image = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        pixels = image.load()
        for layer in range(2):
            for quarter in range(4):
                entry = entries[layer * 4 + quarter]
                tile, hflip, vflip, palette = entry & 0x3FF, entry >> 10 & 1, entry >> 11 & 1, entry >> 12
                tileset, local = self.resolve(tile)
                if tileset is None:
                    continue
                data = tileset.tile(local)
                colours = self.palettes.get(palette, [(255, 0, 255)] * 16)
                ox, oy = quarter % 2 * 8, quarter // 2 * 8
                for y in range(8):
                    for x in range(8):
                        colour = data[7 - y if vflip else y][7 - x if hflip else x]
                        # La couleur 0 est la transparence : on posera l'herbe dessous.
                        if colour == 0:
                            continue
                        r, g, b = colours[colour]
                        pixels[ox + x, oy + y] = (r, g, b, 255)
        return image

    def block(self, col: int, row: int, width: int, height: int) -> Image.Image:
        """Rectangle de metatiles, tel que l'éditeur de cartes les range (8 par ligne)."""
        image = Image.new("RGBA", (width * 16, height * 16), (0, 0, 0, 0))
        for y in range(height):
            for x in range(width):
                image.alpha_composite(self.metatile((row + y) * 8 + col + x), (x * 16, y * 16))
        return image


def main():
    primary = Tileset("primary/general")
    sheets = {"general": Sheet(primary, None)}
    for name in ("petalburg", "lavaridge", "fortree", "mauville", "rustboro"):
        sheets[name] = Sheet(primary, Tileset(f"secondary/{name}"))

    # Tuiles de sol, dans l'ordre attendu par la carte (domain-scene.ts, GROUND).
    ground = [
        ("general", 1, 0),  # 0 herbe
        ("mauville", 1, 10),  # 1 sable (chemins)
        ("general", 5, 1),  # 2 hautes herbes
        ("mauville", 0, 1),  # 3 fleurs roses
        ("mauville", 0, 2),  # 4 fleurs jaunes
        ("general", 5, 23),  # 5 rocher
        ("general", 4, 0),  # 6 fleurs rouges
    ]
    tiles = Image.new("RGBA", (16 * len(ground), 16), (0, 0, 0, 0))
    for index, (sheet, col, row) in enumerate(ground):
        tiles.alpha_composite(sheets[sheet].block(col, row, 1, 1), (index * 16, 0))

    buildings = {
        "tree": ("general", 6, 1, 2, 2),  # arbres du Verger
        "spring": ("lavaridge", 1, 19, 5, 4),  # source chaude de Vermilava
        "quarry": ("general", 0, 13, 3, 3),  # rocher
        "forge": ("rustboro", 0, 13, 5, 4),  # atelier en bois de Mérouville
        "generator": ("general", 0, 1, 3, 4),  # maison au toit rouge
        "spinnery": ("fortree", 3, 4, 5, 4),  # cabane de Cimetronelle
        "lab": ("rustboro", 0, 19, 7, 4),  # siège de Devon SARL, à Mérouville
        "center": ("general", 0, 9, 4, 4),  # Centre Pokémon (place)
        "daycare": ("lavaridge", 0, 4, 3, 5),  # maison de Vermilava (Pension)
    }

    (OUT / "buildings").mkdir(parents=True, exist_ok=True)
    tiles.save(OUT / "tiles.png", optimize=True)
    for name, (sheet, col, row, width, height) in buildings.items():
        sheets[sheet].block(col, row, width, height).save(OUT / "buildings" / f"{name}.png", optimize=True)
    # Icône des salles de combat sauvage sur la carte d'expédition : les hautes herbes.
    (OUT / "icons").mkdir(parents=True, exist_ok=True)
    sheets["general"].block(5, 1, 1, 1).save(OUT / "icons" / "tall-grass.png", optimize=True)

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
    print(
        f"{len(ground)} tuiles, {len(buildings)} bâtiments et "
        f"{len(BATTLE_BACKGROUNDS)} fonds de combat écrits dans {OUT}"
    )


if __name__ == "__main__":
    main()
