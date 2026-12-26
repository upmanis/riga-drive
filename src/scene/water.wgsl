// Water (material 16), and the ground beside it. e.x: how open it lies to the wind, from 0, the canal and the ponds, to 1, the river. e.y: 1 at its edge, 0 from 4 m on.
// Waves larger than a pixel tilt the surface; those that are smaller, as nearly all are far away, spread the reflection up and down instead. So distant water
// neither flickers nor turns flat, and the lights of the night become long streaks.
const WIND = vec2f(.78, .626); // the way the waves run
struct Ripple { slope: vec2f, rest: f32 }; // how the surface is tilted here, and the variance of what is too small to see
/// slope of a smooth noise that repeats nowhere
fn noiseSlope(p: vec2f) -> vec2f {
  let i = floor(p);
  let f = p - i;
  let u = f * f * f * (f * (f * 6. - 15.) + 10.);
  let du = 30. * f * f * (f * (f - 2.) + 1.);
  let a = h21(i);
  let b = h21(i + vec2f(1., 0.));
  let c = h21(i + vec2f(0., 1.));
  let d = h21(i + vec2f(1., 1.));
  return du * vec2f(mix(b - a, d - c, u.y), mix(c - a, d - b, u.x));
}
/// the waves at p. gx, gy: how far it is to the next pixel; open: see e.x
fn ripples(p: vec2f, gx: vec2f, gy: vec2f, open: f32) -> Ripple {
  // waves a metre long and more, and how steep each size is on the river and on the canal
  const SIZE = array<f32, 6>(9., 3.9, 1.7, .76, .34, .15);
  const RIVER = array<f32, 6>(.008, .017, .030, .046, .060, .062);
  const CALM = array<f32, 6>(0., .0008, .0018, .0030, .0034, .0028);
  let t = F.cam.w;
  let across = vec2f(-WIND.y, WIND.x);
  let far = vec2f(dot(p, WIND), dot(p, across));
  // gusts: patches of rough and of smooth water, drawn out along the wind
  let gust = vnoise(far * vec2f(.009, .026) - vec2f(t * .03, 0.)) * .62 + vnoise(far * vec2f(.035, .08) - vec2f(t * .1, 3.)) * .38;
  let blow = mix(.22, 1.35, sst(.28, .7, gust));
  var o = Ripple(vec2f(0.), 0.);
  for (var k = 0; k < 6; k++) {
    let steep = mix(CALM[k], RIVER[k], open) * blow;
    if (steep < .0004) { continue; }
    let turn = select(-.42, .38, (k & 1) == 0) + f32(k) * .09;
    let ax = vec2f(WIND.x * cos(turn) - WIND.y * sin(turn), WIND.x * sin(turn) + WIND.y * cos(turn));
    let ay = vec2f(-ax.y, ax.x) * .6; // crests are longer than they are wide
    let f = 2. / SIZE[k];
    let see = max(length(vec2f(dot(gx, ax), dot(gx, ay))), length(vec2f(dot(gy, ax), dot(gy, ay)))) * f;
    let w = sst(.75, .2, see);
    if (w > 0.) {
      let q = vec2f(dot(p, ax), dot(p, ay)) * f;
      let s = noiseSlope(q - vec2f(t * 1.1 * sqrt(SIZE[k]) * f, 0.) + f32(k) * 17.3);
      o.slope += (ax * s.x + ay * s.y) * steep * 2.4 * w;
    }
    o.rest += steep * steep * (1. - w * w);
  }
  return o;
}
/// where the mirror image shows what is seen from w in direction r; z: 1 inside the picture, 0 outside
fn mirrorAt(w: vec3f, r: vec3f, reach: f32) -> vec3f {
  let q = w + r * reach;
  let c = F.vpNJ * vec4f(q - 2. * (dot(F.mirror.xyz, q) + F.mirror.w) * F.mirror.xyz, 1.);
  if (c.w < .1) { return vec3f(0.); }
  let uv = c.xy / c.w * vec2f(.5, -.5) + .5;
  let e = min(uv, 1. - uv);
  return vec3f(uv, sst(0., .05, min(e.x, e.y)));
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
  // seen from low down, the sides of waves that face away are hidden by those before them
  let az = v.xz / max(length(v.xz), 1e-4);
  let n = normalize(vec3f(-wave.slope.x, 1., -wave.slope.y));
  let sd = sqrt(wave.rest + .000004);
  let reach = clamp(dist * 1.3, 14., 320.);
  /* points of the mirror image per radian */ let zoomed = f32(textureDimensions(tRefl).y) * .5 * length(vec3f(F.vpNJ[0][1], F.vpNJ[1][1], F.vpNJ[2][1]));
  let laid = sst(9., 4., abs(dot(F.mirror.xyz, i.w) + F.mirror.w)); // is the mirror image made for this water?
  let town = mix(F.horizon.rgb * .16, F.horizon.rgb * .1 + vec3f(.05, .032, .018) * F.par.y, .5);
  var light = vec3f(0.);
  var sum = 0.;
  for (var k = 0; k < 8; k++) {
    let o = (f32(k) - 3.5) * .58;
    let m = normalize(vec3f(n.x / n.y + az.x * o * sd, 1., n.z / n.y + az.y * o * sd));
    let seen = dot(m, v);
    var r = reflect(-v, m);
    r = normalize(vec3f(r.x, abs(r.y) + .002, r.z));
    let w = exp(-o * o * .5) * max(seen, .004);
    let uv = mirrorAt(i.w, r, reach);
    var c = mix(town, sky(r, 2.5), sst(.0, .09, r.y));
    let show = uv.z * laid;
    if (show > 0.) {
      // the distance between two looks, in points of the image, tells how much each must blur
      let gap = sd * 1.16 * zoomed;
      let p = textureSampleLevel(tRefl, sC, uv.xy, clamp(log2(max(gap, 1.)) - .5, 0., 4.)).rgb;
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
  let sh = shadow(i.w, vec3f(0., 1., 0.), i.pos.xy);
  let sunL = F.sunCol.rgb * F.sun.w * sh;
  let down = up + sunL * max(F.sun.y, 0.);
  // the water itself is brown from the bogs upstream; at the edge its bed shows through
  var body = mix(vec3f(.0165, .019, .0085), vec3f(.017, .0215, .0165), open);
  let shore = (1. - i.e.y) * 4.;
  if (i.e.y > 0.) {
    let q = i.w.xz + wave.slope * 1.5;
    let bed = mix(vec3f(.085, .07, .04), vec3f(.17, .15, .10), vnoise(q * 2.3) * .5 + vnoise(q * 9.) * .5);
    body += bed * exp(-(shore * .5 + .1) * (1. + 1. / (.35 + v.y)) * vec3f(1.5, 1.45, 2.4));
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
