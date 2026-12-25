# Riga Drive

What the project is and where things live: `README.md`.

## Working in parallel

Several sessions work on this repository at once.

- One feature = one branch = one worktree. Never edit files, switch branches or commit in the main checkout (the first line of `git worktree list`); it stays on `main`, clean, and is only updated with `git pull --ff-only`.
- Not in a worktree yet? Make one from the newest `main`, in a lasting folder and not in a temporary one:

      git fetch origin
      git worktree add --no-track -b my-feature .claude/worktrees/my-feature origin/main

- Commit and push the feature branch often, so no work exists only on one computer.
- `main` changes only through pull requests. A feature session opens its pull request and stops there: it does not merge it, and it does not merge `origin/main` into its branch each time something else lands. Features are merged together, see "Releasing a batch". Merge `origin/main` only if you need something from it, or if GitHub reports a conflict.
- Before starting, look at `gh pr list` for work on the same files. Git merges line by line, so two features get in each other's way only on the same or neighbouring lines. Therefore: one statement per line, at most 160 characters; do not reformat or reorder code that you do not change; and give something new its own file in `src/game/`, `src/render/`, `src/scene/` or `tools/streets/` rather than making `src/main.ts`, `src/renderer.ts`, `src/scene.wgsl` or `tools/build-city.mjs` long again. The two `tools/tile-*.mjs` still have long lines: keep changes there small, or wait for the other branch.
- Do not touch another session's worktree, branch, stash or dev server.
- What runs on the server is in `worker/`. A change of the database is a new file in `migrations/`, never an edit of an old one, and the release before must still work with it: going back to it does not change the database back.
- The repository is public: no secrets or personal data in commits.

## A new worktree

`node_modules` and `public/world` are not in git, so each worktree needs its own:

    npm ci
    npm run city

Leave out `npm run city` if you only change code in `src/`: `npm run check` then drives through the city of the main checkout. Build again after merging `main` only if you go on to look at the city or change it. Do not copy or link `public/world` from another worktree: it must match the code.

Preview with the `riga` entry in `.claude/launch.json`; it takes a free port when 5210 is busy.

## Testing quickly

**`npm run check` is the test of a feature.** It takes about 10 s, opens no window and needs no city build. It checks the types, signs a player in with stand-ins for Google and the database, drives a car through the real city with traffic and people, and, if code for the graphics card changed, prepares all its programs in a hidden Chrome. `--place alberta` drives elsewhere.

**Do not open the game in a browser as a routine.** Do it only if the change can be judged by eye alone (a model, a colour, light, the page around the game), or if the user asks. Then:

- one visit at the end, one place, one or two screenshots; not one after every edit
- `game.pause(true)` in the page while you do not look at it, and stop the server and close the tab at once afterwards. Every open game takes graphics power and memory from all other sessions

Otherwise say in the pull request what somebody should look at. The batch check does it.

If the rules of the game change (driving, traffic, people), add a line to `tools/check-game.mjs` that would have failed before.

If you do need to see the change, run the smallest thing that shows it:

| Changed | Do this |
|---|---|
| `src/*.ts`, `src/*.wgsl` | Keep `npm run dev` open and reload. No build |
| Shape or colour of a car in traffic | `npm run cars`, reload. If its length or width changed: `npm run cities` |
| Text or colours of a sign in `src/signs.json` | Reload. No build |
| A file that everything uses (`tools/geom.mjs`, `tools/shared.mjs`, the building kit) | `npm run city -- --near alberta`, reload, look there; repeat until it is right, then `npm run city` once |
| Anything else in `tools/`, `data/`, `src/signs.json`, `src/schemes.json` | `npm run city`, reload |
| `data/osm.json`, `tools/places.mjs` | `npm run cities`, which also makes the small map |
| Release of a batch | `npm run cities`. Never for a single feature |

`--near` takes `monument`, an area of `tools/places.mjs`, a folder in `data/buildings/detailed/` or `x,z` in metres, and builds the tile there and those around it, up to nine: about 12 s for a change to the houses, 45 s for a file that everything uses. The rest of the city stays as it was, so check only that place, and never judge or release the whole city from it: `npm run build` refuses until `npm run cities` has run.

Keep the steps apart, so that a change builds little again: ground in `tools/tile-ground.mjs`, houses in `tools/tile-houses.mjs` and the kit, streets in `tools/build-city.mjs` and `tools/streets/`. Do not import one from another, and read signs only through `tools/drawn.mjs`.

Go straight to the place and mood: `?place=alberta&time=18:30&weather=75&traffic=0&people=0`.

**Never run city builds in parallel.** One build already uses up to six threads, and several at once make all of them many times slower. The tools see to it:

- Finished tiles are kept in `.cache/` of the main checkout and shared by all worktrees, so a build only works out what no worktree has built before.
- `npm run city` and `npm run cities` wait until no other city build runs. `waiting for the city build in …` means it is in the queue, not stuck. Do not kill it, do not kill the other build, and do not get round the queue with `CACHE=`. Run builds in the background if your commands have a time limit.
- Do not edit `tools/` or `data/` while your build runs: its results are then not kept, and it has to run again.
- A worktree from before this change neither shares nor waits. Merge `origin/main` into it before its next city build.

How it works: "Tiles" in `README.md`.

## Before a pull request

`npm run check` must pass. Nothing else is needed: no `npm run cities`, no `npm run build`, no browser. In the text, list what to look at and where, as addresses: `?place=alberta&time=18:30`.

## Releasing a batch

One session does this for five to ten finished pull requests, when the user asks for it. No other session merges to `main` meanwhile.

1. A new worktree with a branch `batch-DATE` from `origin/main`. Merge the branches of the pull requests one by one, the smallest first, and run `npm run check` after each; before step 2 its drive has no city for changed map data and says so, the types and shaders count. One that fails or has a conflict that is not plain stays out; say so in its pull request.
2. Once for all: `npm run cities`, then `npm run build` and `npm run check`.
3. One visit with the browser to `riga-release`: the game starts without console errors, and everything the pull requests ask to look at is right. If something is wrong, fix it in the batch, or take that feature out.
4. Leave `changelog.json` and the version alone, in features and in the batch: `npm run release live` writes them from the commit messages, see "Versions" in `README.md`. If it stops because Claude Code is not signed in, write the sentence yourself from the commits it shows and give it along; do not ask the user. So say in the commit message of a feature what changes for players.
5. One pull request for the batch, merged with a merge commit, so that GitHub marks the pull requests in it as merged too.
6. In the main checkout `git pull --ff-only && npm run city`, so that `npm run check` in other worktrees drives through the present city.
7. Put it online only if the user asked for that: `README.md`, "Public site".

An urgent fix can be a batch of one.
