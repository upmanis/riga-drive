// people and blood; follows scene.wgsl in the same module
struct Bone { r0: vec4f, r1: vec4f, r2: vec4f };
/// fourth number of a colour: kind of cloth, see wardrobe.ts; wound: place on the body with the arms down, and size
/// col[1]: how far the eyes are closed, and turned aside and up, see human/gaze.ts
struct Person { col: array<vec4f, 9>, wound: array<vec4f, 4> };
const FOLK = 256u; const BONES = 32u;
@group(1) @binding(2) var<storage, read> bones: array<Bone>; // this frame's, then the last frame's
@group(1) @binding(3) var<storage, read> folk: array<Person>;
@group(1) @binding(4) var<storage, read> drops: array<vec4f>; // place and size, then speed
@group(1) @binding(5) var tSkin: texture_2d_array<f32>; // colour; and what may be dyed, how it shines, or how solid hair is
@group(1) @binding(6) var tRelief: texture_2d_array<f32>;
/// a corner, see Body in people.ts
struct Fig {
  @location(0) p: vec4f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) j: vec4u, @location(4) w: vec4f, @location(5) at: u32, @location(6) l: vec4f
};
/// slot and picture
fn madeOf(i: Fig) -> vec2u { let c = u32(round(i.p.w * 32767.)); return vec2u(c >> 8u, c & 255u); }
fn bent(i: Fig, first: u32) -> mat3x4f {
  let k = first + i.at * BONES;
  var m = mat3x4f();
  for (var n = 0u; n < 4u; n++) {
    let w = i.w[n];
    if (w > 0.) { let b = bones[k + i.j[n]]; m += mat3x4f(b.r0 * w, b.r1 * w, b.r2 * w); }
  }
  return m;
}
/// A corner in the avatar's own pose. On a head the fourth number of the normal tells how far it moves with the eyelid, or, below 0, where in the
/// eyeball it is; LID and EYE in tools/people/finish.mjs. Elsewhere it is how much sky the spot sees.
fn faceOf(i: Fig) -> vec4f {
  var p = i.p.xyz * 2.;
  if (madeOf(i).x == 9u) {
    let life = folk[i.at].col[1];
    let lid = max(0., i.n.w) * .012 * life.x;
    let deep = max(0., -i.n.w) * .02;
    p += vec3f(life.y * deep, life.z * deep - lid, lid * .22);
  }
  return vec4f(p, 1.);
}
@vertex fn vsP(i: Fig) -> VO {
  var o: VO;
  let p = faceOf(i);
  let m = bent(i, 0u);
  let w = p * m;
  o.pos = V.m * vec4f(w, 1.);
  o.w = w;
  o.n = normalize(vec4f(i.n.xyz, 0.) * m + vec3f(0., 1e-9, 0.));
  let made = madeOf(i);
  let slot = made.x;
  var col = vec4f(vec3f(.02), 0.);
  if (slot < 8u) { col = folk[i.at].col[slot]; }
  else if (slot == 10u) { col = folk[i.at].col[2]; }
  else if (slot == 11u) { col = folk[i.at].col[3]; }
  else if (slot == 12u) { col = folk[i.at].col[4]; } // gloves
  o.c = col.rgb * select(1., i.n.w * 1.984, slot < 8u);
  if (slot == 9u) { o.c = vec3f(step(i.n.w, -.004)); } // an eye
  o.mat = 36u;
  o.e = vec2f(f32(slot) + select(.45, .45 * sat(i.n.w), slot > 9u && slot != 14u), col.w); // behind the point: how much sky it sees
  o.uv = i.uv;
  o.seed = f32(i.at) * .37;
  o.l = i.l.xyz * 2.;
  o.xn = vec2f(f32(i.at), f32(made.y));
  o.scl = vec2f(1.);
  o.cur = (F.vpNJ * vec4f(w, 1.)).xyw;
  o.prev = (F.prevVP * vec4f(p * bent(i, FOLK * BONES), 1.)).xyw;
  return o;
}
fn deepAt(i: Fig) -> vec4f { return V.m * vec4f(faceOf(i) * bent(i, 0u), 1.); }
@vertex fn vsPDepth(i: Fig) -> @builtin(position) @invariant vec4f { return deepAt(i); }
/// hair: loose strands on surfaces with holes
struct HO { @builtin(position) @invariant pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) layer: u32 };
@vertex fn vsPHoles(i: Fig) -> HO { return HO(deepAt(i), i.uv, madeOf(i).y); }
/// the dots change with every picture, and the temporal filter makes soft edges of them, as with twigs
fn strandsAt(a: f32, p: vec2f) -> bool { return a * 1.35 > ign(p); }
@fragment fn fsPHoles(i: HO) { if (!strandsAt(textureSample(tSkin, sR, i.uv, i.layer).a, i.pos.xy)) { discard; } }
// a flying drop: an eight-sided bead, drawn out along its way
fn bead(k: u32, d: u32) -> vec3f { let a = drops[d * 2u]; let v = drops[d * 2u + 1u].xyz; let f = k / 3u; let s = vec3f(select(-1., 1., (f & 1u) == 0u), select(-1., 1., (f & 2u) == 0u), select(-1., 1., (f & 4u) == 0u)); let c = k % 3u; let q = vec3f(f32(c == 0u), f32(c == 1u), f32(c == 2u)) * s;
  let L = length(v); let z = select(vec3f(0., 1., 0.), v / max(L, 1e-4), L > .1); let x = normalize(cross(z, select(vec3f(0., 1., 0.), vec3f(1., 0., 0.), abs(z.y) > .9))); let r = min(a.w, .0035 * distance(a.xyz, F.cam.xyz)); /* right before the lens a drop would look like a boulder */ return a.xyz + (x * q.x + cross(z, x) * q.y) * r + z * q.z * (r + min(L * .006, .06) * min(1., r / a.w)); }
