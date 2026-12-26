// Light: sky, shadows, shine, lamps and fog. The sky itself is in ../sky.wgsl.
// quick direction lookup for blurred light, accurate to a small part of a texel at the sizes read here
fn skySoft(d: vec3f, lod: f32) -> vec3f {
  let ax = abs(d.x);
  let az = abs(d.z);
  let q = min(ax, az) / max(max(ax, az), 1e-9);
  let s = q * q;
  var a = ((-.0464964749 * s + .15931422) * s - .327622764) * s * q + q;
  a = select(a, 1.57079633 - a, ax > az);
  a = select(a, PI - a, d.z < 0.);
  a = select(a, -a, d.x < 0.);
  let y = clamp(abs(d.y), 0., 1.);
  let c = sqrt(1. - y) * (1.5707288 + y * (-.2121144 + y * (.074261 - .0187293 * y)));
  return textureSampleLevel(tSky, sR, vec2f(a / (2. * PI) + .5, select(c, PI - c, d.y < 0.) / PI), lod).rgb;
}
const DISC = array<vec2f, 8>(vec2f(0.400000, 0.000000), vec2f(-0.510881, 0.467975), vec2f(0.078261, -0.890997), vec2f(0.643819, 0.839939),
  vec2f(-1.181625, -0.209192), vec2f(1.119499, -0.711844), vec2f(-0.374714, 1.392691), vec2f(-0.713680, -1.375013));
