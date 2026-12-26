// The ground of the airfield, part of streetGround in street.wgsl: runway, taxiways, aprons and mown grass, for ground whose corners bring .25, see tools/airfield.mjs.
struct Air { a: vec3f, r: f32, n: vec3f };
/** the northern end of the runway, its direction to the south, its length, and how far its middle lies west of the line on the map */
const RWY = vec2f(-8512.14, 1825.02); const RWY_U = vec2f(-.089787, .995961); const RWY_L = 3194.9; const RWY_MID = .6;
/** how much rubber lies on the runway: s metres from the end, t metres from the middle. Measured by eye on the orthophoto: more in the north and south thirds, hardly any at the ends */
fn rubber(s: f32, t: f32) -> f32 {
  let start = min(s, RWY_L - s);
  let k = sst(130., 420., start) * mix(.32, 1., sst(1250., 620., start));
  let lane = exp(-pow((abs(t) - 2.3) / 2.6, 2.)) + .35 * exp(-pow(t / 7., 2.));
  let streak = .45 + .75 * vnoise(vec2f(t * 4.2, s * .013)) + .35 * (vnoise(vec2f(t * 11., s * .045 + 7.)) - .5);
  return sat(k * lane * streak);
}
/** f: the ground fields at this spot; its last number is how far inside concrete it lies, less 2 m */
fn airGround(f: vec4f, g: vec2f, gx: vec2f, gy: vec2f, px: f32, dist: f32) -> Air {
  let q = g - RWY; let s = dot(q, RWY_U); let t = q.x * -RWY_U.y + q.y * RWY_U.x - RWY_MID;
  let big = vnoise(g * .021 + 11.); let mid = vnoise(g * .17 + 5.); let small = vnoise(g * 1.3 + 3.);
  let onRunway = band(30.2 - abs(t), px + .05) * step(-52., s) * step(s, RWY_L + 54.);
  let kC = band(f.a + 2. + (small - .5) * .05, px + .02);
  let kG = band(f.g + (small - .5) * .35 + (mid - .5) * .25, px + .1);
  let asph = tx(0, g / 4., gx / 4., gy / 4.);
  // asphalt: laid in lanes that differ a little, greyer with age; tar in the joints between some of them
  let lane = floor(t / 3.75); let tone = h21(vec2f(lane, 17.)) - .5;
  var a = asph.a * mix(vec3f(.082, .084, .088), vec3f(.118, .117, .114), sat(big * .8 + mid * .3)) * (1. + tone * .1 * onRunway);
  var r = mix(asph.r, .86, .4); var n = asph.n;
  let joint = abs(fract(t / 3.75 + .5) - .5) * 3.75; let sealed = step(.55, h21(vec2f(floor(t / 3.75 + .5), floor(s / 90.))));
  a = mix(a, vec3f(.028), line(joint, .035, px) * .7 * sealed);
  let across = abs(fract(s / 37. + .37 * h21(vec2f(lane, 3.))) - .5) * 37.; a = mix(a, vec3f(.03), line(across, .03, px) * .55 * step(.6, h21(vec2f(floor(s / 37.), lane))));
  if (onRunway > 0.) {
    a *= mix(1., mix(.8, 1.16, sst(2150., 2420., s + (mid - .5) * 4.)), onRunway); // the southern third was paved at another time and is paler
    let k = rubber(s, t) * onRunway; a = mix(a, vec3f(.024, .024, .026), k * .82); r = mix(r, .62, k);
    // grooves across the runway, 6 mm wide every 38 mm: only close by are they more than an even darkening
    if (dist < 22. && abs(t) < 22.) { let w = fract(s / .038); let show = sat(1.6 - px / .012) * onRunway; let cut = sst(.5, .42, abs(w - .5) + .34); a *= 1. - .5 * cut * show; n = normalize(vec3f(n.xy + RWY_U * (sst(.0, .16, w) - sst(.16, .3, w)) * .3 * cut * show, n.z)); }
  }
  if (kC > 0.) {
    // concrete slabs, 5 m square and in line with the runway, each a little different; joints filled with dark sealant
    let c = vec2f(s, t) / 5.; let id = floor(c); let e = (.5 - abs(fract(c) - .5)) * 5.; let h = h21(id + 31.); let old = sst(1990., 2140., s) * sst(420., 120., -t) * .7 + sst(60., 90., t);
    var b = mix(vec3f(.315, .313, .3), vec3f(.27, .258, .232), sat(old)) * (.9 + .16 * h) * mix(.9, 1.08, big) * mix(vec3f(1.), asph.a, .35) * mix(.93, 1.05, small);
    b *= 1. - .16 * sst(.5, .0, min(e.x, e.y)) * vnoise(g * .7 + 40.); // dirt gathers along the joints
    // broken and mended corners of old slabs
    let bad = step(.82, h21(id + 77.)) * sat(old); b = mix(b, vec3f(.13, .13, .13), bad * step(e.x + e.y, 1.1 + small * .8) * .7);
    // oil and fuel where aircraft stand, and grey tracks of tyres
    let drop = sst(.72, .86, vnoise(g * .42 + 60.) * .72 + vnoise(g * 2.1) * .3); b = mix(b, vec3f(.09, .083, .075), drop * .55 * sst(.45, .7, vnoise(g * .035 + 9.)));
    b *= 1. - .2 * sst(.55, .8, vnoise(vec2f(t * 1.6, s * .03) + 20.)) * sst(.4, .7, vnoise(g * .02 + 70.));
    b = mix(b, vec3f(.07, .068, .065), sat(line(e.x, .03, px) + line(e.y, .03, px)) * .85);
    a = mix(a, b, kC); r = mix(r, .82, kC); n = normalize(mix(n, vec3f(asph.n.xy * .35, asph.n.z), kC));
  }
  // a rim of soil and washed-out gravel, then mown grass: paler and drier than a lawn, with bare spots, cut in lanes along the runway
  let rim = sst(-.7, .1, f.g + (small - .5) * .5) * (1. - kG); a = mix(a, vec3f(.13, .115, .085) * asph.a, rim * .55);
  if (kG > 0.) {
    let gr = tx(5, g / 2.5, gx / 2.5, gy / 2.5); let dry = sat(big * .9 + (vnoise(g * .31 + 90.) - .5) * .7); let cut = sst(-.25, .25, sin(t * .7854)) * .1;
    var b = gr.a * mix(vec3f(.074, .118, .032), vec3f(.13, .14, .054), dry) * mix(.82, 1.16, vnoise(g * 2.9)) * (.95 + cut);
    b = mix(b, vec3f(.16, .13, .09) * asph.a, sst(.74, .86, mid * .5 + vnoise(g * .055 + 33.) * .6) * .6);
    a = mix(a, b, kG); r = mix(r, .95, kG); n = mix(n, gr.n, kG);
  }
  return Air(a, r, n);
}