@vertex fn vsDrop(@builtin(vertex_index) k: u32, @builtin(instance_index) d: u32) -> VO { var o: VO; let w = bead(k, d); let v = drops[d * 2u + 1u].xyz; o.pos = V.m * vec4f(w, 1.); o.w = w; o.n = normalize(w - drops[d * 2u].xyz + vec3f(0., 1e-5, 0.)); o.c = vec3f(.2, .008, .008); o.mat = 36u; o.l = w; o.xn = vec2f(-1.); o.scl = vec2f(1.); o.cur = (F.vpNJ * vec4f(w, 1.)).xyw; o.prev = (F.prevVP * vec4f(w - v / 60., 1.)).xyw; return o; }
@vertex fn vsDropDepth(@builtin(vertex_index) k: u32, @builtin(instance_index) d: u32) -> @builtin(position) @invariant vec4f { return V.m * vec4f(bead(k, d), 1.); }
// this spot of the photo of somebody, and the directions of its sides; set in fsP, because the pipelines of the city also contain `person` but have no photos
var<private> photo: vec4f; var<private> relief: vec2f; var<private> across: vec3f; var<private> upward: vec3f; var<private> toEye: vec3f;
/// on a sleeve of a uniform: avatars.mjs has put those .2 further out
var<private> arm: bool;
@fragment fn fsP(i0: VO, @builtin(front_facing) ff: bool) -> FO {
  var i = i0;
  arm = i.e.y > 6.5 && abs(i.l.x) > .3 && (i.e.x < 3. || (i.e.x >= 10. && i.e.x < 11.));
  if (arm) { i.l.x -= sign(i.l.x) * .2; }
  toEye = normalize(F.cam.xyz - i.w);
  let ux = dpdx(i.uv); let uy = dpdy(i.uv); let wx = dpdx(i.w); let wy = dpdy(i.w);
  if (i.xn.x < 0.) { gore = 1.; } else {
    if (i.e.x > 8.5) {
      let layer = u32(i.xn.y + .5);
      photo = textureSampleGrad(tSkin, sR, i.uv, layer, ux, uy);
      if (REFL && i.e.x > 13.5 && i.e.x < 14.5 && !strandsAt(photo.a, i.pos.xy)) { discard; }
      relief = textureSampleGrad(tRelief, sR, i.uv, layer, ux, uy).rg * 2. - 1.;
      let a = cross(wy, i.n); let b = cross(i.n, wx);
      let t = a * ux.x + b * uy.x; let s = a * ux.y + b * uy.y;
      let size = 1. / sqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
      across = t * size; upward = s * size;
    }
    let n = vnoise(vec2f(i.l.x * 31. + i.l.z * 23., i.l.y * 27.)) * .65 + vnoise(vec2f(i.l.x * 90. - i.l.z * 70., i.l.y * 60.)) * .35;
    for (var k = 0; k < 4; k++) {
      let w = folk[u32(i.xn.x + .5)].wound[k];
      if (w.w > 0.) { gore = max(gore, sst(1., .78, distance(i.l * vec3f(1., .75, 1.), w.xyz * vec3f(1., .75, 1.)) / w.w + (n - .5) * 1.1)); }
    }
  }
  return shade(i, ff);
}

