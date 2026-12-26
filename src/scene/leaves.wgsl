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
  // the leaves on top are the youngest: lighter and yellower
  let age = mix(vec3f(.88, .94, 1.05), vec3f(1.08, 1.03, .92), sst(.25, .75, t.r));
  s.a = mix(i.c * age * t.r * 2., vec3f(.075, .062, .05), wood) * mix(1., .82, wet);
  s.r = mix(.8, .7, wet);
  s.n = normalize(N + (T * (t.g - .5) + vec3f(0., .5 - t.b, 0.)) * 2.1);
  s.ao = mix(mix(.2, .45, F.own.y), 1., i.e.y); // under a grey sky light comes from all sides
  return s;
}
/** What the sun adds to leaves besides its light on their upper side: it reaches round the crown, and shines yellow-green through those between it and the eye. */
fn leafGlow(s: Sf, v: vec3f, sun: vec3f, sh: f32) -> vec3f {
  let sunL = sun * mix(.22 * s.ao, 1., sh); // light also finds its way from leaf to leaf
  let nl = dot(s.n, F.sun.xyz);
  let round = sat((nl + .35) / 1.35) - sat(nl);
  let through = (.16 + .95 * pow(sat(-dot(v, F.sun.xyz)), 3.)) * (1. - .55 * sat(nl));
  return sunL * s.a * (round * .7 + vec3f(1.05, 1.25, .5) * through);
}
/** Cells that touch: x: how far it is to the edge of this one, y and z: which way that edge lies, w: a number of its own */
fn plates(q: vec2f) -> vec4f {
  let c = floor(q);
  var a = vec3f(9.);
  var b = vec3f(9.);
  var own = 0.;
  for (var k = 0; k < 9; k++) {
    let o = c + vec2f(f32(k % 3), f32(k / 3)) - 1.;
    let h = h22(o);
    let d = o + h * .8 + .1 - q;
    let l = dot(d, d);
    if (l < a.z) {
      b = a;
      a = vec3f(d, l);
      own = h.x;
    } else if (l < b.z) { b = vec3f(d, l); }
  }
  let to = b.xy - a.xy;
  let L = max(length(to), .01);
  return vec4f(dot(a.xy + b.xy, to) * .5 / L, to / L, own);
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
  // long plates between furrows that part and meet again
  let q = vec2f(uv.x * 21. + (vnoise(uv * vec2f(9., 5.)) - .5) * 1.3, uv.y * 4.6 + vnoise(uv * vec2f(5., 1.7)) * 1.5);
  let p = plates(q);
  let fine = vnoise(uv * vec2f(150., 34.)) * .6 + vnoise(uv * vec2f(60., 90.)) * .4;
  let furrow = 1. - sst(.02, .3, p.x + (fine - .5) * .16);
  let moss = sst(.45, .8, vnoise(uv * vec2f(2.3, .7) + 5.)) * .5;
  s.a *= mix(.8, mix(mix(.78, 1.16, p.w) * mix(.82, 1.18, fine), .3, furrow), near) * mix(1., .55, wet);
  s.a = mix(s.a, s.a * vec3f(.92, 1.12, .7), moss);
  s.ao *= mix(1., mix(1., .5, furrow), near);
  s.n = normalize(N + (T * p.y + vec3f(0., p.z * .25, 0.)) * (.25 + furrow * .9) * near);
  return s;
}
/** A clipped hedge: seven layers of tufts over the dark inside. uv: metres */
fn hedge(s0: Sf, uv: vec2f, ux: vec2f, uy: vec2f, N: vec3f, T: vec3f, B: vec3f, wet: f32) -> Sf {
  var s = s0;
  // the shoots behind, in shade: never a bare dark patch
  let under = textureSampleGrad(tTwig, sR, uv * mat2x2f(.8, .6, -.6, .8) * 1.9, ux * 1.9, uy * 1.9);
  var a = s0.a * mix(.42, 1.1 * under.r * 1.3, sst(.2, .6, under.a));
  var n = vec2f(0.);
  var deep = .72;
  for (var k = 0; k < 7; k++) {
    let f = f32(k);
    let size = .42 - f * .035;
    var p = uv / size + vec2f(.37, .59) * f;
    p.y += fract(floor(p.x) * .618 + f * .27); // each column at its own height, or the gaps make dark rows
    let c = floor(p);
    let h = h22(c + f * 17.);
    let turn = (h.x - .5) * 2.4 + f * 1.7;
    let r = mat2x2f(cos(turn), sin(turn), -sin(turn), cos(turn)) * 1.16;
    let q = r * (p - c - .5) + .5;
    if (any(q < vec2f(.02)) || any(q > vec2f(.98))) { continue; }
    let t = textureSampleGrad(tTwig, sR, (q + vec2f(f32(k & 1), 0.)) * .5, r * ux / size * .5, r * uy / size * .5);
    let on = sst(.35, .65, t.a);
    a = mix(a, s0.a * t.r * 2. * mix(.7, 1.12, f / 6.) * mix(.85, 1.15, h.y), on);
    n = mix(n, t.gb - .5, on);
    deep = mix(deep, mix(.75, 1., f / 6.), on);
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
  let young = mix(vec3f(.08, .122, .038), vec3f(.114, .15, .05), nz);
  // low red light turns young grass to straw, unlike in nature, where much of it shines through the blades and comes out green
  let evening = mix(vec3f(.72, 1.04, 1.), vec3f(1.), sst(.04, .4, F.sun.y));
  let soaked = evening * mix(vec3f(1.), vec3f(.8, .74, .86), F.par.x);
  return young * soaked * mix(.86, 1.14, wide) * mix(.84, 1.14, vnoise(g * 2.9));
}
