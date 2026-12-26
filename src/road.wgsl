// Wear on the streets, drawn by position on the ground: cracks, tar seams, repairs, manhole covers and kerb drains. No geometry; added to the code of scene.wgsl.
// Everything is placed by chance in squares of the map, so it stays put. px arguments are what one pixel covers, so that thin lines fade into grey instead of flickering.
struct Wear { a: vec3f, r: f32, m: f32, n: vec2f };
/// metres to the kerb, positive on the road, never beyond 4
fn kerbAt(p: vec2f) -> f32 { return textureSampleLevel(tField, sR, (p - F.world.xy) / 1536., 0.).r * 4.; }
/// how much of a pixel p wide is covered by a line w wide, d away
fn line(d: f32, w: f32, p: f32) -> f32 { return sat((w * .5 - d) / p + .5) - sat((-w * .5 - d) / p + .5); }
/// size of a pixel measured along direction n
fn along(n: vec2f, gx: vec2f, gy: vec2f) -> f32 { return length(vec2f(dot(n, gx), dot(n, gy))) + .002; }
/// direction of the street at p: the way in which the kerb stays farthest away
fn street(p: vec2f) -> vec2f {
  let r = select(4.5, 9., kerbAt(p) > 3.4); let d = r * .7071; let a = kerbAt(p + vec2f(r, 0.)) + kerbAt(p - vec2f(r, 0.)) - kerbAt(p + vec2f(0., r)) - kerbAt(p - vec2f(0., r)); let b = kerbAt(p + vec2f(d, d)) + kerbAt(p - vec2f(d, d)) - kerbAt(p + vec2f(d, -d)) - kerbAt(p - vec2f(d, -d));
  let t = .5 * atan2(b, a + 1e-5); return vec2f(cos(t), sin(t)); }
/// 0 on the streets of the city, 1 on the main road to the airport and all around it, which is kept in better repair
fn kept(g: vec2f) -> f32 { return 1. - sst(-2500., -2100., g.x); }
/// x: open cracks, y: cracks filled with tar. Their pattern is drawn once at the start, see crackMap in texgen.wgsl; which of them show, and how wide, differs from street to street
fn cracks(g: vec2f, gx: vec2f, gy: vec2f) -> vec2f {
  let old = sst(.25, .62, vnoise(g * .055 + 19.) - .4 * kept(g)); if (old <= 0.) { return vec2f(0.); }
  let d = textureSampleGrad(tB, sR, g / 16., 10, gx / 32., gy / 32.).rg * .25; let p = sqrt(length(gx) * length(gy)) + .004; return vec2f(line(d.x, .012 + .022 * old * old, p), line(d.y, .075, p) * sst(0., .25, old)); }
/// a patch of newer asphalt in a square of the map; reach: how far it may go from its middle. x: inside, y: tar along its edge, z: a random number
fn patched(g: vec2f, gx: vec2f, gy: vec2f, cell: f32, reach: f32, chance: f32, trench: bool) -> vec3f {
  let c = floor(g / cell); let k = h22(c + cell); let mid = (c + .5) * cell + (k - .5) * (cell - 2. * reach); let q = g - mid; if (h21(c + 71.) > chance * (1. - .88 * kept(mid)) || dot(q, q) > reach * reach || kerbAt(mid) < .7) { return vec3f(0.); }
  let u = street(mid); let v = vec2f(-u.y, u.x); let s = h22(c + 23.); let h = select(vec2f(.6 + 1.9 * s.x, .45 + .8 * s.y), vec2f(.3 + .3 * s.x, reach), trench); let l = vec2f(dot(q, u), dot(q, v)) + (vec2f(vnoise(g * 3.), vnoise(g * 3. + 9.)) - .5) * .06;
  let e = abs(l) - h; let side = e.x > e.y; let d = select(e.y, e.x, side); let p = along(select(v, u, side), gx, gy); return vec3f(sat(.5 - d / p), line(abs(d), .055, p), k.x); }
