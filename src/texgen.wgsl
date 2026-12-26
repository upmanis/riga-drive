// Paints the surfaces on the GPU at start-up. Tileable by construction. Layers 0 to 9 are what is shown until the photos are here (materials.ts); layer 5 (grass), 10 and 11 stay.
struct L { layer: u32, px: f32, a: f32, b: f32 };
@group(0) @binding(0) var<uniform> U: L;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0, 1); }
fn hp(p: vec2f, per: vec2f) -> f32 { return h21(p - per * floor(p / per) + 7.3); }
fn np(p: vec2f, per: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f); return mix(mix(hp(i, per), hp(i + vec2f(1, 0), per), u.x), mix(hp(i + vec2f(0, 1), per), hp(i + vec2f(1, 1), per), u.x), u.y); }
fn fp(uv: vec2f, f0: f32, oct: i32) -> f32 { var s = 0.; var a = .5; var f = f0; for (var i = 0; i < oct; i++) { s += a * np(uv * f, vec2f(f)); f *= 2.; a *= .5; } return s / (1. - pow(.5, f32(oct))); }
fn vor(uv: vec2f, f: f32) -> vec2f { let p = uv * f; let i = floor(p); var d = 9.; var id = 0.; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let c = i + vec2f(f32(x), f32(y)); let w = c - f * floor(c / f); let o = h22(w + 3.1); let q = length(c + o - p); if (q < d) { d = q; id = h21(w + 11.7); } } } return vec2f(d, id); }
struct S { h: f32, c: vec3f, r: f32 };
fn blocks(uv: vec2f, n: vec2f, gap: f32, round: f32, jit: f32) -> vec3f { // height, id, joint
  let row = floor(uv.y * n.y); var u = uv.x * n.x + .5 * (row % 2.); let cell = vec2f(floor(u), row); let id = hp(cell, n);
  var f = vec2f(fract(u), fract(uv.y * n.y)); let w = np(uv * n * 3., n * 3.) * jit; let e = min(f, 1. - f) / vec2f(1., n.x / n.y * 1.); let d = min(min(f.x, 1. - f.x) * (n.y / n.x), min(f.y, 1. - f.y)) - w; _ = e;
  let j = sst(gap, gap + round, d); return vec3f(j, id, 1. - j); }
