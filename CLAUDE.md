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
- Before starting, look at `gh pr list` for work on the same files. `src/renderer.ts`, `src/scene.wgsl` and `tools/build-city.mjs` are touched by most features: keep changes there small, or wait for the other branch.
- Do not touch another session's worktree, branch, stash or dev server.
- The repository is public: no secrets or personal data in commits.

## A new worktree

`node_modules` and `public/world` are not in git, so each worktree needs its own:

    npm ci
    npm run cities

Rebuild with `npm run cities` after merging `main` if `tools/`, `data/` or the pack format changed. Do not copy or link `public/world` from another worktree: it must match the code. `public/city.pack` and `public/city.map.json` are left over from older versions and can be deleted.

Preview with the `riga` entry in `.claude/launch.json`; it takes a free port when 5210 is busy.

## Before a pull request

`npm run build` must pass (it includes the type check), and the game must start without console errors.