// what people are made of, called by `shade`
fn stroke(d: f32, half: f32, px: f32) -> f32 { return sst(half + px, max(0., half - px), abs(d)) * min(1., half * 2. / max(px, 1e-5)); }

// how much light comes out of skin beside where it went in, the direction of hair, and the fluff of cloth; set by `person`, used by `fleshLight`
var<private> flesh: f32 = 0.; var<private> fluff: f32 = 0.; var<private> comb: vec4f = vec4f(0.);
/** pow() is not defined for negative numbers */ fn sq(x: f32) -> f32 { return x * x; }
/** What the sun does to people beyond the usual: skin glows red where the light ends, hair shines in bands, wool has a pale rim. sh: 1 = in the sun */
fn fleshLight(s: Sf, l: vec3f, v: vec3f, sun: vec3f, sh: f32) -> vec3f {
  if (flesh + fluff + comb.w <= 0. || sh <= 0.) { return vec3f(0.); }
  let nl = dot(s.n, l);
  let wrap = max(vec3f(0.), (vec3f(nl) + vec3f(.2, .13, .11)) / vec3f(1.2, 1.13, 1.11)) - sat(nl);
  var c = s.a * max(wrap, vec3f(0.)) * flesh * .8;
  let h = normalize(v + l);
  let th = dot(comb.xyz, h);
  c += (s.a * .5 + .02) * comb.w * pow(sqrt(max(0., 1. - th * th)), 60.) * sat(nl + .2);
  c += s.a * fluff * pow(1. - sat(dot(s.n, v)), 3.) * sat(nl + .3);
  return sun * sh * c;
}

/** Height of the cloth at a place on the body, about -1 to 1. q: round the body or limb and up, in metres; limb: 0 trunk, 1 sleeve, 2 trouser leg; back: 1 behind, 0 in front */
fn folds(q: vec2f, limb: f32, back: f32, soft: f32) -> f32 {
  let n = vnoise(q * vec2f(13., 5.) + limb * 7.);
  var h = (1. - abs(n * 2. - 1.)) * .55 + vnoise(q * vec2f(31., 12.) + 3.) * .3; // long soft folds that hang
  let slant = q.y + (vnoise(q * vec2f(16., 6.)) - .5) * .07 + q.x * .22;
  let crease = pow(1. - abs(vnoise(vec2f(q.x * 7. + 3., slant * 42.)) * 2. - 1.), 1.6) * (.4 + .9 * vnoise(q * vec2f(14., 23.)));
  if (limb == 1.) { h += crease * (.75 * exp(-sq((q.y - 1.12) / .065)) * mix(1., .45, back) + .5 * exp(-sq((q.y - .9) / .035)) + .3 * exp(-sq((q.y - 1.33) / .05))); }
  else if (limb == 2.) { h += crease * (.7 * exp(-sq((q.y - .5) / .06)) * mix(.4, 1., back) + .8 * exp(-sq((q.y - .13) / .055)) + .55 * exp(-sq((q.y - .8) / .06))); }
  else { h += pow(1. - abs(vnoise(vec2f(q.x * 5., slant * 24.)) * 2. - 1.), 1.5) * (.45 * exp(-sq((q.y - 1.06) / .08)) + .25 * exp(-sq((q.y - 1.36) / .06))); }
  return h * soft;
}