/// short grass seen from above: five layers of blades, the lowest in the shade of the others
fn turf(uv: vec2f) -> S {
  var h = 0.;
  var c = vec3f(.42, .42, .34) * mix(.6, 1.2, fp(uv, 40., 3));
  for (var k = 0; k < 5; k++) {
    let f = 58. + f32(k) * 7.;
    let q = uv * f;
    let i = floor(q);
    var best = 0.;
    var id = vec2f(0.);
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
      let n = i + vec2f(f32(x), f32(y));
      let w = n - f * floor(n / f) + f32(k) * 71.;
      let o = h22(w + 3.1);
      let z = h22(w + 19.7);
      let a = z.x * 6.2832;
      let d = vec2f(cos(a), sin(a));
      let v = q - n - o;
      let along = clamp(dot(v, d), -.55, .55);
      let bend = (z.y - .5) * .5 * along * along;
      let off = abs(dot(v, vec2f(-d.y, d.x)) - bend);
      let wide = .085 * (1. - .75 * sat(along + .45)) ;
      let on = sst(wide, wide * .5, length(vec2f(off, max(abs(dot(v, d)) - .55, 0.))));
      if (on > best) { best = on; id = z; }
    } }
    let up = f32(k) / 4.;
    c = mix(c, mix(vec3f(.86, .98, .72), vec3f(1.2, 1.05, .95), id.y) * mix(.6, 1.25, up) * mix(.84, 1.16, id.x), best);
    h = mix(h, .4 + up * .9, best);
  }
  return S(h, c * mix(.9, 1.1, fp(uv, 5., 3)), .9);
}
fn surf(uv: vec2f) -> S {
  switch U.layer {
    case 0u: { let v = vor(uv, 160.); let v2 = vor(uv + .37, 70.); let n = fp(uv, 6., 5); let cr = sst(.012, .0, abs(fp(uv, 4., 6) - .52)) * sst(.5, .62, fp(uv + .5, 3., 3)); let st = mix(.72, 1.22, v.y) * mix(.9, 1.1, v2.y); return S((1. - v.x) * .5 + n * .3 - cr * .35, vec3f(st * mix(.82, 1.15, n) * (1. - cr * .22)), .86); }
    case 1u: { let b = blocks(uv, vec2f(10., 20.), .035, .06, .015); let n = fp(uv, 16., 5); let v = vor(uv, 190.); return S(b.x * 1.5 + n * .12 + b.y * .3, mix(vec3f(.48, .46, .43), vec3f(mix(.8, 1.14, b.y) * mix(.85, 1.12, n) * mix(.93, 1.07, v.y)), b.x), .74); }
    case 2u: { let b = blocks(uv, vec2f(12., 14.), .05, .3, .07); let n = fp(uv, 30., 4); let t = mix(vec3f(.78, .8, .86), vec3f(1.16, 1.02, .92), b.y); return S(b.x * 2.6 + n * .35 + b.y * .5, mix(vec3f(.5, .47, .42) * mix(.7, 1.2, n), t * mix(.75, 1.2, n), b.x), .62); }
    case 3u: { let n = fp(uv, 5., 6); let g = fp(uv, 90., 3); let st = fp(uv * vec2f(1., 1.), 3., 4); let sv = vor(uv, 210.); let sand = mix(sv.y, 1. - sv.x, .5); let tr = fp(uv * vec2f(1., 1.) + vec2f(n * .05, 0.), 14., 3); return S(g * .3 + n * .3 + sand * .3 + tr * .5, vec3f(mix(.87, 1.09, n) * mix(.95, 1.05, sand) * mix(.965, 1.035, tr)) * mix(vec3f(1.), vec3f(.9, .885, .85), sst(.5, .75, st)), .9); }
    case 4u: { let b = blocks(uv, vec2f(6., 18.), .055, .05, .02); let n = fp(uv, 40., 4); let t = mix(vec3f(.72, .66, .64), vec3f(1.2, 1.1, 1.02), b.y); return S(b.x * 1.1 + n * .3, mix(vec3f(1.15, 1.55, 1.8), t * mix(.8, 1.15, n), b.x), .85); }
    case 5u: { return turf(uv); }
    case 6u: { let x = fract(uv.x * 4.); let seam = sst(.035, .0, abs(x - .5)); let n = fp(uv, 5., 5); let p = hp(floor(vec2f(uv.x * 4. + .5, uv.y * 2.)), vec2f(4., 2.)); return S(seam * 2.5 + n * .2, vec3f(mix(.8, 1.1, p) * mix(.82, 1.12, n)), .42 + n * .15); }
    case 7u: { let b = blocks(uv, vec2f(3., 6.), .012, .03, .002); let n = fp(uv, 10., 6); let v = vor(uv, 120.); return S(b.x * 1.6 + n * .35, mix(vec3f(.5), vec3f(mix(.88, 1.08, b.y) * mix(.85, 1.1, n) * mix(.95, 1.05, v.y)), b.x), .76); }
    case 8u: { let y = uv.y * 7.; let row = floor(y); let x = fract(uv.x * 9. + .5 * (row % 2.)); let id = hp(vec2f(floor(uv.x * 9. + .5 * (row % 2.)), row), vec2f(9., 7.)); let n = fp(uv, 20., 4); return S(sin(x * PI) * 1.6 - fract(y) * 1.3, vec3f(mix(.72, 1.18, id) * mix(.8, 1.1, n)) * mix(.55, 1., sst(.0, .12, fract(y))), .8); }
    default: { let n = fp(uv, 30., 4); let v = vor(uv, 110.); let m = fp(uv * vec2f(1., 1.), 7., 5); return S(n * .7 + m * .5, mix(vec3f(.68), vec3f(1.28), v.y) * mix(.8, 1.15, m), .55); }
  }
}
struct O { @location(0) a: vec4f, @location(1) b: vec4f };
/// layer 10, in the picture of slopes, 16 m wide: metres to the nearest open crack (r) and to the nearest one filled with tar (g), a quarter of a metre at most; read by cracks in road.wgsl
fn crackMap(uv: vec2f) -> vec2f {
  let N = 5.; let q = uv * N + (vec2f(np(uv * 9., vec2f(9.)), np(uv * 9. + 3.5, vec2f(9.))) - .5) * .5 + (vec2f(np(uv * 31., vec2f(31.)), np(uv * 31. + 5.5, vec2f(31.))) - .5) * .17 + (vec2f(np(uv * 96., vec2f(96.)), np(uv * 96. + 31.5, vec2f(96.))) - .5) * .06; let c = floor(q); let f = q - c;
  var a = vec2f(9.); var b = vec2f(9.); var ia = 0.; var ib = 0.; var da = 99.; var db = 99.;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let o = vec2f(f32(x), f32(y)); let w = c + o; let k = h22(w - N * floor(w / N) + 3.7); let v = o + k - f; let d = dot(v, v); if (d < da) { db = da; b = a; ib = ia; da = d; a = v; ia = k.x; } else if (d < db) { db = d; b = v; ib = k.x; } } }
  let d = sat(dot(a + b, normalize(b - a)) * .5 * 16. / N * 4.); let id = fract((ia + ib) * 7.31);
  let gone = sat((fp(uv + .41, 13., 3) - .5) * 5.); // no crack runs on for ever: each gets thinner and ends
  return vec2f(select(1., max(d, gone), id >= .14 && id < .5), select(1., max(d, gone * .7), id < .14)); }
