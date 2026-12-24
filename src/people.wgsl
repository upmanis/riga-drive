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
fn person(s0: Sf, i: VO, N: vec3f, T: vec3f, B: vec3f, wet: f32, px0: f32) -> Sf {
  var s = s0; let k = u32(i.e.x + .5); let l = i.l; let ax = abs(l.x); let px = px0 * .6 + 1e-5; let id = u32(i.xn.x + .5); let kind = u32(i.e.y + .5); let near = sst(.006, .0015, px);
  if (k == 0u) { // skin; uv.y: 0 man, 1 woman, 2 bearded man
    s.r = .5; s.a *= mix(1., .94 + .12 * vnoise(vec2f(l.x * 260. + l.z * 190., l.y * 240.)), near);
    if (l.y > 1.49 && l.z > .03) {
      let woman = sst(.8, 1., i.uv.y) * sst(1.2, 1., i.uv.y); let warm = i.c * vec3f(.95, .55, .47);
      s.a = mix(s.a, warm, .3 * sst(.024, .004, length(vec2f(ax - .043, (l.y - 1.597) * 1.1))) + .22 * sst(.014, .004, length(vec2f(l.x, l.y - 1.6)))); // cheeks and nose
      let beard = i.e.y * (1. - woman); if (beard > .02) { let jaw = max(sst(1.578, 1.556, l.y + sst(.035, .062, ax) * -.022), sst(.0, .006, .007 - abs(l.y - 1.571 + ax * .25)) * sst(.034, .026, ax)); let grain = vnoise(vec2f(l.x * 900., l.y * 700. + l.z * 500.)); s.a = mix(s.a, mix(hair, i.c * .3, .25) * (.7 + .6 * grain), jaw * beard * mix(.85, 1., grain)); }
      let m = l.y - 1.5525 - ax * ax * 3.; let lip = sst(1., .8, length(vec2f(ax / .0235, m / select(.0085, .0075, m > 0.)))); s.a = mix(s.a, i.c * mix(vec3f(.78, .5, .46), vec3f(.72, .28, .28), woman), lip * .9); s.a *= 1. - .6 * stroke(m, .0007, px) * sst(.024, .018, ax); s.r = mix(s.r, .35, lip);
      s.a *= 1. - .55 * sst(.0032, .0012, length(vec2f(ax - .0065, (l.y - 1.5862) * 1.3))) * step(l.y, 1.5895); // nostrils
      let q = vec2f(ax - .0315, l.y - 1.6325); let u = clamp(q.x / .0145, -1., 1.); let top = .0062 * (1. - u * u) + u * .0012; let low = -.0046 * (1. - u * u) + u * .0012; let inside = sst(-px, px, min(top - q.y, q.y - low)) * step(abs(q.x), .0145);
      let r = length(q - vec2f(0., .0004)); let tone = h21(vec2f(f32(id), 3.7)); let iris = select(select(vec3f(.05, .022, .01), vec3f(.09, .16, .22), tone > .45), vec3f(.08, .11, .05), tone > .85); var eye = vec3f(.5, .47, .44) * (.75 + .25 * sst(.014, .004, abs(q.x))); eye = mix(eye, iris * (.7 + 60. * r), sst(.0058 + px, .0052 - px, r)); eye = mix(eye, vec3f(.004), sst(.0026 + px, .0021 - px, r)); eye *= mix(.55, 1., sst(.0, .0028, top - q.y));
      s.a *= 1. - .3 * sst(.011, .002, abs(q.y - .006)) * sst(.02, .012, abs(q.x)); s.a = mix(s.a, eye, inside); s.r = mix(s.r, .12, inside);
      s.a *= 1. - mix(.7, .88, woman) * stroke(q.y - top, mix(.0007, .0011, woman), px) * sst(.0165, .014, abs(q.x)); s.a *= 1. - .25 * stroke(q.y - top - .0034, .0006, px) * step(abs(q.x), .014);
      let b = l.y - 1.6535 - .0035 * (1. - pow(abs((ax - .036) / .022), 2.)); let brow = sst(.0215, .017, abs(ax - .0335)) * stroke(b, mix(.0032, .002, woman) * mix(1., .6, sst(.03, .055, ax)), px + .0008); s.a = mix(s.a, mix(hair, i.c * .2, .35), brow * .85);
    }
  } else if (k == 1u) { let a = atan2(l.x, l.z + .001); let strand = vnoise(vec2f(a * 46., l.y * 9.)) * .6 + vnoise(vec2f(a * 130., l.y * 16.)) * .4; s.a *= mix(.95, .55 + .85 * strand, near); s.n = normalize(s.n + T * (strand - .5) * .5 * near); s.r = .42; }
  else if (k == 4u) { s.r = .38; let lace = step(.02, l.z) * step(l.z, .1) * step(l.y, .13); if (lace > 0.) { let c = abs(ax - .105); s.a *= 1. - .35 * stroke(fract(l.z * 75.) - .5, .2, px * 75.) * sst(.02, .016, c) * near; } }
  else if (k == 7u) { s.r = .8; }
  else if (k == 8u) { s.r = .08; s.em = vec3f(.5, .62, .8) * (.35 + .4 * F.par.y); }
  else if (k == 2u && kind == 5u && vest(l, i.uv.x > 2.5) < 0.) { let d = vest(l, i.uv.x > 2.5); s.a = bare * (.94 + .12 * vnoise(vec2f(l.x * 260. + l.z * 190., l.y * 240.))) * (1. - .3 * sst(.007, 0., -d)); s.r = .5; } // skin beside a sleeveless shirt, darker under its edge
  else { // cloth: folds, the weave, seams and fastenings
    let q = vec2f(l.x * 9. + l.z * 7., l.y * 5.); let fold = vnoise(q) * .6 + vnoise(q * 2.7 + 5.) * .4; s.a *= mix(.84, 1.08, fold) * mix(1., .75, wet); s.r = .86; s.n = normalize(s.n + (T * (vnoise(q * 1.7 + 3.) - .5) + B * (vnoise(q * 1.7 + 9.) - .5)) * .34);
    let c = vec2f(atan2(l.x - sign(l.x) * select(0., .1, k == 3u || ax > .2), l.z) * .12, l.y); // round the body, and up
    if (kind == 1u) { let fade = sst(.09, .0, abs(l.y - .68)) * .5 + sst(.08, .0, abs(l.y - .5)) * .35; s.a = mix(s.a, s.a * 1.7 + .012, fade * sst(-.02, .06, l.z)); s.a *= mix(1., .8 + .4 * vnoise(vec2f((c.x + c.y) * 900., (c.x - c.y) * 160.)), near); s.a *= 1. - .35 * stroke(l.z, .0012, px) * step(.1, ax); }
    else if (kind == 2u) { let w = abs(fract(c.x * 130.) - .5) * 2.; s.a *= mix(1., .68 + .45 * w, near); s.n = normalize(s.n + T * (fract(c.x * 130.) - .5) * .7 * near); }
    else if (kind == 3u) { s.a *= mix(1., .72 + .56 * vnoise(c * 620.), near); }
    else if (kind == 4u) { let g = abs(fract(c * vec2f(17., 17.)) - .5); s.a = mix(s.a, vec3f(.36, .34, .3), .55 * sst(.16, .13, g.x) + .0); s.a *= 1. - .5 * sst(.16, .13, g.y); }
    if (kind == 5u) { s.a = mix(s.a, i.c * mix(1., .75, wet), .6); let d = vest(l, i.uv.x > 2.5); s.a *= 1. - .25 * stroke(d - .011, .0009, px) - .3 * stroke(l.y - .888, .0009, px); let front = sst(.03, .07, l.z); s.a *= 1. - front * (.2 * exp(-pow((l.y - 1.292 - .02 * sat(ax / .1 - .6)) / .011, 2.)) * sst(.17, .13, ax) + .14 * exp(-pow(l.x / .008, 2.)) * sst(1.0, 1.08, l.y) * sst(1.42, 1.36, l.y) + .1 * (exp(-pow((l.y - 1.215) / .007, 2.)) + exp(-pow((l.y - 1.142) / .007, 2.)) + exp(-pow((l.y - 1.069) / .007, 2.))) * sst(.075, .055, ax)); s.r = .8; } // the chest and belly under it; stretched: few folds; a seam along its edges
    else if (kind == 6u) { s.r = .82; let mid = mix(mix(-.015, .012, sst(.3, .5, l.y)), -.003, sst(.5, .85, l.y)); if (ax > .115) { let q = l.z - mid; s.a = mix(s.a, trim * mix(1., .75, wet), max(stroke(q, .0052, px), stroke(abs(q) - .0185, .0052, px))); } } // three white stripes down the outside of each leg
    if (k == 2u && kind != 5u && l.z > .02 && ax < .16) { // the front of what is worn on top; uv.x tells how it is done up
      let up = l.y; if (i.uv.x > .5 && i.uv.x < 1.5) { s.a *= 1. - .65 * stroke(l.x, .0035, px); s.a = mix(s.a, vec3f(.3), stroke(l.x, .0011, px) * .7); }
      else if (i.uv.x > 1.5 && i.uv.x < 2.5) { s.a *= 1. - .5 * stroke(l.x + .045, .0014, px); let b = vec2f(l.x - .005, (fract(up / .115) - .5) * .115); if (up > .75 && up < 1.42) { let d = length(b); s.a = mix(s.a, vec3f(.02, .017, .014), sst(.0115 + px, .0105 - px, d)); s.r = mix(s.r, .35, step(d, .011)); } }
      if (i.uv.x > .5) { let t = (up - .94) / .13; if (t > 0. && t < 1.) { s.a *= 1. - .5 * stroke(ax - .115 + t * .035, .0018, px); } } }
  }
  if (gore > 0.) { let f = vnoise(vec2f(l.x * 9. + l.z * 7., l.y * 5.)); s.a = mix(s.a, mix(vec3f(.1, .005, .005), vec3f(.04, .002, .002), gore * f), gore * .96); s.r = mix(s.r, .2, gore); s.em *= 1. - gore; }
  return s;
}
