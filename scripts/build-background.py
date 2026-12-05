#!/usr/bin/env python3
"""Bake every Gallery photograph into the homepage's repeating backgrounds.

Run after editing assets/js/gallery-data.js, its photographs or thumbnails:
    python3 scripts/build-background.py
Verify that the committed images match their sources:
    python3 scripts/build-background.py --check

Requires Node.js and Pillow with WebP support. No browser or network is used.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import subprocess
import sys
from pathlib import Path
from typing import NamedTuple

from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageStat, features

CELL = 128
DISPLAY_CELL = 210
BLURS = (0, 4, 6, 8, 12, 20)
COLUMNS = {"desktop": 8, "mobile": 3}
EXTRACT_GALLERY = """
const fs = require("fs"), vm = require("vm");
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(process.argv[1], "utf8"), context);
process.stdout.write(vm.runInContext("JSON.stringify(galleryPhotos)", context));
"""


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_sources(root: Path) -> tuple[list[dict[str, str]], str]:
    """Validate the Gallery photographs and thumbnails used by the build."""
    data_file = root / "assets/js/gallery-data.js"
    try:
        result = subprocess.run(
            ["node", "-e", EXTRACT_GALLERY, str(data_file)],
            check=True, capture_output=True, text=True,
        )
        photos = json.loads(result.stdout)
    except (OSError, subprocess.CalledProcessError, ValueError) as error:
        raise ValueError(f"Cannot read Gallery data from {data_file}: {error}") from error
    if not isinstance(photos, list) or not photos:
        raise ValueError("Gallery must contain at least one photograph.")
    inputs = []
    source_hash = hashlib.sha256()
    source_hash.update(Path(__file__).read_bytes())
    source_hash.update(data_file.read_bytes())
    for photo in photos:
        src = photo.get("src") if isinstance(photo, dict) else None
        if not isinstance(src, str) or not src.startswith("images/gallery/processed/"):
            raise ValueError(f"Gallery entry has an unsupported local photo path: {src!r}")
        thumbnail = str(Path(src.replace("processed/", "thumbs/", 1)).with_suffix(".jpg"))
        item = {"src": src, "thumbnail": thumbnail}
        for label, name, directory, key in (
            ("photograph", src, "images/gallery/processed", "photo_sha256"),
            ("thumbnail", thumbnail, "images/gallery/thumbs", "sha256"),
        ):
            path = (root / name).resolve()
            if not path.is_relative_to((root / directory).resolve()):
                raise ValueError(f"Gallery {label} is outside {directory}: {name}")
            if not path.is_file():
                raise ValueError(f"Missing Gallery {label}: {name}")
            image_hash = digest(path.read_bytes())
            source_hash.update(name.encode())
            source_hash.update(bytes.fromhex(image_hash))
            item[key] = image_hash
        inputs.append(item)
    return inputs, source_hash.hexdigest()


class Photograph(NamedTuple):
    src: str
    image: Image.Image
    width: int
    height: int


def photographs(root: Path, inputs: list[dict[str, str]]) -> list[Photograph]:
    """Decode small copies while preserving each photograph's oriented ratio."""
    result = []
    for item in inputs:
        with Image.open(root / item["src"]) as original:
            width, height = original.size
            if original.getexif().get(274, 1) in (5, 6, 7, 8):
                width, height = height, width
            # JPEG decoding can discard unused resolution before allocating RGB.
            original.draft("RGB", (256, 256))
            image = ImageOps.exif_transpose(original)
            image.thumbnail((256, 256), Image.Resampling.LANCZOS)
            image = image.convert("RGBA")
        result.append(Photograph(item["src"], image, width, height))
    return result


def arrange(photos: list[Photograph], columns: int, seed: str) -> tuple[Image.Image, list[dict]]:
    """Bake staggered lanes with a shared vertical period and wrapped photos."""
    rng = random.Random(seed)
    order = list(range(len(photos)))
    rng.shuffle(order)
    # A small Gallery still fills every lane; normal Galleries use each photo once.
    order = [order[i % len(order)] for i in range(max(columns, len(order)))]
    lanes: list[list[dict]] = [[] for _ in range(columns)]
    lengths = [0.0] * columns
    for index in order:
        photo = photos[index]
        width = round(112 * rng.uniform(0.80, 0.96))
        height = max(1, round(width * photo.height / photo.width))
        image = photo.image.resize((width, height), Image.Resampling.LANCZOS)
        mask = Image.new("L", image.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, width - 1, height - 1), radius=6, fill=255)
        image.putalpha(mask)
        angle = rng.uniform(-2.5, 2.5)
        tile = image.rotate(angle, Image.Resampling.BICUBIC, expand=True)
        lane = min(range(columns), key=lengths.__getitem__)
        center = (lane + 0.5) * CELL + rng.uniform(-5, 5)
        x = round(center - tile.width / 2)
        gap = rng.uniform(8, 20)
        lanes[lane].append({
            "src": photo.src, "tile": tile, "x": x, "gap": gap, "angle": angle,
            "photoWidth": width, "photoHeight": height,
            "sourceWidth": photo.width, "sourceHeight": photo.height,
        })
        lengths[lane] += tile.height + gap
    height = max(CELL, math.ceil(max(lengths) / 8) * 8)
    sheet = Image.new("RGBA", (columns * CELL, height))
    placements = []
    for lane, items in enumerate(lanes):
        extra_gap = (height - lengths[lane]) / len(items)
        cursor = rng.uniform(0, height)
        for item in items:
            tile = item["tile"]
            x, y = item["x"], round(cursor) % height
            # Repeat the whole rotated image across any crossed period edge.
            for px in (x - sheet.width, x, x + sheet.width):
                if px >= sheet.width or px + tile.width <= 0:
                    continue
                for py in (y - height, y):
                    if py + tile.height > 0:
                        sheet.alpha_composite(tile, (px, py))
            placements.append({
                key: value for key, value in item.items() if key not in ("tile", "gap")
            } | {"y": y, "width": tile.width, "height": tile.height, "lane": lane})
            cursor += tile.height + item["gap"] + extra_gap
    return sheet, placements


