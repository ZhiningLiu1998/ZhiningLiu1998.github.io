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

## English and Chinese

The page is in English by default; the button next to the appearance toggle
switches to Chinese and remembers the choice (`?lang=en` or `?lang=zh` in the
address picks one for a link). `assets/js/i18n.js` handles the switch.

- Copy in `index.html` is written in both languages, side by side:
  `<span data-lang="en">News</span><span data-lang="zh">新闻</span>`. Copy
  written once, such as a paper title, shows in both.
- An attribute takes its Chinese from `data-zh-aria-label`, `data-zh-title` or
  `data-zh-alt` on the same element.
- Labels repeated across papers (tags and filters, link labels such as
  Project, highlights, research topics), the text that scripts write, and the
  Chinese paper insights for `assets/js/research-data.js` are in the
  `siteTextZh` block near the end of `index.html`. A label missing there stays
  in English.

## Preview tools

With `data-preview` on `<html>`, the page adds a background tuning panel and a
play/pause button, which save their own settings. Without it, the page uses the
fixed defaults in `assets/js/collage.js` and ignores saved tuning settings.
