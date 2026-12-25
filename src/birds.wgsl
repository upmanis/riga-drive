// Birds: how they are posed, and what they are painted like; follows scene.wgsl in the same module.
// The shapes are in bird-model.ts, what the birds do is in birds.ts.
struct Bird {
  at: vec4f,   // place of the feet, and the way it looks
  turn: vec4f, // nose up, left side up, how far the wings are open, size
  wing: vec4f, // angle of the arm, angle of the hand, how wide the tail is spread, a random number
  head: vec4f, // up, forward, nod, look aside
  legs: vec4f, // step, drawn up, flattened by a wheel, blood
};
const FLOCK = 760u; // BIRDS + FEATHERS in birds.ts: this picture's, then those of the last one
@group(1) @binding(9) var<storage, read> birds: array<Bird>;
/** joints of pigeon and gull, as in bird-model.ts: shoulder and length from there to the wrist; hip; head; middle of the body */
const SHOULDER = array<vec4f, 3>(vec4f(.034, .158, .032, .1302), vec4f(.042, .252, .05, .2646), vec4f(0.));
const HIP = array<vec3f, 3>(vec3f(.021, .1, -.006), vec3f(.026, .165, -.004), vec3f(0.));
const HEAD = array<vec3f, 3>(vec3f(0., .243, .094), vec3f(0., .35, .142), vec3f(0.));
const MIDDLE = array<vec3f, 3>(vec3f(0., .135, 0.), vec3f(0., .22, 0.), vec3f(0.));