def overlay_opacities(root: Path, inputs: list[dict[str, str]]) -> dict[str, float]:
    """Precompute the Gallery location labels' centre-weighted darkening."""
    result = {}
    for item in inputs:
        with Image.open(root / item["thumbnail"]) as image:
            image = ImageOps.exif_transpose(image).convert("RGB")
            size = min(image.size) * 0.5
            x, y = (image.width - size) / 2, (image.height - size) / 2
            sample = image.resize((64, 64), Image.Resampling.BILINEAR, box=(x, y, x + size, y + size))
        red, green, blue = ImageStat.Stat(sample).mean
        luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
        result[item["src"]] = round(min(0.58, max(0.16, 0.12 + luminance / 255 * 0.54)), 2)
    return result


def wrap_blur(image: Image.Image, radius: float) -> Image.Image:
    """Blur premultiplied pixels, wrapping the edges to keep repeats seamless."""
    if not radius:
        return image
    border = math.ceil(radius * 3) + 2
    width, height = image.size
    padded = Image.new("RGBA", (width + 2 * border, height + 2 * border))
    # Nine copies are clipped while pasting; the large centre is stored once.
    for y in (-height, 0, height):
        for x in (-width, 0, width):
            padded.paste(image, (border + x, border + y))
    blurred = padded.convert("RGBa").filter(ImageFilter.GaussianBlur(radius)).convert("RGBA")
    return blurred.crop((border, border, border + width, border + height))


def write_atomic(path: Path, data: bytes) -> None:
    staging = path.with_name(path.name + ".tmp")
    try:
        staging.write_bytes(data)
        staging.replace(path)
    finally:
        staging.unlink(missing_ok=True)


def check(root: Path, source_hash: str) -> tuple[bool, str]:
    output = root / "images/background"
    try:
        manifest = json.loads((output / "manifest.json").read_text())
        if manifest["source_sha256"] != source_hash:
            return False, "Gallery sources or the generator changed; rebuild the backgrounds."
        for name, expected in manifest["outputs"].items():
            path = output / name
            if path.parent != output or not path.is_file() or digest(path.read_bytes()) != expected["sha256"]:
                return False, f"Generated file is missing or changed: images/background/{name}"
    except (OSError, ValueError, KeyError, TypeError) as error:
        return False, f"Background manifest is missing or invalid: {error}"
    return True, f"Backgrounds match all {manifest['photo_count']} Gallery photographs."


def build(root: Path, inputs: list[dict[str, str]], source_hash: str) -> dict:
    if not features.check("webp"):
        raise ValueError("This Pillow installation has no WebP encoder; install scripts/requirements.txt.")
    photos = photographs(root, inputs)  # Fail on invalid photos before touching outputs.
    overlays = overlay_opacities(root, inputs)
    seed = digest(json.dumps([item["src"] for item in inputs]).encode())
    output = root / "images/background"
    output.mkdir(parents=True, exist_ok=True)
    config = {
        "version": source_hash[:16], "photoCount": len(inputs), "blurLevels": list(BLURS),
        "layouts": {}, "overlays": overlays,
    }
    manifest = {
        "source_sha256": source_hash, "photo_count": len(inputs), "cell_px": CELL,
        "pillow_version": Image.__version__, "inputs": inputs, "outputs": {}, "layouts": {},
    }
    for name, columns in COLUMNS.items():
        sheet, placements = arrange(photos, columns, seed + name)
        layout = {
            "columns": columns, "width": sheet.width, "height": sheet.height,
            "cell": CELL, "displayCell": DISPLAY_CELL, "files": {},
        }
        manifest["layouts"][name] = {
            "width": sheet.width, "height": sheet.height, "placements": placements,
        }
        for blur in BLURS:
            filename = f"collage-{name}-b{blur}.webp"
            path = output / filename
            staging = path.with_name(path.name + ".tmp")
            baked = wrap_blur(sheet, blur * CELL / DISPLAY_CELL)
            try:
                baked.save(staging, format="WEBP", quality=78, method=6)
                staging.replace(path)
            finally:
                staging.unlink(missing_ok=True)
            data = path.read_bytes()
            manifest["outputs"][filename] = {"bytes": len(data), "sha256": digest(data)}
            layout["files"][str(blur)] = f"images/background/{filename}?v={config['version']}"
        config["layouts"][name] = layout
    script = ("// Generated by scripts/build-background.py; do not edit.\n"
              "const collageBackground = " + json.dumps(config, separators=(",", ":")) + ";\n").encode()
    write_atomic(output / "data.js", script)
    manifest["outputs"]["data.js"] = {"bytes": len(script), "sha256": digest(script)}
    write_atomic(output / "manifest.json", (json.dumps(manifest, indent=2) + "\n").encode())
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1], help=argparse.SUPPRESS)
    parser.add_argument("--check", action="store_true", help="Verify generated assets without writing files.")
    args = parser.parse_args()
    root = args.root.resolve()
    try:
        inputs, source_hash = read_sources(root)
        valid, reason = check(root, source_hash)
        if args.check or valid:
            print(reason)
            return 0 if valid else 1
        manifest = build(root, inputs, source_hash)
        total = sum(item["bytes"] for item in manifest["outputs"].values())
        print(f"Baked {len(inputs)} photographs into 2 layouts × {len(BLURS)} blur levels ({total:,} bytes).")
        return 0
    except (ValueError, OSError) as error:
        print(f"Background build failed: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