/// layer 10, in the picture of colours: four soft noises around .5 for the ground, see mottle in scene/paving.wgsl
fn mottleMap(uv: vec2f) -> vec4f { let n = vec4f(fp(uv, 8., 4), fp(uv + .29, 9., 4), fp(uv + .53, 10., 4), fp(uv + .77, 11., 4)); return clamp((n - .5) * 1.8 + .5, vec4f(0.), vec4f(1.)); }
/// layer 11, 1.5 m wide: the finest grain of walls, read by wallNear in wall.wgsl. r: brightness of the grain, half is average; b: noise whose peaks are chips; the other picture holds its slopes
fn wallMap(uv: vec2f) -> vec4f { let sand = vor(uv + .004 * vec2f(np(uv * 60., vec2f(60.)), np(uv * 60. + 9.5, vec2f(60.))), 330.); let grit = vor(uv + .41, 97.); let n = fp(uv, 24., 5); let lump = fp(uv + .23, 9., 3); let pit = sst(.3, .12, grit.x) * step(.9, grit.y); let h = (1. - sand.x) * .22 + n * 1.3 + lump * .6 - pit * .4;
  return vec4f(sat(.5 * mix(.86, 1.14, sand.y) * mix(.84, 1.16, n) * (1. - .3 * pit)), h * .3, sat((fp(uv + .67, 11., 6) - .5) * 1.9 + .5), 1.); }
/// layer 12: a square of water with many small waves of all directions around that of the wind, read by ripples in scene/water.wgsl.
/// r, g: how the surface is tilted along the wind and across; b: the square of that, whose mean in the smaller copies tells how rough the water is that has
/// become too small to see
fn waveMap(uv: vec2f) -> vec4f {
  const MANY = 56;
  var s = vec2f(0.);
  for (var k = 0; k < MANY; k++) {
    let f = f32(k);
    let h = h22(vec2f(f * 1.37 + 2., f * .71 + 9.));
    let size = 3. * pow(9., (f + h.x) / f32(MANY)); // waves in the length of the square
    let turn = (h.y * 2. - 1.) * (.45 + .75 * abs(h.y * 2. - 1.));
    let n = round(size * vec2f(cos(turn), sin(turn)));
    let ph = 2. * PI * (dot(n, uv) + h21(vec2f(f, 5.3)));
    s += normalize(n) * cos(ph + .35 * sin(ph)); // crests a little sharper than troughs
  }
  s *= sqrt(2. / f32(MANY)); // together their variance is 1
  return vec4f(s / 6. + .5, dot(s, s) / 9., 1.);
}
@fragment fn fs(@builtin(position) p: vec4f) -> O { let uv = p.xy * U.px; if (U.layer == 10u) { return O(mottleMap(uv), vec4f(crackMap(uv), 0., 1.)); } if (U.layer == 12u) { return O(waveMap(uv), vec4f(0.)); }
  if (U.layer == 11u) { let e = U.px; let c = wallMap(uv); let d = vec2f(wallMap(uv + vec2f(e, 0.)).g, wallMap(uv + vec2f(0., e)).g) - c.g; return O(c, vec4f(normalize(vec3f(-d * 5. / (e * 1024.), 1.)).xy * .5 + .5, 0., 1.)); } let s = surf(uv); let e = U.px; let k = 1.6; let dx = surf(uv + vec2f(e, 0)).h - s.h; let dy = surf(uv + vec2f(0, e)).h - s.h; let n = normalize(vec3f(-dx * k, -dy * k, 1.)); return O(vec4f(s.c * .5, s.r), vec4f(n.xy * .5 + .5, s.h * .3, 1.)); }
