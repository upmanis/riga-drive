// Everything that grows: leaves (material 19), bark (10), clipped hedges (20) and the colour of lawns, which the ground and the blades of grass share.
/** Moves the crowns a little in the wind. w: a corner of a spray, foot: where the tree stands. The depth, colour and shadow steps must all call it with the same numbers. */
fn sway(w: vec3f, foot: vec3f) -> vec3f {
  let t = F.cam.w;
  let h = max(w.y - foot.y, 0.);
  let own = foot.x * .13 + foot.z * .09;
  let lean = h * h * .00022 * (.6 + .4 * sin(t * .37 + own * .3));
  let flutter = .014 * sin(t * 2.7 + w.x * 1.9 + w.z * 2.3 + w.y * 1.3);
  return w + vec3f(lean * sin(t * 1.05 + own) + flutter, flutter * .6, lean * cos(t * .81 + own * 1.7));
}
/** Is this point of a spray a gap? Sharp at the edge of a leaf, scattered only over the one pixel that the edge runs through, which the temporal filter smooths. cut: how much of the leaves counts, half is their true size. */
fn gap(a: f32, wide: f32, cut: f32, at: vec2f) -> bool { return sat((a - cut) / max(wide, .03) + .5) < ign(at); }
fn foliage(s0: Sf, i: VO, N: vec3f, T: vec3f, t: vec4f, wet: f32) -> Sf {
  var s = s0;
  let wood = sst(.125, .07, t.r);
  s.a = mix(i.c * t.r * 2., vec3f(.045, .037, .03), wood) * mix(1., .72, wet);
  s.r = mix(.8, .5, wet);
  s.n = normalize(N + (T * (t.g - .5) + vec3f(0., .5 - t.b, 0.)) * 1.5);
  s.ao = mix(.2, 1., i.e.y);
  return s;
}
/** What the sun adds to leaves besides its light on their upper side: it reaches round the crown, and shines yellow-green through those between it and the eye. */
fn leafGlow(s: Sf, v: vec3f, sun: vec3f, sh: f32) -> vec3f {
  let sunL = sun * mix(.22 * s.ao, 1., sh); // light also finds its way from leaf to leaf
  let nl = dot(s.n, F.sun.xyz);
  let round = sat((nl + .35) / 1.35) - sat(nl);
  let through = (.16 + .95 * pow(sat(-dot(v, F.sun.xyz)), 3.)) * (1. - .55 * sat(nl));
  return sunL * s.a * (round * .7 + vec3f(1.05, 1.35, .35) * through);
}
/** uv: metres round the stem and up. A pale colour means a birch. */
fn bark(s0: Sf, uv: vec2f, N: vec3f, T: vec3f, px: f32, wet: f32) -> Sf {
  var s = s0;
  s.r = .9;
  let near = sat(1.6 - px * 45.);
  if (s0.a.r > .3) {
    let dash = sst(.66, .78, vnoise(vec2f(uv.x * 3.5, uv.y * 17.)) * .7 + vnoise(vec2f(uv.x * 9. + 4., uv.y * 31.)) * .3);
    let foot = sst(1.6, .2, uv.y + vnoise(uv * vec2f(9., 3.)) * .9);
    s.a *= mix(.88, 1.06, vnoise(uv * vec2f(4., 9.)));
    s.a = mix(s.a, vec3f(.05, .045, .04), max(dash * mix(.45, 1., near), foot * .8)) * mix(1., .7, wet);
    return s;
  }
  let q = vec2f(uv.x * 30. + vnoise(uv * vec2f(7., 4.)) * 3.5, uv.y * 3.6);
  let e = .35;
  let ridge = vnoise(q);
  let tilt = (vnoise(q + vec2f(e, 0.)) - ridge) / e;
  let fine = vnoise(uv * vec2f(90., 24.));
  let moss = sst(.45, .8, vnoise(uv * vec2f(2.3, .7) + 5.)) * .5;
  s.a *= mix(1., mix(.42, 1.4, sst(.2, .75, ridge)) * mix(.8, 1.2, fine), near) * mix(1., .5, wet);
  s.a = mix(s.a, s.a * vec3f(.92, 1.15, .7), moss);
  s.ao *= mix(1., mix(.55, 1., sst(.15, .6, ridge)), near);
  s.n = normalize(N - T * tilt * .8 * near);
  return s;
}
/** A clipped hedge: three layers of tufts over the dark inside. uv: metres */
fn hedge(s0: Sf, uv: vec2f, ux: vec2f, uy: vec2f, N: vec3f, T: vec3f, B: vec3f, wet: f32) -> Sf {
  var s = s0;
  var a = vec3f(.012, .017, .006);
  var n = vec2f(0.);
  var deep = .35;
  for (var k = 0; k < 4; k++) {
    let f = f32(k);
    let size = .62 - f * .05;
    let p = uv / size + vec2f(.37, .59) * f;
    let c = floor(p);
    let h = h22(c + f * 17.);
    let turn = (h.x - .5) * 2.4 + f * 1.7;
    let r = mat2x2f(cos(turn), sin(turn), -sin(turn), cos(turn)) * 1.16;
    let q = r * (p - c - .5) + .5;
    if (any(q < vec2f(.02)) || any(q > vec2f(.98))) { continue; }
    let t = textureSampleGrad(tTwig, sR, (q + vec2f(f32(k & 1), 0.)) * .5, r * ux / size * .5, r * uy / size * .5);
    let on = sst(.35, .65, t.a);
    a = mix(a, s0.a * t.r * 2. * mix(.55, 1.15, f / 3.) * mix(.85, 1.15, h.y), on);
    n = mix(n, t.gb - .5, on);
    deep = mix(deep, mix(.55, 1., f / 3.), on);
  }
  s.a = a * mix(.85, 1.15, vnoise(uv * 1.3)) * mix(1., .72, wet);
  s.r = .75;
  s.ao = deep;
  s.n = normalize(N + (T * n.x + B * n.y) * 1.5);
  return s;
}
/** colour of a lawn in May at a place; nz: the noise that also shapes its edge */
fn lawn(g: vec2f, nz: f32) -> vec3f {
  let wide = vnoise(g * .043 + 3.);
  let young = mix(vec3f(.062, .108, .023), vec3f(.098, .14, .031), nz);
  return young * mix(.86, 1.14, wide) * mix(.84, 1.14, vnoise(g * 2.9));
}