// the lettering of the police: POLICIJA, each letter up to four lines in a box .56 wide and 1 high
const WORD = array<u32, 8>(0u, 1u, 2u, 3u, 4u, 3u, 5u, 6u);
const LETTERS = array<vec4f, 28>(
  vec4f(0., 0., 0., 1.), vec4f(0., 1., .54, 1.), vec4f(.54, 1., .54, .46), vec4f(0., .46, .54, .46),
  vec4f(0., 0., 0., 1.), vec4f(0., 1., .56, 1.), vec4f(.56, 1., .56, 0.), vec4f(0., 0., .56, 0.),
  vec4f(0., 0., 0., 1.), vec4f(0., 0., .5, 0.), vec4f(0., 0., .5, 0.), vec4f(0., 0., .5, 0.),
  vec4f(.28, 0., .28, 1.), vec4f(.28, 0., .28, 1.), vec4f(.28, 0., .28, 1.), vec4f(.28, 0., .28, 1.),
  vec4f(0., 0., 0., 1.), vec4f(0., 1., .54, 1.), vec4f(0., 0., .54, 0.), vec4f(0., 0., .54, 0.),
  vec4f(.5, 0., .5, 1.), vec4f(0., 0., .5, 0.), vec4f(0., 0., 0., .26), vec4f(0., 0., 0., .26),
  vec4f(0., 0., .29, 1.), vec4f(.29, 1., .58, 0.), vec4f(.12, .32, .46, .32), vec4f(.12, .32, .46, .32));
fn toLine(p: vec2f, l: vec4f) -> f32 { let d = l.zw - l.xy; let q = p - l.xy; return length(q - d * sat(dot(q, d) / dot(d, d))); }
/** how much of a point is covered by the word, its middle at 0; h: height of the letters, in metres */
fn lettering(p: vec2f, h: f32, px: f32) -> f32 {
  let q = p / h + vec2f(3.36, .5);
  let n = floor(q.x / .84);
  if (n < 0. || n > 7. || abs(q.y - .5) > .7) { return 0.; }
  let first = WORD[u32(n)] * 4u;
  let c = vec2f(q.x - n * .84 - .14, q.y);
  var d = 9.;
  for (var j = 0u; j < 4u; j++) { d = min(d, toLine(c, LETTERS[first + j])); }
  return stroke(d, .095, px / h);
}
/** a star with eight points; r: from its middle to a point */
fn star(p: vec2f, r: f32, px: f32) -> f32 {
  let a = abs(fract(atan2(p.x, p.y) / TAU8 + .5) - .5) * TAU8;
  // the straight side from a point to the notch beside it, at .66 of the way out
  return sst(px, -px, length(p) - r * .2526 / (.2526 * cos(a) + .3902 * sin(a)));
}
const TAU8 = .785398;
/** A line that shows as a band from y0 to y1. */
fn hoop(y: f32, y0: f32, y1: f32, px: f32) -> f32 { return sst(-px, px, min(y - y0, y1 - y)); }
/** The winter uniform of the State Police: dark blue with yellow panels between reflecting bands, POLICIJA on the back and chest, the flag and the
 *  emblem on the left sleeve, a badge on the chest and the cap. slot: 2 jacket, 3 trousers, 5 cap */