fn sky(d: vec3f, lod: f32) -> vec3f { return textureSampleLevel(tSky, sR, dirUV(d), lod).rgb; }
/// height of the ground above sea level; further off than the loaded tiles reach, that of the car
fn land(p: vec2f) -> f32 {
  let q = abs(p - F.cam.xz);
  let t = textureSampleLevel(tLand, sR, (p - F.world.xy + .5) / 1536., 0.).rg;
  return select((t.r + t.g * 256.) * 255. / 256. - 8., F.focus.y, max(q.x, q.y) > 500.);
}
// where the mirror image shows what a level spot of ground at w reflects. The image is drawn for one plane; where the ground lies higher, lower or at
// another slope, the mirrored ray is followed for some metres to find the shift
fn mirrored(w: vec3f, n: vec3f, v: vec3f, uv: vec2f) -> vec2f {
  let q = w + reflect(-v, n) * 18.;
  let c = F.mirrorVP * vec4f(q - 2. * (dot(F.mirror.xyz, q) + F.mirror.w) * F.mirror.xyz, 1.);
  if (c.w < .1) { return uv; }
  return uv + clamp(c.xy / c.w * vec2f(.5, -.5) + .5 - uv, vec2f(-.25), vec2f(.25));
}
/// how built up it is around x, y metres above the ground
fn dense(x: vec3f, y: f32) -> f32 {
  let q = abs(x.xz - F.cam.xz);
  return select(textureSampleLevel(tDense, sR, (x.xz - F.world.xy) / 1536., 0.).r, .4, max(q.x, q.y) > 500.) * exp(-max(y - 4., 0.) * .055);
}
fn shadow(w: vec3f, n: vec3f, fp: vec2f) -> f32 {
  if (F.sunCol.a < .01) { return 1.; }
  var c = 0;
  var q = vec4f(0.);
  let chance = h21(fp + F.carI.w * 5.588);
  let end = .98 - .14 * chance; // the maps pass into each other point by point, so that no line shows where a coarser one begins
  for (; c < 3; c++) { q = F.shadow[c] * vec4f(w + n * (.03 + .05 * f32(c * c)), 1.); if (max(abs(q.x), abs(q.y)) < end) { break; } }
  if (c == 3) { return 1.; }
  let uv = q.xy * vec2f(.5, -.5) + .5; let a = chance * 6.283; var s = 0.; let r = select(1.6, 2.4, c == 0) / 2048.;
  let rot = vec2f(cos(a), sin(a)) * r;
  let looks = select(5, 8, c == 0); // the coarser maps are blurred enough by themselves; the pictures before and after fill in the rest
  for (var k = 0; k < looks; k++) {
    let o = DISC[k];
    s += textureSampleCompareLevel(tShadow, sS, uv + vec2f(o.x * rot.x - o.y * rot.y, o.x * rot.y + o.y * rot.x), c, q.z -
      select(.0006 * f32(c + 1), .00013, c == 0) /* 13 cm close by, so that feet stand in their shadow */);
  }
  return s / f32(looks);
}
fn ggx(n: vec3f, v: vec3f, l: vec3f, r: f32, f0: vec3f) -> vec3f {
  let h = normalize(v + l);
  let a = r * r;
  let nh = sat(dot(n, h));
  let nl = sat(dot(n, l));
  let nv = max(dot(n, v), 1e-3);
  let a2 = a * a;
  let d = nh * nh * (a2 - 1.) + 1.;
  let D = a2 / (PI * d * d);
  let k = (r + 1.) * (r + 1.) / 8.;
  let G = 1. / ((nv * (1. - k) + k) * (nl * (1. - k) + k) * 4.);
  let f = f0 + (1. - f0) * pow(1. - sat(dot(h, v)), 5.);
  return min(D * G * f, vec3f(40.)) * nl;
}
/** Light of street lamps, of the floodlit monument, and of the lamps of all cars, added to c. da: diffuse colour, f0: shine seen head-on, hy: metres above the ground */
fn lampLight(c0: vec3f, i: VO, s: Sf, mat: u32, v: vec3f, da: vec3f, f0: vec3f, hy: f32, ao: f32, glass: bool, ground: bool) -> vec3f {
  var c = c0;
  if (F.par.y > .01) { // street lamps from a precomputed 8 m grid, kept tile by tile
    let gc = vec2u(clamp((i.w.xz - F.world.xy) / 8., vec2f(0.), F.world.zw / 8. - 1.));
    let gt = (gc / 32u) % 6u;
    let e = grid[(gt.y * 6u + gt.x) * 1024u + gc.y % 32u * 32u + gc.x % 32u];
    for (var k = 0; k < 8; k++) {
      let id = (e[k >> 1u] >> (16u * u32(k & 1))) & 0xffffu;
      if (id == 0u) { break; }
      let L = lights[id - 1u];
      let d = L.xyz - i.w;
      let d2 = dot(d, d);
      let ln = d * inverseSqrt(d2);
      let mast = L.w > .7;
      var at = sat(1. - d2 * d2 / select(41000., 410000., mast)); // dark at 14 and at 25 metres: up to there the list of a square names the lamp
      at *= at / (d2 + select(6., 150., mast)); // no lamp is a point: a wall or a tree close to it must not burn out
      // the lamp of a mast throws more light to the sides than down, so that the road between two of them is nearly as bright as below one
      at *= select(80., 100. * sst(.12, .42, ln.y) / max(ln.y * ln.y * ln.y, .16), mast);
      if (ground) { at *= mix(.25, 1., sst(.1, .9, min(s.ao, ao * ao))); } // the light of a lamp does not reach under a car, nor into the corner at somebody's feet
      // leaves and grass throw back little of a lamp's yellow light: without this lawns glow at night
      let leafy = sat((da.g - max(da.r, da.b)) * 14.) * select(1., 0., glass);
      at *= mix(1., .5, leafy);
      let col = select(vec3f(1., .62, .3), vec3f(1., .74, .46), mast) * at * F.par.y;
      c += col * da * sat(dot(s.n, ln)) / PI;
      if (!glass || ground) { c += col * ggx(s.n, v, ln, max(s.r, .14), f0) * .55; }
    }
  }
  {
    let q = i.w.xz - F.splits.xy;
    if (F.par.y > .01 && dot(q, q) < 81. && hy > .7) {
      let o = normalize(vec3f(s.n.x, 0., s.n.z) + vec3f(0., .0001, 0.));
      let k = sat(length(s.n.xz)) * (.55 + .45 * abs(dot(o, normalize(vec3f(.72, 0., .69))))) + .25;
      c += vec3f(1., .84, .62) * da * k * F.par.y * (.22 + .5 * exp(-hy * .05)) * ao * .75;
    }
  } // floodlit monument
  let own = CAR && ((mat == 13u && i.e.x > .5) || mat == 15u); // the player's own paint and glass
  let film = select(0., .5, mat == 13u && i.e.y > .28 && i.e.y < .32); // the stripes of a police car throw light back to where it comes from
  if (F.par.y < .01 && F.carI.x <= 0. && F.carI.y <= 0. && F.focus.w < .5) { return c; } // by day
  if (F.carI.x > .0 && !own) {
    let fw = vec3f(sin(F.car.w), -.035, cos(F.car.w));
    let rt = vec3f(fw.z, 0., -fw.x);
    for (var k = -1.; k < 2.; k += 2.) {
      let hp = F.car.xyz + vec3f(0., .643, 0.) + fw * 2.06 + rt * .6 * k;
      let d = i.w - hp;
      let d2 = dot(d, d);
      let ln = d * inverseSqrt(d2);
      let cz = dot(ln, fw);
      let cy = ln.y - fw.y;
      let cx = dot(ln, rt);
      let beam = sst(.55, .0, abs(cx)) * sst(.035, -.03, cy) * sst(-.42, -.02, cy) * step(0., cz);
      let at = beam * 1500. / (d2 + 45.) * sat(1. - d2 / 6400.);
      let col = vec3f(1., .87, .68) * at * F.carI.x;
      c += col * da * (sat(dot(s.n, -ln)) / PI + film * sst(0., .3, dot(s.n, -ln))) + col * ggx(s.n, v, -ln, max(s.r, .2), f0) * .25;
    }
  }
  {
    let q = i.w - F.car.xyz;
    let bw = vec3f(sin(F.car.w), 0., cos(F.car.w));
    let d = q + bw * 2.4 - vec3f(0., .8, 0.);
    let d2 = dot(d, d);
    if (d2 < 60. && i.mine != 1u) {
      c += vec3f(1., .04, .02) * da * sat(dot(s.n, -d * inverseSqrt(d2)) + .2) * sat(dot(-q, bw) - 1.9) / (d2 + .6) *
        (F.par.y * F.own.x * .25 + F.carI.y * 1.1);
    }
  }
  if (F.par.y > .01) { // the flashing lamps of police cars, one light on each side of the roof
    for (var k = 0; k < i32(F.own.w); k++) {
      let A = F.beacons[k];
      let q = A.xyz + vec3f(0., 1.6, 0.) - i.w;
      if (dot(q, q) > 1600.) { continue; }
      let left = vec3f(cos(A.w), 0., -sin(A.w)) * .4;
      for (var j = 0; j < 2; j++) {
        let d = q + left * select(1., -1., j == 1);
        let d2 = dot(d, d);
        let ln = d * inverseSqrt(d2);
        let fade = sat(1. - d2 / 1600.);
        let col = select(BEACON_BLUE, BEACON_RED, j == 1) * beacon(F.cam.w, f32(j) * .5) * 28. * fade * fade / (d2 + 4.) * F.par.y;
        c += col * da * sat(dot(s.n, ln)) / PI;
        if (!glass || ground) { c += col * ggx(s.n, v, ln, max(s.r, .14), f0) * .4; }
      }
    }
  }
  if (F.par.y > .01 || F.focus.w > .5) {
    for (var k = 0; k < 16; k += 2) {
      let A = F.traffic[k];
      let S = F.traffic[k + 1];
      let q = i.w - A.xyz;
      let q2 = dot(q, q);
      let shine = lampsOf(S.w);
      if (S.x == 0. || q2 > 2500. || shine < .01) { continue; }
      let fw = vec3f(sin(A.w), 0., cos(A.w));
      let z = dot(q, fw); // headlights and tail lamps of other cars, one beam each
      let half = fract(S.w); /* one end of a tram: .25 the front, .5 the rear, see trams.ts */
      if (z > S.y - .2 && half < .4) {
        let d = q - vec3f(0., .68, 0.) - fw * (S.y - .2);
        let d2 = dot(d, d);
        let ln = d * inverseSqrt(d2);
        let beam = sst(.6, 0., abs(ln.x * fw.z - ln.z * fw.x)) * sst(.0, -.05, ln.y) * sst(-.55, -.03, ln.y);
        let at = beam * 1900. / (d2 + 45.) * sat(1. - d2 / 2300.) * shine;
        c += vec3f(1., .9, .76) * at * (da * sat(dot(s.n, -ln)) / PI + ggx(s.n, v, -ln, max(s.r, .2), f0) * .25);
      } else if (z < .2 - S.z && q2 < 90. && (half < .1 || half > .4)) {
        let d = q - vec3f(0., .8, 0.) + fw * (S.z + .1);
        let d2 = dot(d, d);
        c += vec3f(1., .04, .02) * da * sat(dot(s.n, -d * inverseSqrt(d2)) + .2) * sat(-z - S.z + .2) / (d2 + .6) * (.25 + f32(u32(S.w) & 1u) * 1.1);
      }
    }
  }
  return c;
}
struct FO { @location(0) c: vec4f, @location(1) v: vec2f };
fn fog(c: vec3f, w: vec3f, d: vec3f, dist: f32) -> vec3f {
  let k = 1. - exp(-pow(dist * F.horizon.a, 1.35) * exp(-max(w.y, 0.) * .008));
  if (k < .0015) { return c; }
  // the sky at the horizon, so that the city fades into it without an edge
  var fc = skySoft(normalize(vec3f(d.x, max(d.y, .02), d.z)), 3.);
  // at night the glow is behind the city: the haze in front of trees and banks is bluish grey
  let far = sst(600., 1600., dist);
  fc = mix(fc, dot(fc, vec3f(.3, .55, .15)) * vec3f(.72, .92, 1.3), F.par.y * (1. - .7 * far) * .85);
  return mix(c, fc, sat(k));
}
