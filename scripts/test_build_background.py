"""Regression checks for Gallery edits and incomplete background builds."""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

spec = importlib.util.spec_from_file_location("build_background", Path(__file__).with_name("build-background.py"))
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class GalleryBackgroundTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "assets/js").mkdir(parents=True)
        (self.root / "images/gallery/thumbs").mkdir(parents=True)
        (self.root / "images/gallery/processed").mkdir(parents=True)
        for name, color, size in (("red", "#d02020", (120, 60)), ("blue", "#2040d0", (60, 120))):
            Image.new("RGB", (64, 64), color).save(self.root / f"images/gallery/thumbs/{name}.jpg")
            Image.new("RGB", size, color).save(self.root / f"images/gallery/processed/{name}.JPG")

    def gallery(self, *names):
        photos = [{"src": f"images/gallery/processed/{name}.JPG", "caption": name} for name in names]
        (self.root / "assets/js/gallery-data.js").write_text("const galleryPhotos = " + json.dumps(photos) + ";")

    def test_gallery_edit_and_changed_output_are_detected(self):
        self.gallery("red")
        sources, version = builder.read_sources(self.root)
        manifest = builder.build(self.root, sources, version)
        self.assertTrue(builder.check(self.root, version)[0])
        self.assertEqual(manifest["photo_count"], 1)

        self.gallery("red", "blue")
        sources, changed_version = builder.read_sources(self.root)
        self.assertNotEqual(version, changed_version)
        self.assertFalse(builder.check(self.root, changed_version)[0])
        rebuilt = builder.build(self.root, sources, changed_version)
        self.assertEqual(rebuilt["photo_count"], 2)
        self.assertTrue(builder.check(self.root, changed_version)[0])
        with Image.open(self.root / "images/background/collage-desktop-b0.webp") as sheet:
            positions = {item["src"]: item for item in rebuilt["layouts"]["desktop"]["placements"]}
            def center(name):
                item = positions[f"images/gallery/processed/{name}.JPG"]
                return sheet.getpixel(((item["x"] + item["width"] // 2) % sheet.width,
                                       (item["y"] + item["height"] // 2) % sheet.height))
            red, blue = center("red"), center("blue")
            self.assertGreater(red[0], red[2] + 100)
            self.assertGreater(blue[2], blue[0] + 100)

        original = self.root / "images/gallery/processed/red.JPG"
        original.write_bytes(original.read_bytes() + b"changed photograph")
        _, photo_version = builder.read_sources(self.root)
        self.assertNotEqual(photo_version, changed_version)
        self.assertFalse(builder.check(self.root, photo_version)[0])

        output = self.root / "images/background/collage-mobile-b8.webp"
        output.write_bytes(b"broken")
        self.assertFalse(builder.check(self.root, changed_version)[0])

    def test_missing_or_unsafe_photo_is_rejected(self):
        self.gallery("missing")
        with self.assertRaisesRegex(ValueError, "Missing Gallery photograph"):
            builder.read_sources(self.root)
        self.gallery("../outside")
        with self.assertRaisesRegex(ValueError, "outside images/gallery/processed"):
            builder.read_sources(self.root)
        self.gallery("red")
        (self.root / "images/gallery/thumbs/red.jpg").unlink()
        with self.assertRaisesRegex(ValueError, "Missing Gallery thumbnail"):
            builder.read_sources(self.root)
        self.assertFalse((self.root / "images/background").exists())

    def test_corrupt_photo_does_not_replace_existing_assets(self):
        self.gallery("red", "blue")
        (self.root / "images/gallery/thumbs/blue.jpg").write_bytes(b"not an image")
        output = self.root / "images/background"
        output.mkdir()
        retained = output / "collage-desktop-b8.webp"
        retained.write_bytes(b"previous build")
        sources, version = builder.read_sources(self.root)
        with self.assertRaises(OSError):
            builder.build(self.root, sources, version)
        self.assertEqual(retained.read_bytes(), b"previous build")
        self.assertEqual(list(output.iterdir()), [retained])

    def test_original_frame_and_orientation_survive_the_collage(self):
        self.gallery("red", "blue")
        original = Image.new("RGB", (120, 60), "#d02020")
        original.paste("#2040d0", (0, 0, 20, 60))
        original.paste("#20d040", (100, 0, 120, 60))
        exif = Image.Exif()
        exif[274] = 6
        original.save(self.root / "images/gallery/processed/red.JPG", exif=exif)
        sources, _ = builder.read_sources(self.root)
        photos = builder.photographs(self.root, sources)
        oriented = photos[0]
        self.assertEqual((oriented.width, oriented.height), (60, 120))
        top, bottom = oriented.image.getpixel((30, 5)), oriented.image.getpixel((30, 115))
        self.assertGreater(top[2], top[0] + 100)
        self.assertGreater(bottom[1], bottom[0] + 100)

        sheet, placements = builder.arrange(photos, 3, "repeatable")
        repeated, same_placements = builder.arrange(photos, 3, "repeatable")
        self.assertEqual(placements, same_placements)
        self.assertEqual(sheet.tobytes(), repeated.tobytes())
        self.assertEqual({item["src"] for item in placements}, {item["src"] for item in sources})
        self.assertGreater(len({item["y"] for item in placements}), 1)
        for item in placements:
            self.assertAlmostEqual(item["photoWidth"] / item["photoHeight"],
                                   item["sourceWidth"] / item["sourceHeight"], delta=0.01)
            self.assertLess(item["y"], sheet.height)
        self.assertGreater(sheet.getchannel("A").getextrema()[1], 0)


if __name__ == "__main__":
    unittest.main()
