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

## Languages

The page is in English by default. The language button next to the appearance
toggle lists the languages, each in its own name, and remembers the choice;
`?lang=<code>` in the address picks one for a link. The codes, names and files
are in the `siteLanguages` block in the `<head>` of `index.html`, and
`assets/js/i18n.js` does the switching.

- English copy is written in `index.html` with a key:
  `<span data-i18n="nav.news">News</span>`. Copy without a key, such as a paper
  title, shows as written in every language. An attribute names its key with
  `data-i18n-aria-label`, `data-i18n-title` or `data-i18n-alt`.
- Each other language is a file, `assets/i18n/<code>.json`:
  `{ "language": "<code>", "strings": { "<key>": "<text>" } }`, loaded the first
  time it is chosen. A key a file lacks shows in English.
- In a string, `<1>…</1>` and `<2/>` stand for the elements inside the English
  copy (links, emphasis, logos, line breaks), numbered in order. A translation
  keeps every number and its nesting and may move them; a string that does not
  is shown in English. `{count}` and the like are filled in by the page;
  plural forms are `<key>.one`, `.few`, `.many` and `.other`.
- Labels repeated across papers use `tag.<filter>` (tags and filters) and
  `label.<english-words>` (link labels such as Project, highlights, research
  topics); the paper insights of `assets/js/research-data.js` use
  `insight.<paper>.<topic>`. Text that scripts write has its English in
  `i18n.js`.

## Preview tools

With `data-preview` on `<html>`, the page adds a background tuning panel and a
play/pause button, which save their own settings. Without it, the page uses the
fixed defaults in `assets/js/collage.js` and ignores saved tuning settings.

## Emoji

Emoji show as images from [Twemoji](https://github.com/jdecked/twemoji)
17.0.3, so they look the same on systems without an emoji font. The SVGs in
`assets/emoji/` are unchanged copies from `assets/svg/` of tag `v17.0.3`, only
those the page uses, named by code point without U+FE0F. Twemoji graphics are
copyright 2014-2021 Twitter and 2022-present Jason Sofonia & Justine De Caires,
licensed under CC-BY 4.0 (`assets/emoji/LICENSE-GRAPHICS`). Write an emoji as
`<img class="emoji" src="assets/emoji/1f389.svg" alt="🎉">`.
