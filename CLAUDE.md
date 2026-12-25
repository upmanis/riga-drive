# Riga Drive

What the project is and where things live: `README.md`.

## Working in parallel

Several sessions work on this repository at once.

- One feature = one branch = one worktree. Never edit files, switch branches or commit in the main checkout (the first line of `git worktree list`); it stays on `main`, clean, and is only updated with `git pull --ff-only`.
- Not in a worktree yet? Make one from the newest `main`, in a lasting folder and not in a temporary one:

      git fetch origin
      git worktree add --no-track -b my-feature .claude/worktrees/my-feature origin/main

- Commit and push the feature branch often, so no work exists only on one computer.
- `main` changes only through pull requests, merged one at a time. After another one merges, run `git fetch origin && git merge origin/main` in your branch, then check again before merging.
- Before starting, look at `gh pr list` for work on the same files. `src/renderer.ts`, `src/scene.wgsl`, `tools/build-city.mjs` and the two `tools/tile-*.mjs` next to it are touched by most features: keep changes there small, or wait for the other branch.
- Do not touch another session's worktree, branch, stash or dev server.
- The repository is public: no secrets or personal data in commits.

## A new worktree

`node_modules` and `public/world` are not in git, so each worktree needs its own:

    npm ci
    npm run cities

Rebuild with `npm run cities` after merging `main` if `tools/`, `data/` or the pack format changed. Do not copy or link `public/world` from another worktree: it must match the code.

Preview with the `riga` entry in `.claude/launch.json`; it takes a free port when 5210 is busy.

## Testing quickly

Run the smallest thing that shows the change:

| Changed | Do this |
|---|---|
| `src/*.ts`, `src/*.wgsl` | Keep `npm run dev` open and reload. No build |
| Shape or colour of a car in traffic | `npm run cars`, reload. If its length or width changed: `npm run cities` |
| Text or colours of a sign in `src/signs.json` | Reload. No build |
| A file that everything uses (`tools/geom.mjs`, `tools/shared.mjs`, the building kit) | `npm run city -- --near alberta`, reload, look there; repeat until it is right, then `npm run city` once |
| Anything else in `tools/`, `data/`, `src/signs.json`, `src/schemes.json` | `npm run city`, reload |
| `data/osm.json`, `tools/places.mjs` | `npm run cities`, which also makes the small map |
| New worktree, merged `main`, before a pull request | `npm run cities` |

`--near` takes `monument`, an area of `tools/places.mjs`, a folder in `data/buildings/detailed/` or `x,z` in metres, and builds the tile there and those around it, up to nine: about 12 s for a change to the houses, 45 s for a file that everything uses. The rest of the city stays as it was, so check only that place, and never judge or release the whole city from it: `npm run build` refuses until `npm run cities` has run.

Keep the steps apart, so that a change builds little again: ground in `tools/tile-ground.mjs`, houses in `tools/tile-houses.mjs` and the kit, streets in `tools/build-city.mjs`. Do not import one from another, and read signs only through `tools/drawn.mjs`.

Go straight to the place and mood: `?place=alberta&time=18:30&weather=75&traffic=0&people=0`.

**Never run city builds in parallel.** One build already uses up to six threads, and several at once make all of them many times slower. The tools see to it:

- Finished tiles are kept in `.cache/` of the main checkout and shared by all worktrees, so a build only works out what no worktree has built before.
- `npm run city` and `npm run cities` wait until no other city build runs. `waiting for the city build in …` means it is in the queue, not stuck. Do not kill it, do not kill the other build, and do not get round the queue with `CACHE=`. Run builds in the background if your commands have a time limit.
- Do not edit `tools/` or `data/` while your build runs: its results are then not kept, and it has to run again.
- A worktree from before this change neither shares nor waits. Merge `origin/main` into it before its next city build.

How it works: "Tiles" in `README.md`.

## Before a pull request

`npm run build` must pass (it includes the type check), and the game must start without console errors.