fn police(s0: Sf, l: vec3f, slot: u32, sleeve: bool, light: f32, px: f32, wet: f32) -> Sf {
  var s = s0;
  let dull = mix(1., .75, wet) * s0.ao;
  let yellow = vec3f(.62, .72, .035) * dull;
  let silver = vec3f(.52, .54, .55) * dull;
  let gold = vec3f(.55, .4, .12);
  let maroon = vec3f(.15, .008, .02);
  var bright = 0.;
  if (slot == 2u) {
    if (!sleeve && l.z > 0. && abs(l.x) < .045 && light < .004) { return s; } // his tie
    let low = select(1.1, 1.145, sleeve);
    let high = select(1.3, 1.265, sleeve);
    s.a = mix(s.a, yellow, hoop(l.y, low, high, px));
    bright = max(hoop(l.y, low + .014, low + .044, px), hoop(l.y, high - .044, high - .014, px));
    s.a = mix(s.a, silver, bright);
    if (sleeve && l.x > 0.) {
      let q = vec2f(l.z + .005, l.y - 1.37);
      let flag = sst(-px, px, min(.03 - abs(q.x), .0165 - abs(q.y)));
      s.a = mix(s.a, mix(maroon, vec3f(.62), sst(.0035 + px, .0035 - px, abs(q.y))), flag);
      let e = q + vec2f(0., .052);
      let shield = max(abs(e.x) - .024, max(e.y - .022, abs(e.x) * .8 - e.y - .036));
      s.a = mix(s.a, gold, sst(px, -px, shield));
      s.a = mix(s.a, maroon, sst(px, -px, shield + .003));
      s.a = mix(s.a, vec3f(.5, .5, .48), star(e, .015, px));
    } else if (!sleeve && l.z < 0.) {
      bright = max(bright, lettering(vec2f(-l.x, l.y - 1.352), .042, px));
      s.a = mix(s.a, silver * 1.25, lettering(vec2f(-l.x, l.y - 1.352), .042, px));
    } else if (!sleeve) {
      let word = lettering(vec2f(l.x + .1, l.y - 1.345), .0155, px);
      s.a = mix(s.a, silver * 1.25, word);
      let badge = star(vec2f(l.x - .085, l.y - 1.345), .021, px);
      s.a = mix(s.a, vec3f(.5, .5, .48), badge);
      s.a = mix(s.a, maroon, sst(.007 + px, .007 - px, length(vec2f(l.x - .085, l.y - 1.345))));
      s.r = mix(s.r, .35, badge);
    }
  } else if (slot == 3u && l.y < .7) {
    s.a = mix(s.a, yellow, hoop(l.y, .3, .365, px));
    bright = hoop(l.y, .315, .35, px);
    s.a = mix(s.a, silver, bright);
  } else if (slot == 5u) {
    s.a = mix(s.a, silver, hoop(l.y, 1.7065, 1.711, px));
    if (l.z > 0.) {
      let q = vec2f(l.x, l.y - 1.727);
      let badge = star(q, .021, px);
      s.a = mix(s.a, vec3f(.5, .5, .48), badge);
      s.a = mix(s.a, gold, sst(.0105 + px, .0105 - px, length(q)));
      s.a = mix(s.a, maroon, sst(.008 + px, .008 - px, length(q)));
      s.r = mix(s.r, .3, badge);
    }
  }
  s.r = mix(s.r, .4, bright);
  return s;
}

/** The honour guard at the Freedom Monument in winter: brown greatcoat with brass buttons and white collar tabs, a cap with a white band and piping,
 *  a brass buckle on the belt. slot: 2 coat, 4 leather, 5 cap */
