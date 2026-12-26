import { choose, onSetting, setting } from './settings';
/** Interface languages. English is the source text and also the key; add a language by adding a table with the same keys. Signs in the city are not translated. */
const LV = {
  'Space': 'Atstarpe', 'Drive': 'Braukt', 'Handbrake': 'Rokas bremze', 'Camera': 'Kamera', 'Time of day': 'Diennakts laiks', 'Weather': 'Laikapstākļi', 'Time of day (hold)': 'Mainīt diennakts laiku (turēt)', 'Next weather and light': 'Mainīt laikapstākļus', 'Headlights': 'Lukturi', 'Horn (hold)': 'Skaņas signāls (turēt)', 'Police lights and siren': 'Policijas bākugunis un sirēna', 'Back to the road': 'Atpakaļ uz ceļa', 'Big map': 'Lielā karte', 'Sound': 'Skaņa', 'Language': 'Valoda', 'Picture quality:': 'Attēla kvalitāte:', 'Performance details': 'Veiktspējas dati',
  'Steer left': 'Pa kreisi', 'Steer right': 'Pa labi', 'Accelerate': 'Gāze', 'Brake and reverse': 'Bremze un atpakaļgaita',
  'Get in': 'Iekāpt', 'Get out, or jump out while moving': 'Izkāpt vai izlēkt braucot', 'Take this car': 'Paņemt šo auto', 'Take a car or bicycle': 'Paņemt auto vai velosipēdu', 'Take the bicycle': 'Paņemt velosipēdu', 'Pick up the bicycle': 'Pacelt velosipēdu', 'Take his bicycle': 'Atņemt velosipēdu', 'Get in or out': 'Iekāpt vai izkāpt', 'Back to the car or bicycle': 'Atpakaļ pie auto vai velosipēda', 'Walk': 'Iet', 'Run': 'Skriet', 'Walk forwards': 'Iet uz priekšu', 'Walk backwards': 'Iet atpakaļ', 'Shift': 'Shift',
  'Automatic': 'Automātiska', 'Sharp': 'Asa', 'Fast': 'Ātra',
  'After the rain': 'Pēc lietus', 'Overcast': 'Apmācies', 'Rain': 'Lietus', 'Rain and fog': 'Lietus un migla', 'Bright cloud': 'Gaiši mākoņi', 'Clear': 'Skaidrs', 'Fog': 'Migla', 'Snow': 'Sniegs',
  'Time and weather': 'Laiks un laikapstākļi', 'Custom': 'Pielāgots', 'Real time': 'Reāllaiks', 'Riga now': 'Rīgā tagad', 'No weather data': 'Nav laikapstākļu datu',
  'Map data ©': 'Kartes dati ©', 'Ground heights ©': 'Zemes augstums ©', 'roof heights ©': 'jumtu augstums ©', 'OpenStreetMap contributors': 'OpenStreetMap līdzautori', 'You can drive inside this line': 'Braukt var šīs līnijas iekšpusē', 'Close (M)': 'Aizvērt (M)', 'Click on the map to teleport': 'Noklikšķiniet kartē, lai teleportētos', 'Teleport?': 'Teleportēties?', 'Teleport': 'Teleportēties', 'Cancel': 'Atcelt', 'N': 'Z',
  'Driving view of central Riga': 'Brauciena skats Rīgas centrā', 'Map of the streets around you. Click for the big map.': 'Apkārtējo ielu karte. Noklikšķiniet, lai atvērtu lielo karti.', 'Open the big map (M)': 'Atvērt lielo karti (M)', 'Map of the whole area': 'Visas teritorijas karte', 'Language (G)': 'Valoda (G)',
  'Menu': 'Izvēlne', 'Continue': 'Turpināt', 'Cars in the game': 'Auto spēlē', 'Your car': 'Tavs auto', 'Police': 'Policija', 'Taxi': 'Taksometrs', 'Bolt taxi': 'Bolt taksometrs', 'hp': 'ZS', 'Esc': 'Esc',
  'Wanted': 'Policija dzenas pakaļ', 'Escaping': 'Policija tevi neredz', 'You got away': 'Tu aizbēgi', 'Caught': 'Tevi noķēra', 'Stopped by the police': 'Policija tevi aiztur',
  'Settings': 'Iestatījumi', 'Police chase': 'Policijas pakaļdzīšanās',
  'What is new': 'Jaunumi', 'Close': 'Aizvērt',
  'fps': 'kadri/s', 'n/a': 'nav datu', 'M triangles': ' milj. trijstūru', 'draws': 'zīmēšanas izsaukumi',
  'Starting…': 'Notiek palaišana…', 'Loading the city…': 'Ielādē pilsētu…', 'Preparing surfaces and light…': 'Sagatavo virsmas un gaismu…',
  'This browser does not support WebGPU. Try a current version of Chrome, Edge or Safari on a computer.': 'Šī pārlūkprogramma neatbalsta WebGPU. Izmēģiniet jaunāko Chrome, Edge vai Safari versiju datorā.',
  'No suitable graphics card was found for WebGPU.': 'Netika atrasta WebGPU piemērota grafikas karte.', 'The graphics device stopped. Reload the page to continue.': 'Grafikas karte pārstāja darboties. Lai turpinātu, pārlādējiet lapu.',
  'By car': 'Ar auto', 'On foot': 'Kājām', 'This session': 'Šoreiz', 'In total': 'Kopā',
  'Account': 'Konts', 'Sign in with your Google account to play.': 'Lai spēlētu, pierakstieties ar savu Google kontu.', 'Try again': 'Mēģināt vēlreiz', 'Signing in is not possible right now. Check your connection and try again.': 'Pašlaik nevar pierakstīties. Pārbaudiet savienojumu un mēģiniet vēlreiz.', 'Sign in with Google': 'Pierakstīties ar Google', 'Sign out': 'Izrakstīties', 'Privacy': 'Privātums',
  'Delete account': 'Dzēst kontu', 'Delete your account with its settings and kilometres? This cannot be undone.': 'Dzēst kontu ar tā iestatījumiem un kilometriem? To nevar atsaukt.', 'Delete for good': 'Dzēst neatgriezeniski', 'Keep it': 'Paturēt',
  'Signing in did not work. Please try again.': 'Neizdevās pierakstīties. Lūdzu, mēģiniet vēlreiz.', 'That did not work. Please try again.': 'Neizdevās. Lūdzu, mēģiniet vēlreiz.',
  'Something went wrong while starting:': 'Palaišanas laikā radās kļūda:', 'Could not load the city': 'Neizdevās ielādēt pilsētu', 'City file is not valid': 'Pilsētas fails nav derīgs',
};
export type Text = keyof typeof LV; export type Language = 'en' | 'lv';
const TABLES: Record<Language, Record<string, string> | null> = { en: null, lv: LV }, listeners: (() => void)[] = [];
/** Without a choice of the player: the clock of the computer is known at once, the country only when the server has answered, see inLatvia. */
const first = (): Language => (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Riga' ? 'lv' : 'en');
/** the player has chosen it since the page was opened; a private window may not store that */ let meant = false;
let current: Language = setting('language') === null ? first() : setting('language') === 'lv' ? 'lv' : 'en';
const look = (s: string) => TABLES[current]?.[s] ?? s;
export const t = (s: Text) => look(s);
/** Error texts: the known ones are translated, with a status number such as "(404)" kept at the end. */
export const tError = (s: string) => { const n = s.match(/ \(\d+\)$/)?.[0] ?? ''; return look(s.slice(0, s.length - n.length)) + n; };
export const language = () => current;
/** Runs now and again after every change of language. */
export const onLanguage = (f: () => void) => { listeners.push(f); f(); };
export function setLanguage(l: Language) {
  current = l;
  meant = true;
  choose('language', l);
  for (const f of listeners) f();
}
/** The server says that this visitor is in Latvia. It is only a start value: it is not stored, and a choice of the player goes before it. */
export function inLatvia() {
  if (meant || setting('language') !== null || current === 'lv') return;
  current = 'lv';
  for (const f of listeners) f();
}
onSetting('language', l => setLanguage(l === 'lv' ? 'lv' : 'en'));

// fixed texts in index.html: remember the English once, then fill in the chosen language; texts that main.ts writes are left alone
const fixed: ((put: (s: string) => string) => void)[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
for (let n = walk.nextNode(); n; n = walk.nextNode()) {
  const raw = n.nodeValue!, s = raw.trim(), node = n; if (!s || s === 'W A S D' || s === '[ ]' || s.length === 1 || n.parentElement!.closest('script,style,h1,#dash,#status,#quality,#langbox')) continue; // letters are keys
  if (!(s in LV)) { if (import.meta.env.DEV) console.warn('No translation for:', s); continue; } fixed.push(put => { node.nodeValue = raw.replace(s, () => put(s)); });
}
for (const e of document.querySelectorAll('[aria-label],[title]')) for (const a of ['aria-label', 'title']) { const s = e.getAttribute(a); if (s) fixed.push(put => e.setAttribute(a, put(s))); }

// the menu: works from the loading screen on, by mouse or keyboard (G)
const box = document.getElementById('langbox')!, button = document.getElementById('langbutton')!, menu = document.getElementById('langmenu')!, items = [...menu.querySelectorAll<HTMLElement>('[data-lang]')];
const open = (on: boolean) => { menu.hidden = !on; button.setAttribute('aria-expanded', String(on)); if (on) (items.find(i => i.dataset.lang === current) ?? items[0]).focus(); else if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); }; // give the keys back to the car
button.addEventListener('click', () => open(!!menu.hidden)); for (const i of items) i.addEventListener('click', () => { setLanguage(i.dataset.lang as Language); open(false); });
box.addEventListener('keydown', e => {
  if (menu.hidden) { if (e.code === 'Enter' || e.code === 'Space') e.stopPropagation(); return; } // these press the button, everything else still drives
  if (e.metaKey || e.ctrlKey) return; e.stopPropagation(); const at = items.indexOf(document.activeElement as HTMLElement), step = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0;
  if (step) { e.preventDefault(); items[(at + step + items.length) % items.length].focus(); } else if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyG' && !e.repeat) { e.preventDefault(); open(false); }
});
addEventListener('keydown', e => { if (e.code === 'KeyG' && !e.repeat && !e.metaKey && !e.ctrlKey && document.getElementById('atlas')!.hidden) open(!!menu.hidden); });
addEventListener('pointerdown', e => { if (!menu.hidden && !box.contains(e.target as Node)) open(false); });
onLanguage(() => { document.documentElement.lang = current; for (const f of fixed) f(look); for (const i of items) { const on = i.dataset.lang === current; i.setAttribute('aria-checked', String(on)); if (on) document.getElementById('langname')!.textContent = i.textContent; } });
