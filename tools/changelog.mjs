// The versions of the game, see "Versions" in README.md. changelog.json has one sentence for each release, the newest first. Players read it in the
// account menu, and `npm run release live` makes the release of the same number on GitHub. It also writes the version, if nobody did: tools/next-version.mjs
//   npm run version:new -- minor "What is new." "Kas jauns."    a new version: major, minor (something new) or patch (only fixes)
//     --replace    instead of the newest one, if that has not been released
//   npm run version:publish    makes every release that is missing on GitHub, old ones too. `npm run release live` makes the newest by itself
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url),
  LIST = new URL('changelog.json', root),
  json = f => JSON.parse(readFileSync(new URL(f, root), 'utf8')),
  run = (cmd, ...args) => execFileSync(cmd, args, { cwd: fileURLToPath(root), encoding: 'utf8' }).trim(),
  parts = v => v.split('.').map(Number),
  need = (ok, what) => {
    if (!ok) throw new Error(what);
  };
export const versions = () => json('changelog.json');

/** Throws if the list is not in order or does not fit package.json. Part of npm run check. */
export function checkVersions(list = versions(), version = json('package.json').version, lock = json('package-lock.json')) {
  need(list.length, 'changelog.json is empty');
  list.forEach((e, i) => {
    need(/^\d+\.\d+\.\d+$/.test(e.version), `changelog.json: ${e.version} is not a version`);
    need(/^\d{4}-\d\d-\d\d$/.test(e.date) && !Number.isNaN(Date.parse(e.date)), `changelog.json: ${e.version} has no proper date`);
    for (const l of ['en', 'lv']) need(/^\S[^\n]*[.!]$/.test(e[l] ?? ''), `changelog.json: ${e.version} needs one sentence with a full stop in "${l}"`);
    need(e.commit === undefined || /^[0-9a-f]{40}$/.test(e.commit), `changelog.json: ${e.version} needs the whole number of its commit`);
    const old = list[i + 1];
    if (!old) return;
    const step = parts(e.version).map((n, k) => n - parts(old.version)[k]).find(n => n);
    need(step > 0 && e.date >= old.date, `changelog.json: ${e.version} does not come after ${old.version}`);
  });
  need(version === list[0].version, `package.json says ${version}, but the newest version in changelog.json is ${list[0].version}`);
  need(lock.version === version && lock.packages[''].version === version, `package-lock.json does not say ${version}`);
  return `${list.length} versions, the newest ${version}`;
}

/** the tags on GitHub, with the commit of each */
function tags() {
  const found = new Map();
  for (const line of run('git', 'ls-remote', '--tags', 'origin').split('\n').filter(Boolean)) {
    const [commit, ref] = line.split('\t');
    found.set(ref.replace('refs/tags/', '').replace('^{}', ''), commit); // ^{} follows its tag and names the commit
  }
  return found;
}

/** The versions that a release may not go without: throws if the newest one is out already, from another commit. */
export function checkRelease(commit, list = versions(), there = tags()) {
  checkVersions(list);
  const out = e => e.commit ?? there.get(`v${e.version}`),
    [top, ...rest] = list,
    how = 'Write what is new, see "Versions" in README.md';
  need(!out(top) || out(top) === commit, `Version ${top.version} was released already, from ${out(top)?.slice(0, 7)}. ${how}`);
  const never = rest.find(e => !out(e));
  need(!never, `Version ${never?.version} was never released: join it with ${top.version}`);
  return top.version;
}

/** Makes the newest release on GitHub, or with all every one that is missing, the oldest first. commit: what the newest was built from. */
export function publish(commit, all = false) {
  const list = versions(),
    tagged = tags();
  // filling in old releases may happen long after the newest one, from another commit
  if (all && tagged.has(`v${list[0].version}`)) checkVersions(list);
  else checkRelease(commit, list, tagged);
  const there = new Set(JSON.parse(run('gh', 'release', 'list', '--limit', '1000', '--json', 'tagName')).map(r => r.tagName));
  for (const e of (all ? list : list.slice(0, 1)).filter(e => !there.has(`v${e.version}`)).reverse()) {
    const notes = `${e.en}\n\n${e.lv}`,
      latest = `--latest=${e === list[0]}`,
      from = e.commit ?? tagged.get(`v${e.version}`) ?? (e === list[0] ? commit : null);
    need(from, `Version ${e.version} was never released`);
    run('gh', 'release', 'create', `v${e.version}`, '--target', from, '--title', e.version, '--notes', notes, latest);
    console.log(`GitHub has the release v${e.version}`);
  }
}

/** The list with one more version in front. */
export function add(list, kind, en, lv, date, replace = false) {
  const at = ['major', 'minor', 'patch'].indexOf(kind);
  need(at >= 0 && en && lv, 'Use: npm run version:new -- major|minor|patch "What is new." "Kas jauns."');
  const old = replace ? list.slice(1) : list,
    version = parts(old[0].version).map((n, k) => (k < at ? n : k === at ? n + 1 : 0)).join('.');
  return [{ version, date, en, lv }, ...old];
}

/** The commit that a version was released from, or undefined. */
export const isReleased = (e, there = tags()) => e.commit ?? there.get(`v${e.version}`);

/** The date in Riga. */
export const today = () => new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Riga' }).format(new Date());

/** Writes the list, and its newest version into package.json and package-lock.json. */
export function save(list) {
  const lock = json('package-lock.json'),
    { version } = list[0];
  lock.version = lock.packages[''].version = version;
  checkVersions(list, version, lock);
  const page = readFileSync(new URL('package.json', root), 'utf8');
  writeFileSync(new URL('package.json', root), page.replace(/("version":\s*")[^"]+/, `$1${version}`));
  writeFileSync(new URL('package-lock.json', root), JSON.stringify(lock, null, 2) + '\n');
  writeFileSync(LIST, JSON.stringify(list, null, 2) + '\n');
  return version;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, ...rest] = process.argv.slice(2),
    replace = rest.includes('--replace'),
    [kind, en, lv] = rest.filter(a => a !== '--replace');
  if (what === 'new') {
    const list = versions(),
      top = list[0],
      out = isReleased(top);
    need(!replace || !out, `Version ${top.version} was released: it stays`);
    need(replace || out, `Version ${top.version} has not been released yet. Write one sentence for both, with --replace`);
    const version = save(add(list, kind, en, lv, today(), replace));
    console.log(`Version ${version}. Commit changelog.json, package.json and package-lock.json`);
  } else if (what === 'publish') publish(versions()[0].commit ?? run('git', 'rev-parse', 'HEAD'), true);
  else console.log(checkVersions());
}