fn guard(s0: Sf, l: vec3f, slot: u32, sleeve: bool, px: f32, wet: f32) -> Sf {
  var s = s0;
  let ax = abs(l.x);
  let white = vec3f(.46, .48, .5) * mix(1., .75, wet) * s0.ao;
  let brass = vec3f(.62, .42, .13);
  var gold = 0.;
  if (slot == 2u) {
    let a = abs(atan2(l.x, l.z + .01));
    if (l.y > 1.448 && ax < .1 && a < 1.) { // tabs on both ends of the collar
      let tab = sst(-px, px, min(min(a - .3, .8 - a) * .085, min(l.y - 1.466, 1.503 - l.y)));
      s.a = mix(s.a, white, tab);
    } else if (!sleeve && l.z > .03) {
      s.a *= 1. - .5 * stroke(l.x + .05, .0014, px) * step(l.y, 1.45); // the front edge
      let flap = max(abs(ax - .118) - .042, abs(l.y - .955 + (ax - .118) * .25) - .026);
      s.a *= 1. - .45 * stroke(flap, .0014, px);
      for (var k = 0; k < 5; k++) {
        let y = select(1.41 - f32(k) * .083, 1.0, k == 4);
        let d = length(vec2f(l.x, l.y - y));
        s.a *= 1. - .4 * sst(.017, .011, d);
        gold = max(gold, sst(.0105 + px, .0105 - px, d));
      }
    }
    if (l.y > 1.38 && ax > .1 && ax < .2) { // shoulder straps
      let strap = max(abs(l.z + .008) - .02, abs(ax - .148) - .042);
      s.a *= 1. - .5 * stroke(strap, .0016, px);
      gold = max(gold, sst(.0075 + px, .0075 - px, length(vec2f(ax - .118, l.z + .008))));
    }
  } else if (slot == 4u) {
    if (l.y > .95 && l.z > .05 && l.z < .3) {
      let q = max(ax - .03, abs(l.y - 1.0775) - .027);
      gold = max(sst(px, -px, abs(q + .004) - .004), sst(px, -px, max(abs(l.x) - .0025, abs(l.y - 1.0775) - .022)));
    }
  } else if (slot == 5u) {
    let a = atan2(l.x, l.z + .002);
    let y = l.y + .012 * sst(.7, 2., abs(a)); // the cap sits lower behind
    let up = sst(1.714, 1.779, y);
    s.a = mix(s.a, white, hoop(y, 1.679, 1.7125, px));
    s.a = mix(s.a, white, .8 * stroke(y - 1.779 - .009 * cos(a), .0016, px)); // piping round the top and up the sides
    s.a = mix(s.a, white, .7 * stroke((abs(a) - 1.75) * .09, .0013, px) * step(1.714, y) * step(up, .99));
    if (l.z > 0.) {
      let q = vec2f(l.x, l.y - 1.7);
      let sun = star(q, .02, px);
      gold = max(gold, sun);
      gold = max(gold, sst(.006 + px, .006 - px, length(q - vec2f(0., .042)))); // the small cockade above it
      let shield = sst(.0085 + px, .0085 - px, length(q));
      s.a = mix(s.a, vec3f(.15, .008, .02), shield);
      gold *= 1. - shield;
    }
  }
  s.a = mix(s.a, brass, gold);
  s.r = mix(s.r, .32, gold);
  s.m = mix(s.m, .85, gold);
  return s;
}

/** Skin, hair and clothes from photos; k: slot, kind: of cloth, 0 = as it is. i.c: the colour it is dyed in, for cloth of brightness 1 */
fn pictured(s0: Sf, i: VO, k: u32, kind: u32, px: f32, wet: f32) -> Sf {
  var s = s0;
  let l = i.l;
  var a = pow(photo.rgb, vec3f(2.2));
  let bright = dot(a, vec3f(.2126, .7152, .0722));
  let deep = relief * select(1., .6, k == 9u);
  s.n = normalize(s.n + (across * deep.x + upward * deep.y) / max(.35, sqrt(max(0., 1. - dot(relief, relief)))));
  s.n = normalize(s.n + toEye * max(0., select(.03, .2, k == 14u) - dot(s.n, toEye))); // what we see does not turn away
  if (k == 9u) { // the head: skin shines on nose, lips and eyes
    flesh = 1. - i.c.x;
    s.r = mix(mix(.62, .3, photo.a), .1, i.c.x); // eyes are wet
  } else if (k == 12u) { // hands and bare arms
    flesh = 1.;
    s.r = .5;
    if (kind == 8u) { a = i.c * (.75 + bright); flesh = 0.; s.r = .4; } // in gloves
  } else if (k == 14u) {
    s.r = .8;
    comb = vec4f(normalize(upward + relief.x * across * .4 + vec3f(0., 1e-5, 0.)), .45);
  } else {
    if (kind > 0u) { a = mix(a, bright * i.c, photo.a); }
    a *= mix(1., .75, wet);
    s.r = select(.86, .5, k == 13u || k == 15u);
    fluff = select(.3, 0., k == 13u || k == 15u);
    // threads, for whoever comes close
    let fine = sst(.0011, .0003, px);
    if (fine > 0. && k < 12u) {
      let q = vec2f(atan2(l.x - sign(l.x) * step(.15, abs(l.x)) * .22, l.z) * .1, l.y) * 900.;
      a *= mix(1., .91 + .18 * vnoise(q), fine);
    }
  }
  s.a = a;
  // hollows are darker, and what light there is in them has met the cloth
  let sky = sat(fract(i.e.x) / .45);
  s.ao *= mix(.3, 1., sky);
  s.a *= mix(vec3f(1.), mix(vec3f(.62), vec3f(1.), sky), .7);
  if (kind == 7u && (k == 10u || k == 11u)) { s = police(s, i.l, k - 8u, k == 10u && arm, bright, px, wet); }
  return s;
}

