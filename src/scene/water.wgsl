// Water (material 16), and the ground beside it. e.x: how open it lies to the wind, from 0, the canal and the ponds, to 1, the river. e.y: 1 at its edge, 0 from 4 m on.
// The waves are a picture, see waveMap in texgen.wgsl, laid over the water in three sizes. Those larger than a pixel tilt the surface; those that are smaller, as nearly all
// are far away, spread the reflection up and down instead. So distant water neither flickers nor turns flat, and lights and towers become long streaks.
const WIND = vec2f(.78, .626); // the way the waves run
struct Ripple { slope: vec2f, rest: f32 }; // how the surface is tilted here, and the variance of what is too small to see
/// patches of rough and of smooth water, 0 to 1. wide: metres to the next pixel; what is finer than that is left out
fn gusts(p: vec2f, wide: f32) -> f32 {
  let t = F.cam.w;
  let q = vec2f(dot(p, WIND), dot(p, vec2f(-WIND.y, WIND.x)));
  let big = vnoise(q * vec2f(.0065, .017) - vec2f(t * .012, 0.));
  let mid = vnoise(q * vec2f(.021, .06) - vec2f(t * .04, 3.) + big * 2.);
  var o = big * .55 + mid * .45;
  let near = sst(9., 2., wide);
  if (near > 0.) { o += (vnoise(q * vec2f(.09, .31) - vec2f(t * .16, 7.) + mid * 2.) - .5) * .3 * near; }
  return sst(.36, .62, o);
}
/// the waves at p. gx, gy: how far it is to the next pixel; open: see e.x
fn ripples(p: vec2f, gx: vec2f, gy: vec2f, open: f32) -> Ripple {
  const SIZE = array<f32, 3>(33., 9.7, 2.7); // metres until each repeats; its longest waves are a third of that
  const TURN = array<f32, 3>(-.3, .42, -.08);
  const RIVER = array<f32, 3>(.024, .040, .036); // how steep each is
  const CALM = array<f32, 3>(0., .0036, .0046);
  let t = F.cam.w;
  let blow = mix(mix(.55, .3, open), 1.25, gusts(p, max(length(gx), length(gy))));
  // a pixel far away covers a long thin strip of water; the sampler need not go along it in more than four steps
  let fx = normalize(gx + vec2f(1e-9, 0.)) * max(length(gx), length(gy) * .25);
  let fy = normalize(gy + vec2f(0., 1e-9)) * max(length(gy), length(gx) * .25);
  var o = Ripple(vec2f(0.), 0.);
  for (var k = 0; k < 3; k++) {
    let steep = mix(CALM[k], RIVER[k], open) * blow;
    if (steep < .0004) { continue; }
    let c = cos(TURN[k]);
    let s = sin(TURN[k]);
    let ax = vec2f(WIND.x * c - WIND.y * s, WIND.x * s + WIND.y * c) / SIZE[k];
    let ay = vec2f(-ax.y, ax.x);
    let q = vec2f(dot(p, ax), dot(p, ay)) - vec2f(t * .42 / sqrt(SIZE[k]), f32(k) * .37);
    let c4 = textureSampleGrad(tA, sR, q, 12, vec2f(dot(fx, ax), dot(fx, ay)), vec2f(dot(fy, ax), dot(fy, ay)));
    let w = vec3f(c4.rg * 6. - 3., c4.b * 9.);
    o.slope += (ax * w.x + ay * w.y) * SIZE[k] * steep;
    o.rest += max(w.z - dot(w.xy, w.xy), 0.) * .5 * steep * steep;
  }
  return o;
}
/// where the mirror image shows what is seen from w in direction r; z: 1 inside the picture, 0 outside
fn mirrorAt(w: vec3f, r: vec3f, reach: f32) -> vec3f {
  let q = w + r * reach;
  let c = F.mirrorVP * vec4f(q - 2. * (dot(F.mirror.xyz, q) + F.mirror.w) * F.mirror.xyz, 1.);
  if (c.w < .1) { return vec3f(0.); }
  let uv = c.xy / c.w * vec2f(.5, -.5) + .5;
  let e = min(uv, 1. - uv);
  return vec3f(clamp(uv, vec2f(.002), vec2f(.998)), sst(-.04, .0, min(e.x, e.y))); // a little past its edge what is at the edge will do: the camera may have turned since
}
/// is this spot in the sun? One look for each picture, which is enough for a surface that shows its own colour so little
fn shadeOn(w: vec3f, fp: vec2f) -> f32 {
  if (F.sunCol.a < .01 || F.sun.w == 0.) { return 1.; }
  let a = h21(fp + F.carI.w * 5.588) * 6.283;
  for (var c = 0; c < 3; c++) {
    let q = F.shadow[c] * vec4f(w + vec3f(0., .03 + .05 * f32(c * c), 0.), 1.);
    if (max(abs(q.x), abs(q.y)) < .95) {
      return textureSampleCompareLevel(tShadow, sS, q.xy * vec2f(.5, -.5) + .5 + vec2f(cos(a), sin(a)) * 1.2 / 2048., c, q.z - .0006 * f32(c + 1));
    }
  }
  return 1.;
}
fn waterLight(i: VO, v: vec3f, dist: f32, gx: vec2f, gy: vec2f) -> vec3f {
  let open = i.e.x;
  let up = skySoft(vec3f(0., 1., 0.), 7.) * mix(1., .6, dense(i.w, 3.));
  if (REFL) { return mix(up * .03, sky(reflect(-v, vec3f(0., 1., 0.)), 3.), .02 + .98 * pow(1. - sat(v.y), 5.)); }
  var wave = ripples(i.w.xz, gx, gy, open);
  if (F.rain.x > 0.) {
    let near = sst(30., 8., dist);
    if (near > 0.) { wave.slope += rings(i.w.xz) * .11 * near; }
    wave.rest += F.rain.x * .0016 * (1. - near * .7);
  }
  // from low down one sees mostly the backs and crests of small waves, which are nearly level: the bank opposite still shows in the water before it
  wave.rest *= mix(.12, 1., sst(.0, .16, v.y));
  // seen from low down, the sides of waves that face away are hidden by those before them
  let az = v.xz / max(length(v.xz), 1e-4);
  let n = normalize(vec3f(-wave.slope.x, 1., -wave.slope.y));
  let sd = sqrt(wave.rest + .000004);
  let size = vec2f(textureDimensions(tRefl));
  /* points of the mirror image per radian */ let zoomed = size.y * .5 * length(vec3f(F.vpNJ[0][1], F.vpNJ[1][1], F.vpNJ[2][1]));
  let laid = sst(9., 4., abs(dot(F.mirror.xyz, i.w) + F.mirror.w)); // is the mirror image made for this water?
  let town = mix(F.horizon.rgb * .16, F.horizon.rgb * .1 + vec3f(.05, .032, .018) * F.par.y, .5);
  var light = vec3f(0.);
  var sum = 0.;
  // Three looks, each at a stretch of the picture as high as the distance to the next, which the sampler gathers at once. The way they lie apart is only up and
  // down, so what they show becomes a streak and is not blurred sideways
  let gap = max(2.5 * sd * zoomed, 1.);
  let side = max(1., gap * .25);
  // How far it is to what shows here: a first look with a guess, and the mirror image tells. Where that meets the sky, what stands on the bank counts
  let r0 = reflect(-v, n);
  let guess = clamp(dist * .7, 14., 320.);
  let hit = textureSampleLevel(tRefl, sC, mirrorAt(i.w, vec3f(r0.x, abs(r0.y) + .002, r0.z), guess).xy, 1.).a;
  let bank = textureSampleLevel(tRefl, sC, mirrorAt(i.w, vec3f(-v.x, .012, -v.z), guess).xy, 1.).a;
  let reach = clamp(1. / max(mix(bank, hit, sst(.3, .7, hit / max(bank, 1e-5))), .0005) - dist, max(3., dist * .04), 900.);
  let half = min(gap * .5 / size.y, .2);
  let wide = clamp(log2(sd * 2. * 326.), 0., 7.); // the same in the picture of the sky
  for (var k = -1; k < 2; k++) {
    let o = f32(k) * 1.25;
    let m = normalize(vec3f(n.x / n.y + az.x * o * sd, 1., n.z / n.y + az.y * o * sd));
    var r = reflect(-v, m);
    r = normalize(vec3f(r.x, abs(r.y) + .002, r.z));
    let w = exp(-o * o * .5) * max(dot(m, v), .004);
    let uv = mirrorAt(i.w, r, reach);
    let show = uv.z * laid;
    var c = vec3f(0.);
    if (show < 1.) { c = mix(town, skySoft(r, wide), sst(.0, .09, r.y)); }
    if (show > 0.) {
      let p = textureSampleGrad(tRefl, sR, vec2f(uv.x, clamp(uv.y, half, 1. - half)), vec2f(side / size.x, 0.), vec2f(0., gap / size.y)).rgb;
      c = mix(c, p, show);
    }
    light += c * w;
    sum += w;
  }
  light /= sum;
  // rough water mirrors less at a flat angle than smooth water does
  let total = sqrt(wave.rest);
  let nv = clamp(dot(n, v), .02, 1.);
  let fr = .02 + .98 * pow(1. - nv, 5. * exp(-2.69 * total)) / (1. + 22.7 * pow(total, 1.5));
  let sh = shadeOn(i.w, i.pos.xy);
  let bright = F.sunCol.rgb * F.sun.w;
  let sunL = bright * mix(.5, 1., sh); // waves carry the glitter past the edge of a shadow
  // light from all around gets into deep water, so a shadow hardly shows there; on the bed near the edge it does
  let down = up + bright * max(F.sun.y, 0.) * mix(.75, .82, sh);
  // the water itself is brown from the bogs upstream; at the edge its bed shows through
  var body = mix(vec3f(.0165, .019, .0085), vec3f(.036, .037, .026), open);
  let shore = (1. - i.e.y) * 4.;
  if (i.e.y > 0.) {
    let q = i.w.xz + wave.slope * 1.5;
    let bed = mix(vec3f(.085, .07, .04), vec3f(.17, .15, .10), vnoise(q * 2.3) * .5 + vnoise(q * 9.) * .5);
    body += mix(.45, 1., sh) * bed * exp(-(shore * .5 + .1) * (1. + 1. / (.35 + v.y)) * vec3f(1.5, 1.45, 2.4));
  }
  var c = body * down * (1. - fr) + light * fr;
  // the sun: how many of the small waves are tilted so that they mirror it to here
  if (F.sun.w > 0. && F.sun.y > 0.) {
    let h = normalize(v + F.sun.xyz);
    let ds = h.xz / h.y + wave.slope;
    let v2 = wave.rest + mix(.00012, .0006, open);
    let many = exp(-dot(ds, ds) / (2. * v2)) / (2. * PI * v2);
    let f = .02 + .98 * pow(1. - sat(dot(h, v)), 5.);
    c += sunL * min(many * f / (4. * h.y * h.y * h.y * h.y * max(nv, .06)), 9.);
  }
  if (F.par.y < .01 && F.carI.x <= 0. && F.focus.w < .5) { return c; }
  let s = Sf(body, clamp(sqrt(1.4 * total + .012), .12, .5), 0., n, vec3f(0.), 1., 0.);
  return lampLight(c, i, s, 16u, v, body, vec3f(.02), 3., 1., false, true);
}
/** The ground on a bank. c.r: metres above the water / 8, c.g: metres from its edge / 12, 1 if there is none near. */
fn bankSide(a: ptr<function, vec3f>, r: ptr<function, f32>, n: ptr<function, vec3f>, i: VO, N: vec3f, dpx: vec3f, dpy: vec3f, soil: vec3f) {
  if (i.c.g > .995) { return; }
  let up = i.c.r * 8.;
  let rough = vnoise(i.w.xz * 1.9) * .6 + vnoise(i.w.xz * 6.7) * .4;
  let shoreline = sst(1.6, .5, i.c.g * 12. + rough * .5); // only right at the edge, however flat the land is
  let steep = sst(.68, .52, N.y);
  if (steep > 0.) { // no grass holds here: a wall of stone
    let side = abs(N.x) > abs(N.z);
    let t = tx(7, select(i.w.xy, i.w.zy, side) / 3., select(dpx.xy, dpx.zy, side) / 3., select(dpy.xy, dpy.zy, side) / 3.);
    *a = mix(*a, t.a * vec3f(.5, .475, .43), steep);
    *r = mix(*r, .75, steep);
    *n = mix(*n, vec3f(0., 0., 1.), steep);
  }
  // bare, wet earth just above the water
  let bare = sst(.13, .03, up - rough * .1) * (1. - steep) * shoreline;
  *a = mix(*a, soil * mix(vec3f(.05, .042, .026), vec3f(.085, .07, .043), rough), bare * .8);
  let damp = sst(.45, .08, up - rough * .1) * max(shoreline, steep);
  *a *= mix(1., .55, damp);
  *r = mix(*r, .45, damp * .7);
}
