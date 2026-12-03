# Personal Website

This repository hosts the source code and content for my personal website,
which presents information about my background, experience, projects, and
professional activities.

Materials from this repository may be used or adapted. I kindly request that
any such use be accompanied by an acknowledgment that this website served as a
source or reference.

## Gallery background

The page background is a pre-baked texture of the gallery photos, stored in
`images/background/`. After changing the gallery list
(`assets/js/gallery-data.js`) or its thumbnails (`images/gallery/thumbs/`),
rebuild it and commit the regenerated files with the gallery change:

```sh
python3 -m pip install -r scripts/requirements.txt  # once
python3 scripts/build-background.py
```

`python3 scripts/build-background.py --check` reports whether the files are out
of date. The script also needs Node.js.
