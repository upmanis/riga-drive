// people and blood; follows scene.wgsl in the same module
struct Bone { r0: vec4f, r1: vec4f, r2: vec4f };
struct Person { col: array<vec4f, 9>, wound: array<vec4f, 4> }; // fourth number of a colour: kind of cloth, or beard; the ninth is the second colour of the trousers; wound: place on the body in its rest pose, and size
const FOLK = 256u; const BONES = 15u;
@group(1) @binding(2) var<storage, read> bones: array<Bone>; // this frame's, then the last frame's
@group(1) @binding(3) var<storage, read> folk: array<Person>;
@group(1) @binding(4) var<storage, read> drops: array<vec4f>; // place and size, then speed
fn bent(i: VI, first: u32) -> mat3x4f { let e = vec4u(i.e * 255. + .5); let k = first + i.at * BONES; let a = bones[k + e.x]; let b = bones[k + e.y]; let w = i.e.z; return mat3x4f(mix(a.r0, b.r0, w), mix(a.r1, b.r1, w), mix(a.r2, b.r2, w)); }
@vertex fn vsP(i: VI) -> VO {
  var o: VO; let p = vec4f(i.p, 1.); let m = bent(i, 0u); let w = p * m; o.pos = V.m * vec4f(w, 1.); o.w = w; o.n = normalize(vec4f(i.n.xyz, 0.) * m); let slot = u32(i.e.w * 255. + .5);
  let col = folk[i.at].col[min(slot, 7u)]; o.c = select(col.rgb, vec3f(.02), slot == 8u) * i.c.r * 1.275; o.mat = 36u; o.e = vec2f(f32(slot), col.w); o.uv = i.uv; o.seed = f32(i.at) * .37; o.l = i.p; o.xn = vec2f(f32(i.at), 0.); o.scl = vec2f(1.);
  o.cur = (F.vpNJ * vec4f(w, 1.)).xyw; o.prev = (F.prevVP * vec4f(p * bent(i, FOLK * BONES), 1.)).xyw; return o; }
@vertex fn vsPDepth(i: VI) -> @builtin(position) @invariant vec4f { return V.m * vec4f(vec4f(i.p, 1.) * bent(i, 0u), 1.); }
// a flying drop: an eight-sided bead, drawn out along its way
fn bead(k: u32, d: u32) -> vec3f { let a = drops[d * 2u]; let v = drops[d * 2u + 1u].xyz; let f = k / 3u; let s = vec3f(select(-1., 1., (f & 1u) == 0u), select(-1., 1., (f & 2u) == 0u), select(-1., 1., (f & 4u) == 0u)); let c = k % 3u; let q = vec3f(f32(c == 0u), f32(c == 1u), f32(c == 2u)) * s;
  let L = length(v); let z = select(vec3f(0., 1., 0.), v / max(L, 1e-4), L > .1); let x = normalize(cross(z, select(vec3f(0., 1., 0.), vec3f(1., 0., 0.), abs(z.y) > .9))); let r = min(a.w, .0035 * distance(a.xyz, F.cam.xyz)); /* right before the lens a drop would look like a boulder */ return a.xyz + (x * q.x + cross(z, x) * q.y) * r + z * q.z * (r + min(L * .006, .06) * min(1., r / a.w)); }
@vertex fn vsDrop(@builtin(vertex_index) k: u32, @builtin(instance_index) d: u32) -> VO { var o: VO; let w = bead(k, d); let v = drops[d * 2u + 1u].xyz; o.pos = V.m * vec4f(w, 1.); o.w = w; o.n = normalize(w - drops[d * 2u].xyz + vec3f(0., 1e-5, 0.)); o.c = vec3f(.2, .008, .008); o.mat = 36u; o.l = w; o.xn = vec2f(-1.); o.scl = vec2f(1.); o.cur = (F.vpNJ * vec4f(w, 1.)).xyw; o.prev = (F.prevVP * vec4f(w - v / 60., 1.)).xyw; return o; }
@vertex fn vsDropDepth(@builtin(vertex_index) k: u32, @builtin(instance_index) d: u32) -> @builtin(position) @invariant vec4f { return V.m * vec4f(bead(k, d), 1.); }
@fragment fn fsP(i: VO, @builtin(front_facing) ff: bool) -> FO {
  if (i.xn.x < 0.) { gore = 1.; } else { hair = folk[u32(i.xn.x + .5)].col[1].rgb; bare = folk[u32(i.xn.x + .5)].col[0].rgb; trim = folk[u32(i.xn.x + .5)].col[8].rgb; let n = vnoise(vec2f(i.l.x * 31. + i.l.z * 23., i.l.y * 27.)) * .65 + vnoise(vec2f(i.l.x * 90. - i.l.z * 70., i.l.y * 60.)) * .35; for (var k = 0; k < 4; k++) { let w = folk[u32(i.xn.x + .5)].wound[k]; if (w.w > 0.) { gore = max(gore, sst(1., .78, distance(i.l * vec3f(1., .75, 1.), w.xyz * vec3f(1., .75, 1.)) / w.w + (n - .5) * 1.1)); } } }
  return shade(i, ff); }

