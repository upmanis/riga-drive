// Pavers, setts, kerb stones and paths, worked out stone by stone along the street instead of being a picture that repeats. u: which way the paving is laid, from tools/streets/laid.mjs.
// Every part is averaged over the pixel in the two directions of the paving separately: courses that run away from the viewer stay to the far side of a square, those across blend sooner.
// Where single stones are too small, groups of them take over, with less and less contrast, so that a square never turns into a blank sheet and nothing flickers in motion.
struct Laid { a: vec3f, r: f32, n: vec2f /* slope in x and z of the map */ };
/// how far detail of a size shows, for a pixel p wide
fn seen(size: f32, p: f32) -> f32 { return sat(1.7 - p / size * 2.2); }
/// slope of an edge that is rounded off: d metres from the edge, w wide
fn rounded(d: f32, w: f32) -> f32 { let t = sat(1. - d / w); return t * t; }
/// four soft noises around .5 that know nothing of each other, painted once, see mottleMap in texgen.wgsl; the largest spots are an eighth of `size` metres wide, the smallest a 64th
fn mottle(g: vec2f, gx: vec2f, gy: vec2f, size: f32) -> vec4f {
  let lod = .5 * log2(length(gx) * length(gy) + 1e-9) + log2(f32(textureDimensions(tA).x) / size); // spots this soft need no more than one look
  return textureSampleLevel(tA, sR, g / size, 10, max(lod, 0.));
}

/// Two random numbers around .5 for the stones under a pixel. q: place, counted in stones; n: stones under the pixel, each way.
/// Several stones under one pixel share their average: it is less far from .5, and changes over a distance that the pixel can show.
fn stones(q: vec2f, n: vec2f) -> vec2f {
  let l = max(log2(n * 1.3), vec2f(0.));
  if (l.x + l.y == 0.) { return h22(floor(q)); }
  let L = floor(l);
  let f = l - L;
  let s = q / exp2(L);
  if (l.y == 0.) { // courses that run away from the viewer
    return .5 + (mix(h22(floor(s) + L * 37.), h22(floor(s * vec2f(.5, 1.)) + (L + vec2f(1., 0.)) * 37.), f.x) - .5) * exp2(-.24 * l.x);
  }
  let a = mix(h22(floor(s) + L * 37.), h22(floor(s * vec2f(.5, 1.)) + (L + vec2f(1., 0.)) * 37.), f.x);
  let b = mix(h22(floor(s * vec2f(1., .5)) + (L + vec2f(0., 1.)) * 37.), h22(floor(s * .5) + (L + 1.) * 37.), f.x);
  return .5 + (mix(a, b, f.y) - .5) * exp2(-.24 * (l.x + l.y));
}
/// A piece of paving that was taken up and laid again, in a square of the map. p: metres along and across the paving, size: of a stone. x: how much of the pixel lies in it, y: a random number
fn relaid(p: vec2f, px: vec2f, size: vec2f) -> vec2f {
  let cell = 8.;
  let c = floor(p / cell);
  let k = h22(c + 61.);
  if (k.x > .4) { return vec2f(0.); }
  let s = h22(c + 87.);
  let half = floor(mix(vec2f(.5, .3), vec2f(2.2, 1.1), s * s) / size) * size;
  let mid = floor((c + .5 + (h22(c + 19.) - .5) * .4) * cell / size) * size;
  let e = half - abs(p - mid);
  return vec2f(band(e.x, px.x) * band(e.y, px.y), k.y);
}

/// Which way the paving is laid here. Between two streets the ground hands over a mixture of both ways; it lies on the line between two points of a circle, and the nearer of them is the way.
/// So two pieces of paving meet along a clean line. z: metres from that line, large where there is none
fn wayLaid(w: vec2f, flat_: vec2f, a: vec2f, b: vec2f, gx: vec2f, gy: vec2f) -> vec3f {
  let d = select(b, a, dot(a, a) > dot(b, b));
  let L = length(d);
  let turn = abs(a.x * b.y - a.y * b.x);
  if (L < 2e-6 || turn > L * L * .02) { return vec3f(normalize(flat_ + vec2f(1e-5, 0.)), 99.); } // one way only, or three meet
  let t = d / L;
  let m = dot(w, t); // the middle of the chord is where this is nought
  let h = sqrt(max(1. - dot(w, w) + m * m, 0.));
  let to = floor((w + t * (select(-h, h, m > 0.) - m)) * 256. + .5) / 256.;
  let G = vec2f(dot(a, t), dot(b, t)); // change of m for a pixel to the right and down
  let area = gx.x * gy.y - gx.y * gy.x;
  let slope = vec2f(G.x * gy.y - G.y * gx.y, G.y * gx.x - G.x * gy.x) / select(area, 1e-9, abs(area) < 1e-9);
  return vec3f(normalize(to + vec2f(1e-5, 0.)), abs(m) / max(length(slope), 1e-5));
}