fn person(s0: Sf, i: VO, N: vec3f, T: vec3f, B: vec3f, wet: f32, px0: f32) -> Sf {
  var s = s0;
  let k = u32(i.e.x); let l = i.l; let ax = abs(l.x); let px = px0 * .6 + 1e-5; let kind = u32(i.e.y + .5); let near = sst(.006, .0015, px);
  if (k > 8u) { s = pictured(s, i, k, kind, px, wet); }
  else if (k == 4u) { // leather, rubber and steel, of shoes darker where the sole begins
    s.r = .42;
    if (l.y > 1.6) { s.n = normalize(s.n + toEye * max(0., .4 - dot(s.n, toEye))); } // the thin peak of the cap
    if (l.y < .2) { s.a *= mix(.72, 1., sst(.018, .034, l.y)); }
    s.a *= .93 + .12 * vnoise(vec2f(l.x * 90. + l.z * 70., l.y * 110.));
  } else if (k == 7u) { s.r = .82; s.a *= mix(.75, 1.02, sst(.0, .012, l.y)); }
  else if (k == 8u) { s.r = .08; s.em = vec3f(.5, .62, .8) * (.35 + .4 * F.par.y); }
  else { // cloth: folds and the weave
    let sleeve = k == 2u && select(ax > .19 && l.y < 1.4, arm, kind == 8u);
    let limb = select(select(0., 1., sleeve), 2., k == 3u && l.y < .86);
    let mid = select(0., select(.1, .22, sleeve), limb > .5) * sign(l.x);
    let c = vec2f(atan2(l.x - mid, l.z) * select(.13, .055, limb > .5), l.y); // round the body or limb, and up
    let back = step(l.z, 0.); let there = sst(.012, .003, px);
    s.r = .86; fluff = select(.25, .8, kind == 8u);
    if (there > 0. && k != 5u) {
      let e = .004; let h = folds(c, limb, back, 1.); let hx = folds(c + vec2f(e, 0.), limb, back, 1.); let hy = folds(c + vec2f(0., e), limb, back, 1.);
      s.n = normalize(s.n - (T * (hx - h) + B * (hy - h)) * (.0065 / e) * there);
      s.a *= mix(1., .8 + .3 * sat(h), there * .8); s.ao *= mix(1., .82 + .18 * sat(h * 1.4), there);
    }
    s.a *= mix(.93, 1.04, vnoise(vec2f(l.x * 9. + l.z * 7., l.y * 5.))) * mix(1., .75, wet);
    if (kind == 8u) { s.a *= mix(1., .72 + .56 * vnoise(c * 620.), near); }
  }
  if (kind == 8u && k < 8u) { s = guard(s, l, k, k == 2u && arm, px, wet); }
  if (gore > 0.) {
    let f = vnoise(vec2f(l.x * 9. + l.z * 7., l.y * 5.));
    s.a = mix(s.a, mix(vec3f(.1, .005, .005), vec3f(.04, .002, .002), gore * f), gore * .96);
    s.r = mix(s.r, .2, gore); s.em *= 1. - gore; flesh *= 1. - gore;
  }
  return s;
}
