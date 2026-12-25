import { forget, onChoice, receive, saved, setting, settled, unsaved, type Shared } from './settings';
import { t } from './language';
import { Played } from './played';
// Signing in with Google, and the player's settings on the server: worker/ and "Accounts" in README.md. Nobody has to sign in. Where the site has no
// server part, as with `npm run dev`, the button stays hidden.
const $ = (id: string) => document.getElementById(id)!,
  box = $('account'),
  button = $('accountbutton'),
  menu = $('accountmenu'),
  note = $('accountnote');
type Me = { signIn: boolean; player: { id: string; email: string; settings: Partial<Record<Shared, string>> } | null };
/** who this page believes is playing. The server compares it, because another tab may have signed in somebody else meanwhile */
let player: string | null = null;
class Refused extends Error {
  constructor(
    path: string,
    readonly status: number,
  ) {
    super(`${path} (${status})`);
  }
}
/** nobody is signed in any more, or somebody else */
const stranger = (e: unknown) => e instanceof Refused && (e.status === 401 || e.status === 409);
const call = async (method: string, path: string, body?: unknown, keepalive = false) => {
  const r = await fetch(path, {
    method,
    keepalive,
    signal: AbortSignal.timeout(15e3),
    headers: { ...(player ? { 'X-Player': player } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Refused(path, r.status);
  return r.json();
};
const tell = (s: Parameters<typeof t>[0] | null) => {
  note.hidden = !s;
  if (s) note.textContent = t(s);
};

let timer = 0,
  sending = false;
/** Sends the new choices, one request after the other, so that an older one cannot arrive last. What does not arrive is sent with the next choice or visit. */
async function send() {
  if (sending) return; // it will see the newest choices itself
  sending = true;
  try {
    while (player) {
      const sent: Partial<Record<Shared, string>> = {};
      for (const k of unsaved()) {
        const v = setting(k);
        if (v !== null) sent[k] = v;
      }
      if (!Object.keys(sent).length) break;
      await call('PUT', '/api/settings', sent);
      saved(sent);
    }
  } catch (e) {
    console.warn((e as Error).message);
    if (stranger(e)) {
      player = null;
      if ((e as Refused).status === 409) forget(); // these were choices of somebody else
      void begin();
    }
  }
  sending = false;
}
/** a moment after the last choice */
const save = (wait = 1500) => {
  if (!player) return;
  clearTimeout(timer);
  timer = window.setTimeout(send, wait);
};
onChoice(save);

/** what main.ts counts */
export const played = new Played();
/** Sends how much was played since the last time. leaving: the page may be gone before the answer comes. */
async function report(leaving = false) {
  const r = player && played.take();
  if (!r) return;
  try {
    await call('POST', '/api/stats', r, leaving);
  } catch (e) {
    console.warn((e as Error).message);
    if (!stranger(e)) return played.back(r);
    player = null;
    void begin();
  }
}
setInterval(report, 180e3);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void report(true);
});

async function begin() {
  let me: Me;
  try {
    me = await call('GET', '/api/me');
  } catch {
    return; /* no server part here, or no network */
  }
  settled();
  if (!me.signIn) return;
  const p = me.player;
  player = p?.id ?? null;
  played.start(!!p);
  box.hidden = false;
  $('guest').hidden = !!p;
  $('member').hidden = !p;
  button.classList.toggle('in', !!p);
  if (p) {
    $('accountmail').textContent = p.email;
    receive(p.settings);
    save(0);
  }
  const u = new URL(location.href);
  if (u.searchParams.has('signin')) {
    u.searchParams.delete('signin');
    u.searchParams.delete('error');
    u.searchParams.delete('error_description');
    history.replaceState(null, '', u);
    if (!p) {
      open(true);
      tell('Signing in did not work. Please try again.');
    }
  }
}

const open = (on: boolean) => {
  menu.hidden = !on;
  button.setAttribute('aria-expanded', String(on));
  tell(null);
  ask(false);
  if (on) dispatchEvent(new Event('handsoff')); // a key that is held down would go on driving
  if (on) menu.querySelector<HTMLElement>('div:not([hidden])>button')?.focus();
  else if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
}; // give the keys back to the car
/** Deleting is asked twice. */ const ask = (on: boolean) => {
  $('deleteask').hidden = !on;
  $('accountdelete').hidden = on;
};
const doing = (id: string, work: () => Promise<void>) =>
  $(id).addEventListener('click', async () => {
    const b = $(id) as HTMLButtonElement;
    b.disabled = true;
    tell(null);
    try {
      await work();
    } catch (e) {
      console.warn((e as Error).message);
      if (stranger(e)) {
        ask(false);
        await begin();
      }
      tell('That did not work. Please try again.');
    }
    b.disabled = false;
  });
doing('signin', async () => {
  const here = location.pathname + location.search,
    bad = new URL(location.href);
  bad.searchParams.set('signin', 'failed');
  const { url } = await call('POST', '/api/auth/sign-in/social', { provider: 'google', callbackURL: here, errorCallbackURL: bad.pathname + bad.search });
  location.assign(url);
  await new Promise(() => {}); /* until the page has gone */
});
doing('signout', async () => {
  await report();
  await call('POST', '/api/auth/sign-out', {});
  forget();
  location.reload();
});
doing('deleteyes', async () => {
  await call('DELETE', '/api/me');
  forget();
  location.reload();
});
$('accountdelete').addEventListener('click', () => {
  ask(true);
  $('deleteno').focus();
});
$('deleteno').addEventListener('click', () => {
  ask(false);
  $('accountdelete').focus();
});
button.addEventListener('click', () => open(!!menu.hidden));
box.addEventListener('keydown', e => {
  if (menu.hidden) {
    if (e.code === 'Enter' || e.code === 'Space') e.stopPropagation();
    return;
  }
  if (e.metaKey || e.ctrlKey) return;
  e.stopPropagation();
  /* nothing drives while the menu is open */ if (e.code === 'Escape') {
    open(false);
    button.focus();
  }
});
addEventListener('pointerdown', e => {
  if (!menu.hidden && !box.contains(e.target as Node)) open(false);
});
void begin();