/// concrete pavers, 20 x 10 cm in courses along the street; some streets have the ones with a wavy edge. slabs: squares have granite slabs, 60 x 30 cm. kerb: metres to the road, less than nought on the pavement
fn pavers(g: vec2f, u: vec2f, gx: vec2f, gy: vec2f, dirt: f32, kerb: f32, slabs: bool, W: vec4f, V: vec4f) -> Laid {
  let big = W.x * .6 + V.x * .4;
  let shade = mix(.8, 1.16, big) * (1. - dirt * .3);
  if (REFL) { return Laid(vec3f(.166, .162, .153) * shade, .78, vec2f(0.)); }
  let v = vec2f(-u.y, u.x);
  let o = g - F.world.xy;
  var p = vec2f(dot(o, u), dot(o, v));
  let px = vec2f(along(u, gx, gy), along(v, gx, gy));
  let wide = max(px.x, px.y);
  let near = seen(.05, wide);
  let kind = h21(floor(u * 256. + .5) + floor(o / 512.));
  let size = select(vec2f(.2, .1), vec2f(.6, .3), slabs);
  if (kind > .62 && near > 0. && !slabs) { p.y += (abs(fract(p.x / .1) - .5) - .25) * .05 * seen(.03, wide); }
  let y = p.y / size.y;
  let row = floor(y);
  let q = vec2f(p.x / size.x + .5 * (row % 2.), y);
  let f = fract(q);
  let d = min(f, 1. - f) * size;
  let k = stones(q, px / size);
  var grain: Tx;
  if (near > 0.) { grain = tx(9, g / 1.1, gx / 1.1, gy / 1.1); } else { grain = txFar(9, g / 1.1, gx / 1.1, gy / 1.1); }
  var a = select(vec3f(.18, .175, .165), vec3f(.176, .177, .177), slabs) * mix(vec3f(1.), grain.a, .9) * mix(.8, 1.16, k.x) * mix(vec3f(.98, 1., 1.03), vec3f(1.03, .99, .96), k.y) * shade;
  // squares have two courses of darker stone every few metres and a cross course now and then, pavements one along the kerb
  let lane = abs(fract(p.y / 4.8) - .5) * 4.8;
  let step_ = abs(fract(p.x / 9.6 + .25) - .5) * 9.6;
  let edge = line(abs(kerb + .29), .2, wide);
  let course = max(max(line(lane, .2, px.y), line(step_, .2, px.x) * step(.4, kind)) * f32(slabs), edge);
  a *= mix(vec3f(1.), vec3f(.66, .67, .7), course);
  let mended = relaid(p, px, size);
  a *= mix(vec3f(1.), mix(vec3f(.8, .8, .8), vec3f(1.16, 1.15, 1.13), mended.y), mended.x);
  // joints, filled with sand here and with dirt or moss there
  // the joints along the street are seen much farther along it than those across, so each way fades by itself
  let j = max(mix(.04, line(d.x, .008, px.x), seen(size.x * 1.3, px.x)), mix(.08, line(d.y, .008, px.y), seen(size.y * 1.3, px.y)));
  let fill = mix(mix(vec3f(.05, .044, .036), vec3f(.052, .062, .026), sst(.55, .8, V.y + dirt * .3)), vec3f(.115, .1, .082), sst(.45, .75, V.z));
  a = mix(a, fill, j * .85);
  let spots = seen(.03, wide);
  if (spots > 0.) {
    let c = floor(o / .55);
    let gum = h22(c + 17.);
    let spot = distance(fract(o / .55), .15 + .7 * gum) * .55;
    a *= 1. - .42 * sat((.012 + .012 * gum.y - spot) / (wide + .004) + .5) * step(.45, h21(c)) * spots;
  }
  let tone = seen(size.x, px.x) * seen(size.y, px.y);
  let e = vec2f(select(1., -1., f.x < .5) * rounded(d.x, .012), select(1., -1., f.y < .5) * rounded(d.y, .012));
  let s = e * .5 * seen(.02, wide) + (k - .5) * .05 * tone;
  return Laid(a, mix(.82, .74, k.x), u * s.x + v * s.y + grain.n.xy * .45 * near);
}

