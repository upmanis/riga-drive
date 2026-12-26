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
/// the fourth number of the place at rest: on a head, how much light is kept away by what is near, see avatars.mjs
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
  if (i.p.w > .0781 && i.p.w < .0859 && folk[i.at].col[2].w > 60.) { p += i.n.xyz * .013; } // slot 10, a quilted jacket: as thick as its down
  // a bag, scarf or hat that this person has not got: all its corners fall together
  let slot = madeOf(i).x;
  if ((slot == 0u || slot == 6u || slot == 7u) && folk[i.at].col[slot].w < .5) { return vec4f(0.); }
  return vec4f(p, 1.);
}
/** What bending does to cloth. x: how far this spot lies in the inside of the elbow or knee, 0 on a straight limb, below 0 where the cloth is stretched;
 *  y: the same in front of the hip; z: how much it is part of a limb. `n`: the way it faces */
fn bending(i: Fig, n: vec3f, legs: bool) -> vec3f {
  let s = select(0u, 1u, i.l.x < 0.);
  let first = select(6u, 12u, legs) + s; // ARM or THIGH; two further on is FOREARM or CALF
  let k = i.at * BONES;
  let side = 1. - 2. * f32(s);
  // which way the limbs point in the mesh
  let d = select(vec3f(.745 * side, -.697, .006), vec3f(.045 * side, -.999, -.02), legs);
  let e = select(vec3f(.65 * side, -.66, .385), vec3f(.026 * side, -.997, -.075), legs);
  let u = turnedBy(bones[k + first], d);
  let f = turnedBy(bones[k + first + 2u], e);
  var part = 0.;
  for (var j = 0u; j < 4u; j++) {
    let b = i.j[j];
    if (b == first || b == first + 2u || (!legs && b == 22u + s)) { part += i.w[j]; }
  }
  let trunk = turnedBy(bones[k], vec3f(0., -1., 0.));
  return vec3f(dot(n, f - u), select(0., dot(n, u - trunk), legs), part);
}
fn turnedBy(b: Bone, d: vec3f) -> vec3f { return normalize(vec3f(dot(b.r0.xyz, d), dot(b.r1.xyz, d), dot(b.r2.xyz, d))); }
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
  if ((slot == 10u || slot == 11u) && col.w > 9.5) { o.c = bending(i, o.n, slot == 11u); } // the colour is read again in fsP
  o.mat = 36u;
  let open = select(select(1., sat(i.n.w), slot > 9u && slot != 14u), 1. - sat(i.l.w), slot == 9u);
  o.e = vec2f(f32(slot) + .45 * open, col.w); // behind the point: how much sky it sees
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
/// the colour round about this spot of the photo, for hair
var<private> around: vec3f;
/// on a sleeve of a uniform: avatars.mjs has put those .2 further out
var<private> arm: bool;
/// what cloth it is, FABRIC in human/fabric.ts; how light it is in the photo; and what `bending` says; set in fsP
var<private> fabric: u32 = 0u; var<private> shadeOfPhoto: f32 = 0.; var<private> bend: vec3f = vec3f(0.);
/// the way along the limb, towards the shoulder or hip, on this surface
var<private> upLimb: vec3f;
@fragment fn fsP(i0: VO, @builtin(front_facing) ff: bool) -> FO {
  var i = i0;
  let high = vec2f(dpdx(i.l.y), dpdy(i.l.y));
  if (i.xn.x >= 0. && i.e.y > 9.5) { // a passer-by: ten times the fabric, the kind, and the light of the photo in what is left
    let all = i.e.y;
    let whole = floor(all + .5);
    fabric = u32(whole * .1);
    shadeOfPhoto = max(.004, (all - whole) * 2.5);
    i.e.y = whole - f32(fabric) * 10.;
    bend = i.c;
    i.c = folk[u32(i.xn.x + .5)].col[u32(i.e.x) - 8u].rgb;
  }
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
      if (i.e.x < 9.5 || (i.e.x > 13.5 && i.e.x < 14.5)) { around = pow(textureSampleLevel(tSkin, sR, i.uv, layer, 5.).rgb, vec3f(2.2)); }
      let a = cross(wy, i.n); let b = cross(i.n, wx);
      let t = a * ux.x + b * uy.x; let s = a * ux.y + b * uy.y;
      let size = 1. / sqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
      across = t * size; upward = s * size;
      if (fabric > 0u) {
        let g = (a * high.x + b * high.y) * sign(dot(cross(wx, wy), i.n));
        upLimb = g / max(length(g), 1e-9);
      }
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
var<private> calm: vec3f; /* the surface without its pores */ var<private> flesh: f32 = 0.; var<private> fluff: f32 = 0.; var<private> comb: vec4f = vec4f(0.);
/** pow() is not defined for negative numbers */ fn sq(x: f32) -> f32 { return x * x; }
/** What the sun does to people beyond the usual: skin glows red where the light ends, hair shines in bands, wool has a pale rim. sh: 1 = in the sun */
fn fleshLight(s: Sf, l: vec3f, v: vec3f, sun: vec3f, sh: f32) -> vec3f {
  if (flesh + fluff + comb.w <= 0. || sh <= 0.) { return vec3f(0.); }
  let nl = dot(s.n, l);
  let wrap = max(vec3f(0.), (vec3f(nl) + vec3f(.2, .13, .11)) / vec3f(1.2, 1.13, 1.11)) - sat(nl);
  var c = s.a * max(wrap, vec3f(0.)) * flesh * .8;
  // light that went in beside a pore comes out of it, red light most of all
  c += s.a * flesh * (sat(dot(calm, l)) - sat(nl)) * vec3f(.6, .3, .2);
  let h = normalize(v + l);
  let th = dot(comb.xyz, h);
  let low = th + .12; // light mirrored on a strand, and lower down what has been inside it and has its colour
  c += (vec3f(.03) * pow(max(0., 1. - th * th), 45.) + s.a * .8 * pow(max(0., 1. - low * low), 14.)) * comb.w * sat(nl + .2);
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
/// how much of this spot is reflecting tape, set by `police` and `courier`
var<private> tape: f32 = 0.;
/** Reflecting tape throws the light of the player's headlights back to where it comes from, which is where the camera is: far brighter than cloth, and
 *  also a little above the beam, where hardly any light falls. w: place in the city */
fn flare(w: vec3f) -> vec3f {
  let fw = vec3f(sin(F.car.w), -.035, cos(F.car.w));
  let d = w - F.car.xyz - vec3f(0., .643, 0.) - fw * 2.06;
  let d2 = dot(d, d);
  if (d2 > 6400.) { return vec3f(0.); }
  let ln = d * inverseSqrt(d2);
  let beam = sst(.6, .05, abs(ln.x * fw.z - ln.z * fw.x)) * sst(.22, .0, ln.y - fw.y) * step(0., dot(ln, fw));
  return vec3f(1., .93, .8) * beam * min(2400. / (d2 + 45.), 5.) * sat(1. - d2 / 6400.) * F.carI.x;
}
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
  tape = bright;
  return s;
}
/** The jacket of a courier: tape round the sleeves and across the chest and back, between black edges. */
fn courier(s0: Sf, l: vec3f, sleeve: bool, px: f32, wet: f32) -> Sf {
  var s = s0;
  let y = l.y - select(1.215, 1.19, sleeve);
  s.a = mix(s.a, vec3f(.012), hoop(y, -.021, .021, px));
  tape = hoop(y, -.0145, .0145, px);
  s.a = mix(s.a, vec3f(.5, .52, .53) * mix(1., .75, wet) * s0.ao, tape);
  s.r = mix(s.r, .4, tape);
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

/** The colour that a passer-by's cloth is dyed in, in place of that of the photo; bright: how light the photo is here. TAKES: which points it reaches */
fn dyed(a: vec3f, bright: f32, i: VO, kind: u32) -> vec3f {
  var takes = photo.a;
  if (kind == 2u) { takes = sst(.07, .03, bright); }
  if (kind == 3u) { takes = sst(.12, .25, bright); }
  if (kind == 4u) { takes = sst(.62, .4, bright) * sst(.8, .6, (a.r - a.b) / (a.r + .004)); }
  if (fabric == 6u) { takes = max(takes, max(sst(.07, .1, abs(i.l.x)), sst(1.12, 1.3, a.r / (a.g + .004)))); } // no stripes on the quilted jacket
  // cloth has less light and shadow of its own than the photo, which has some of the studio in it
  var r = min(bright / shadeOfPhoto, 6.);
  if (fabric == 6u) { r = mix(1., min(r, 1.3), photo.a); }
  let depth = array<f32, 7>(1., .8, .75, .8, 1., .7, .3)[min(fabric, 6u)];
  var c = i.c * shadeOfPhoto * pow(max(r, .02), depth);
  // worn denim and leather lose their colour where they are light
  if (fabric == 3u || fabric == 4u) {
    let l = dot(c, vec3f(.2126, .7152, .0722));
    c = mix(c, vec3f(l) * vec3f(.98, 1., 1.03), sat((r - 1.15) * .4) * .7);
  }
  return mix(a, c, takes);
}
/** Creases across a limb that bends, one after another: how much the cloth rises along the limb, and how deep it lies. d: from the joint, m */
fn creased(d: f32, wide: f32, apart: f32, around: f32, inner: f32) -> vec2f {
  let fan = d / (apart * mix(1.7, 1., sat(inner))); // they meet inside the joint and part towards the outside
  let p = (fan + vnoise(vec2f(around * 26., d * 17.)) * 1.5) * 6.2832;
  // no two are equally long or deep
  let k = sst(.06, .75, inner) * exp(-sq(d / wide)) * sst(.15, .75, vnoise(vec2f(around * 34. + 5., d * 31.)));
  return vec2f(cos(p), .5 - .5 * sin(p)) * k;
}
/** How cloth looks beyond its photo: folds where the limb bends, and what it is made of. */
fn tailored(s0: Sf, i: VO, top: bool, px: f32, wet: f32) -> Sf {
  var s = s0;
  let l = i.l;
  let y = l.y;
  let limb = !top || bend.z > .5;
  let around = atan2(l.x - sign(l.x) * select(0., select(.1, .22, top), limb), l.z);
  let there = sst(.02, .006, px);
  if (there > 0. && bend.z > .05) {
    var f = vec2f(0.);
    if (top) { f = creased(y - 1.15, .1, .034, around * .055, bend.x * 1.3) * bend.z; }
    else {
      f = creased(y - .51, .12, .042, around * .07, bend.x * 1.3) * bend.z;
      f += creased(y - .9 - abs(l.x) * .35, .05, .032, around * .09, bend.y * 1.3) * .7;
    }
    let much = select(1., .6, fabric == 2u) * there; // thick cloth folds less
    s.n = normalize(s.n + upLimb * f.x * .95 * much);
    s.ao *= 1. - .65 * f.y * much;
    s.a *= 1. - .35 * f.y * much;
  }
  let turn = 1. - sat(dot(s.n, toEye));
  switch fabric {
    case 2u: { // wool: hairs stand off it, so that it is pale at its edge and has no gloss
      s.r = .95; fluff = .7;
      s.a *= 1. + .55 * turn * turn * turn;
      let fine = sst(.004, .001, px);
      if (fine > 0.) { s.a *= mix(1., .84 + .32 * vnoise(vec2f(around * 55., y * 420.)), fine); }
    }
    case 3u: { // denim: slanting ribs
      s.r = .84;
      let fine = sst(.0016, .0005, px);
      if (fine > 0.) { s.a *= 1. + .13 * fine * sin((around * .08 + y) * 3900.); }
    }
    case 4u: { // leather: smooth, with a grain
      fluff = 0.;
      s.r = mix(.4, .24, wet);
      let fine = sst(.0025, .0008, px);
      if (fine > 0.) { s.r += .14 * fine * (vnoise(vec2f(around * 40., y * 330.)) - .5); }
    }
    case 5u: { s.r = .6; fluff = .1; }
    case 6u: { // down in quilted rows
      fluff = 0.;
      s.r = .62;
      let q = y / .068 + vnoise(vec2f(sin(around), cos(around)) * 1.7) * .14;
      let t = fract(q) * 2. - 1.;
      let pucker = vnoise(vec2f(around * 11. + floor(q + .5) * 3.7, 1.)) - .5; // the thread draws the cloth together
      s.n = normalize(s.n + upLimb * (t * abs(t) * .7 + pucker * .5 * sst(.3, 1., abs(t))) * there);
      s.ao *= 1. - .55 * sst(.72, 1., abs(t)) * there;
      s.a *= 1. - .22 * sst(.8, 1., abs(t)) * there;
    }
    default: { s.r = .84; }
  }
  // hems pick up what lies on the pavement
  if (!top && y < .2) {
    let high = y + (vnoise(vec2f(around * 3. + i.seed, y * 25.)) - .5) * .12;
    s.a = mix(s.a, vec3f(.085, .075, .062), sst(.17, .04, high) * .38 * fract(i.seed * 7.3));
  }
  s.a = min(s.a, vec3f(.8));
  return s;
}

/// the way strands go, set by `strands`
var<private> combed: vec3f;
/** Colour of hair under an open sky: strands hang down from the crown, and where they lie across the light from above there is a pale band. Which
 *  strands shine more is seen in the photo: those that are lighter than what is around them. */
fn strands(a: vec3f, n: vec3f) -> vec3f {
  let grey = vec3f(.2126, .7152, .0722);
  let streak = clamp(dot(a, grey) / (dot(around, grey) + .002), .3, 1.8);
  let down = vec3f(0., 1., 0.) - n * n.y;
  let steep = length(down);
  combed = normalize(down + across * (streak - 1.) * .12 + vec3f(1e-5));
  let t = dot(combed, normalize(toEye + vec3f(0., 1., 0.)));
  let band = pow(max(0., 1. - t * t), 9.) * sst(.1, .45, steep);
  return a * mix(.85, 1.1, sat(streak * .6)) + (a * .5 + .007) * band * streak;
}

/** Skin, hair and clothes from photos; k: slot, kind: of cloth, 0 = as it is. i.c: the colour it is dyed in, for cloth of brightness 1 */
fn pictured(s0: Sf, i: VO, k: u32, kind: u32, px: f32, wet: f32) -> Sf {
  var s = s0;
  let l = i.l;
  var a = pow(photo.rgb, vec3f(2.2));
  let bright = dot(a, vec3f(.2126, .7152, .0722));
  let deep = relief * select(1., .6, k == 9u);
  calm = s.n;
  s.n = normalize(s.n + (across * deep.x + upward * deep.y) / max(.35, sqrt(max(0., 1. - dot(relief, relief)))));
  s.n = normalize(s.n + toEye * max(0., select(.03, .2, k == 14u) - dot(s.n, toEye))); // what we see does not turn away
  // hollows are darker, and what light there is in them has met the cloth
  let sky = sat(fract(i.e.x) / .45);
  var shut = mix(vec3f(1.), mix(vec3f(.62), vec3f(1.), sky), .7);
  let turned = 1. - sat(dot(s.n, toEye));
  if (k == 9u) { // the head: the picture tells where hair is, and how oily the skin, see tools/people/hair.mjs
    let eye = i.c.x;
    let hair = (1. - sat(photo.a * 2.)) * (1. - eye);
    flesh = (1. - eye) * (1. - hair);
    s.r = mix(.66, .33, sat(photo.a * 2. - 1.));
    s.r = mix(s.r, .8, sq(turned) * .8); // down along a cheek and under a chin no sky is mirrored
    shut = mix(vec3f(.5, .3, .24), vec3f(1.), sst(0., .8, sky)); // light in a hollow of skin has gone through skin
    if (hair > .02) {
      a = mix(a, strands(a, calm), hair);
      comb = vec4f(combed, .45 * hair);
      s.r = mix(s.r, .88, hair);
      shut = mix(shut, vec3f(sst(-.2, .9, sky)), hair);
    }
    if (eye > .5) { // wet, in the shadow of the lid, and never as white as paper
      shut = vec3f(.96, .9, .85) * mix(.1, 1., max(sst(.2, .92, sky), sst(.001, .006, px))); // from afar an eye has too few corners to tell
      s.r = .1;
    }
  } else if (k == 12u) { // hands and bare arms
    flesh = 1.;
    s.r = mix(.52, .8, sq(turned) * .8);
    shut = mix(vec3f(.6, .38, .3), vec3f(1.), sky);
    if (kind == 8u || kind == 9u) { a = i.c * (.75 + bright); flesh = 0.; s.r = .4; shut = vec3f(mix(.73, 1., sky)); } // in gloves
  } else if (k == 14u) {
    s.r = .88;
    a = strands(a, calm);
    comb = vec4f(combed, .45);
  } else {
    if (fabric > 0u && kind > 0u) { a = dyed(a, bright, i, kind); } else if (kind > 0u) { a = mix(a, bright * i.c, photo.a); }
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
  if (fabric > 0u && k < 12u) { s = tailored(s, i, k == 10u, px, wet); }
  s.ao *= mix(.3, 1., sky);
  s.a *= shut;
  if (kind == 7u && (k == 10u || k == 11u)) { s = police(s, i.l, k - 8u, k == 10u && arm, bright, px, wet); }
  if (kind == 9u && k == 10u) { s = courier(s, i.l, arm, px, wet); }
  if (tape > 0.) {
    // small prisms under a clear film
    s.a *= mix(1., .86 + .28 * vnoise(vec2f(l.x * 900. + l.z * 700., l.y * 900.)), tape * sst(.0011, .0003, px));
    if (F.carI.x > 0.) { s.em += s.a * tape * flare(i.w); }
  }
  return s;
}

/** What people carry or put on, see human/extras.ts. kind: 4 umbrella, 5 knitted, 6 bag; its fraction tells the pattern. i.xn.y: what a part is made of */
fn carried(s0: Sf, i: VO, kind: u32, T: vec3f, B: vec3f, px: f32, wet: f32) -> Sf {
  var s = s0;
  let part = u32(i.xn.y + .5);
  let look = i.e.y - f32(kind);
  let shade = sat(fract(i.e.x) / .45);
  if (part == 1u) { // steel
    s.a = vec3f(.2, .205, .215); s.r = .4; s.m = .7;
    return s;
  }
  if (part == 2u) { // rubber or dark wood
    s.a = vec3f(.022, .019, .017); s.r = .38;
    return s;
  }
  if (kind == 4u) {
    s.r = .42;
    if (part == 3u) { return s; } // the case of a telephone
    let q = i.uv.x * 8.; // eight panels
    let f = fract(q);
    let pale = vec3f(.5, .47, .41);
    if (look > .3) { s.a = mix(s.a, pale, f32(u32(q) & 1u)); }
    else if (look > .1) { s.a = mix(s.a, pale, sst(-.004, .004, min(i.uv.y - .8, .94 - i.uv.y))); }
    let seam = min(f, 1. - f) * .4 * i.uv.y;
    s.a *= 1. - .3 * sst(.004 + px, .001, seam);
    s.a *= mix(.86, 1.06, vnoise(vec2f(q * 1.5, i.uv.y * 5.)));
    s.r = mix(.58, .24, wet);
    if (dot(i.n, toEye) < 0.) { // from below: some of the light of the sky comes through
      s.a = mix(s.a, sqrt(s.a) * s.a * 1.6, .5) * .6;
      s.n = i.n;
    }
    return s;
  }
  let dull = mix(1., .7, wet);
  if (kind == 5u) { // knitted in ribs
    if (look > .1) { s.a = mix(s.a, vec3f(.4, .38, .34), step(.62, fract(i.l.y * 21.))); }
    let rib = cos(i.l.x * 520.) * cos(i.l.z * 520.);
    let near = sst(.004, .001, px);
    s.a *= mix(.86, .74 + .26 * rib + .1 * vnoise(i.l.xy * 260.), near) * mix(.45, 1.05, shade) * dull;
    s.r = .9;
    fluff = .8;
    return s;
  }
  let hide = look > .1; // leather
  let worn = vnoise(vec2f(i.l.x * 31. + i.l.z * 17., i.l.y * 23.));
  s.a *= (.82 + .3 * worn) * mix(.45, 1.05, shade) * dull;
  s.r = select(.78, .36 + .16 * worn, hide);
  if (part == 4u) { s.a *= .72; return s; } // straps
  let e = vec2f(vnoise(i.l.xy * vec2f(24., 17.) + i.l.z * 9.), vnoise(i.l.zy * vec2f(24., 17.) + 5.)) - .5;
  s.n = normalize(s.n + (T * e.x + B * e.y) * select(.34, .16, hide));
  return s;
}

fn person(s0: Sf, i: VO, N: vec3f, T: vec3f, B: vec3f, wet: f32, px0: f32) -> Sf {
  var s = s0;
  let k = u32(i.e.x); let l = i.l; let ax = abs(l.x); let px = px0 * .6 + 1e-5; let kind = u32(i.e.y + .5); let near = sst(.006, .0015, px);
  if (k > 8u) { s = pictured(s, i, k, kind, px, wet); }
  else if (k < 8u && kind > 3u && kind < 7u) { s = carried(s, i, kind, T, B, px, wet); }
  else if (k == 4u) { // leather, rubber and steel, of shoes darker where the sole begins
    s.r = .42;
    if (l.y < .2) { s.r = select(.5, .27, kind == 8u); } // the guard polishes his boots
    if (l.y > 1.6) { s.n = normalize(s.n + toEye * max(0., .4 - dot(s.n, toEye))); } // the thin peak of the cap
    if (l.y < .2) { s.a *= mix(.72, 1., sst(.018, .034, l.y)); }
    s.a *= .93 + .12 * vnoise(vec2f(l.x * 90. + l.z * 70., l.y * 110.));
  } else if (k == 7u) { s.r = .82; s.a *= mix(.75, 1.02, sst(.0, .012, l.y)); }
  else if (k == 8u) { // the glass of a telephone: a page with a dark bar on top and lines of writing
    let q = i.uv;
    let line = step(.35, fract(q.x * 13.)) * step(abs(q.y - .5), .2 + .22 * h21(vec2f(floor(q.x * 13.), floor(i.xn.x + .5)))) * step(q.x, .86);
    s.a = vec3f(.02); s.r = .08;
    s.em = mix(vec3f(.62, .66, .72), vec3f(.16, .24, .4), max(line * .75, step(.9, q.x))) * (.42 + .4 * F.par.y);
  }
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