var<private> hair: vec3f; var<private> bare: vec3f; var<private> trim: vec3f; // hair, skin and stripes of this person; set in fsP, because the pipelines of the city also contain `person` but have no `folk`
// what people are made of, called by `shade`; everything is painted by its place on the body in the rest pose (l). slots and uv as in body.ts
fn stroke(d: f32, half: f32, px: f32) -> f32 { return sst(half + px, max(0., half - px), abs(d)) * min(1., half * 2. / max(px, 1e-5)); }
/** how far inside a sleeveless shirt a place on the trunk is, in metres; below 0 is skin. Armholes, and a round neck that is lower in front */
fn vest(l: vec3f, arm: bool) -> f32 { let ax = abs(l.x); let side = .128 + .064 * pow(sat((1.47 - l.y) / .22), 2.1) - ax; let neck = (select(1.425, 1.375, l.z > 0.) + pow(ax / .078, 2.6) * .1 - l.y) * .8; return min(neck, side + select(.07 * sst(1.3, 1.2, l.y), -.08 * sst(1.34, 1.27, l.y), arm)); }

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

/** The colours of a face and the edge of the hair, painted on the head. kind: 0 man, 1 woman, 2 bearded man */
fn facePaint(s0: Sf, i: VO, px: f32, near: f32, id: u32) -> Sf {
  var s = s0; let l = i.l; let ax = abs(l.x); let tone0 = i.c;
  let woman = sst(.8, 1., i.uv.y) * sst(1.2, 1., i.uv.y); let me = f32(id);
  let warm = tone0 * vec3f(1.02, .7, .62);
  let nose = sst(.018, .004, length(vec2f(l.x, l.y - 1.598))); let cheek = sst(.028, .006, length(vec2f(ax - .042, (l.y - 1.601) * 1.15)));
  s.a = mix(s.a, warm, (.2 * cheek + .22 * nose) * (.6 + .8 * vnoise(l.xy * 160.)));
  s.a *= 1. - .16 * sst(.011, .003, abs(l.y - 1.6195 + (ax - .031) * (ax - .031) * 9.)) * sst(.02, .008, abs(ax - .029)); // under the eyes
  s.r = mix(.52, .4, sat(nose + sst(.03, .0, ax) * sst(1.65, 1.68, l.y)));
  // stubble and beard
  let beard = i.e.y * (1. - woman);
  if (woman < .5) {
    let jaw = max(sst(1.584, 1.56, l.y + sst(.035, .062, ax) * -.024), sst(.0, .007, .0085 - abs(l.y - 1.571 + ax * .25)) * sst(.034, .024, ax)) * sst(.073, .046, ax) * sst(1.49, 1.512, l.y) * sst(.03, .06, l.z);
    let grain = vnoise(vec2f(l.x * 1100., l.y * 800. + l.z * 700.));
    s.a = mix(s.a, s.a * vec3f(.72, .75, .8), jaw * .3 * sst(.7, .2, beard)); // shaved this morning
    if (beard > .02) { s.a = mix(s.a, mix(hair, tone0 * .3, .22) * (.55 + .9 * grain), jaw * mix(beard, 1., step(.6, beard) * .5) * mix(.75, 1., grain)); s.r = mix(s.r, .7, jaw * beard); }
  }
  // mouth: darker at the line and the corners, a shine on the lower lip
  let m = l.y - 1.5525 - ax * ax * 2.6; let bow = select(.0078, .0062 + .0014 * exp(-sq((ax - .0062) / .004)) - .0011 * exp(-sq(ax / .0032)), m > 0.);
  let lip = sst(1.06, .74, length(vec2f(ax / .0238, m / bow)));
  s.a = mix(s.a, tone0 * mix(vec3f(.78, .5, .46), vec3f(.76, .32, .33), woman) * (.92 + .16 * vnoise(vec2f(l.x * 1300., l.y * 200.))), lip * mix(.72, .85, woman));
  s.a *= 1. - .72 * stroke(m, .0006 + .0005 * sst(.012, .0, ax), px) * sst(.0245, .019, ax); s.a *= 1. - .25 * sst(.005, .001, length(vec2f(ax - .0245, m)));
  s.r = mix(s.r, .34, lip * sst(.002, -.003, m));
  s.a *= 1. - .7 * sst(.0036, .0014, length(vec2f((ax - .0068) * .8, (l.y - 1.5858 - (ax - .0068) * .35) * 1.5))) * step(l.y, 1.5905); // nostrils
  s.a *= 1. - .16 * sst(.0025, .0008, abs(ax - .0165 - (1.594 - l.y) * .25)) * sst(1.583, 1.588, l.y) * sst(1.602, 1.597, l.y); // the crease round the wings of the nose
  // eyes: almond, higher at the outer corner; a ball shaded towards its edges, iris with a dark rim and fibres, pupil, and the lid's shadow
  let q = vec2f(ax - .0315, l.y - 1.6325); let u = clamp(q.x / .0142, -1., 1.); let u2 = u * u;
  let top = .0063 * (1. - u2 * u2 * .55 - u2 * .45) * mix(1.02, .96, u) + u * .0009; let low = -.0038 * (1. - u2) + u * .0009;
  let inside = sst(-px, px, min(top - q.y, q.y - low)) * step(abs(q.x), .0142);
  let r = length(q - vec2f(0., .0006)); let tone = h21(vec2f(me, 3.7));
  let iris = select(select(vec3f(.055, .026, .012), vec3f(.10, .17, .23), tone > .5), vec3f(.075, .095, .045), tone > .82);
  let fibre = .65 + .7 * vnoise(vec2f(atan2(q.y, q.x) * 9., r * 300.));
  var eye = vec3f(.5, .46, .43) * (.62 + .38 * sst(.0135, .005, abs(q.x))); eye = mix(eye, vec3f(.42, .2, .17), sst(.0105, .0138, -q.x) * .7);
  eye = mix(eye, iris * fibre * (.55 + 130. * r), sst(.0059 + px, .0053 - px, r)); eye *= 1. - .6 * stroke(r - .0055, .0005, px); eye = mix(eye, vec3f(.004), sst(.0024 + px, .0019 - px, r));
  eye *= mix(.42, 1., sst(.0, .0034, top - q.y));
  s.a = mix(s.a, s.a * vec3f(.8, .7, .68), .5 * sst(.0135, .003, abs(q.y - .0055)) * sst(.021, .012, abs(q.x))); // the lid
  s.a = mix(s.a, eye, inside); s.r = mix(s.r, .1, inside); flesh *= 1. - inside;
  s.em += vec3f(.3) * sst(.0011 + px, .0006, length(q - vec2f(-.0016 * sign(l.x), .0026))) * inside * (1. - .9 * F.par.y); // the light of the sky in it
  s.a *= 1. - mix(.68, .9, woman) * stroke(q.y - top, mix(.0006, .0011, woman), px) * sst(.0162, .0135, abs(q.x)); // lashes
  s.a *= 1. - .22 * stroke(q.y - low, .0004, px) * sst(.0155, .012, abs(q.x)); s.a *= 1. - .3 * stroke(q.y - top - .0036, .0005, px) * step(abs(q.x), .0145);
  // brows: single hairs that lean outwards
  let arch = 1.6543 + .0036 * (1. - sq(abs((ax - .037) / .021))); let thick = mix(.0036, .0023, woman) * mix(1., .5, sst(.03, .054, ax));
  let brow = sst(.0215, .015, abs(ax - .0335)) * stroke(l.y - arch, thick, px + .0011); let hairs = vnoise(vec2f((ax - l.y * .7) * 1500., l.y * 260.));
  s.a = mix(s.a, mix(hair, tone0 * .2, .3), brow * mix(.62, .45 + .6 * hairs, near));
  return s;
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
  let a = abs(fract(atan2(p.x, p.y) / TAU8 + .5) - .5) * 2.;
  return sst(px, -px, length(p) - r * mix(1., .62, a));
}
const TAU8 = .785398;
/** A line that shows as a band from y0 to y1. */
fn hoop(y: f32, y0: f32, y1: f32, px: f32) -> f32 { return sst(-px, px, min(y - y0, y1 - y)); }
/** The winter uniform of the State Police: dark blue with yellow panels between reflecting bands, POLICIJA on the back and chest, the flag and the
 *  emblem on the left sleeve, a badge on the chest and the cap. slot: 2 jacket, 3 trousers, 5 cap */
