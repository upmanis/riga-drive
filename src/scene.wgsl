struct View { m: mat4x4f };
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var sR: sampler; @group(0) @binding(2) var sC: sampler; @group(0) @binding(3) var sS: sampler_comparison;
@group(0) @binding(4) var tShadow: texture_depth_2d_array;
@group(0) @binding(5) var tA: texture_2d_array<f32>;
@group(0) @binding(6) var tB: texture_2d_array<f32>;
@group(0) @binding(7) var tSky: texture_2d<f32>;
@group(0) @binding(8) var tField: texture_2d<f32>;
@group(0) @binding(9) var tAO: texture_2d<f32>;
@group(0) @binding(10) var tRefl: texture_2d<f32>;
@group(0) @binding(11) var<storage, read> grid: array<vec4u>;
@group(0) @binding(12) var<storage, read> lights: array<vec4f>;
@group(0) @binding(13) var tDense: texture_2d<f32>;
@group(0) @binding(14) var tTwig: texture_2d<f32>;
@group(0) @binding(15) var tSign: texture_2d<f32>;
@group(0) @binding(16) var tBounce: texture_2d<f32>;
@group(0) @binding(17) var tCity: texture_2d<f32>;
@group(0) @binding(18) var tBlood: texture_2d<f32>;
@group(0) @binding(19) var<uniform> stains: array<vec4f, 164>;
/* the first 16; then, for wounds of couriers, the 17 pieces of one at rest and four places on each of twenty, see people.ts */
// blood on the ground around the car, and on the car itself (place on the car, size)
@group(0) @binding(20) var tLand: texture_2d<f32>; // height of the ground above sea level, one point per metre: low and high byte of 1/256 m, 8 m up
var<private> gore: f32 = 0.; const BLOOD = 102.4; // how bloody this spot of a person is; metres until the blood picture repeats
@group(1) @binding(0) var<uniform> V: View;
// every placed model of the city: three rows of its matrix, colour, a random number, and 1 + its number if it moves
struct Placed {
  r0: vec4f, r1: vec4f, r2: vec4f, tint: u32, seed: f32, moving: f32,
    off: f32 /* 1: knocked over, its lamps are out; below 0: a piece of a wounded courier, see hurt in traffic.ts */
};
@group(1) @binding(1) var<storage, read> placed: array<Placed>;
override REFL: bool = false;
// each pipeline is built only for the materials its models use: ONLY = the single material (99 = several), CAR = contains car paint or car glass
override ONLY: u32 = 99u; override CAR: bool = true;
/** how brightly the lamps of another car shine, from its state in Frame.traffic */
fn lampsOf(state: f32) -> f32 { let k = u32(state); return select(select(F.par.y, 1., (k & 4u) > 0u), 0., (k & 2u) > 0u); }
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) c: vec4f, @location(4) e: vec4f, @location(5) at: u32 };
struct VO {
  @builtin(position) @invariant pos: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) c: vec3f,
    @location(4) @interpolate(flat) mat: u32, @location(5) e: vec2f, @location(6) @interpolate(flat) seed: f32, @location(7) cur: vec3f,
    @location(8) prev: vec3f, @location(9) l: vec3f, @location(10) @interpolate(flat) xn: vec2f, @location(11) @interpolate(flat) scl: vec2f,
    @location(12) @interpolate(flat) mine: u32 /* 1 on the player's own car, 2 and up on wounded couriers */
};
@vertex fn vs(i: VI) -> VO {
  var o: VO; let s = placed[i.at]; let p = vec4f(i.p, 1.); let w = vec3f(dot(s.r0, p), dot(s.r1, p), dot(s.r2, p)); o.pos = V.m * vec4f(w, 1.); o.w = w;
  let q2 = s.r0.xyz * s.r0.xyz + s.r1.xyz * s.r1.xyz + s.r2.xyz * s.r2.xyz;
  let ln = i.n.xyz / q2;
  o.n = normalize(vec3f(dot(s.r0.xyz, ln), dot(s.r1.xyz, ln), dot(s.r2.xyz, ln))); // dividing by the squared scale keeps normals right on stretched models
  o.uv = i.uv;
  o.mat = u32(i.c.a * 255. + .5);
  o.c = mix(i.c.rgb, i.c.rgb * unpack4x8unorm(s.tint).rgb, select(i.e.x, 0., o.mat == 31u || o.mat == 32u));
  /* glass keeps its size in the colour, and a painted sign how it is drawn */
  if (o.mat == 13u && i.e.y < .5 /* paint that a tram's film leaves free, see tram.mjs */ && (s.moving > 6.5 || s.moving == 0.) && s.tint !=
    0u /* a tile has no tint: its paint keeps the model's colour */ && (s.tint & 0xffffffu) != 0xffffffu) {
    o.c = pow(unpack4x8unorm(s.tint).rgb, vec3f(2.2)) * mix(.45, .85, sat(i.e.y * 4.)) /* a film is as bright as the picture on it */;
  }
  /* another car, driving or parked, in another colour, see MAT.paint in tools/traffic/kit.mjs */
  if (s.off > .5 && (o.mat == 12u || o.mat == 37u)) { o.c *= .03; }
  o.e = i.e.xy;
  o.seed = s.seed;
  o.l = i.p;
  o.mine = u32(s.moving > .5 && s.moving < 6.5);
  if (s.off < -.5) {
    let q = u32(-s.off - .5);
    let k = 16u + q % 17u * 4u;
    o.l = (mat4x4f(stains[k], stains[k + 1u], stains[k + 2u], stains[k + 3u]) * p).xyz;
    o.mine = 2u + q / 17u;
  }
  o.xn = vec2f(s.r0.x, s.r2.x); o.scl = vec2f(length(vec3f(s.r0.x, s.r1.x, s.r2.x)), length(vec3f(s.r0.y, s.r1.y, s.r2.y)));
  let c = F.vpNJ * vec4f(w, 1.);
  var wp = vec4f(w, 1.);
  if (s.moving > .5) { wp = F.dynPrev[u32(s.moving - .5)] * p; }
  let q = F.prevVP * wp;
  o.cur = c.xyw;
  o.prev = q.xyw;
  return o;
}
// depth and shadow passes need far less per corner
fn place(i: VI) -> vec4f { let s = placed[i.at]; let p = vec4f(i.p, 1.); let w = vec3f(dot(s.r0, p), dot(s.r1, p), dot(s.r2, p)); return V.m * vec4f(w, 1.); }
// box around one square of the city, to ask whether anything of it can be seen
@vertex fn vsBox(@builtin(vertex_index) k: u32, @location(0) a: vec3f, @location(1) b: vec3f) -> @builtin(position) vec4f {
  return V.m * vec4f(select(a, b, ((vec3u(0x287au, 0x02afu, 0x31e3u) >> vec3u(k)) & vec3u(1u)) == vec3u(1u)), 1.);
}
@vertex fn vsDepth(i: VI) -> @builtin(position) @invariant vec4f { return place(i); }
struct MO {
  @builtin(position) @invariant pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) mat: u32, @location(2) e: f32, @location(3) l: vec3f
};
@vertex fn vsMask(i: VI) -> MO { return MO(place(i), i.uv, u32(i.c.a * 255. + .5), i.e.x, i.p); }
fn ign(p: vec2f) -> f32 { return .06 + .9 * fract(52.9829189 * fract(dot(p + 5.588238 * (F.carI.w % 64.), vec2f(.06711056, .00583715)))); }
fn arch(mat: u32, l: vec3f, e: f32) -> bool { return mat == 13u && e > .5 && abs(l.x) > .5 && l.y < .8 && length(vec2f(abs(l.z) - 1.35, l.y - .316)) < .364; }
// twigs of trees; BOOST: how much denser a spray is drawn where it stands in for a crossed pair
override BOOST: f32 = 0.; struct TO { @builtin(position) @invariant pos: vec4f, @location(0) uv: vec2f };
@vertex fn vsTwig(i: VI) -> TO { return TO(place(i), i.uv); }
@fragment fn fsTwig(i: TO) { let a = textureSample(tTwig, sR, i.uv).a; if (a * (1. + BOOST * (1. - a)) < ign(i.pos.xy)) { discard; } }
@fragment fn fsMask(i: MO) {
  let a = textureSample(tTwig, sR, i.uv).a;
  if (i.mat == 19u && a < ign(i.pos.xy)) { discard; }
  if (arch(i.mat, i.l, i.e)) { discard; }
}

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
  let c = F.vpNJ * vec4f(q - 2. * (dot(F.mirror.xyz, q) + F.mirror.w) * F.mirror.xyz, 1.);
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
  for (; c < 3; c++) { q = F.shadow[c] * vec4f(w + n * (.03 + .05 * f32(c * c)), 1.); if (max(abs(q.x), abs(q.y)) < .98) { break; } }
  if (c == 3) { return 1.; }
  let uv = q.xy * vec2f(.5, -.5) + .5; let a = h21(fp + F.carI.w * 5.588) * 6.283; var s = 0.; let r = select(1.6, 2.4, c == 0) / 2048.;
  let rot = vec2f(cos(a), sin(a)) * r;
  for (var k = 0; k < 8; k++) {
    let o = DISC[k];
    s += textureSampleCompareLevel(tShadow, sS, uv + vec2f(o.x * rot.x - o.y * rot.y, o.x * rot.y + o.y * rot.x), c, q.z -
      select(.0006 * f32(c + 1), .00013, c == 0) /* 13 cm close by, so that feet stand in their shadow */);
  }
  return s / 8.;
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
struct Sf { a: vec3f, r: f32, m: f32, n: vec3f, em: vec3f, ao: f32, coat: f32 };
struct Tx { a: vec3f, r: f32, n: vec3f };
fn tx(layer: i32, uv: vec2f, dx0: vec2f, dy0: vec2f) -> Tx {
  let fine = F.res.x / F.out.x;
  let dx = dx0 * fine;
  let dy = dy0 * fine;
  let A = textureSampleGrad(tA, sR, uv, layer, dx, dy);
  let B = textureSampleGrad(tB, sR, uv, layer, dx, dy).xy * 2. - 1.;
  return Tx(A.rgb * 2., A.a, vec3f(B, sqrt(max(0., 1. - dot(B, B)))));
}
fn weather(uv: vec2f, y: f32, wet: f32) -> vec3f {
  let big = sat(vnoise(uv * .16 + .3) * .7 + vnoise(uv * .61 + 9.) * .5);
  let zone = sst(.5, .74, vnoise(uv * vec2f(.31, .07) + 11.));
  var run = 0.;
  if (zone > 0.) { run = sst(.5, .85, vnoise(vec2f(uv.x * 5.3, uv.y * .22)) * .6 + vnoise(vec2f(uv.x * 17., uv.y * .5)) * .4) * zone; }
  var foot = 0.;
  if (y < 1.96) { foot = sst(1.5, .1, y + (vnoise(vec2f(uv.x * 1.9, 3.)) - .5) * .9); }
  let mot = vnoise(uv * 3.1);
  return mix(vec3f(.93, .92, .9), vec3f(1.05), big) * mix(vec3f(1.), vec3f(.8, .775, .735), run * .7) * mix(vec3f(1.), vec3f(.74, .71, .66), foot * .7) *
    mix(.965, 1.03, mot) * mix(1., .86, wet * sst(5., .0, y));
}
/** Rings of raindrops on standing water: how much they tilt it. Two grids, each cell with one drop at a time. */
fn rings(p: vec2f) -> vec2f {
  var o = vec2f(0.);
  for (var k = 0; k < 2; k++) {
    let q = p * select(3.1, 4.3, k == 1) + f32(k) * 7.3;
    let c = floor(q);
    let t = F.cam.w * 1.7 + h21(c + 3.) * 9.;
    let life = fract(t);
    let e = .3 + .4 * h22(c + floor(t) % 997. * 1.37);
    let d = q - c - e;
    let l = length(d);
    let w = (l - life * .3) * 34.;
    o += d / max(l, .001) * sin(w) * exp(-w * w * .12) * (1. - life) * step(h21(c * 1.7 + floor(t) % 997.), F.rain.x + .15);
  }
  return o;
}
fn gfr(x: f32) -> f32 { return x - floor(x); }
fn band(d: f32, w: f32) -> f32 { return sat(d / w + .5); }
fn window(i: VO, sz: vec2f, seed: f32, shop: bool, T: vec3f, B: vec3f, N: vec3f, v: vec3f, lit: f32) -> vec3f { // interior-mapped room behind the glass
  let p = vec3f(i.uv * sz, 0.); let rd = -vec3f(dot(v, T), dot(v, B), dot(v, N)); let D = vec3f(rd.x, rd.y, max(-rd.z, .05)); // into the wall
  let hs = h22(vec2f(seed * 917.3, seed * 331.7 + 5.));
  let hall = shop && i.e.x > 0.; /* coated glass: a hotel lobby, not a shop */
  let on = step(select(hs.x, .1, hall), lit);
  let side0 = select(1.3, 5., hall);
  let lo = vec3f(-side0, -.8, 0.);
  let hi = vec3f(sz.x + side0, sz.y + .45, select(3.6, 7., hall));
  let t3 = (select(lo, hi, D > vec3f(0.)) - p) / D;
  let t = min(t3.x, min(t3.y, t3.z));
  let q = p + D * t;
  var wall = mix(vec3f(.62, .5, .36), vec3f(.55, .58, .6), hs.y);
  if (t == t3.y) { wall = select(vec3f(.24, .15, .09), vec3f(.75, .72, .66), D.y > 0.); } else if (t == t3.z) {
    let f = abs(q.xy - vec2f(sz.x * (.2 + hs.y * .6), .9));
    wall *= select(1., .35, max(f.x - .5, f.y - .35) < 0.);
  }
  if (shop) {
    let kd = h21(hs * 53.);
    let side = q.x + q.z;
    if (t == t3.y) {
      wall = select(vec3f(.2, .19, .18), vec3f(.55) + 5. * step(.42, fract(q.z * .8)) * step(fract(q.z * .8), .58) * step(.2, fract(q.x * .7)), D.y > 0.);
    } else {
      wall = mix(vec3f(.62, .6, .56), vec3f(.3, .27, .24), step(.6, kd));
      let hgt = select(1.05 + kd * .5, -9., hall);
      if (q.y < hgt) {
        let sh = vec2f(side * 3.1 + floor(q.y * 2.4) * 3.7, q.y * 2.4);
        let id = h21(floor(sh) + floor(hs * 40.));
        let f = fract(sh);
        wall = mix(vec3f(.16, .13, .1), vec3f(.34, .32, .29) * (.6 + .7 * h21(floor(sh) + 9.)) + .09 * cos(6.283 * (id + vec3f(0., .3, .6))),
          step(f.y, .35 + id * .5) * step(.14, f.y) * step(.12 + id * .2, f.x));
      } else if (abs(q.y - 1.95) < .38 && fract(side * .42) < .62 && kd > .35) {
        wall = vec3f(.42, .39, .35) + .12 * cos(6.283 * (h21(vec2f(floor(side * .42), kd)) + vec3f(0., .2, .4)));
      }
    }
  }
  let warm = mix(vec3f(1., .62, .3), vec3f(1., .86, .66), h21(hs * 91.));
  let fall = select(1.6, .5, hall) / (1. + select(1., .04, hall) * dot(q - vec3f(sz.x * .5, sz.y + .1, 1.6), q - vec3f(sz.x * .5, sz.y + .1, 1.6)) * .55);
  var c = wall * (warm * fall * on * select(.95, 1.5, shop) + vec3f(.012, .014, .018) * F.par.w * 0. + F.horizon.rgb * .035);
  let cu = abs(i.uv.x - .5) * 2.;
  let day = step(1.01, F.splits.z);
  let has = step(.35, hs.y);
  let edge = mix(.92, mix(.5, .3, day), h21(hs * 17.)) + sin(i.uv.y * 3.) * .03;
  let fold = .75 + .25 * sin(i.uv.x * 60.);
  if (!shop && has > 0. && cu > edge) { c = vec3f(.72, .66, .56) * fold * (warm * on * .42 + F.horizon.rgb * mix(.12, .3, day)); }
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
/** Street plates, house numbers and business signs, see outline() and inks() in citysigns.ts. px: size of a pixel in texels. Near: edges drawn from the distance to them, always one pixel wide; far away: the painted lettering. */
fn letters(uv: vec2f, x: vec2f, y: vec2f, px: f32, ink: mat2x3f) -> vec3f {
  let t = textureSampleGrad(tCity, sR, uv, x * .7, y * .7);
  let near = sat((t.g - .5) * 8. / max(px, .001) + .5);
  return mix(ink[0], ink[1], mix(near, t.r, sst(1., 2.2, px)));
}
/** Posters, see parts() in citysigns.ts: the distances to the edges of three colours that lie side by side, so each takes its share of the pixel and the ground the rest. */
fn posters(uv: vec2f, x: vec2f, y: vec2f, px: f32, ink: mat4x3f) -> vec3f {
  let t = clamp((textureSampleGrad(tCity, sR, uv, x * .7, y * .7).rgb - .5) * max(8. / max(px, .001), 1.) + .5, vec3f(0.), vec3f(1.));
  let sum = t.r + t.g + t.b;
  return (ink[0] * max(0., 1. - sum) + ink[1] * t.r + ink[2] * t.g + ink[3] * t.b) / max(1., sum);
}
/** Road signs, bus stops and shop signs, see inLayers() in signs.ts: a ground colour and three layers over it, each known by the distance to its edge. Far away the edges widen until they are the layer's share of the pixel. */
fn layered(uv: vec2f, x: vec2f, y: vec2f, px: f32, ink: mat4x3f) -> vec3f {
  let t = clamp((textureSampleGrad(tSign, sR, uv, x * .7, y * .7).rgb - .5) * max(8. / max(px, .001), 1.) + .5, vec3f(0.), vec3f(1.));
  return mix(mix(mix(ink[0], ink[1], t.r), ink[2], t.g), ink[3], t.b);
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
/** The display of a tram: a lamp for each texel, as round and sharp as the screen allows; from afar only their light. uv in texels of the sign picture. */
fn leds(uv: vec2f, x: vec2f, y: vec2f) -> f32 {
  let px = length(vec4f(x, y)) * .7071;
  let lamp = sst(.4 + px * .7, .4 - px * .7, length(fract(uv) - .5)) * step(.5, textureLoad(tSign, vec2i(floor(uv)), 0).r);
  let size = vec2f(textureDimensions(tSign));
  return mix(lamp, textureSampleGrad(tSign, sR, uv / size, x / size, y / size).r * .62, sst(.45, 1., px));
}
@fragment fn fs(i: VO, @builtin(front_facing) ff: bool) -> FO { return shade(i, ff); }
fn shade(i: VO, ff: bool) -> FO {
  let dpx = dpdx(i.w);
  let dpy = dpdy(i.w);
  let ux = dpdx(i.uv);
  let uy = dpdy(i.uv);
  let gx = dpx.xz;
  let gy = dpy.xz;
  let cg = vec2f(i.l.x * i.scl.x, i.w.y);
  let cgx = dpdx(cg);
  let cgy = dpdy(cg);
  var hy = i.w.y - land(i.w.xz); if (hy < -1.) { hy = 3.; } // metres above the ground; what is under a bridge does not know
  let mat = select(i.mat, ONLY, ONLY != 99u);
  if (REFL) { if (mat == 19u && textureSampleGrad(tTwig, sR, i.uv, ux, uy).a < ign(i.pos.xy)) { discard; } if (CAR && arch(mat, i.l, i.e.x)) { discard; } }
  let v = normalize(F.cam.xyz - i.w);
  let dist = distance(F.cam.xyz, i.w);
  var N = normalize(i.n);
  let wet = F.par.x;
  var T = vec3f(1, 0, 0);
  if (abs(N.y) < .95) { T = normalize(cross(vec3f(0, 1, 0), N)); }
  let B = cross(N, T);
  var s = Sf(i.c, .8, 0., N, vec3f(0.), 1., 0.); var ground = false; var glass = false; var puddle = 0.; var t: Tx;
  switch mat {
    case 11u: {
      ground = true;
      var f = textureSampleLevel(tField, sR, (i.w.xz - F.world.xy) / 1536., 0.) * 4.;
      if (i.e.x > .5) { f = vec4f(i.e.y * 8. - 4., -4., -4., -4.); }
      /* the street under a bridge brings its own distance to the kerb */
      let px = max(length(dpx.xz), length(dpy.xz)) * .7 + .004;
      let g = i.w.xz;
      let patchy = vnoise(g * .11 + 40.);
      let nz = vnoise(g * .23) * .6 + vnoise(g * .9 + 7.) * .4;
      let kR = band(f.r, px);
      let kG = band(f.g + (nz - .5) * .3, px + .08);
      let kS = band(f.a, px);
      let kerb = band(f.r + .17, px) * (1. - kR) * step(f.b, -2.);
      let ew = band(f.b + 2.9, .3);
      var asph: Tx; var slab: Tx; var sett: Tx; var gr: Tx; let kA = kR * (1. - kS); // read only the surfaces that show here
      if (kA > 0. || kerb > 0.) { asph = tx(0, g / 4., gx / 4., gy / 4.); }
      if (kS < 1. && kG < 1. && kA < 1.) { slab = tx(1, g / 2., gx / 2., gy / 2.); }
      if (kS > 0. && kG < 1.) { sett = tx(2, g / 1.55, gx / 1.55, gy / 1.55); }
      if (kG > 0. || ew * (1. - kR) > 0.) { gr = tx(5, g / 2.5, gx / 2.5, gy / 2.5); }
      var a = slab.a * vec3f(.285, .275, .26) * mix(.9, 1.07, nz);
      var r = slab.r;
      var n = slab.n;
      a = mix(a, sett.a * vec3f(.27, .255, .24) * mix(.86, 1.1, nz) * mix(1.04, .9, patchy), kS);
      r = mix(r, sett.r, kS);
      n = mix(n, sett.n, kS);
      a = mix(a, gr.a * mix(vec3f(.075, .105, .03), vec3f(.12, .12, .045), nz) * mix(.78, 1.18, vnoise(g * 2.9)), kG);
      r = mix(r, .95, kG);
      n = mix(n, gr.n, kG);
      let track = sst(.35, .65, vnoise(vec2f(f.r * 1.3, patchy * 3.)));
      a = mix(a, asph.a * mix(vec3f(.062, .063, .066), vec3f(.092, .092, .093), patchy) * mix(1., .85, track), kR * (1. - kS));
      r = mix(r, asph.r, kR * (1. - kS));
      n = mix(n, asph.n, kR * (1. - kS));
      a = mix(a, vec3f(.3, .285, .27) * asph.a, kerb);
      let quay = step(.5, i.e.y) * step(i.e.x, .5);
      let course = abs(fract(i.w.y / .42) - .5);
      a = mix(a, mix(vec3f(.075, .07, .05) * gr.a, vec3f(.25, .24, .225) * (.75 + .35 * nz) * mix(1., .55, sst(.44, .5, course)) *
        mix(.55, 1., sst(.45, 1.1, i.w.y)), quay) /* the river has walls of stone, darker where it is wet */, ew * (1. - kR)); // bank
      if (!REFL && kR > 0. && dist < 110.) {
        let k = roadWear(g, gx, gy, kA, kR, f.r, a, r, n.xy);
        let far = sst(110., 80., dist);
        a = mix(a, k.a, far);
        r = mix(r, k.r, far);
        s.m = k.m * far;
        n = vec3f(mix(n.xy, k.n, far), n.z);
      } // see road.wgsl
      let gut = kR * sst(.55, .0, f.r);
      a *= 1. - gut * .35;
      puddle = sat(sst(.56, .72, nz + gut * .22 + (vnoise(g * 2.3) - .5) * .12) * (1. - kG) * (1. - ew)) * wet;
      let w = wet * (1. - kG * .75);
      s.a = a * mix(1., .52, w * .9);
      s.r = mix(r, mix(.36, .24, kR), w);
      s.r = mix(s.r, .04, puddle);
      n = normalize(vec3f(n.xy * mix(1., .55, w) * (1. - puddle * .97) * mix(1., .4, sat(dist / 70.)), n.z));
      if (!REFL && F.rain.x > 0. && dist < 26. && puddle > 0.) { n = normalize(n + vec3f(rings(g) * .25 * puddle * w * sst(26., 8., dist), 0.)); }
      s.n = normalize(vec3f(n.x + N.x, N.y, n.y + N.z));
      let q = i.w.xz - F.car.xz;
      let cs = cos(F.car.w);
      let sn = sin(F.car.w);
      let lc = abs(vec2f(q.x * cs - q.y * sn, q.x * sn + q.y * cs));
      let bx = length(max(lc - vec2f(.62, 1.95), vec2f(0.)));
      s.ao = select(mix(.12, 1., sst(.0, .75, bx)), 1., abs(i.w.y - F.car.y) > 2.);
      for (var k = 0; k < 16; k += 2) {
        let A = F.traffic[k];
        let S = F.traffic[k + 1];
        let d = i.w.xz - A.xz;
        if (S.x > 0. && dot(d, d) < 72. && abs(i.w.y - A.y) < 2.) {
          let c = cos(A.w);
          let n = sin(A.w);
          let l = vec2f(d.x * c - d.y * n, d.x * n + d.y * c - (S.y - S.z) * .5);
          s.ao = min(s.ao, mix(.12, 1., sst(0., .75, length(max(abs(l) - vec2f(S.x - .23, (S.y + S.z) * .5 - .27), vec2f(0.))))));
        }
      }
    }
    case 40u: { s.r = select(.95, mix(.85, .7, wet), i.e.x > .5); } // grass blades and fallen leaves, see grass.wgsl
    case 23u: { t = tx(9, i.uv / 2., ux / 2., uy / 2.); s.a = vec3f(.27, .255, .24) * t.a * mix(1., .6, wet); s.r = mix(.7, .4, wet); }
    case 0u: {
      t = tx(3, i.uv / 3., ux / 3., uy / 3.);
      s.a *= t.a * weather(i.uv, hy, wet);
      s.r = t.r;
      s.n = normalize(T * t.n.x * .8 + B * t.n.y * .8 + N * t.n.z);
    }
    case 1u: { t = tx(4, i.uv / 1.4, ux / 1.4, uy / 1.4); s.a *= t.a; s.r = .85; s.n = normalize(T * t.n.x + B * t.n.y + N * t.n.z); }
    case 2u: {
      t = tx(7, i.uv / 3., ux / 3., uy / 3.);
      s.a *= t.a;
      s.r = .75;
      s.n = normalize(T * t.n.x * .7 + B * t.n.y * .7 + N * t.n.z);
      s.a *= weather(i.uv, hy, wet);
    }
    case 9u: { t = tx(9, i.uv / 2., ux / 2., uy / 2.); s.a *= t.a; s.r = mix(.5, .3, wet); s.n = normalize(T * t.n.x * .4 + B * t.n.y * .4 + N * t.n.z); }
    case 3u, 22u: {
      t = tx(6, i.uv / 2.4, ux / 2.4, uy / 2.4);
      s.a *= t.a;
      if (mat == 22u) { s.a = mix(s.a, vec3f(.25, .42, .35), .5) * t.a; }
      s.r = mix(t.r, .3, wet * .6);
      s.m = select(.5, .15, mat == 22u);
      s.n = normalize(T * t.n.x * .8 + B * t.n.y * .8 + N * t.n.z);
    }
    case 4u: { t = tx(8, i.uv / 2., ux / 2., uy / 2.); s.a *= t.a; s.r = mix(.8, .45, wet); s.n = normalize(T * t.n.x + B * t.n.y + N * t.n.z); }
    case 5u: { t = tx(0, i.w.xz / 4., gx / 4., gy / 4.); s.a *= t.a; s.r = .8; }
    case 28u: {
      let g = vec2f(i.uv.x / 1.6, i.uv.y / 3.55);
      let gf = fract(g);
      let aa = vec2f(length(vec2f(ux.x, uy.x)) / 1.6, length(vec2f(ux.y, uy.y)) / 3.55) + .004;
      let inw = band(gf.x - .1, aa.x) * band(.9 - gf.x, aa.x) * band(gf.y - .3, aa.y) * band(.92 - gf.y, aa.y);
      let id = floor(g);
      let fade = sat(1.4 - max(aa.x, aa.y) * 2.);
      let on = step(h21(id + floor(i.w.xz / 40.) * 7.), F.par.z * .8);
      s.a = mix(s.a * .8, vec3f(.03), inw * fade);
      s.r = mix(.7, .08, inw * fade);
      s.em = vec3f(1., .72, .42) * on * inw * .5 * fade * F.par.z;
    }
    case 39u: {
      let g = i.uv / vec2f(2.9, 3.7);
      let aa = vec2f(length(vec2f(ux.x, uy.x)) / 2.9, length(vec2f(ux.y, uy.y)) / 3.7) + .004;
      let inw = band(gfr(g.x) - .29, aa.x) * band(.71 - gfr(g.x), aa.x) * band(gfr(g.y) - .28, aa.y) * band(.8 - gfr(g.y), aa.y);
      let far = sat(1.4 - max(aa.x, aa.y) * 2.);
      let on = step(h21(floor(g) + floor(i.w.xz / 40.) * 7.), F.par.z * .8);
      s.a = i.c * mix(.82, mix(1., .18, inw), far);
      s.r = .8;
      s.em = vec3f(1., .72, .42) * F.par.z * mix(.05 * F.par.z, on * inw * .5, far);
    } // house walls in the distance: windows are only painted on
    case 7u: {
      glass = true;
      s.a = vec3f(.02);
      s.r = .05;
      s.em = window(i, vec2f(1.15, 2.) * i.scl, i.seed, i.e.y > .5, T, vec3f(0, 1, 0), N, v, F.par.z * select(1., 1.5, i.e.y > .5));
      let wob = vec2f(vnoise(i.uv * 2.3 + i.seed * 50.), vnoise(i.uv * 2.3 + i.seed * 70. + 9.)) - .5;
      s.n = normalize(N + (T * wob.x + B * wob.y) * .007);
      if (i.e.y < .5) {
        let aw = vec2f(length(vec2f(ux.x, uy.x)), length(vec2f(ux.y, uy.y))) + .002;
        let e = min(i.uv, 1. - i.uv);
        let fr = max(max(1. - band(e.x - .055, aw.x), 1. - band(e.y - .035, aw.y)), max(1. - band(abs(i.uv.x - .5) - .03, aw.x), 1. -
          band(abs(i.uv.y - .71) - .016, aw.y)));
        if (fr > .5) {
          glass = false;
          s.a = vec3f(.62, .6, .55);
          s.r = .5;
          s.em = vec3f(0.);
          s.n = N;
        }
      }
    }
    case 33u: {
      let g = cg + vec2f(i.seed * 9., 0.);
      t = tx(3, g / 1.7, cgx / 1.7, cgy / 1.7);
      let k = i.e.y;
      s.a = i.c * mix(vec3f(1.), t.a, .7) * mix(vec3f(.62, .58, .52), vec3f(1.03), sst(.1, .75, k)) * weather(g, hy, wet);
      s.r = .8;
      s.ao = mix(.22, 1., k);
      s.n = normalize(T * t.n.x * .35 + B * t.n.y * .35 + N * t.n.z);
      if (i.e.x < .9) { // the Freedom Monument, see tools/monument.mjs: 1/4 travertine, 1/2 granite, 3/4 patinated copper
        var q = vec2f((i.l.x + i.l.z * .62) * i.scl.x, i.l.y * i.scl.y);
        if (abs(N.y) > .9) { q = i.l.xz * i.scl; }
        let fw = max(length(dpx), length(dpy));
        let dirt = mix(vec3f(.5, .47, .43), vec3f(1.04), sst(.1, .75, k)) * weather(g, hy, wet);
        if (i.e.x < .375) {
          let y = q.y + (vnoise(q * vec2f(.6, 1.3)) - .5) * .07;
          let lay = vnoise(vec2f(q.x * .3, y * 13.)) * .6 + vnoise(vec2f(q.x * .9, y * 41.)) * .4 * sat(1.4 - fw * 41.);
          let row = sst(.5, .72, vnoise(vec2f(q.x * .7 + 5., y * 17.)));
          let pit = row * sst(.62, .78, vnoise(vec2f(q.x * 62., y * 120.))) * sat(1.5 - fw * 80.);
          s.a = i.c * mix(vec3f(.84, .8, .73), vec3f(1.07, 1.06, 1.04), lay) * (1. - pit * .45) * (1. - row * .07) * dirt;
          s.ao *= 1. - pit * .4;
          s.r = mix(.72, .5, wet);
        } else if (i.e.x < .625) {
          let near = sat(1.5 - fw * 90.);
          let grain = mix(.5, vnoise(q * 120.) * .55 + vnoise(q * 57. + 3.) * .45, near);
          let mica = sst(.68, .8, vnoise(q * 140. + 17.)) * near;
          s.a = i.c * mix(.8, 1.2, grain) * mix(.92, 1.06, vnoise(q * 1.7)) * (1. - mica * .35) * dirt;
          s.r = mix(.6, .36, wet);
        } else {
          let run = vnoise(vec2f(q.x * 9., q.y * .9)) * .6 + vnoise(q * 5.) * .4;
          s.a = i.c * mix(vec3f(.62, .6, .55), vec3f(1.15, 1.12, 1.1), run) * mix(vec3f(.4, .36, .32), vec3f(1.), sst(.1, .8, k));
          s.r = .62;
          s.m = .15;
        }
      }
    } // carved stone: e.y = open sky baked per point, dirt stays in the hollows
    case 31u: {
      glass = true;
      s.a = vec3f(.02);
      s.r = .05;
      let shop = i.c.b > .4;
      s.em = window(i, max(i.c.rg * 8., vec2f(.2)) * i.scl, i.e.y + i.seed + floor(i.w.x * .02) * .13, shop, T, vec3f(0, 1, 0), N, v, F.par.z *
        select(1., 1.7, shop));
      if (i.c.b > .7) { s.em = vec3f(.004); }
      let wob = vec2f(vnoise(i.w.xy * 1.7 + i.w.z), vnoise(i.w.zy * 1.7 + 9.)) - .5;
      let tilt = h22(vec2f((i.e.y + i.seed) * 91., 7.)) - .5;
      s.n = normalize(N + T * (wob.x * .008 + tilt.x * .02) + B * (wob.y * .008 + tilt.y * .02));
    }
    case 30u: { // rusticated stucco: flat blocks with sunk joints, courses .38 m high; e.y = 1 draws courses only
      t = tx(3, i.uv / 3., ux / 3., uy / 3.);
      let q = vec2f(i.uv.x / 1.15 + .5 * (floor(i.uv.y / .38) % 2.), i.uv.y / .38);
      let f = fract(q);
      let a = vec2f(length(vec2f(ux.x, uy.x)), length(vec2f(ux.y, uy.y))) + .002;
      let d = min(f, 1. - f) * vec2f(1.15, .38);
      let g = vec2f(1. - sst(.012, .032 + a.x, d.x), 1. - sst(.012, .032 + a.y, d.y)) * vec2f(step(i.e.y, .5), 1.) * vec2f(sat(.05 / a.x), sat(.05 / a.y));
      let sl = vec2f(select(1., -1., f.x > .5), select(1., -1., f.y > .5)) * g * (1. - g * .5);
      s.a *= t.a * weather(i.uv, hy, wet) * mix(.95, 1.04, h21(floor(q) + 4.)) * (1. - .26 * max(g.x, g.y));
      s.r = t.r;
      s.n = normalize(T * (t.n.x * .4 - sl.x * .4) + B * (t.n.y * .4 - sl.y * .4) + N);
      s.ao *= 1. - .2 * max(g.x, g.y);
    }
    case 32u: {
      if (i.e.x > .02 && i.e.x < .1) { s.coat = 1.; }
      if (i.e.x > .1 && i.e.x < .5) {
        let on = leds(i.uv * 2048., ux * 2048., uy * 2048.);
        s.a = vec3f(.006);
        s.r = .3;
        s.em = vec3f(1., .36, .035) * on * mix(1.5, 1.1, F.par.y) + vec3f(.004);
        break;
      }
      var p: vec3f;
      if (i.e.x > .5) {
        let q = 256. / vec2f(textureDimensions(tCity));
        let px = length(vec4f(ux, uy)) * 181.;
        let k = u32(i.c.g * 255. + .5);
        if (i.c.b > .5) { p = posters(i.uv * q, ux * q, uy * q, px, posterInks(k)); } else { p = letters(i.uv * q, ux * q, uy * q, px, inks(k)); }
      } else {
        p = textureSampleGrad(tSign, sR, i.uv * vec2f(1., .25), ux * vec2f(1., .25), uy * vec2f(1., .25)).rgb;
        if (i.c.r < .5) {
          p = layered(i.uv * vec2f(1., .25), ux * vec2f(1., .25), uy * vec2f(1., .25), length(vec4f(ux, uy)) * 1448., layerInks(u32(i.c.g * 255. + .5)));
        }
      } // e.x: the generated atlas, in units of 256 texels
      s.a = pow(p, vec3f(2.2)) * .85; s.r = .42; s.em = s.a * i.e.y * (F.par.y * 1.5 + .12); }
    case 29u: {
      if (i.e.y > .5 || i.e.x > .5) {
        let hue = h21(vec2f(i.seed * 311., 4.));
        let bg = mix(vec3f(.03, .035, .04), .5 + .5 * cos(6.283 * (hue + vec3f(0., .33, .67))), step(.6, hue) * .35);
        let lt = step(.5, h21(vec2f(i.seed * 87., 1.)));
        let u = i.uv / vec2f(1.8, .5);
        let cell = floor(u * vec2f(16., 1.));
        let gl = step(.32, u.y) * step(u.y, .7) * step(.18, u.x) * step(u.x, .82) * step(.4, h21(cell + floor(u.y * 9.) * 3.1 + i.seed * 40.)) *
          step(.2, fract(u.x * 16.)) * 0.;
        /* a shop without a known business keeps a plain board: names come from tools/signage.mjs */
        s.a = mix(bg, vec3f(.8, .76, .66), gl);
        s.em = s.a * (.08 + gl * 1.3) * lt * F.par.y * .8;
        if (i.e.y > .5) { s.a = i.c; s.em = i.c * F.par.y * .55; }
      }
    }
    case 6u: { s.r = mix(.5, .32, wet); s.m = .4; }
    case 8u: { s.m = 1.; s.r = .22; }
    case 25u: { s.m = 1.; s.r = .22; }
    case 18u: { s.m = .9; s.r = .24; }
    case 17u: {
      t = tx(0, i.w.xz / 4., gx / 4., gy / 4.);
      let q = i.w.xz;
      var wear = sst(.3, .62, vnoise(q * 5.) * .5 + t.a.x * .42 - sst(.45, .8, vnoise(q * .31 + 8.)) * .2);
      if (!REFL && dist < 60.) { wear *= 1. - sat(dot(cracks(q, gx, gy), vec2f(1.))) * .9; }
      s.a = mix(vec3f(.09), i.c * .75, wear * .85) * mix(1., .72, wet);
      s.r = mix(.7, .2, wet);
      ground = true;
    }
    case 10u: {
      t = tx(9, i.uv * vec2f(2., .6), ux * 2., uy * .6);
      s.a *= t.a * mix(1., .55, wet);
      s.r = .85;
      s.n = normalize(T * t.n.x + B * t.n.y + N * t.n.z);
    }
    case 19u: { s.a = i.c * mix(1., .6, wet); s.r = .9; if (dot(N, v) < 0.) { s.n = -N; } s.n = normalize(s.n + vec3f(0, .5, 0)); }
    case 20u: { t = tx(5, i.uv / 1.2, ux / 1.2, uy / 1.2); s.a *= t.a; s.r = .9; s.n = normalize(T * t.n.x * 1.5 + B * t.n.y * 1.5 + N * t.n.z); }
    case 21u: { t = tx(9, i.uv * vec2f(.6, 4.), ux * .6, uy * 4.); s.a *= mix(vec3f(1.), t.a, .4); s.r = .5; }
    case 12u: { s.em = i.c * F.par.y * 9. + i.c * .1; }
    case 14u: { s.a = i.c * .6; s.r = .75; }
    case 16u: {
      glass = true;
      let tt = F.cam.w;
      let q = i.w.xz;
      let a = vec2f(vnoise(q * 1.3 + tt * .35) - vnoise(q * 1.3 + vec2f(.2, 0.) + tt * .35), vnoise(q * 1.3 + tt * .35) -
        vnoise(q * 1.3 + vec2f(0., .2) + tt * .35));
      let b = vec2f(vnoise(q * 4. - tt * .5) - vnoise(q * 4. + vec2f(.2, 0.) - tt * .5), vnoise(q * 4. - tt * .5) - vnoise(q * 4. + vec2f(0., .2) - tt * .5));
      s.n = normalize(vec3f((a * .22 + b * .05) * sat(1.5 - dist / 120.), 1.).xzy);
      s.a = i.c * .5;
      s.r = .05;
      ground = true;
    }
    case 13u: { if (CAR) { s.a = i.c; s.r = .32; s.coat = 1.; if (i.e.x > .5) { // black BMW E36: gaps, lamps and grille are drawn by position on the body
          let l = i.l; let ax = abs(l.x); s.a = vec3f(.0065, .0066, .007); s.r = .85; let px = length(vec2f(length(dpx), length(dpy))) * .5;
          var cut = 9.;
          if (ax > .6 && l.y < .94 && l.y > .29 && abs(l.z) < 1.5) {
            let door = l.z + 1.2 - (.93 - l.y) * .62;
            let hinge = l.z - .695;
            cut = min(abs(hinge), abs(l.z + .37));
            if (l.y > .42) { cut = min(cut, abs(door)); }
            if (hinge < 0. && l.z > -.99) { cut = min(cut, abs(l.y - .3)); }
          }
          if (l.z > .9 && l.y > .69 && ax < .8) {
            let edge = .755 - max(l.z - 1.45, 0.) * .1;
            cut = min(cut, abs(ax - edge));
            if (ax < edge) { if (l.z > 1.8) { cut = min(cut, abs(l.y - .719)); } }
          }
          let li = .424 + (l.y - .63) * .17; // inner edge of the tail lamps
          if (l.z < -1.72) {
            if (l.y > .835) { let lid = select(.575 - (l.y - .84) * .18, .555 + (l.z + 2.24) * .1, l.y > .945 || l.z > -2.2); cut = min(cut, abs(ax - lid));
              } else if (l.z < -2.2 && l.y > .586) {
              if (l.y < .632) { cut = min(cut, abs(ax - li)); }
              if (ax < li) { cut = min(cut, abs(l.y - .589)); }
            }
            if (l.x < -.6) {
              let q = abs(vec2f(l.z + 1.87, l.y - .745)) - vec2f(.05, .045);
              cut = min(cut, abs(length(max(q, vec2f(0.))) + min(max(q.x, q.y), 0.) - .02));
            }
            if (l.z < -2.2 && l.x > 0.) {
              let q = abs(vec2f(l.x - .47, l.y - .37)) - vec2f(.019, .016);
              cut = min(cut, abs(length(max(q, vec2f(0.))) + min(max(q.x, q.y), 0.) - .006));
            }
          } // boot lid, fuel flap, cover of the towing eye
          if (abs(l.z) > 1.64) { cut = min(cut, abs(l.y - select(.5515, .5268, l.z > 0.)) * 1.3); }
          let gap = mix(1., sst(.0, .003 + px, cut), min(1., .006 / (.003 + px)));
          s.a *= gap;
          s.coat = mix(.08, 1., gap);
          if (l.z < -1.72 && l.y > .56) { s.a += vec3f(.06) * sst(.006 + px * 2.5, .003 + px, cut) * gap; } // light caught by the rounded panel edges
          let strip = l.y > select(.433, .4415, l.z < 0.) && l.y < select(.509, .4945, l.z < 0.) && abs(l.z) > 1.64; // rubbing strip round both bumpers
          if (strip || l.y < .235) { s.a = vec3f(.014); s.r = .6; s.coat = .06; }
          if (l.z > 1.7) { // lamps, kidneys and intakes
            if (l.y < .366) { s.a = vec3f(.026, .0265, .028); s.r = .7; s.coat = .05; }
            let near = sst(.012, .003, px);
            let fw = vec3f(sin(F.car.w), 0., cos(F.car.w));
            let vl = vec2f(dot(v, vec3f(fw.z, 0., -fw.x)) * sign(l.x), v.y) / max(dot(v, fw), .35);
            let inside = vec2f(ax, l.y) - vl * .045; // what lies behind the glass shifts with the point of view
            let hq = vec2f(max(.362 - ax, 1.742 + (l.y - .577) * .35 - l.z), abs(l.y - .6425) - .0655) + .008;
            let hl = length(max(hq, vec2f(0.))) + min(max(hq.x, hq.y), 0.) - .008;
            if (hl < 0.) {
              let rim = sst(-.006 - px, -.004, hl);
              s.r = .06;
              s.coat = 1.2;
              let turn = ax - .704;
              if (turn > 0.) {
                let rib = mix(1., .78 + .32 * fract(l.y * 95.) * (.8 + .2 * sin(l.z * 700.)), near);
                s.a = mix(vec3f(.66, .17, .008) * rib * (.65 + .35 * sst(-.002, -.03, hl)), vec3f(.01), max(rim, sst(.004 + px, .002, turn)));
                s.em = s.a * F.horizon.rgb * .22;
              } else {
                let c1 = inside - vec2f(.448, .643);
                let c2 = inside - vec2f(.6, .643);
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
            let kdx = ax - .143;
            let kq = abs(vec2f(kdx, l.y - .617)) - vec2f(.088, .04);
            let kd = length(max(kq, vec2f(0.))) + min(max(kq.x, kq.y), 0.) - .036;
            if (kd < 0.) {
              s.a = vec3f(.0025);
              s.r = .8;
              s.coat = 0.;
            }
            // intake with its bars, side vents and fog lamps
            let mid = max(abs(l.y - .306) - .05, ax - .345); let vent = max(abs(l.y - .302) - .04, abs(ax - .455) - .07); let hole = min(mid, vent);
            if (hole < 0.) {
              let deep = l.y - vl.y * .03;
              let bar = sst(.30, .36, abs(fract((l.y - .256) / .0333) - .5));
              let back = sst(.4, .5, abs(fract((deep - .256) / .0333) - .5));
              s.a = mix(vec3f(.002 + .004 * back), vec3f(.02, .0205, .022), bar * sst(.0, -.004, hole));
              s.r = .7;
              s.coat = .04 * bar;
            }
            let fq = abs(vec2f(ax - .655, l.y - .303)) - vec2f(.088, .044) + .014; let fog = length(max(fq, vec2f(0.))) + min(max(fq.x, fq.y), 0.) - .014;
            if (fog < 0.) {
              let e = sst(-.0065 - px, -.0045, fog);
              let c = inside.y - .303;
              s.a = mix(vec3f(.34, .35, .36) * (.35 + .65 * sst(.03, -.035, c)) * (1. + .22 * sin(ax * 520.) * near), vec3f(.012), e);
              s.m = .3;
              s.r = .08;
              s.coat = 1.2;
              s.em = vec3f(1., .87, .66) * F.carI.x * 2.2 * (1. - e);
            }
          }
          if (l.z < -1.72) { // tail lamps: reversing light and amber indicator above, red below in three bands, wrapped round the corner
            let ty = .729;
            let tr = select(.012, .03, l.y > .75 && ax < li + .06);
            let tq = vec2f(max(li - ax, l.z + 2.112 + (l.y - .73) * .1), abs(l.y - ty) - .099) + tr;
            let tl = length(max(tq, vec2f(0.))) + min(max(tq.x, tq.y), 0.) - tr;
            if (tl < 0.) {
              let near = sst(.0032, .001, px);
              let bw = vec3f(-sin(F.car.w), 0., -cos(F.car.w));
              let vl = vec2f(dot(v, vec3f(-bw.z, 0., bw.x)) * sign(l.x), v.y) / max(dot(v, bw), .45);
              let q = vec2f(ax, l.y) - vl * .035; // the reflectors lie behind the lens and shift with the point of view
              let rp = fract(l.y * 116.);
              let rib = mix(1., .9 + .2 * rp, near);
              let rim = sst(-.005 - px, -.003, tl);
              s.r = .07;
              s.coat = .85;
              let up = l.y - .757;
              let white = ax < .548;
              let deep = .5 + .5 * sst(-.001, -.03, tl);
              s.n = normalize(s.n + vec3f(0., (rp - .5) * .16 * near, 0.)); let flute = 1. + .06 * sin(ax * 900.) * near;
              let b1 = q - vec2f(.485, .69);
              let b2 = q - vec2f(.645, .69);
              let b3 = q - vec2f(select(.655, .505, white), .797);
              let k1 = exp(-dot(b1, b1) * 420.);
              let k2 = exp(-dot(b2, b2) * 300.);
              let k3 = exp(-dot(b3, b3) * 500.);
              if (up > 0.) {
                s.a = select(vec3f(.5, .1, .004) * (.5 + .8 * k3), vec3f(.4, .405, .41) * (.6 + .6 * k3), white) * rib * deep * flute;
                if (white) { s.em = vec3f(3.4) * (.35 + k3) * F.carI.z; }
              } else {
                let line = sst(.0016 + px, .0004, min(abs(l.y - .6715), abs(l.y - .7143)));
                let cup = .42 + .75 * max(k1, k2);
                s.a = vec3f(.3, .0045, .004) * rib * deep * flute * cup * (1. - .7 * line);
                s.em = vec3f(1., .02, .009) * rib * deep * (1. - .55 * line) * (F.par.y * F.own.x * (.05 + .22 * k2 + .12 * k1) + F.carI.x *
                  (.07 + .26 * k2 + .14 * k1) + F.carI.y * (.35 + 4.2 * k2 + .5 * k1));
              }
              let div = max(rim, max(sst(.0022 + px, .0008, abs(up)), sst(.0018 + px, .0006, abs(ax - .548)) * step(0., up)));
              s.a = mix(s.a, vec3f(.008), div);
              s.em *= 1. - div;
              s.em += s.a * F.horizon.rgb * .1;
            }
            if (l.y < .292) {
              s.a = vec3f(.026, .0265, .028);
              s.r = .7;
              s.coat = .05;
            }
          }
          if (s.r > .84) { s.m = 1.; }
          /* plain paint: all its shine comes from the clear coat */
        }
      }
    }
    case 15u: { if (CAR) { glass = true; s.a = vec3f(.008); s.r = .05; s.em = cabin(i.l, v);
        if (i.l.z < -.95 && abs(i.l.x) < .53) {
          let ax = abs(i.l.x);
          let px = length(vec2f(length(dpx), length(dpy))) * .5;
          let y = i.l.y; // rear window: heating wires between their two rails, and the high brake lamp on the shelf behind the glass
          let wide = .5 - (y - 1.) * .24;
          let row = abs(fract((y - 1.056) / .021) - .5) * .021;
          let wire = max(sst(.0006 + px, .0002, .0105 - row) * step(ax, wide), sst(.002 + px, .001, abs(ax - wide))) * step(1.055, y) * step(y, 1.288) *
            min(1., .0016 / (.0008 + px));
          s.em = mix(s.em, vec3f(.1, .052, .03) * F.horizon.rgb, wire * .75);
          let q = abs(vec2f(i.l.x, y - 1.034)) - vec2f(.118, .0095);
          let d = length(max(q, vec2f(0.))) + min(max(q.x, q.y), 0.);
          s.em = mix(s.em, vec3f(.006) * F.horizon.rgb, sst(.007 + px, .006, d));
          let lens = sst(px, -.001, d);
          s.em = mix(s.em, vec3f(.022, .0012, .001) * F.horizon.rgb + vec3f(1., .02, .009) * F.carI.y * 2.6 *
            (.75 + .25 * sin(i.l.x * 420.) * sst(.004, .001, px)), lens);
        }
      }
    }
    case 37u: {
      let p = u32(i.uv.x + .5);
      let on = (u32(F.lights[p / 4u][p % 4u] + .5) >> u32(i.uv.y + .5)) & 1u;
      s.a = i.c * .05;
      s.r = .3;
      s.em = i.c * 3.2 * f32(on);
    } // traffic lights
    case 34u: { glass = true; s.a = vec3f(.008); s.r = .05; s.em = F.horizon.rgb * mix(.012, .04, sat(N.y)); } // tinted windows of other cars
    case 35u: {
      s.r = .08;
      s.coat = 1.;
      let k = u32(i.e.y * 10. + .5);
      if (k == 8u) {
        /* window of a tram */ glass = true;
        s.a = vec3f(.008);
        s.coat = 0.;
        let ax = normalize(i.xn);
        let d = -v;
        s.em = aboard(i.l, vec3f(dot(d.xz, ax), d.y, dot(d.xz, vec2f(-ax.y, ax.x))), i.seed) * .62;
        break;
      }
      let on = u32(i.seed + .5);
      let night = select(select(F.par.y, 1., (on & 32u) > 0u), 0., (on & 16u) > 0u);
      // lamps of other cars, by kind (tools/traffic/kit.mjs); seed holds which are lit
      var g = 0.;
      if (k == 1u) { g = .12 + night * 24.; } else if (k == 2u) { g = 2.2 + night * 5.; } else if (k == 3u) { g = .25 + night * 5. + f32(on & 1u) * 8.;
        } else if (k == 4u) {
        g = f32(on & 1u) * 16.;
      } else if (k == 5u) { g = 4.5 * f32(select(on >> 2u, on >> 1u, i.l.x > 0.) & 1u); } else if (k == 6u) { g = 5. * f32((on >> 3u) & 1u);
        } else if (k == 7u) {
        g = .35 + night * 2.2;
      }
      s.em = i.c * g;
    }
    case 27u: { s.em = i.c * 3.2; }
    case 36u: { if (dot(N, v) < 0. && !REFL) { s.n = -N; } s = person(s, i, N, T, B, wet, max(length(dpx), length(dpy))); } // see people.wgsl
    default: {}
  }
  if (!REFL && dist < NEAR && (mat < 3u || mat == 9u || mat == 30u || mat == 33u) && abs(N.y) < .7) {
    let own = mat == 33u;
    let u = select(ux, cgx, own);
    let w = select(uy, cgy, own);
    let near = wallShows(dist, u, w, dpx, dpy);
    if (near > 0.) {
      let k = wallNear(mat, select(i.uv, cg, own), u, w, hy, near, s.a, s.r, s.n, T, B);
      s.a = k.a;
      s.r = k.r;
      s.n = k.n;
      s.ao *= k.ao;
    }
  } // see wall.wgsl
  if (!REFL && (mat == 11u || mat == 17u || mat == 18u || mat == 23u)) {
    let g = i.w.xz;
    let d = abs(g - F.focus.xz);
    if (max(d.x, d.y) < 47.) {
      let b = textureSampleLevel(tBlood, sR, g / BLOOD, 0.).r;
      if (b > .02) { // blood on the ground: a coarse picture, given fine edges here
        let n = vnoise(g * 21.) * .5 + vnoise(g * 57.) * .3 + vnoise(g * 140.) * .2;
        let k = sst(.27, .36, b + (n - .5) * .5);
        let deep = sst(.45, .85, b + (n - .5) * .2);
        s.a = mix(s.a, mix(vec3f(.075, .0035, .003) * (.6 + .8 * n), vec3f(.032, .0012, .0012), deep), k * mix(.8, .97, deep));
        s.r = mix(s.r, mix(.45, .09, deep), k);
        s.n = normalize(mix(s.n, N, k * deep));
        s.m *= 1. - k;
      }
    }
  }
  if (CAR && i.mine == 1u && (mat == 13u || mat == 15u)) {
    let n = vnoise(i.l.xz * 24. + i.l.y * 31.) * .55 + vnoise(i.l.xz * 71. - i.l.y * 63.) * .45;
    var k = 0.;
    for (var j = 0; j < 16; j++) {
      let q = stains[j];
      if (q.w == 0.) { break; }
      k = max(k, sst(1., .8, length((i.l - q.xyz) * vec3f(1., 1., .62)) / q.w + (n - .5) * 1.7));
    }
    if (k > .0) {
      s.a = mix(s.a, vec3f(.07, .003, .003), k);
      s.r = mix(s.r, .25, k);
      s.m *= 1. - k;
      s.em *= 1. - k * .8;
      if (mat == 15u && k > .5) { glass = false; s.em = vec3f(0.); }
    }
  }
  if (i.mine > 1u && mat == 14u) {
    let l = i.l;
    let n = vnoise(vec2f(l.x * 31. + l.z * 23., l.y * 27.)) * .65 + vnoise(vec2f(l.x * 90. - l.z * 70., l.y * 60.)) * .35;
    var k = 0.;
    for (var j = 0u; j < 4u; j++) {
      let w = stains[84u + (i.mine - 2u) * 4u + j];
      if (w.w > 0.) { k = max(k, sst(1., .78, distance(l * vec3f(1., .75, 1.), w.xyz * vec3f(1., .75, 1.)) / w.w + (n - .5) * 1.1)); }
    } // a wounded courier, painted as in people.wgsl
    if (k > 0.) {
      let f = vnoise(vec2f(l.x * 9. + l.z * 7., l.y * 5.));
      s.a = mix(s.a, mix(vec3f(.1, .005, .005), vec3f(.04, .002, .002), k * f), k * .96);
      s.r = mix(s.r, .2, k);
    }
  }
  let nv = sat(dot(s.n, v));
  let f0 = mix(vec3f(.04), s.a, s.m);
  let da = s.a * (1. - s.m);
  let R0 = reflect(-v, s.n);
  let R = normalize(vec3f(R0.x, max(R0.y, -.2), R0.z));
  let den = dense(i.w, hy);
  let uv = i.pos.xy * F.res.zw;
  var ao = s.ao; if (!REFL) { ao *= textureSampleLevel(tAO, sC, uv, 0.).r; }
  let up = s.n.y * .5 + .5;
  let vis = mix(1., .38, den);
  var amb = mix(skySoft(vec3f(s.n.x, .25, s.n.z), 7.) * .55, skySoft(vec3f(s.n.x * .4, .9, s.n.z * .4), 7.), up) * vis * mix(.5, 1., up);
  amb += F.par.y * vec3f(1., .6, .3) * .022 * exp(-hy * .12) * (1.2 - .5 * up) * (.3 + den); // light bounced from lamps
  var gi = vec3f(0.);
  if (REFL) { gi = F.sunCol.rgb * F.sun.w * F.sunCol.a * .035 * vis; } else {
    gi = textureSampleLevel(tBounce, sC, uv, 0.).rgb;
    if (F.sun.w == 0.) {
      amb *= mix(1., select(mix(.22, 1., gi.r) * select(1., .72, mat == 10u), .5, mat ==
        19u) /* branches are seen from their shaded side; twigs are too fine for a value of their own */, F.own.y * select(sst(200., 150., dist), 1., mat ==
        19u));
      gi = vec3f(0.);
    }
  }
  // no sun: how much of the sky is seen from here amb = mix(vec3f(dot(amb, vec3f(.25, .6, .15))) * vec3f(1.02, 1., .97), amb, mix(1., .5, sat(F.sun.w * 4.) * F.sunCol.a * sst(.8, .2, F.par.x))) * mix(1., 1.4, sat(F.sun.w * 4.) * F.sunCol.a * sst(.8, .2, F.par.x)); amb += gi * 1.15;
  let aoc = max(vec3f(ao), ao * ((ao * (s.a * 2.04 - .33) - s.a * 4.79 + .64) * ao + s.a * 2.76 + .69));
  var c = da * amb * aoc; // sky light and bounced sunlight; light also bounces inside corners
  let nl = sat(dot(s.n, F.sun.xyz));
  var sh = 0.;
  if (nl > 0. || mat == 19u || (s.coat > 0. && dot(N, F.sun.xyz) > 0.)) { sh = shadow(i.w, N, i.pos.xy); }
  let sunL = F.sunCol.rgb * F.sun.w * sh;
  c += sunL * da * nl / PI * 3.14;
  if (s.m > .0 || !glass) { c += sunL * ggx(s.n, v, F.sun.xyz, max(s.r, .12), f0); } else { c += sunL * ggx(s.n, v, F.sun.xyz, .1, vec3f(.05)) * .4; }
  if (mat == 19u) { c += sunL * s.a * .35; }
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
      var at = sat(1. - d2 / 676.);
      at *= at / (d2 + .8);
      let mast = L.w > .7;
      at *= select(26., 95. * sst(.02, .55, ln.y), mast);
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
      c += col * da * sat(dot(s.n, -ln)) / PI + col * ggx(s.n, v, -ln, max(s.r, .2), f0) * .25;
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
  // reflections: planar for the ground, sky plus an assumed skyline elsewhere
  let fr = f0 + (max(vec3f(1. - s.r), f0) - f0) * pow(1. - nv, 5.);
  let town = mix(F.horizon.rgb * .16, F.horizon.rgb * .1 + vec3f(.05, .032, .018) * F.par.y, .5);
  let hz = mix(.06, .5, sat(den * 1.6)) * exp(-max(hy - 6., 0.) * .04);
  let sk = mix(town, sky(R, s.r * 7.5), sst(hz * .45, hz + .06, R.y + s.r * .15));
  var env = sk;
  if (glass && !ground && mat != 15u && mat != 34u) {
    let dn = sat(den * 1.6);
    let gap = mix(60., 17., dn);
    let t = gap / max(dot(R, N), .02);
    let hit = i.w + R * t;
    let hh = hy + R.y * t;
    let top = 19. + 2.5 * step(.5, fract(floor((hit.x + hit.z) / 24.) * .37));
    let f = fract(vec2f((hit.x * T.x + hit.z * T.z) / 2.7, hh / 3.9));
    let pane = sst(.24, .36, f.x) * sst(.76, .64, f.x) * sst(.2, .3, f.y) * sst(.85, .75, f.y);
    let sn = sat(dot(-N, F.sun.xyz));
    let wall = vec3f(.5, .44, .36) * (F.sunCol.rgb * F.sun.w * F.sunCol.a * sn * sst(2., 9., hh) * .8 + sky(vec3f(-N.x, .5, -N.z), 7.) * .42 + gi * .5) *
      mix(1., .5, pane * sat(2. - t * .02));
    let gl = mix(wall, vec3f(.2) * (F.horizon.rgb * .35 + F.sunCol.rgb * F.sunCol.a * F.sun.w * .3), sst(1., -1., hh));
    env = mix(sk, gl, sst(top + .6, top - .6, hh) * sst(.15, .5, dn));
  }
  if (ground && !REFL) {
    let lod = clamp(s.r * 9. - .3, 0., 5.);
    let ru = mirrored(i.w, N, v, uv) + vec2f(dot(s.n - N, normalize(cross(vec3f(0, 1, 0), v))), (s.n - N).x + (s.n - N).z) * vec2f(.12, .1) *
      sat(6. / dist + .15);
    let P = textureSampleLevel(tRefl, sC, ru, lod);
    env = mix(P.rgb, sk, sst(5., 10., abs(dot(F.mirror.xyz, i.w) + F.mirror.w)) * step(dist, 400.));
  }
  var spec = env * fr * mix(1., ao, .8); if (s.r > .5) { spec *= 1. - (s.r - .5) * 1.3; } if (ground) { spec *= mix(.35, 1., max(wet, step(15.5, f32(mat)))); }
  c += spec;
  if (s.coat > 0.) {
    let paint = CAR && mat == 13u;
    let fc = (select(.04, .06, paint) + .94 * pow(1. - sat(dot(N, v)), 5.)) * s.coat;
    let rc = reflect(-v, N);
    let k2 = sst(hz * .5, hz + .05, rc.y);
    var e2 = mix(town * 1.6, sky(normalize(vec3f(rc.x, max(rc.y, .01), rc.z)), .8), k2);
    if (rc.y < 0.) { e2 = mix(town, F.horizon.rgb * .1, .5); }
    if (paint) {
      let road = .13 * (F.sunCol.rgb * F.sun.w * max(F.sun.y, 0.) * mix(.35, 1., sh) + skySoft(vec3f(0., 1., 0.), 7.));
      e2 = mix(e2, vec3f(dot(road, vec3f(.3, .5, .2))) * (1.15 + .9 * rc.y) + F.par.y * vec3f(.02, .013, .007), sst(.02, -.1, rc.y));
      /* sunlit road mirrored in the lower panels */ e2 = mix(vec3f(dot(e2, vec3f(.25, .6, .15))), e2, .35);
    }
    c = c * (1. - fc) + e2 * fc * 1.1 * ao + sunL * ggx(N, v, F.sun.xyz, .12, vec3f(.04));
  }
  if (glass && mat != 16u) {
    let fg = .05 + .95 * pow(1. - sat(dot(N, v)), 5.);
    c = s.em * (1. - fg) + env * (fg + select(mix(.1, .17, step(1.01, F.splits.z)), 0., mat == 15u || mat == 34u || mat == 35u) +
      select(0., i.e.x * .5, mat == 31u) /* e.x: coated office glass mirrors more */) + sunL * ggx(s.n, v, F.sun.xyz, .08, vec3f(.05));
  } else { c += s.em; }
  c = fog(c, i.w, -v, dist);
  var o: FO;
  o.c = vec4f(max(c, vec3f(0.)), select(1., 0., mat == 19u));
  o.v = (i.cur.xy / i.cur.z - i.prev.xy / i.prev.z) * vec2f(.5, -.5);
  return o;
}
struct FO { @location(0) c: vec4f, @location(1) v: vec2f };
fn fog(c: vec3f, w: vec3f, d: vec3f, dist: f32) -> vec3f {
  let k = 1. - exp(-pow(dist * F.horizon.a, 1.35) * exp(-max(w.y, 0.) * .008));
  if (k < .0015) { return c; }
  let fc = skySoft(normalize(vec3f(d.x, max(d.y, .04), d.z)), 5.) * .92;
  return mix(c, fc, sat(k));
}
struct SO { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vsSky(@builtin(vertex_index) i: u32) -> SO { let q = vec2f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1.); return SO(vec4f(q, 0., 1.), q); }
@fragment fn fsSky(i: SO) -> FO {
  let a = F.ivp * vec4f(i.uv, .5, 1.);
  var d = normalize(a.xyz / a.w - F.cam.xyz);
  let far = F.cam.xyz + d * 5000.;
  let c = F.vpNJ * vec4f(far, 1.);
  let p = F.prevVP * vec4f(far, 1.);
  if (REFL) { d = reflect(d, F.mirror.xyz); d = normalize(vec3f(d.x, abs(d.y), d.z)); }
  var o: FO;
  o.c = vec4f(sky(d, 0.), 1.);
  o.v = (c.xy / c.w - p.xy / p.w) * vec2f(.5, -.5);
  return o;
}