struct Posed { p: vec3f, n: vec3f };
/** turns y towards z: nose down for a > 0 */
fn nod(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
/** turns x towards y: the left side up */
fn bank(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
/** turns z towards x */ fn face(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }

/** Puts one corner of a bird where it belongs in the world. */
fn perch(i: VI, k: u32) -> Posed {
  let b = birds[k];
  let e = vec4u(i.e * 255. + .5);
  let kind = min(e.z, 2u);
  let open = b.turn.z;
  let side = select(-1., 1., i.p.x >= 0.);
  var p = i.p;
  var n = i.n.xyz;
  var tilt = 1.;
  switch e.x {
    case 0u: { // body, bending towards the head
      let w = i.e.y;
      let h = HEAD[kind];
      p = h + face(nod(p - h, b.head.z * w), b.head.w * w) + vec3f(0., b.head.x, b.head.y) * w;
      n = face(nod(n, b.head.z * w), b.head.w * w);
    }
    case 1u: { p.x *= 1. + b.wing.z * i.e.y; p.y -= b.wing.z * abs(i.p.x) * .1; }
    case 2u: { // folded wings vanish into the body while the others open
      let m = MIDDLE[kind];
      p = mix(p, m, sat(open * 2.5));
    }
    case 3u: {
      let s = SHOULDER[kind];
      let m = vec3f(side, 1., 1.);
      var q = p * m - s.xyz;
      var o = n * m;
      let bend = b.wing.y * i.e.y;
      q = bank(q - vec3f(s.w, 0., 0.), bend) + vec3f(s.w, 0., 0.);
      q = bank(q, b.wing.x);
      o = bank(o, bend + b.wing.x);
      q.z -= (1. - open) * q.x * .9; // half open, a wing points backwards
      q.x *= open;
      p = mix(MIDDLE[kind], (q + s.xyz) * m, sat(open * 12.));
      n = o * m;
    }
    case 4u: { // legs stay upright while the body leans over them, and are drawn up in the air
      let h = HIP[kind] * vec3f(side, 1., 1.);
      let a = b.legs.x * side - b.legs.y * 1.75;
      p = h + nod(p - h, -a) * vec3f(1., 1., mix(1., .8, b.legs.y));
      n = nod(n, -a);
      tilt = b.legs.y;
    }
    default: {}
  }
  p *= vec3f(1. + b.legs.z * .3, 1., 1. + b.legs.z * .2);
  let m = MIDDLE[kind];
  p = face(bank(nod(p - m, -b.turn.x * tilt), b.turn.y), b.at.w);
  p.y *= 1. - b.legs.z * .72; // flat on the road, however it lies
  return Posed((p + m) * b.turn.w + b.at.xyz, face(bank(nod(n, -b.turn.x * tilt), b.turn.y), b.at.w));
}
@vertex fn vsBird(i: VI) -> VO {
  var o: VO;
  let q = perch(i, i.at);
  let b = birds[i.at];
  o.pos = V.m * vec4f(q.p, 1.);
  o.w = q.p;
  o.n = normalize(q.n);
  o.uv = i.uv;
  o.c = vec3f(.5);
  o.mat = 41u;
  o.e = vec2f(floor(i.e.w * 255. + .5), i.e.y);
  o.seed = b.wing.w;
  o.l = i.p;
  o.xn = vec2f(b.legs.w, floor(i.e.z * 255. + .5));
  o.scl = vec2f(1.);
  o.cur = (F.vpNJ * vec4f(q.p, 1.)).xyw;
  o.prev = (F.prevVP * vec4f(perch(i, i.at + FLOCK).p, 1.)).xyw;
  return o;
}
@vertex fn vsBirdDepth(i: VI) -> @builtin(position) @invariant vec4f { return V.m * vec4f(perch(i, i.at).p, 1.); }

/** thin lines between feathers that lie side by side; n of them over q from 0 to 1 */
fn quills(q: f32, n: f32, px: f32) -> f32 { return 1. - sst(.36, .5, abs(fract(q * n) - .5)) * sat(1.3 - px * n * 1.5); }
/** the small round feathers of a body, like tiles on a roof: 0 at their edges */
fn scales(q: vec2f) -> f32 {
  let r = floor(q.y);
  let c = vec2f(fract(q.x + .5 * (r % 2.)) - .5, fract(q.y));
  return sst(.62, .4, length(c * vec2f(1., .55) + vec2f(0., .05)));
}

fn pigeon(paint: u32, i: VO, N: vec3f, v: vec3f, below: bool, near: f32, fine: f32) -> vec4f {
  let t = i.uv.y;
  let u = i.uv.x;
  let hue = h21(vec2f(i.seed * 91., 3.));
  let dark = mix(.8, 1.12, h21(vec2f(i.seed * 57., 8.)));
  let checked = step(.68, hue);
  let grey = vec3f(.2, .225, .262) * dark;
  let pale = mix(vec3f(.33, .352, .385), vec3f(.17, .185, .21), checked * .75) * dark;
  let black = vec3f(.022, .023, .028);
  switch paint {
    case 0u: {
      let head = sst(.62, .72, t);
      var c = mix(grey, vec3f(.095, .11, .14) * dark, head);
      c = mix(c, vec3f(.62, .64, .66), sst(.3, .16, t) * sst(.03, .1, t) * sst(.55, .3, u)); // the white rump
      let neck = sst(.4, .5, t) * sst(.71, .62, t);
      let turn = sat(dot(N, v)) + (vnoise(i.l.xy * 60.) - .5) * .25;
      let shine = mix(vec3f(.15, .075, .145), vec3f(.055, .135, .095), sst(.35, .75, turn));
      return vec4f(mix(c, shine, neck * .75) * mix(1., .82 + .22 * scales(vec2f(u * 13., t * 34.)), near * (1. - head)), mix(.75, .36, neck));
    }
    case 1u: { // two black bars across the folded wing, and dark flight feathers behind them
      let q = t + (u - .5) * .16;
      var c = pale;
      c = mix(c, black, sst(.03, .016, abs(q - .47)) * sst(.12, .3, u) + sst(.034, .02, abs(q - .6)) * step(.05, u));
      c = mix(c, black * 1.6, sst(.7, .76, q));
      if (checked > .5) { // dark spots, narrow in front and wide behind, one in two feathers
        let row = q * 13.;
        let spot = abs(fract(u * 4. + floor(row) * .5) - .5) * 1.6 + .34 * (1. - fract(row));
        c = mix(c, black * 2.2, sst(.5, .36, spot) * sst(1., .9, fract(row)) * sst(.62, .5, q) * .85);
      }
      return vec4f(c * mix(1., .8 + .25 * scales(vec2f(u * 6., t * 17.)), near * step(t, .62)), .7);
    }
    case 2u: {
      if (below) { return vec4f(mix(vec3f(.5, .52, .54), vec3f(.2, .21, .23), sst(.75, .95, t) + sst(.75, 1., u) * .6) * mix(1., fine, .35), .8); }
      var c = mix(pale, grey * .55, sst(.42, .75, u) * sst(.25, .5, t));
      let arm = sst(.5, .4, u);
      c = mix(c, black, arm * (sst(.05, .03, abs(t - .5)) * sst(.0, .12, u) + sst(.055, .035, abs(t - .74))));
      c = mix(c, black * 1.8, sst(.9, .96, t) * .7);
      return vec4f(c * mix(1., fine, sst(.3, .45, t) * .55), .7);
    }
    case 3u: { return vec4f(mix(vec3f(.17, .19, .22), black, sst(.72, .78, t)) * mix(1., fine, .5), .75); }
    case 4u: { return vec4f(mix(vec3f(.6, .57, .54), vec3f(.05, .045, .045), sst(.3, .42, t + u * .25)), .45); } // a white cere above a dark bill
    case 5u: { return vec4f(vec3f(.42, .075, .07) * (.8 + .3 * quills(t, 9., .02)), .6); }
    case 6u: { return vec4f(select(select(vec3f(.55, .13, .02), vec3f(.18, .17, .17), u > .82), vec3f(.004), u < .45), .08); }
    default: { return vec4f(mix(vec3f(.42, .44, .47), vec3f(.2, .22, .25), h21(vec2f(i.seed * 13., 1.))) * mix(.8, 1., sst(.02, .06, abs(u - .5))), .85); }
  }
}

fn gull(paint: u32, i: VO, below: bool, near: f32, fine: f32) -> vec4f {
  let t = i.uv.y;
  let u = i.uv.x;
  let white = vec3f(.8, .81, .82);
  let mantle = vec3f(.5, .535, .575) * mix(.92, 1.08, h21(vec2f(i.seed * 57., 8.)));
  let black = vec3f(.018, .018, .02);
  switch paint {
    case 0u: {
      let back = sst(.42, .3, u) * sst(.13, .2, t) * sst(.45, .38, t);
      return vec4f(mix(white, mantle, back) * mix(1., .93 + .08 * scales(vec2f(u * 13., t * 34.)), near), .8);
    }
    case 1u: { // pale grey, a white edge, then the black tip with its white spots
      let q = t + (u - .5) * .08;
      var c = mix(mantle, white, sst(.62, .65, q) * sst(.72, .69, q) + sst(.86, .95, u) * step(q, .7));
      c = mix(c, black, sst(.71, .73, q));
      c = mix(c, white, sst(.018, .01, abs(q - .81)) * step(.35, u) + sst(.018, .01, abs(q - .9)) * step(.35, u));
      return vec4f(c * mix(1., .9 + .12 * scales(vec2f(u * 6., t * 17.)), near * step(t, .62)), .75);
    }
    case 2u: {
      var c = select(mantle, white, below);
      c = mix(c, white, sst(.86, .92, t) * sst(.85, .7, u) + sst(.07, .03, t)); // white edges
      let tip = sst(.78, .82, u - (t - .5) * .1);
      c = mix(c, black, tip);
      c = mix(c, white, tip * sst(.028, .018, abs(u - .93)) * step(t, .75));
      return vec4f(c * mix(1., fine, sst(.25, .45, t) * .28), .75);
    }
    case 3u: { return vec4f(white * mix(1., fine, .2), .8); }
    case 4u: {
      let spot = length(vec2f((t - .68) * 1.3, (u - .85) * .5)); // red near the tip
      return vec4f(mix(vec3f(.72, .46, .06), vec3f(.55, .05, .02), sst(.17, .1, spot)), .35);
    }
    case 5u: { return vec4f(vec3f(.55, .25, .22) * (.85 + .2 * quills(t, 8., .02)), .55); }
    case 6u: { return vec4f(select(select(vec3f(.62, .53, .25), vec3f(.5, .2, .06), u > .85), vec3f(.004), u < .42), .08); }
    default: { return vec4f(white * mix(.85, 1., sst(.02, .06, abs(u - .5))), .85); }
  }
}

/** what a bird is made of, called by `shade` */
fn plumage(s0: Sf, i: VO, N: vec3f, v: vec3f, wet: f32, px: f32) -> Sf {
  var s = s0;
  let paint = u32(i.e.x + .5);
  let sheet = paint == 2u || paint == 3u || paint == 7u;
  let below = sheet && dot(N, v) < 0.; // thin feathers are seen from both sides
  if (below) { s.n = -N; }
  let near = sst(.004, .0012, px);
  let across = select(i.uv.x, i.uv.y, paint == 7u);
  let fine = mix(.55, 1., quills(across, select(26., 12., paint == 3u), px * select(4., 14., paint == 3u)));
  // a feather that flies off has the colour of its bird: a pigeon's number is below 1, a gull's above
  let white = i.xn.y > .5 && (i.xn.y < 1.5 || i.seed > 1.);
  var c: vec4f;
  if (white) { c = gull(paint, i, below, near, fine); } else { c = pigeon(paint, i, normalize(s.n), v, below, near, fine); }
  s.a = c.rgb * mix(1., .72, wet * .7);
  s.r = mix(c.a, .5, wet * .4);
  if (i.xn.x > 0. && paint != 6u) {
    let n = vnoise(i.l.xz * 55. + i.l.y * 47.) * .65 + vnoise(i.l.zy * 150. + i.l.x * 90.) * .35;
    let wing = f32(paint == 1u || paint == 2u); // most of it on the body, a few drops on the wings
    let g = sst(.5, .42, n + (1. - i.xn.x) * .22 + wing * .12);
    s.a = mix(s.a, vec3f(.085, .004, .004), g * .95);
    s.r = mix(s.r, .22, g);
  }
  return s;
}