fn police(s0: Sf, l: vec3f, slot: u32, sleeve: bool, px: f32, wet: f32) -> Sf {
  var s = s0;
  let dull = mix(1., .75, wet) * s0.ao;
  let yellow = vec3f(.62, .72, .035) * dull;
  let silver = vec3f(.52, .54, .55) * dull;
  let gold = vec3f(.55, .4, .12);
  let maroon = vec3f(.15, .008, .02);
  var bright = 0.;
  if (slot == 2u) {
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
      let word = lettering(vec2f(l.x + .085, l.y - 1.345), .0155, px);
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

fn person(s0: Sf, i: VO, N: vec3f, T: vec3f, B: vec3f, wet: f32, px0: f32) -> Sf {
  var s = s0; let k = u32(i.e.x + .5); let l = i.l; let ax = abs(l.x); let px = px0 * .6 + 1e-5; let id = u32(i.xn.x + .5); let kind = u32(i.e.y + .5); let near = sst(.006, .0015, px);
  if (k == 0u) { // skin; uv.y: 0 man, 1 woman, 2 bearded man; uv.x: 1 + how far inside the hair, in metres, and 0 where none grows
    flesh = 1.; s.r = .52;
    let blotch = vnoise(vec2f(l.x * 55. + l.z * 41., l.y * 48.)); s.a *= mix(vec3f(1.05, .97, .95), vec3f(.97, 1.02, 1.03), blotch); // skin is never of one colour
    let pore = vnoise(vec2f(l.x * 620. + l.z * 510., l.y * 640.)); s.a *= mix(1., .95 + .1 * pore, near); s.n = normalize(s.n + (T * (pore - .5) + B * (vnoise(vec2f(l.x * 580. - l.z * 540., l.y * 610. + 9.)) - .5)) * .1 * near);
    if (l.y < .87) { let tip = sst(.785, .72, l.y); s.a = mix(s.a, i.c * vec3f(1.02, .74, .68), .3 * tip + .25 * exp(-sq((l.y - .775) / .008))); } // knuckles and fingertips are redder
    if (l.y > 1.49 && l.z > .03) { s = facePaint(s, i, px, near, id); }
    if (i.uv.x > .5) { // the edge of the hair: hairs grow thinner towards it
      let d = i.uv.x - 1.; let a = atan2(l.x, l.z + .001); let fine = vnoise(vec2f(a * 90., l.y * 260.)) * .6 + vnoise(vec2f(a * 210., l.y * 120.)) * .4;
      let on = sst(-.007, .013, d + (fine - .5) * .016 * near + (vnoise(vec2f(a * 11., 2.)) - .5) * .005);
      s.a = mix(s.a, mix(hair, i.c * .3, .12 * sst(.045, .01, d)) * (.55 + .7 * fine), on * mix(.84, 1., sst(.0, .035, d))); s.r = mix(s.r, .7, on); flesh *= 1. - on;
    }
  } else if (k == 1u) {
    let a = atan2(l.x, l.z + .001); let wave = l.y + .004 * sin(l.y * 70. + a * 5.);
    let strand = vnoise(vec2f(a * 46. + wave * 6., wave * 8.)) * .45 + vnoise(vec2f(a * 150. + wave * 14., wave * 13.)) * .55; let lock = vnoise(vec2f(a * 14. + wave * 9., wave * 6.));
    s.a *= mix(.9, (.55 + .75 * strand) * (.78 + .4 * lock), max(near, .35)); s.n = normalize(s.n + T * ((strand - .5) * .9 * near + (lock - .5) * .55)); s.r = .62;
    comb = vec4f(normalize(B + T * (strand - .5) * .3), .55);
  } else if (k == 4u) { // shoes: leather or cloth, darker where the sole begins, creased where the foot bends
    s.r = .42; let crease = 1. - abs(sin((l.z - ax * .3) * 330.)); s.a *= 1. - .22 * crease * exp(-sq((l.z - .085) / .016)) * near;
    s.a *= mix(.72, 1., sst(.018, .034, l.y)); s.a *= .93 + .12 * vnoise(vec2f(l.x * 90. + l.z * 70., l.y * 110.));
    s.a *= 1. - .3 * (stroke(l.z - .128 + sq(abs(ax - .1) * 9.) * .02, .0009, px) + stroke(l.z + .03 - (l.y - .03) * .35, .0009, px)) * step(.03, l.y); // toe cap and heel are sewn on
  } else if (k == 7u) { s.r = .82; s.a *= mix(.75, 1.02, sst(.0, .012, l.y)) * (1. - .2 * stroke(l.y - .009, .0008, px)); }
  else if (k == 8u) { s.r = .08; s.em = vec3f(.5, .62, .8) * (.35 + .4 * F.par.y); }
  else if (k == 2u && kind == 5u && vest(l, i.uv.x > 2.5) < 0.) { // skin beside a sleeveless shirt, darker under its edge
    let d = vest(l, i.uv.x > 2.5); let blotch = vnoise(vec2f(l.x * 45. + l.z * 37., l.y * 38.)); let pore = vnoise(vec2f(l.x * 520. + l.z * 410., l.y * 540.));
    s.a = bare * mix(vec3f(1.04, .97, .95), vec3f(.97, 1.01, 1.02), blotch) * mix(1., .95 + .1 * pore, near) * (1. - .3 * sst(.007, 0., -d)); s.r = .5; flesh = 1.;
    s.a = mix(s.a, s.a * vec3f(1.03, .82, .78), .5 * exp(-sq((l.y - 1.115) / .02)) * step(l.z, -.02) * step(.19, ax)); // elbows
    if (l.y > 1.36 && l.z > .0) { let bone = l.y - 1.437 + ax * .06 - .006 * sin(ax * 34.); s.a *= 1. + .07 * exp(-sq(bone / .006)) * sst(.02, .035, ax) - .14 * exp(-sq((bone + .013) / .007)) * sst(.02, .035, ax) * sst(.15, .1, ax); } // collar bones
  } else { // cloth: folds, the weave, seams and fastenings
    let sleeve = k == 2u && ax > .19 && l.y < 1.4; let limb = select(select(0., 1., sleeve), 2., k == 3u && l.y < .86); let mid = select(0., select(.1, .22, sleeve), limb > .5) * sign(l.x);
    let c = vec2f(atan2(l.x - mid, l.z) * select(.13, .055, limb > .5), l.y); // round the body or limb, and up
    let tight = select(1., .3, kind == 5u) * select(1., .06, k == 3u && i.uv.x > 3.5); let back = step(l.z, 0.); let there = sst(.012, .003, px); s.r = .86; fluff = select(.25, .8, kind == 2u || kind == 3u || kind == 8u);
    if (there > 0. && k != 5u) {
      let q = c + vec2f(f32(id) * 3.1 % 17., 0.); let e = .004; let h = folds(q, limb, back, tight); let hx = folds(q + vec2f(e, 0.), limb, back, tight); let hy = folds(q + vec2f(0., e), limb, back, tight);
      s.n = normalize(s.n - (T * (hx - h) + B * (hy - h)) * (.0065 / e) * there); s.a *= mix(1., .8 + .3 * sat(h), there * .8); s.ao *= mix(1., .82 + .18 * sat(h * 1.4), there);
    }
    s.a *= mix(.93, 1.04, vnoise(vec2f(l.x * 9. + l.z * 7., l.y * 5.))) * mix(1., .75, wet);
    if (kind == 1u) { let fade = sst(.09, .0, abs(l.y - .68)) * .5 + sst(.08, .0, abs(l.y - .5)) * .35; s.a = mix(s.a, s.a * 1.7 + .012, fade * sst(-.02, .06, l.z)); s.a *= mix(1., .74 + .52 * vnoise(vec2f((c.x + c.y) * 1500., (c.x - c.y) * 260.)), near); s.a *= 1. - .35 * stroke(l.z, .0012, px) * step(.1, ax); }
    else if (kind == 2u) { let w = abs(fract(c.x * 130.) - .5) * 2.; s.a *= mix(1., .68 + .45 * w, near); s.n = normalize(s.n + T * (fract(c.x * 130.) - .5) * .7 * near); }
    else if (kind == 3u || kind == 8u) { s.a *= mix(1., .72 + .56 * vnoise(c * 620.), near); }
    else if (kind == 4u) { let g = abs(fract(c * vec2f(17., 17.)) - .5); s.a = mix(s.a, vec3f(.36, .34, .3), .55 * sst(.16, .13, g.x) + .0); s.a *= 1. - .5 * sst(.16, .13, g.y); }
    else if (kind == 0u) { let w = sin(c.x * 2600.) * sin(c.y * 2600.); s.a *= 1. + .05 * w * sst(.0012, .0004, px); }
    if (kind == 7u) { s = police(s, l, k, sleeve, px, wet); }
    if (kind == 5u) { s.a = mix(s.a, i.c * mix(1., .75, wet), .4); let d = vest(l, i.uv.x > 2.5); s.a *= 1. - .25 * stroke(d - .011, .0009, px) - .3 * stroke(l.y - .888, .0009, px); let front = sst(.03, .07, l.z); s.a *= 1. - front * (.12 * exp(-sq((l.y - 1.292 - .02 * sat(ax / .1 - .6)) / .011)) * sst(.17, .13, ax) + .08 * exp(-sq(l.x / .008)) * sst(1.0, 1.08, l.y) * sst(1.42, 1.36, l.y)); s.r = .8; } // the chest under it; a seam along its edges
    else if (kind == 6u) { s.r = .74; let mid = mix(mix(-.015, .012, sst(.3, .5, l.y)), -.003, sst(.5, .85, l.y)); if (ax > .115) { let q = l.z - mid; s.a = mix(s.a, trim * mix(1., .75, wet), max(stroke(q, .0052, px), stroke(abs(q) - .0185, .0052, px))); } } // three white stripes down the outside of each leg
    if (k == 2u && kind != 5u && l.z > .02 && ax < .16) { // the front of what is worn on top; uv.x tells how it is done up
      let up = l.y; if (i.uv.x > .5 && i.uv.x < 1.5) { s.a *= 1. - .65 * stroke(l.x, .0035, px); s.a = mix(s.a, vec3f(.3), stroke(l.x, .0011, px) * .7); }
      else if (i.uv.x > 1.5 && i.uv.x < 2.5) { s.a *= 1. - .5 * stroke(l.x + .045, .0014, px); let b = vec2f(l.x - .005, (fract(up / .115) - .5) * .115); if (up > .75 && up < 1.42) { let d = length(b); s.a = mix(s.a, vec3f(.02, .017, .014), sst(.0115 + px, .0105 - px, d)); s.r = mix(s.r, .35, step(d, .011)); } }
      if (i.uv.x > .5) { let t = (up - .94) / .13; if (t > 0. && t < 1.) { s.a *= 1. - .5 * stroke(ax - .115 + t * .035, .0018, px); } } }
  }
  if (kind == 8u && k != 0u) { s = guard(s, l, k, k == 2u && ax > .19 && l.y < 1.4, px, wet); }
  if (gore > 0.) { let f = vnoise(vec2f(l.x * 9. + l.z * 7., l.y * 5.)); s.a = mix(s.a, mix(vec3f(.1, .005, .005), vec3f(.04, .002, .002), gore * f), gore * .96); s.r = mix(s.r, .2, gore); s.em *= 1. - gore; flesh *= 1. - gore; }
  return s;
}
