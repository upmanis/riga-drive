// Behind glass: rooms, the inside of cars and of trams.
/// What hangs in a window: net curtains, drapes at the sides, a blind drawn down part of the way, or nothing. c: the room behind, lamp: its light
fn drapes(i: VO, c0: vec3f, hs: vec2f, lamp: vec3f, facing: f32, dist: f32) -> vec3f {
  let kind = h21(hs * 17.);
  let k = h21(hs * 43. + 2.);
  if (kind < .22) { // bare, some with a plant or a jug on the sill
    let r = i.uv - vec2f(.2 + .6 * k, .02);
    let leaf = length(r * vec2f(2.6, 2.1 - k)) + (vnoise(i.uv * 23. + k * 50.) - .5) * .42;
    let pot = step(.45, fract(k * 13.)) * sst(.4, .32, leaf);
    return mix(c0, vec3f(.09, .13, .05) * (lamp * .2 + F.horizon.rgb * mix(.08, .2, step(1.01, F.splits.z))), pot);
  }
  let day = step(1.01, F.splits.z);
  let p = dist * 1.2 / F.res.y / max(facing, .15); // size of a pixel on the glass, in metres
  let light = F.horizon.rgb * mix(.12, .3, day);
  let wave = sin(i.uv.x * 41. + sin(i.uv.x * 13. + k * 9.) * 1.6 + sin(i.uv.y * 2.1 + k * 5.) * .35);
  let fold = 1. + .2 * wave * sat(1.5 - p * 14.);
  let side = abs(i.uv.x - .5) * 2.;
  if (kind < .52) { // drapes
    let cloth = mix(vec3f(.72, .66, .56), mix(vec3f(.42, .27, .2), vec3f(.33, .38, .38), k), step(.6, h21(hs * 71.)));
    let edge = mix(.86, .45, k) + .07 * (1. - i.uv.y) * sin(i.uv.y * 3.);
    return mix(c0, cloth * fold * (lamp * .4 + light), band(side - edge, p * 1.5 + .01));
  }
  if (kind < .8) { // net curtains, seen through a little; some cover the lower half only
    let low = step(.75, k);
    let cover = mix(1., band(.52 - i.uv.y, p + .01), low) * mix(.62, .8, fract(k * 9.));
    return mix(c0, mix(vec3f(.78, .77, .74), vec3f(.7, .64, .53), fract(k * 23.)) * fold * (lamp * .5 + light * .95), cover);
  }
  let drawn = mix(.25, .85, k); // a blind
  let slat = 1. - .3 * sst(.2, .5, abs(fract(i.uv.y * 34.) - .5)) * step(.5, fract(k * 7.)) * sat(1.5 - p * 50.);
  return mix(c0, mix(vec3f(.7, .67, .6), vec3f(.55, .56, .56), fract(k * 5.)) * slat * (lamp * .35 + light), band(i.uv.y - drawn, p + .01));
}
/// Inside a shop: q is the point that is seen, D the direction into the room, t the way behind the glass.
/// Everything loses its edges with depth, as behind a pane in the street.
fn shopRoom(p: vec3f, D: vec3f, q: vec3f, t: f32, face: u32, hi: vec3f, hs: vec2f, hall: bool) -> vec4f { // rgb, and how much light falls there
  let kind = h21(hs * 53.);
  let soft = .04 + t * .035;
  var c = mix(vec3f(.5, .475, .43), vec3f(.33, .3, .27), sst(.45, .65, kind));
  var light = .75 + .5 * vnoise(q.xz * 1.1 + hs * 40.); // pools of light, brighter in one corner than in the other
  if (face == 1u) {
    if (D.y < 0.) { return vec4f(mix(vec3f(.17, .15, .13), vec3f(.26, .2, .14), step(.5, hs.y)), light * .7); }
    // ceiling with round lamps or long ones
    let g = vec2f(q.x * .62 + hs.x, q.z * .72 + .1);
    let f = abs(fract(g) - .5);
    let lamp = mix(sst(.09 + soft, .09 - soft * .5, length(f)), band(.07 - f.y, soft * 2.) * band(.36 - f.x, soft * 2.), step(.5, fract(kind * 9.)));
    return vec4f(vec3f(.34, .33, .31) + vec3f(4.2, 3.9, 3.4) * lamp, 1.);
  }
  let side = q.x + q.z;
  let up = q.y / hi.y;
  light *= mix(.5, 1.25, sst(.15, .8, up)) * mix(1.1, .72, sst(.0, 5., q.z));
  if (hall) { return vec4f(c, light); }
  if (kind < .4) { // shelves up to the head, their rows only guessed
    let sh = vec2f(side * 2.9 + floor(q.y * 2.4) * 3.7, q.y * 2.4);
    let id = h21(floor(sh) + floor(hs * 40.));
    let f = fract(sh);
    let heap = sst(.35 + id * .5 + soft, .3 + id * .5 - soft, f.y) * sst(.0, soft * 3., f.x) * sst(1., 1. - soft * 3., f.x);
    let tone = vec3f(.31, .285, .25) * (.4 + id) + .022 * cos(6.283 * (id * 3. + vec3f(0., .3, .6)));
    let rows = mix(vec3f(.15, .13, .11), tone, heap * .85) * mix(1.1, .6, f.y);
    c = mix(c, rows, band(2.05 - q.y, soft * 2.) * step(.18, fract(side * .19 + hs.x)));
  } else if (kind < .68) { // clothes on a rail along the wall
    let cloth = vnoise(vec2f(side * 7., hs.x * 90.)) * .6 + vnoise(vec2f(side * 19., 3.)) * .4;
    let hang = band(1.5 - q.y, soft) * band(q.y - .55 - .3 * vnoise(vec2f(side * 3., 9.)), soft);
    c = mix(c, vec3f(.24, .225, .22) * (.25 + 1.3 * cloth), hang * step(.3, fract(side * .27 + hs.y)) * .9);
  } else { // a cafe: wainscot and a few dark pictures
    c = mix(c, vec3f(.2, .13, .08), band(1.05 - q.y, soft));
    let id = h22(vec2f(floor(side * .75 + hs.x), hs.y * 70.));
    let f = abs(vec2f(fract(side * .75 + hs.x) - .5, q.y - 1.6 - id.y * .3)) - vec2f(.14, .12) - .16 * id;
    c = mix(c, c * mix(.35, .75, id.y), band(-max(f.x / .75, f.y), soft) * step(.4, id.x));
  }
  return vec4f(c, light);
}
/// What stands in the shop between the glass and the back wall: a counter, and low things in the window itself. w: 1 where the ray meets one of them.
fn shopThings(p: vec3f, D: vec3f, sz: vec2f, hs: vec2f, end: f32) -> vec4f {
  var o = vec4f(0.);
  let z = 2.3 + hs.x * 1.3;
  let h = 1.02 - .45; // the glass begins at .45 m or lower
  let x0 = sz.x * (hs.y * 1.1 - .5);
  let t = z / D.z;
  if (t < end) {
    let q = p + D * t;
    let deep = q.y + D.y * (.65 / D.z);
    let soft = .05 + t * .02;
    let along = band(q.x - x0, soft) * band(x0 + 2.1 - q.x, soft);
    let front = band(h - q.y, soft);
    let top = band(h - deep, soft) * (1. - front);
    let wood = mix(vec3f(.2, .13, .08), vec3f(.32, .31, .29), step(.5, fract(hs.x * 7.)));
    o = vec4f(mix(wood * .55, wood * 1.5, top), along * max(front, top));
    let k = vec2f(q.x - x0 - .5 - hs.x, q.y - h - .2); // the till
    let till = band(.13 - max(abs(k.x), abs(k.y)), soft);
    o = vec4f(mix(o.rgb, vec3f(.05), step(.01, till)), max(o.a, till));
  }
  if (h21(hs * 29.) > .45) { // things set out in the window, each of its own height
    let s = .42 / D.z;
    let q = p + D * s;
    let cell = floor(q.x * 2.1 + hs.y * 5.);
    let id = h22(vec2f(cell, hs.x * 61.));
    let f = abs(fract(q.x * 2.1 + hs.y * 5.) - .5);
    let tall = id.x * id.x * .62;
    let shape = band(.2 + .16 * id.y - f - .12 * sat(q.y / max(tall, .05)), .05) * band(tall - q.y, .03) * step(.35, id.y);
    o = mix(o, vec4f(vec3f(.23, .21, .185) * (.3 + 1.1 * h21(id * 9.)), 1.), shape);
  }
  return o;
}
fn window(i: VO, sz: vec2f, seed: f32, shop: bool, T: vec3f, B: vec3f, N: vec3f, v: vec3f, lit: f32) -> vec3f { // interior-mapped room behind the glass
  let p = vec3f(i.uv * sz, 0.);
  let rd = -vec3f(dot(v, T), dot(v, B), dot(v, N));
  let D = vec3f(rd.x, rd.y, max(-rd.z, .05)); // into the wall
  let hs = h22(vec2f(seed * 917.3, seed * 331.7 + 5.));
  let hall = shop && i.e.x > 0.; /* coated glass: a hotel lobby, not a shop */
  let on = step(select(hs.x, .1, hall), lit);
  let side0 = select(select(1.3, 2.2, shop), 5., hall);
  let lo = vec3f(-side0, select(-.8, -.45, shop), 0.);
  let hi = vec3f(sz.x + side0, sz.y + .45, select(select(3.6, 5.2, shop), 7., hall));
  let t3 = (select(lo, hi, D > vec3f(0.)) - p) / D;
  let t = min(t3.x, min(t3.y, t3.z));
  let q = p + D * t;
  let face = select(select(0u, 2u, t == t3.z), 1u, t == t3.y);
  var wall = mix(vec3f(.62, .5, .36), vec3f(.55, .58, .6), hs.y);
  var pool = 1.;
  if (shop) {
    let r = shopRoom(p, D, q, t, face, hi, hs, hall);
    wall = r.rgb;
    pool = r.a;
    if (!hall) {
      let k = shopThings(p, D, sz, hs, t);
      wall = mix(wall, k.rgb, k.a);
      pool = mix(pool, .8, k.a);
      if (h21(hs * 53.) > .68 && 1.7 / D.z < t) { // lamps hang over the tables of a cafe
        let l = p + D * (1.7 / D.z);
        let r = length(vec2f((fract(l.x * .8 + hs.y) - .5) * 1.25, (l.y - 1.75) * 1.3));
        wall += vec3f(1.6, 1.35, 1.) * sst(.15, .07, r);
      }
    }
  } else if (face == 1u) { wall = select(vec3f(.24, .15, .09), vec3f(.75, .72, .66), D.y > 0.); } else if (face == 2u) {
    let f = abs(q.xy - vec2f(sz.x * (.2 + hs.y * .6), .9));
    wall *= select(1., .35, max(f.x - .5, f.y - .35) < 0.);
  }
  var warm = mix(vec3f(1., .62, .3), vec3f(1., .86, .66), h21(hs * 91.)) * mix(.45, 1.5, h21(hs * 37.)); // no two rooms are as bright
  if (shop) { warm = mix(vec3f(1., .74, .48), vec3f(1., .93, .82), h21(hs * 91.)) * mix(.4, 1.05, h21(hs * 37.)); }
  if (!shop && h21(hs * 61.) > .9) { warm = vec3f(.42, .6, 1.) * .5; } // only a television
  let away = q - vec3f(sz.x * .5, sz.y + .1, 1.6);
  var fall = select(1.6, .5, hall) / (1. + select(1., .04, hall) * dot(away, away) * .55);
  if (shop && !hall) { fall = .85 / (1. + dot(away.xz, away.xz) * .05); }
  var day = F.horizon.rgb * .035;
  if (shop) { day = F.horizon.rgb * (.05 * pool * step(hs.x, .8) + .1 * exp(-q.z * .7)); } // open by day too: lamps at the back, daylight in front
  var c = wall * (warm * fall * pool * on * select(.95, 1.5, shop) + day);
  if (!shop) { // a lamp under the ceiling, seen from below
    let l = p + D * ((1.6 + hs.y) / D.z) - vec3f(sz.x * (.3 + .4 * hs.x), sz.y + .1, 0.);
    c += warm * on * 2.2 * sst(.24, .12, length(l.xy * vec2f(1., 1.6))) * step(1.6 + hs.y, t * D.z + .01);
    c = drapes(i, c, hs, warm * on, abs(dot(v, N)), distance(F.cam.xyz, i.w));
  }
  return c;
}
fn bx(o: vec3f, d: vec3f, c: vec3f, h: vec3f) -> vec2f {
  let m = 1. / d;
  let n = m * (o - c);
  let k = abs(m) * h;
  let a = -n - k;
  let b = -n + k;
  let t0 = max(max(a.x, a.y), a.z);
  let t1 = min(min(b.x, b.y), b.z);
  if (t0 > t1 || t1 < 0.) { return vec2f(9., 0.); }
  return vec2f(max(t0, 0.), select(select(.7, 1.1, a.y == t0), .85, a.z == t0));
}
fn cabin(o: vec3f, v: vec3f) -> vec3f { // seats, dashboard and the view out through the far windows, traced in the car's own space
  let c = cos(F.car.w);
  let s = sin(F.car.w);
  var d = vec3f(-v.x * c + v.z * s, -v.y, -v.x * s - v.z * c);
  d = normalize(select(d, vec3f(1e-4), abs(d) < vec3f(1e-4)));
  var t = vec2f(9., 0.);
  var a = vec3f(.05, .048, .046);
  for (var k = -1.; k < 2.; k += 2.) {
    for (var j = 0; j < 4; j++) {
      var q = vec2f(9., 0.);
      if (j == 0) { q = bx(o, d, vec3f(.34 * k, .82, -.3), vec3f(.22, .29, .07)); } else if (j == 1) {
        q = bx(o, d, vec3f(.34 * k, 1.175, -.35), vec3f(.12, .075, .04));
      } else if (j == 2) { q = bx(o, d, vec3f(.34 * k, 1.04, -1.13), vec3f(.11, .05, .04)); } else {
        q = bx(o, d, vec3f(.33 * k, .82, -1.06), vec3f(.331, .19, .08));
      }
      if (q.x < t.x) { t = q; }
    }
  }
  let ps = bx(o, d, vec3f(0., .9, -1.36), vec3f(.66, .06, .23));
  if (ps.x < t.x) { t = ps; a = vec3f(.02); }
  let db = bx(o, d, vec3f(0., .87, .55), vec3f(.68, .085, .22));
  if (db.x < t.x) { t = db; a = vec3f(.022); }
  let sw = (.22 - o.z) / d.z;
  if (sw > 0. && sw < t.x) {
    let p = o + d * sw;
    if (abs(length(p.xy - vec2f(.34, .93)) - .17) < .016) { t = vec2f(sw, .8); a = vec3f(.015); }
  }
  let low = select(9., (.9 - o.y) / d.y, d.y < 0.);
  let out = min(select((-.72 - o.x) / d.x, (.72 - o.x) / d.x, d.x > 0.), select((-1.6 - o.z) / d.z, (.8 - o.z) / d.z, d.z > 0.));
  let roof = select(9., (1.365 - o.y) / d.y, d.y > 0.);
  let am = F.horizon.rgb * .5;
  if (t.x < min(low, min(out, roof))) { return a * am * t.y * 1.6; }
  if (low < min(out, roof)) { return vec3f(.02) * am; }
  if (roof < out) { return vec3f(.12) * am; }
  let w = vec3f(d.x * c + d.z * s, d.y, -d.x * s + d.z * c);
  return mix(F.horizon.rgb * .14, sky(w, 5.) * .75, sst(.03, .2, w.y)) * vec3f(.2, .225, .215);
}
/** What is seen through the windows of a tram: p is on the glass, r goes inwards, both in the metres of the body (x to its left, z forwards). Floor, ceiling with its lamps, seats, people, yellow poles, and the street behind the windows of the other side. */
fn aboard(p: vec3f, r: vec3f, seed: f32) -> vec3f {
  let lit = F.par.y;
  let day = F.horizon.rgb * .16 + F.sunCol.rgb * F.sun.w * .012;
  let light = day + vec3f(1., .86, .66) * lit * .36;
  let q = select(r, vec3f(1e-4), abs(r) < vec3f(1e-4));
  let wall = (1.16 * sign(q.x) - p.x) / q.x;
  let flat = (select(.42, 2.74, q.y > 0.) - p.y) / q.y;
  var t = min(wall, flat);
  var h = p + q * t;
  var c: vec3f;
  if (flat < wall) {
    if (q.y > 0.) { c = vec3f(.5) * light + vec3f(1., .9, .74) * band(.07 - abs(abs(h.x) - .42), .02) * lit * 3.; } else {
      c = vec3f(.05, .055, .065) * light * 1.6;
    }
  } else if (h.y > 1.22 && h.y < 2.62 && fract(h.z / 1.3) > .09) { c = F.horizon.rgb * .34 + vec3f(.03, .025, .02) * lit; } else {
    c = vec3f(.34, .35, .36) * light;
  }
  for (var k = 0; k < 6; k++) {
    let n = select(ceil(p.z / .84) + f32(k), floor(p.z / .84) - f32(k), q.z < 0.);
    let d = (n * .84 - p.z) / q.z;
    if (d >= t || d < 0.) { continue; }
    let o = p + q * d;
    let side = sign(o.x);
    let u = vec2f(abs(o.x) - .74, o.y); // a row of seats, looked at from the front or from behind
    let who = h22(vec2f(n * 3.1 + side * 17., floor(seed * 97.)));
    if (who.x > .52) {
      let cloth = mix(vec3f(.05, .06, .09), .5 + .5 * cos(6.283 * (who.y + vec3f(0., .33, .67))), .16) * .5;
      let head = length((u - vec2f(who.y * .1 - .05, 1.53)) / vec2f(.092, .125));
      let body = length((u - vec2f(who.y * .1 - .05, 1.06)) / vec2f(.225, .34));
      if (head < 1.) {
        c = mix(vec3f(.42, .27, .19), vec3f(.07, .045, .03), step(.1 - who.y * .2, (u.y - 1.53) * 4.)) * light * 1.2;
        t = d;
        break;
      }
      if (body < 1.) {
        c = cloth * light * 1.5;
        t = d;
        break;
      }
    }
    let back = max(abs(u) - vec2f(.2, 0.), vec2f(0.));
    if (back.x + max(0., u.y - 1.2) * .6 < .02 && u.y > .8 && u.y < 1.3) {
      c = mix(vec3f(.03, .075, .24), vec3f(.75, .56, .05), step(1.265, u.y)) * light * 1.4;
      t = d;
      break;
    }
  }
  for (var k = -1; k < 3; k++) {
    for (var s = -1.; s < 2.; s += 2.) {
      let a = vec2f(s * .4, (floor((p.z + q.z * .7 / max(abs(q.x), .2)) / 1.68) + f32(k) * sign(q.z)) * 1.68 + .3) - p.xz;
      let l = length(q.xz);
      let d = dot(a, q.xz) / l;
      let off = abs(a.x * q.z - a.y * q.x) / l;
      if (d > 0. && d / l < t && off < .019) { c = vec3f(.8, .55, .03) * light * (1.5 - off * 40.); t = d / l; }
    }
  }
  return c;
}
