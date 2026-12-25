// The player's car and all other car paint and car glass (materials 13 and 15).
/** paint, gaps, lamps and grille */
fn carBody(s0: Sf, i: VO, v: vec3f, dpx: vec3f, dpy: vec3f) -> Sf {
  var s = s0;
  s.a = i.c; s.r = .32; s.coat = 1.; if (i.e.x > .5) { // black BMW E36: gaps, lamps and grille are drawn by position on the body
  let l = i.l; let ax = abs(l.x); s.a = vec3f(.0065, .0066, .007); s.r = .85; let px = length(vec2f(length(dpx), length(dpy))) * .5;
  var cut = 9.;
  if (ax > .6 && l.y < .94 && l.y > .29 && abs(l.z) < 1.5) {
    let door = l.z + 1.335 - (.93 - l.y) * .62;
    let hinge = l.z - .695;
    cut = min(abs(hinge), abs(l.z + .37));
    if (l.y > .42) { cut = min(cut, abs(door)); }
    if (hinge < 0. && l.z > -.99) { cut = min(cut, abs(l.y - .3)); }
  }
  if (l.z > .9 && l.y > .69 && ax < .8) {
    let edge = .75 - max(l.z - 1.2, 0.) * .13;
    cut = min(cut, abs(ax - edge));
    if (ax < edge) { if (l.z > 1.76) { cut = min(cut, abs(l.y - .713)); } }
  }
  let li = .412 + (l.y - .692) * .3; // inner edge of the tail lamps
  if (l.z < -1.72) {
    if (l.y > .865) {
      let lid = select(.556 + (l.y - .862) * .26, .58 + (l.z + 2.25) * .13, l.y > .965);
      cut = min(cut, abs(ax - lid));
      } else if (l.z < -2.2 && l.y > .664) {
      if (l.y < .696) { cut = min(cut, abs(ax - li)); }
      if (ax < li) { cut = min(cut, abs(l.y - .67)); }
    }
    if (l.x < -.6) {
      let q = abs(vec2f(l.z + 1.87, l.y - .79)) - vec2f(.05, .045);
      cut = min(cut, abs(length(max(q, vec2f(0.))) + min(max(q.x, q.y), 0.) - .02));
    }
    if (l.z < -2.2 && l.x > 0.) {
      let q = abs(vec2f(l.x - .415, l.y - .474)) - vec2f(.019, .008);
      cut = min(cut, abs(length(max(q, vec2f(0.))) + min(max(q.x, q.y), 0.) - .006));
    }
  } // boot lid, fuel flap, cover of the towing eye
  if (abs(l.z) > 1.64) { cut = min(cut, abs(l.y - select(.6235, .5418, l.z > 0.)) * 1.3); }
  let gap = mix(1., sst(.0, .003 + px, cut), min(1., .006 / (.003 + px)));
  s.a *= gap;
  s.coat = mix(.08, 1., gap);
  if (l.z < -1.72 && l.y > .63) { s.a += vec3f(.06) * sst(.006 + px * 2.5, .003 + px, cut) * gap; } // light caught by the rounded panel edges
  let strip = l.y > select(.47, .5375, l.z < 0.) && l.y < select(.526, .6045, l.z < 0.) && abs(l.z) > 1.64; // rubbing strip round both bumpers
  if (strip || l.y < .235) { s.a = vec3f(.014); s.r = .6; s.coat = .06; }
  if (l.z > 1.7) { // lamps, kidneys and intakes
    if (l.y < .418) { s.a = vec3f(.026, .0265, .028); s.r = .7; s.coat = .05; }
    let near = sst(.012, .003, px);
    let fw = vec3f(sin(F.car.w), 0., cos(F.car.w));
    let vl = vec2f(dot(v, vec3f(fw.z, 0., -fw.x)) * sign(l.x), v.y) / max(dot(v, fw), .35);
    let inside = vec2f(ax, l.y) - vl * .045; // what lies behind the glass shifts with the point of view
    let hq = vec2f(max(.321 + (l.y - .583) * .07 - ax, 1.755 + (l.y - .583) * .3 - l.z), abs(l.y - .6405) - .0575) + .008;
    let hl = length(max(hq, vec2f(0.))) + min(max(hq.x, hq.y), 0.) - .008;
    if (hl < 0.) {
      let rim = sst(-.006 - px, -.004, hl);
      s.r = .06;
      s.coat = 1.2;
      let turn = ax - .664;
      if (turn > 0.) {
        let rib = mix(1., .78 + .32 * fract(l.y * 95.) * (.8 + .2 * sin(l.z * 700.)), near);
        s.a = mix(vec3f(.66, .17, .008) * rib * (.65 + .35 * sst(-.002, -.03, hl)), vec3f(.01), max(rim, sst(.004 + px, .002, turn)));
        s.em = s.a * F.horizon.rgb * .22;
      } else {
        let c1 = inside - vec2f(.41, .641);
        let c2 = inside - vec2f(.567, .641);
        let q1 = length(c1);
        let q2 = length(c2);
        let q = min(q1, q2);
        let c = select(c2, c1, q1 < q2);
        let cup = sst(.0555, .053, q);
        let ring = sst(.0028 + px, .0, abs(q - .0555));
        let bulb = sst(.0135, .0115, q);
        let halo = sst(.004, .0, abs(q - .021));
        let ang = atan2(c.y, c.x);
        let bowl = (.1 + .9 * pow(sat(.5 + .5 * dot(c / max(q, .001), normalize(vec2f(-.35, -1.)))), 2.5) * sst(.0, .05, q)) *
          (1. + .06 * sin(ang * 26.) * near);
        let flute = 1. + .1 * sin(ax * 420.) * near;
        s.a = mix(vec3f(.02, .021, .023) * (.6 + 9. * max(inside.y - .6, 0.)), vec3f(.3, .315, .335) * bowl, cup) * flute;
        s.a = mix(s.a, vec3f(.3, .31, .33), ring * .7);
        s.a = mix(s.a, vec3f(.3, .31, .33), halo * .6);
        s.a = mix(s.a, vec3f(.05, .055, .065), bulb);
        s.a = mix(s.a, vec3f(.01), rim);
        s.m = .3;
        s.em = vec3f(1., .87, .66) * F.carI.x * (cup * 1.2 + sst(.052, .0, q2) * 26. + sst(.05, .0, q1) * 7.) * (1. - rim);
      }
    }
    let kdx = ax - .1285;
    let kq = abs(vec2f(kdx, l.y - .621)) - vec2f(.0805, .0325);
    let kd = length(max(kq, vec2f(0.))) + min(max(kq.x, kq.y), 0.) - .036;
    if (kd < 0.) {
      s.a = vec3f(.0025);
      s.r = .8;
      s.coat = 0.;
    }
    // intake with its bars, side vents and fog lamps
    let mid = max(abs(l.y - .347) - .055, ax - .306);
    let vent = max(abs(l.y - .334) - .036, abs(ax - .413) - .077); let hole = min(mid, vent);
    if (hole < 0.) {
      let deep = l.y - vl.y * .03;
      let bar = sst(.30, .36, abs(fract((l.y - .292) / .0367) - .5));
      let back = sst(.4, .5, abs(fract((deep - .292) / .0367) - .5));
      s.a = mix(vec3f(.002 + .004 * back), vec3f(.02, .0205, .022), bar * sst(.0, -.004, hole));
      s.r = .7;
      s.coat = .04 * bar;
    }
    let fq = abs(vec2f(ax - .603, l.y - .328)) - vec2f(.098, .039) + .014; let fog = length(max(fq, vec2f(0.))) + min(max(fq.x, fq.y), 0.) - .014;
    if (fog < 0.) {
      let e = sst(-.0065 - px, -.0045, fog);
      let c = inside.y - .328;
      s.a = mix(vec3f(.34, .35, .36) * (.35 + .65 * sst(.03, -.035, c)) * (1. + .22 * sin(ax * 520.) * near), vec3f(.012), e);
      s.m = .3;
      s.r = .08;
      s.coat = 1.2;
      s.em = vec3f(1., .87, .66) * F.carI.x * 2.2 * (1. - e);
    }
  }
  if (l.z < -1.72) { // tail lamps: reversing light and amber indicator above, red below in three bands, wrapped round the corner
    let ty = .777;
    let tr = select(.012, .035, l.y > .79 && ax < li + .06);
    let tq = vec2f(max(li - ax, l.z + 2.067 + (l.y - .692) * .2), abs(l.y - ty) - .085) + tr;
    let tl = length(max(tq, vec2f(0.))) + min(max(tq.x, tq.y), 0.) - tr;
    if (tl < 0.) {
      let near = sst(.0032, .001, px);
      let bw = vec3f(-sin(F.car.w), 0., -cos(F.car.w));
      let vl = vec2f(dot(v, vec3f(-bw.z, 0., bw.x)) * sign(l.x), v.y) / max(dot(v, bw), .45);
      let q = vec2f(ax, l.y) - vl * .035; // the reflectors lie behind the lens and shift with the point of view
      let rp = fract(l.y * 135.);
      let rib = mix(1., .9 + .2 * rp, near);
      let rim = sst(-.005 - px, -.003, tl);
      s.r = .07;
      s.coat = .85;
      let up = l.y - .807;
      let white = ax < .556;
      let deep = .5 + .5 * sst(-.001, -.03, tl);
      s.n = normalize(s.n + vec3f(0., (rp - .5) * .16 * near, 0.)); let flute = 1. + .06 * sin(ax * 900.) * near;
      let b1 = q - vec2f(.48, .749);
      let b2 = q - vec2f(.645, .749);
      let b3 = q - vec2f(select(.655, .513, white), .835);
      let k1 = exp(-dot(b1, b1) * 420.);
      let k2 = exp(-dot(b2, b2) * 300.);
      let k3 = exp(-dot(b3, b3) * 500.);
      if (up > 0.) {
        s.a = select(vec3f(.5, .1, .004) * (.5 + .8 * k3), vec3f(.4, .405, .41) * (.6 + .6 * k3), white) * rib * deep * flute;
        if (white) { s.em = vec3f(3.4) * (.35 + k3) * F.carI.z; }
      } else {
        let line = sst(.0016 + px, .0004, min(abs(l.y - .7303), abs(l.y - .7687)));
        let cup = .42 + .75 * max(k1, k2);
        s.a = vec3f(.3, .0045, .004) * rib * deep * flute * cup * (1. - .7 * line);
        s.em = vec3f(1., .02, .009) * rib * deep * (1. - .55 * line) * (F.par.y * F.own.x * (.05 + .22 * k2 + .12 * k1) + F.carI.x *
          (.07 + .26 * k2 + .14 * k1) + F.carI.y * (.35 + 4.2 * k2 + .5 * k1));
      }
      let div = max(rim, max(sst(.0022 + px, .0008, abs(up)), sst(.0018 + px, .0006, abs(ax - .556)) * step(0., up)));
      s.a = mix(s.a, vec3f(.008), div);
      s.em *= 1. - div;
      s.em += s.a * F.horizon.rgb * .1;
    }
    if (l.y < .449) {
      s.a = vec3f(.026, .0265, .028);
      s.r = .7;
      s.coat = .05;
    }
  }
  if (s.r > .84) { s.m = 1.; }
  /* plain paint: all its shine comes from the clear coat */
}
  return s;
}
/** the panes, with what is seen through them */
fn carGlass(s0: Sf, i: VO, v: vec3f, dpx: vec3f, dpy: vec3f) -> Sf {
  var s = s0;
  s.a = vec3f(.008); s.r = .05; if (i.e.x == 0.) { s.em = cabin(i.l, v); } // clear windows show the true inside
  if (i.l.z < -1.1 && abs(i.l.x) < .53) {
    let ax = abs(i.l.x);
    let px = length(vec2f(length(dpx), length(dpy))) * .5;
    let y = i.l.y; // rear window: heating wires between their two rails, and the high brake lamp on the shelf behind the glass
    let wide = .5 - (y - 1.) * .24;
    let row = abs(fract((y - 1.106) / .021) - .5) * .021;
    let wire = max(sst(.0006 + px, .0002, .0105 - row) * step(ax, wide), sst(.002 + px, .001, abs(ax - wide))) * step(1.105, y) * step(y, 1.297) *
      min(1., .0016 / (.0008 + px));
    s.em = mix(s.em, vec3f(.1, .052, .03) * F.horizon.rgb, wire * .75);
    let q = abs(vec2f(i.l.x, y - 1.082)) - vec2f(.118, .0095);
    let d = length(max(q, vec2f(0.))) + min(max(q.x, q.y), 0.);
    s.em = mix(s.em, vec3f(.006) * F.horizon.rgb, sst(.007 + px, .006, d));
    let lens = sst(px, -.001, d);
    s.em = mix(s.em, vec3f(.022, .0012, .001) * F.horizon.rgb + vec3f(1., .02, .009) * F.carI.y * 2.6 *
      (.75 + .25 * sin(i.l.x * 420.) * sst(.004, .001, px)), lens);
  }
  return s;
}