/// asph: how much of this spot is asphalt, road: how much is road of any kind, kerb: metres to the kerb
fn roadWear(g: vec2f, gx: vec2f, gy: vec2f, asph: f32, road: f32, kerb: f32, a0: vec3f, r0: f32, n0: vec2f) -> Wear {
  var w = Wear(a0, r0, 0., n0); let px = max(length(gx), length(gy)) + .002;
  if (asph > 0.) {
    var new_ = 0.; var tar = 0.;
    for (var k = 0; k < 2; k++) { let p = select(patched(g, gx, gy, 30., 9., .65, true), patched(g, gx, gy, 8.5, 2.9, .55, false), k == 1); if (p.x + p.y > 0.) { new_ = max(new_, p.x); tar = max(tar * (1. - p.x), p.y); let tone = select(mix(.5, .72, p.z * 1.6), mix(1.14, 1.32, p.z), p.z > .62); w.a = mix(w.a, a0 * tone, p.x * asph); w.r = mix(w.r, r0 - .06, p.x * asph); } }
    let c = cracks(g, gx, gy) * (1. - new_); tar = max(tar, c.y); let seam = line(abs(kerb - 3.1), .03, px) * .6 * (1. - new_); if (seam > tar && vnoise(g * .04 + 3.) > .45) { tar = seam; } // the seam between two strips of asphalt
    w.a *= 1. - c.x * .8 * asph; w.a = mix(w.a, vec3f(.022, .022, .024), tar * .8 * asph); w.r = mix(w.r, .84, tar * asph); w.n *= 1. - tar * .35 * asph;
  }
  { // manhole covers
    let cell = 13.; let c = floor(g / cell); let mid = (c + .5) * cell + (h22(c + 5.) - .5) * (cell - 1.6); let q = g - mid; let d = length(q);
    if (d < .75 && h21(c + 13.) < .8 - .68 * kept(mid) && kerbAt(mid) > .95) { let p = along(q / max(d, .001), gx, gy); let near = sat(1.6 - px * 28.); let t = h21(c + 41.) * 6.28; let u = vec2f(cos(t), sin(t)); let l = vec2f(dot(q, u), dot(q, vec2f(-u.y, u.x)));
      let collar = sat(.5 - (d - .5 - .03 * vnoise(g * 5.)) / p) * asph; w.a = mix(w.a, a0 * .68, collar); // asphalt laid again around the frame
      let iron = sat(.5 - (d - .36) / p) * road; let gap = line(abs(d - .3), .014, p); let studs = fract(l / .062) - .5; let stud = max(abs(studs.x), abs(studs.y)); let top = sst(.4, .3, stud) * step(d, .255); let up = mix(.5, top, near) * step(d, .255) + step(.255, d) * .8;
      var tilt = vec2f(0.); if (top > .02 && top < .98) { let s = select(vec2f(0., sign(studs.y)), vec2f(sign(studs.x), 0.), abs(studs.x) > abs(studs.y)); tilt = (u * s.x + vec2f(-u.y, u.x) * s.y) * .45 * near; }
      w.a = mix(w.a, mix(vec3f(.018, .015, .013), vec3f(.1, .088, .078), up) * mix(.8, 1.15, vnoise(g * 11.)) * (1. - gap * .85), iron); w.r = mix(w.r, mix(.75, .42, up), iron); w.m = iron * .55 * (1. - gap); w.n = mix(w.n, tilt, iron); } }
  if (kerb < .75 && kerb > -.05) { // drains along the kerb
    let cell = 10.; let c = floor(g / cell); let at = (c + .5) * cell + (h22(c + 9.) - .5) * cell * .5; let k0 = kerbAt(at);
    if (k0 > -3.8 && k0 < 3.8) { let G = vec2f(kerbAt(at + vec2f(.5, 0.)) - kerbAt(at - vec2f(.5, 0.)), kerbAt(at + vec2f(0., .5)) - kerbAt(at - vec2f(0., .5))); let v = G / max(length(G), .01); let mid = at + v * (.27 - k0); let q = g - mid; let b = abs(mid - (c + .5) * cell); // moved straight to the kerb
      if (dot(q, q) < .3 && max(b.x, b.y) < cell * .5 - .5 && abs(kerbAt(mid) - .27) < .1) { let u = vec2f(-v.y, v.x); let l = vec2f(dot(q, u), dot(q, v)); let e = abs(l) - vec2f(.27, .18); let side = e.x > e.y; let d = select(e.y, e.x, side); let iron = sat(.5 - d / along(select(v, u, side), gx, gy)) * road;
        let s = abs(fract(l.x / .068 + .5) - .5) * .068; let p = along(u, gx, gy); let hole = mix(.45, sat((s - .015) / p + .5), sat(1.6 - p * 24.)) * step(max(abs(l.x) - .235, abs(l.y) - .145), 0.); w.a = mix(w.a, mix(vec3f(.12, .11, .1), vec3f(.004), hole), iron); w.r = mix(w.r, mix(.5, .95, hole), iron); w.m = mix(w.m, .5 * (1. - hole), iron); w.n *= 1. - iron; } } }
  return w; }
