# Personal Website

This repository hosts the source code and content for my personal website,
which presents information about my background, experience, projects, and
professional activities.

Materials from this repository may be used or adapted. I kindly request that
any such use be accompanied by an acknowledgment that this website served as a
source or reference.

## Gallery images

The page background is a pre-baked texture of the gallery photos
(`images/background/`), and the photo viewer uses resized copies
(`images/gallery/display/`). Both are built from the original photos in
`images/gallery/processed/`; the square thumbnails in `images/gallery/thumbs/`
still set the strength of the location-cover overlays. After changing the
gallery list (`assets/js/gallery-data.js`) or its photos, rebuild both and
commit the regenerated files with the gallery change:

```sh
python3 -m pip install -r scripts/requirements.txt  # once
python3 scripts/build-background.py
python3 scripts/build-gallery.py
```

Both scripts accept `--check`, which reports whether their files are out of
date. They also need Node.js and run without network access.

## Preview tools

With `data-preview` on `<html>`, the page adds a background tuning panel and a
play/pause button, which save their own settings. Without it, the page uses the
fixed defaults in `assets/js/collage.js` and ignores saved tuning settings.