/// granite setts in rows across the street, every stone of its own length and colour. open_: no road near, so this is a square or a lane without kerbs
fn setts(g: vec2f, u: vec2f, gx: vec2f, gy: vec2f, dirt: f32, open_: f32, W: vec4f, V: vec4f) -> Laid {
  let big = W.y * .6 + V.w * .4;
  let shade = mix(.78, 1.2, big) * (1. - dirt * .3);
  if (REFL) { return Laid(vec3f(.112, .107, .101) * shade, .7, vec2f(0.)); }
  let v = vec2f(-u.y, u.x);
  let o = g - F.world.xy;
  let px = vec2f(along(u, gx, gy), along(v, gx, gy));
  let wide = max(px.x, px.y);
  let near = seen(.05, wide);
  var p = vec2f(dot(o, u), dot(o, v));
  // smooth slabs in long lines, where the rain runs off; between them the rows of small stones
  let gutter = abs(fract(p.y / 6.4) - .5) * 6.4;
  let slab = line(gutter, .42, px.y) * open_;
  // rows are never quite straight, and no stone is quite square
  p.x += (V.x - .5) * .05;
  var rough = vec2f(0.);
  if (near > 0.) { rough = (mottle(g, gx, gy, .7).xy - .5) * .02 * near; }
  let y = (p.x + rough.x) / .145;
  let row = floor(y);
  let k0 = h21(vec2f(row, 7.));
  let x0 = (p.y + rough.y) / .195 + k0 * 9.;
  let q = vec2f(y, x0 + .3 * sin(x0 * 2.1 + k0 * 40.));
  let f = fract(q);
  let d = min(f, 1. - f) * vec2f(.145, .185);
  let k = stones(q + 3., px / vec2f(.145, .195));
  let tone = seen(.145, px.x) * seen(.195, px.y);
  var grain: Tx;
  if (near > 0.) { grain = tx(9, g / .9 + k * tone, gx / .9, gy / .9); } else { grain = txFar(9, g / .9 + k * tone, gx / .9, gy / .9); }
  // grey, reddish, greenish and nearly black granite
  var c = mix(vec3f(.128, .122, .116), vec3f(.132, .128, .123), tone);
  c = mix(c, vec3f(.14, .121, .11), sst(.5, .8, k.x) * tone);
  c = mix(c, vec3f(.119, .121, .108), sst(.8, .84, k.x) * tone);
  c = mix(c, vec3f(.083, .08, .08), sst(.9, .93, k.x) * tone);
  var a = c * mix(vec3f(1.), grain.a, .9) * mix(.7, 1.34, k.y) * mix(.9, mix(.66, 1.05, sst(.0, .036, min(d.x, d.y))), near);
  let mended = relaid(p, px, vec2f(.145, .195));
  a *= mix(1., mix(.78, 1.2, mended.y), mended.x);
  // joints: each way by itself, far away only their share is left
  let corner = length(max(vec2f(.034) - d, vec2f(0.)));
  let sharp = 1. - sat((min(d.x, d.y) - .009 - corner * corner * 7.) / max(wide, .008) + .5);
  let soft = max(mix(.13, line(d.x, .022, px.x), seen(.17, px.x)), mix(.1, line(d.y, .022, px.y), seen(.22, px.y)));
  let j = mix(soft, sharp, near);
  let moss = sst(.5, .78, W.z + dirt * .35);
  let fill = mix(vec3f(.05, .043, .034), vec3f(.04, .049, .019), moss) * mix(.7, 1.2, V.z);
  a = mix(a, fill, j * mix(.8, .95, near)) * shade;
  var r = mix(mix(.56, .68, k.y), .95, j);
  let e = vec2f(select(1., -1., f.x < .5) * rounded(d.x, .062), select(1., -1., f.y < .5) * rounded(d.y, .062));
  var s = e * .95 * (1. - j) * seen(.05, wide) + (k - .5) * .13 * tone * (1. - j);
  if (slab > 0.) {
    let at = p.x / .8;
    let end = min(fract(at), 1. - fract(at)) * .8;
    let seam = max(line(end, .012, px.x), line(abs(gutter - .21), .014, px.y));
    let t = stones(vec2f(at, floor(p.y / 6.4)), vec2f(px.x / .8, 1.));
    let flag = vec3f(.172, .163, .15) * mix(vec3f(1.), grain.a, .7) * mix(.84, 1.12, t.x) * shade * (1. - seam * .7);
    a = mix(a, flag, slab);
    r = mix(r, .6, slab);
    s *= 1. - slab;
  }
  return Laid(a, r, u * s.x + v * s.y + grain.n.xy * mix(.8, .3, slab) * near);
}

/// stones of the kerb, a metre long: grey or reddish granite. at: metres along the kerb, p: size of a pixel that way
fn kerbStone(at: f32, p: f32) -> vec3f {
  let k = h21(vec2f(floor(at), 5.));
  let c = mix(vec3f(.215, .205, .195), vec3f(.225, .18, .16), step(.66, k)) * mix(.86, 1.1, fract(k * 7.3));
  let d = min(fract(at), 1. - fract(at));
  return mix(vec3f(.21, .195, .18), c, seen(.6, p)) * (1. - .72 * line(d, .012, p));
}
/// the direction of the kerb at g, one of the two of the paving
fn kerbWay(g: vec2f, u: vec2f) -> vec2f {
  let G = vec2f(kerbAt(g + vec2f(.4, 0.)) - kerbAt(g - vec2f(.4, 0.)), kerbAt(g + vec2f(0., .4)) - kerbAt(g - vec2f(0., .4)));
  return select(vec2f(-u.y, u.x), u, abs(dot(G, u)) < .7071 * length(G));
}
