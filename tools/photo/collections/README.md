# Photo collections for 20 more detailed buildings

Unfinished: no photo is downloaded yet and no model is made. Wikimedia refused the shared address of the cloud session for more than an hour (HTTP 429).

1. Copy this folder to a work folder outside git and run `python3 photos.py` there (needs Pillow and curl). It reads `cands.json` and
   saves up to 12 openly licensed photos per building in `photos/<name>/`, with author and licence in `index.json`. It waits as long as Wikimedia asks.
2. Give each building to one agent with `BRIEF.md`. S is the work folder, W the worktree. They write only their own folder and `S/out/<name>/`.
3. `node merge.mjs <work folder>` puts their records and credits into `data/`.

`cands.json` holds 24 buildings: the first 19 and `valdemara-3` are the 20 to do; `jauniela-22`, `blaumana-28`, `barona-11` and `detman-house` are spares.
Remove this folder before the pull request. Photos never go into git.
