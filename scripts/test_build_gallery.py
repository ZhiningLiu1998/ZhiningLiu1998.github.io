"""Check full-frame Gallery copies, build freshness and failure retention."""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageCms

spec = importlib.util.spec_from_file_location("build_gallery", Path(__file__).with_name("build-gallery.py"))
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class GalleryDisplayTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "assets/js").mkdir(parents=True)
        (self.root / "images/gallery/processed").mkdir(parents=True)
        self.src = "images/gallery/processed/photo.JPG"
        image = Image.new("RGB", (2400, 1200), "#d02020")
        image.paste("#2040d0", (0, 0, 400, 1200))
        image.paste("#20d040", (2000, 0, 2400, 1200))
        exif = Image.Exif()
        exif[274] = 6
        self.profile = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
        image.save(self.root / self.src, exif=exif, icc_profile=self.profile)
        self.gallery(self.src)

    def gallery(self, *sources):
        (self.root / "assets/js/gallery-data.js").write_text(
            "const galleryPhotos = " + json.dumps([{"src": src, "caption": src} for src in sources]) + ";"
        )

    def test_full_frame_orientation_color_and_freshness(self):
        original = (self.root / self.src).read_bytes()
        sources, version = builder.read_sources(self.root)
        manifest = builder.build(self.root, sources, version)
        self.assertTrue(builder.check(self.root, version)[0])
        self.assertEqual((self.root / self.src).read_bytes(), original)
        for name in manifest["outputs"]:
            if not name.endswith(".webp"):
                continue
            with Image.open(self.root / "images/gallery/display" / name) as image:
                limit = int(name.rsplit("-", 1)[1].split(".")[0])
                self.assertEqual(image.size, (limit // 2, limit))
                self.assertEqual(image.info["icc_profile"], self.profile)
                self.assertNotIn(274, image.getexif())
                top = image.getpixel((image.width // 2, 10))
                bottom = image.getpixel((image.width // 2, image.height - 10))
                self.assertGreater(top[2], top[0] + 100)
                self.assertGreater(bottom[1], bottom[0] + 100)
        (self.root / self.src).write_bytes(original + b"changed")
        _, changed = builder.read_sources(self.root)
        self.assertFalse(builder.check(self.root, changed)[0])
        generated = self.root / "images/gallery/display/data.js"
        generated.write_text("broken")
        self.assertFalse(builder.check(self.root, version)[0])

    def test_missing_unsafe_and_corrupt_images_leave_previous_build(self):
        sources, version = builder.read_sources(self.root)
        builder.build(self.root, sources, version)
        output = self.root / "images/gallery/display"
        retained = {path.name: path.read_bytes() for path in output.iterdir()}
        self.gallery("images/gallery/processed/missing.JPG")
        with self.assertRaisesRegex(ValueError, "Missing Gallery photograph"):
            builder.read_sources(self.root)
        self.gallery("images/gallery/processed/../outside.JPG")
        with self.assertRaisesRegex(ValueError, "outside images/gallery/processed"):
            builder.read_sources(self.root)
        self.gallery(self.src, "images/gallery/processed/broken.JPG")
        (self.root / "images/gallery/processed/broken.JPG").write_bytes(b"broken")
        sources, version = builder.read_sources(self.root)
        with self.assertRaises(OSError):
            builder.build(self.root, sources, version)
        self.assertEqual({path.name: path.read_bytes() for path in output.iterdir()}, retained)


if __name__ == "__main__":
    unittest.main()
