// Part of npm run check: the list of versions, and how a release makes the next one (tools/next-version.mjs).
// It runs in a throwaway repository with stand-ins for GitHub and Claude Code, so nothing leaves this computer.
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkVersions } from './changelog.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)),
  dir = mkdtempSync(join(tmpdir(), 'riga-versions-')),
  repo = join(dir, 'repo'),
  bin = join(dir, 'bin'),
  env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, GIT_CONFIG_GLOBAL: join(dir, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' },
  need = (ok, what) => {
    if (!ok) throw new Error(what);
  };
for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[k];
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(),
  git = (...args) => run('git', ...args),
  make = (...given) => run('node', '-e', `import('./tools/next-version.mjs').then(m => m.makeVersion(${JSON.stringify(given)})).catch(e => { console.error(e.message); process.exit(1); })`),
  top = () => JSON.parse(readFileSync(join(repo, 'changelog.json'), 'utf8'))[0],
  stand = (name, code) => {
    writeFileSync(join(bin, name), `#!/usr/bin/env node\n${code}`);
    chmodSync(join(bin, name), 0o755);
  },
  commit = what => {
    writeFileSync(join(repo, 'game.txt'), what);
    git('add', '.');
    git('commit', '-qm', what);
    git('push', '-q', 'origin', 'HEAD:main');
  };

try {
  const said = checkVersions();
  mkdirSync(bin);
  mkdirSync(join(repo, 'tools'), { recursive: true });
  writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n name = Check\n email = check@example.com\n[init]\n defaultBranch = main\n');
  for (const f of ['changelog.json', 'package.json', 'package-lock.json', 'tools/changelog.mjs', 'tools/next-version.mjs']) cpSync(join(root, f), join(repo, f));
  // GitHub: merges the branch of the pull request into main of the repository next door
  stand('gh', `const { execFileSync } = require('node:child_process'), a = process.argv.slice(2), git = (...x) => execFileSync('git', x, { encoding: 'utf8' }).trim();
if (a[1] === 'create') console.log(a[a.indexOf('--head') + 1]);
else if (a[1] === 'merge') { git('fetch', '-q', 'origin'); const c = a.at(-1), m = git('commit-tree', c + '^{tree}', '-p', 'origin/main', '-p', c, '-m', 'Merge'); git('push', '-q', 'origin', m + ':refs/heads/main'); }`);
  const claude = answer => stand('claude', `const t = require('node:fs').readFileSync(0, 'utf8'); console.log(t.includes('A boat on the Daugava') ? ${JSON.stringify(answer)} : 'no commits');`);
  run('git', 'init', '-q', '--bare', join(dir, 'origin'));
  git('init', '-q');
  git('remote', 'add', 'origin', join(dir, 'origin'));
  commit('Start');
  const old = top();
  git('tag', `v${old.version}`);
  git('push', '-q', 'origin', `v${old.version}`);
  make();
  need(top().version === old.version, 'The same code got a second version');

  commit('A boat on the Daugava');
  claude('Here it is: {"kind":"minor","en":"A boat sails.","lv":"Kuģo laiva."}');
  make();
  const [a, b] = old.version.split('.').map(Number);
  need(top().version === `${a}.${b + 1}.0` && top().lv === 'Kuģo laiva.', `The release made ${JSON.stringify(top())}`);
  need(JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')).version === top().version, 'package.json has another version');
  need(git('rev-parse', 'HEAD') === git('rev-parse', 'origin/main') && !git('status', '--porcelain'), 'The checkout is not the newest main after a version was made');
  need(!git('ls-remote', '--heads', 'origin', 'version-*'), 'The branch of the version is left over');
  const made = top().version;
  make();
  need(top().version === made, 'A version that was not released yet got another one on top');

  git('tag', `v${made}`);
  git('push', '-q', 'origin', `v${made}`);
  commit('A boat on the Daugava, repaired');
  claude('I cannot do that');
  let stopped = '';
  try {
    make();
  } catch (e) {
    stopped = `${e.stderr}`;
  }
  need(/Give it along/.test(stopped) && !git('status', '--porcelain'), 'A release without a sentence does not stop, or leaves changes');
  make('patch', 'The boat floats.', 'Laiva peld.');
  need(top().version === `${a}.${b + 1}.1` && top().en === 'The boat floats.', `A version that is given along became ${JSON.stringify(top())}`);
  console.log(`${said}; a release makes the next one`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
