// The entries of src/signs.json, for everything that is built with a sign on it. Read them only through this file: it notes what was asked, and a result in the cache counts as long as
// the answers are still the same (tools/store.mjs). So a new text, colour or sign builds again only what shows that sign or where it is; the texts themselves are painted by the game.
import { readFileSync } from 'node:fs';
const LIST = JSON.parse(readFileSync(new URL('../src/signs.json', import.meta.url))), BY = new Map(LIST.map(s => [s.id, s])), noted = new Map();
/** How the game draws the sign at a place of the picture, told by the colour of its corners: white for a painted picture, or which colours its layers have, see layerInks() in src/signs.ts. */
const colour = ([X, Y]) => { const k = LIST.findIndex(({ rect: [x, y, w, h] }) => X >= x && Y >= y && X < x + w && Y < y + h); return LIST[k]?.inks ? [0, k / 255, 0] : [1, 1, 1]; };
const ANSWER = { rect: id => BY.get(id)?.rect, ground: id => BY.get(id)?.bg, turned: id => !!BY.get(id)?.turn, colour, like: start => LIST.filter(s => s.id.startsWith(start)).map(s => [s.id, s.rect, colour(s.rect)]) };
const ask = (what, about) => { const a = ANSWER[what](about); noted.set(JSON.stringify([what, about]), JSON.stringify(a) ?? ''); return a; };
/** Place of a sign in the picture, by its id: S.plate, S['bs_Rīga']. Nothing if there is no such sign. */
export const S = new Proxy({}, { get: (_, id) => typeof id === 'string' ? ask('rect', id) : undefined, has: (_, id) => !!ask('rect', id), ownKeys() { throw new Error('ask for one sign by its id, or use signsLike()'); } });
/** r: place of the sign in the picture */ export const drawn = r => ask('colour', [r[0], r[1]]);
/** its ground colour, '#rrggbb' */ export const groundOf = id => ask('ground', id);
/** whether it lies on its side in the picture */ export const isTurned = id => ask('turned', id);
/** [id, place, colour] of all signs whose id begins like this */ export const signsLike = start => ask('like', start);
/** Everything that was asked in this thread so far, with the answers. A thread keeps some models for the next tile, so what an earlier tile asked counts as well. */
export const asked = () => Object.fromEntries(noted);
/** Would these questions get the same answers now? */
export const holds = questions => Object.entries(questions).every(([q, a]) => { const [what, about] = JSON.parse(q); return (JSON.stringify(ANSWER[what](about)) ?? '') === a; });
