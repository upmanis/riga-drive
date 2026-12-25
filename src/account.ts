import { SHARED, forget, onChoice, receive, saved, setting, unsaved, type Shared } from './settings';
import { t } from './language';
// Signing in with Google, and the player's settings on the server: worker/ and "Accounts" in README.md. Nobody has to sign in. Where the site has no
// server part, as with `npm run dev`, the button stays hidden.
const $ = (id: string) => document.getElementById(id)!,
  box = $('account'),
  button = $('accountbutton'),
  menu = $('accountmenu'),
  note = $('accountnote');
type Me = { signIn: boolean; player: { email: string; settings: Partial<Record<Shared, string>> } | null };
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(path, {
    method,
    signal: AbortSignal.timeout(15e3),
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) throw new Error(`${path} (${r.status})`);
  return r.json();
};
const tell = (s: Parameters<typeof t>[0] | null) => {
  note.hidden = !s;
  if (s) note.textContent = t(s);
};

let signedIn = false,
  timer = 0;
/** Sends the new choices a moment after the last one. What does not arrive is sent with the next choice or visit. */
const save = (wait = 1500) => {
  if (!signedIn) return;
  clearTimeout(timer);
  timer = window.setTimeout(async () => {
    const sent: Partial<Record<Shared, string>> = {};
    for (const k of unsaved()) {
      const v = setting(k);
      if (v !== null) sent[k] = v;
    }
    if (!Object.keys(sent).length) return;
    try {
      await call('PUT', '/api/settings', sent);
      saved(sent);
    } catch (e) {
      console.warn((e as Error).message);
    }
  }, wait);
};
onChoice(save);

async function begin() {
  let me: Me;
  try {
    me = await call('GET', '/api/me');
  } catch {
    return; /* no server part here, or no network */
  }
  if (!me.signIn) return;
  const p = me.player;
  box.hidden = false;
  $('guest').hidden = !!p;
  $('member').hidden = !p;
  button.classList.toggle('in', !!p);
  if (p) {
    signedIn = true;
    $('accountmail').textContent = p.email;
    receive(p.settings);
    const missing: Partial<Record<Shared, string>> = {};
    for (const k of SHARED) {
      const v = setting(k);
      if (v !== null && p.settings[k] === undefined) missing[k] = v;
    } /* the first time: what was chosen before there was an account */
    if (Object.keys(missing).length)
      call('PUT', '/api/settings', missing).then(
        () => saved(missing),
        e => console.warn(e.message),
      );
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
