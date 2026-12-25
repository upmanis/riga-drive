// The part of `npm run check` about couriers in traffic: each is somebody of the crowd, who sits on his bicycle and holds it,
// whatever it does: his feet on the pedals or one on the road, his hands on the handlebar, and his box on his back.
/** joints: wrists, hips, ankles, left before right */ const [HAL, HIL, ANL] = [5, 7, 11];

export function couriers({ need, crowd, traffic, bikes, world, cycles: { cycleOf, ride }, step }) {
  const all = traffic.out.filter(c => c.spec.cycle);
  need(all.length > 5, `Only ${all.length} couriers are on the streets`);
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const worst = { hand: 0, foot: 0, seat: 0, waits: 0 };
  let stood = 0;
  let rode = 0;
  /** everybody as in a picture drawn now */
  const drawn = () => {
    ride({ crowd, traffic, bikes });
    for (const p of crowd.folk) if (p.here && p.aboard && p.guise) crowd.posed(Object.assign(p, { fresh: true }));
  };
  const look = () => {
    drawn();
    for (const c of traffic.out) {
      if (!c.spec.cycle) continue;
      const mine = crowd.folk.filter(p => p.here && p.guise === c);
      need(mine.length === 1 && mine[0].aboard && mine[0].mine, `${mine.length} people sit on the bicycle of one courier`);
      const { J } = mine[0];
      const at = k => [J[k * 3], J[k * 3 + 1], J[k * 3 + 2]];
      const b = cycleOf(bikes, c);
      const hips = at(HIL).map((v, i) => (v + at(HIL + 1)[i]) / 2);
      const seat = c.stand ? 'waits' : 'seat'; // with a foot on the road he has slipped forwards off it a little
      worst[seat] = Math.max(worst[seat], far(hips, b.at([0, ...b.shape.hips])));
      for (const [k, side] of [[0, 1], [1, -1]]) {
        const [x, y, z] = b.shape.grip;
        // a wrist is behind the grip, an ankle above the pedal
        worst.hand = Math.max(worst.hand, far(at(HAL + k), b.at(b.steered([side * x, y, z]))));
        if (side < 0 && c.stand > 0) continue;
        worst.foot = Math.max(worst.foot, far(at(ANL + k), b.at(b.pedal(side))));
      }
      if (c.stand === 1 && !c.tip) {
        stood++;
        const [x, y, z] = at(ANL + 1);
        const up = y - world.groundH(x, z, c.y + 0.5);
        need(Math.abs(up - 0.085) < 0.12, `A courier who waits has his foot ${(up * 100).toFixed(0)} cm above the road`);
      }
      if (c.v > 2) rode++;
    }
  };
  for (let k = 0; k < 8 * 120; k++) {
    step({ brake: 1 });
    if (k % 60 === 0) look();
  }
  need(rode > 10, 'The couriers do not ride');
  need(worst.seat < 0.06, `A courier sits ${(worst.seat * 100).toFixed(0)} cm from his saddle`);
  need(worst.waits < 0.2, `A courier who waits is ${(worst.waits * 100).toFixed(0)} cm from his saddle`);
  need(worst.hand < 0.16, `A courier's wrist is ${(worst.hand * 100).toFixed(0)} cm from the handlebar`);
  need(worst.foot < 0.2, `A courier's ankle is ${(worst.foot * 100).toFixed(0)} cm from the pedal`);
  // he falls over together with his bicycle, as one far away does
  const c = all.find(o => !o.off && !o.dead);
  Object.assign(c, { tip: 1, fell: 1, held: true });
  drawn();
  const { J } = crowd.folk.find(p => p.here && p.guise === c);
  const low = Math.max(J[1], J[HIL * 3 + 1]) - c.y;
  need(low < 1, `A courier who has fallen over sits ${low.toFixed(1)} m high`);
  Object.assign(c, { tip: 0, fell: 0, held: false });
  return `${all.length} couriers hold on to their bicycles, ${stood ? 'waiting too' : 'none waited'}`;
}
