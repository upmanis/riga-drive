// Surfaces: what a material is made of, painted textures, dirt and rain on them.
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
/// the same without its slopes, for what is far enough away
fn txFar(layer: i32, uv: vec2f, dx: vec2f, dy: vec2f) -> Tx {
  let fine = F.res.x / F.out.x;
  let A = textureSampleGrad(tA, sR, uv, layer, dx * fine, dy * fine);
  return Tx(A.rgb * 2., A.a, vec3f(0., 0., 1.));
}
fn weather(uv: vec2f, y: f32, wet: f32) -> vec3f {
  let big = sat(vnoise(uv * .16 + .3) * .7 + vnoise(uv * .61 + 9.) * .5);
  let zone = sst(.5, .74, vnoise(uv * vec2f(.31, .07) + 11.));
  var run = 0.;
  if (zone > 0.) { run = sst(.5, .85, vnoise(vec2f(uv.x * 5.3, uv.y * .22)) * .6 + vnoise(vec2f(uv.x * 17., uv.y * .5)) * .4) * zone; }
  var foot = 0.;
  if (y < 1.96) { foot = sst(1.5, .1, y + (vnoise(vec2f(uv.x * 1.9, 3.)) - .5) * .9); }
  let mot = vnoise(uv * 3.1);
  // splashes and soot of the street: darkest just above the pavement, with an edge that is never level
  var splash = 0.;
  if (y < 1.2) { splash = sst(.75, .0, y + (vnoise(vec2f(uv.x * 1.3, 8.)) - .5) * .5 + (vnoise(uv * 6.) - .5) * .25); }
  let laid = vnoise(uv * vec2f(.23, .31) + 50.); // plaster that was laid again
  var mended = step(.64, laid) * .5;
  if (abs(laid - .64) < .026) { mended = sst(.63, .65, laid + (vnoise(uv * 5.) - .5) * .03) * .5; } // only its edge is rough
  return mix(vec3f(.93, .92, .9), vec3f(1.05), big) * mix(vec3f(1.), vec3f(.76, .735, .69), run * .55) * mix(vec3f(1.), vec3f(.74, .71, .66), foot * .7) *
    mix(.965, 1.03, mot) * mix(vec3f(1.), vec3f(.66, .64, .6), splash * .75) * mix(vec3f(1.), vec3f(1.05, 1.045, 1.03), mended) * mix(1., .86, wet * sst(5., .0, y));
}
/// Soot under cornices and streaks under sills. k: 1 right under the ledge, fading to 0 below it, baked by soil() in tools/detail.mjs
/// at: place in the city, no two houses are as dirty
fn drips(uv: vec2f, k: f32, at: vec2f) -> vec3f {
  if (k <= .01) { return vec3f(1.); }
  let run = vnoise(vec2f(uv.x * 5.7, uv.y * .3)) * .55 + vnoise(vec2f(uv.x * 17., uv.y * .6)) * .45;
  let streak = sst(.0, .4, k + run - 1.05);
  let old = mix(.35, 1.1, vnoise(at * .05 + 7.));
  return mix(vec3f(1.), vec3f(.62, .595, .56), sat((streak * .65 + k * k * .4) * old));
}
/// The foot of a wall: splashes, dust and the shade of the corner, darkest where it meets the pavement
fn footing(uv: vec2f, y: f32) -> f32 {
  let edge = y + (vnoise(vec2f(uv.x * 2.3, 5.)) - .5) * .22;
  return mix(.66, 1., sst(-.02, .5, edge)) * mix(.88, 1., sst(.2, 1.7, edge));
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
