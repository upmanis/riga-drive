// The aircraft, the bridges and the vehicles of the apron as shared models, each in three levels of detail: `ac_a220`, `ac_bridge_n1`, `ac_tug` and so on.
import { M, Mesh, box, skin } from './kit.mjs';
import { aircraft, hull } from './airframe.mjs';
import { bridge } from './bridge.mjs';
import { GROUND } from './ground.mjs';
import { helicopter } from './heli.mjs';
import { SPECS } from './specs.mjs';
import { bridges } from './stands.mjs';

export { SPECS };
const build = (id, q) => {
  if (GROUND[id]) return GROUND[id](q);
  if (id === 'heli') return helicopter(q);
  if (id.startsWith('bridge_')) return bridge(bridges().find(b => 'bridge_' + b.id === id), q);
  return aircraft(SPECS[id], q);
};
/** the three levels, the finest first */
export const models = id => [0, 1, 2].map(q => build(id, q));
/** From how many metres each level is drawn. The names are those of the placed things, with ac_ before them. */
export const cfgOf = id => {
  if (id === 'cone' || id === 'chock') return { far: 14, mid: 45, max: 260 };
  if (GROUND[id]) return { far: 26, mid: 90, max: 700 };
  if (id === 'heli') return { far: 35, mid: 110, max: 900 };
  return id.startsWith('bridge_') ? { far: 50, mid: 160, max: 900 } : { far: 60, mid: 190, max: 900 };
};
/** An aircraft for the far version of a tile, which takes over some 600 m away: fuselage, wings, tail and engines in about 150 triangles. */
export function distant(id) {
  const m = new Mesh(),
    S = SPECS[id],
    F = hull(S),
    skinCol = mat => [M.FAR, mat[1].map(v => Math.min(1, mat[0] === M.PAINT ? v / 0.45 : v)), [0, 0]],
    body = skinCol(S.paint),
    grey = skinCol(S.grey),
    tail = skinCol(S.bands?.[0]?.mat ?? S.paint),
    split = S.bands ? S.bands[0].from(Math.PI / 2) : S.L * 0.85,
    row = s => Array.from({ length: 8 }, (_, j) => F.at(s, (j / 8) * Math.PI * 2));
  skin(m, [0, 1.5, 5, split].map(row), body, { wrap: true, flip: true });
  skin(m, [split, F.L].map(row), tail, { wrap: true, flip: true });
  // a sheet through the front and back edges, seen from both sides
  const sheet = (list, mat) => {
    const rows = list.map(([x, y, s, c]) => [[x, F.belly + y, F.Z(s)], [x, F.belly + y, F.Z(s + c)]]);
    skin(m, rows, mat);
    skin(m, rows, mat, { flip: true });
  };
  for (const k of [1, -1]) {
    const across = l => [l[0], ...l.slice(1).filter((_, i, a) => i === a.length - 1 || i % 2 === 1)].map(([x, y, s, c]) => [x * k, y, s, c]);
    for (const W of S.wings) sheet(across(W.sections), grey);
    sheet(across(S.tailplane.sections), grey);
    for (const E of [...(S.engines ?? []), ...(S.props ?? [])]) {
      const l = E.len ?? 5,
        r = (E.R > 1.5 ? 0.6 : E.R) * 0.85;
      box(m, [E.x * k - r, E.y - r, F.Z(E.s + l)], [E.x * k + r, E.y + r, F.Z(E.s)], skinCol(E.mat ?? S.paint));
    }
  }
  sheet(S.fin.sections.map(([y, s, c]) => [0, y, s, c]), skinCol(S.fin.mat ?? S.paint));
  return m;
}
