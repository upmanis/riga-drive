// The ground of the streets (material 11): asphalt, setts, pavements, kerbs, dirt and puddles; its close-up is in ../road.wgsl.
/** puddle: how much of this spot is standing water */
fn streetGround(s0: Sf, i: VO, N: vec3f, dpx: vec3f, dpy: vec3f, gx: vec2f, gy: vec2f, wet: f32, dist: f32, puddle0: ptr<function, f32>) -> Sf {
  var s = s0; var puddle = *puddle0;
  var f = textureSampleLevel(tField, sR, (i.w.xz - F.world.xy) / 1536., 0.) * 4.;
  if (i.e.x > .5) { f = vec4f(i.e.y * 8. - 4., -4., -4., -4.); }
  /* the street under a bridge brings its own distance to the kerb */
  let px = max(length(dpx.xz), length(dpy.xz)) * .7 + .004;
  let g = i.w.xz;
  let patchy = vnoise(g * .11 + 40.);
  let nz = vnoise(g * .23) * .6 + vnoise(g * .9 + 7.) * .4;
  let kR = band(f.r, px);
  let kG = band(f.g + (nz - .5) * .3, px + .08);
  let kS = band(f.a, px);
  let kP = band(-3.5 - f.a, px) * (1. - kR); // paths of asphalt or gravel share a row with the cobbles, see settOrPath in tools/build-city.mjs
  let kerb = band(f.r + .17, px) * (1. - kR) * step(f.b, -2.);
  let ew = band(f.b + 2.9, .3);
  let kA = kR * (1. - kS);
  let u = normalize(i.xn + vec2f(1e-5, 0.)); // which way the paving is laid
  var a = vec3f(.2);
  var r = .8;
  var n = vec3f(0., 0., 1.);
  // read only the surfaces that show here
  let foul = sat(sst(1.1, .1, f.r) * step(0., f.r) + sst(-.8, .0, f.g) * .7 + sst(.62, .8, patchy) * .4); // what the rain washes together at kerbs and lawns
  if (kP < 1. && kS < 1. && kG < 1. && kR < 1. && kerb < 1.) {
    let k = pavers(g, u, gx, gy, foul);
    a = k.a;
    r = k.r;
    n = vec3f(k.n, 1.);
  }
  if (kP > 0. && kG < 1.) {
    let t = tx(0, g / 2.7, gx / 2.7, gy / 2.7);
    let fine = tx(9, g / .8, gx / .8, gy / .8);
    let worn = vnoise(g * .31 + 9.) * .6 + vnoise(g * 1.4 + 2.) * .4;
    let c = mix(t.a, fine.a, .55) * mix(vec3f(.118, .111, .101), vec3f(.158, .144, .124), worn);
    a = mix(a, mix(c, vec3f(.085, .07, .05) * fine.a, sst(-.45, -.02, f.g + (nz - .5) * .5) * .8), kP);
    r = mix(r, .9, kP);
    n = mix(n, vec3f(fine.n.xy * .6 + t.n.xy * .4, 1.), kP);
  }
  if (kS > 0. && kG < 1.) {
    let k = setts(g, u, gx, gy, foul);
    a = mix(a, k.a, kS);
    r = mix(r, k.r, kS);
    n = mix(n, vec3f(k.n, 1.), kS);
  }
  var gr: Tx;
  if (kG > 0. || ew * (1. - kR) > 0.) { gr = tx(5, g / 2.5, gx / 2.5, gy / 2.5); }
  a = mix(a, gr.a * mix(vec3f(.075, .105, .03), vec3f(.12, .12, .045), nz) * mix(.78, 1.18, vnoise(g * 2.9)), kG);
  r = mix(r, .95, kG);
  n = mix(n, gr.n, kG);
  if (kA > 0.) {
    let t = tx(0, g / 4., gx / 4., gy / 4.);
    // the same picture once more, larger and turned, so that its repeats are not seen from a car
    let q = vec2f(g.x * .8 - g.y * .6, g.x * .6 + g.y * .8) / 11.;
    let qx = vec2f(gx.x * .8 - gx.y * .6, gx.x * .6 + gx.y * .8) / 11.;
    let qy = vec2f(gy.x * .8 - gy.y * .6, gy.x * .6 + gy.y * .8) / 11.;
    let wide = textureSampleGrad(tA, sR, q, 0, qx, qy).g * 2.;
    let wheel = sst(.55, .0, abs(f.r - .95)) + sst(.55, .0, abs(f.r - 2.5)); // tyres polish two tracks beside the kerb
    let tone = mix(vec3f(.074, .0745, .076), vec3f(.099, .098, .096), patchy);
    a = mix(a, t.a * mix(1., wide, .55) * tone * mix(1., .87, wheel * sst(.3, .6, vnoise(g * .07 + 11.))), kA);
    r = mix(r, t.r - .05 * wheel, kA);
    n = mix(n, t.n, kA);
  }
  if (kerb > 0.) {
    let w = kerbWay(g, u);
    let fine = tx(9, g / .9, gx / .9, gy / .9);
    a = mix(a, kerbStone(dot(g - F.world.xy, w), along(w, gx, gy)) * fine.a * mix(.8, 1.08, nz), kerb);
    r = mix(r, .62, kerb);
    n = mix(n, vec3f(fine.n.xy * .4, 1.), kerb);
  }
  let quay = step(.5, i.e.y) * step(i.e.x, .5);
  let course = abs(fract(i.w.y / .42) - .5);
  a = mix(a, mix(vec3f(.075, .07, .05) * gr.a, vec3f(.25, .24, .225) * (.75 + .35 * nz) * mix(1., .55, sst(.44, .5, course)) *
    mix(.55, 1., sst(.45, 1.1, i.w.y)), quay) /* the river has walls of stone, darker where it is wet */, ew * (1. - kR)); // bank
  if (!REFL && kR > 0. && dist < 110.) {
    let k = roadWear(g, gx, gy, kA, kR, f.r, a, r, n.xy);
    let far = sst(110., 80., dist);
    a = mix(a, k.a, far);
    r = mix(r, k.r, far);
    s.m = k.m * far;
    n = vec3f(mix(n.xy, k.n, far), n.z);
  } // see road.wgsl
  let gut = kR * sst(.6, .0, f.r + (nz - .5) * .35);
  a = mix(a, vec3f(.062, .053, .042) * mix(.7, 1.3, vnoise(g * 9.)), gut * .62); // sand and dust along the kerb
  r = mix(r, .95, gut * .8);
  puddle = sat(sst(.56, .72, nz + gut * .22 + (vnoise(g * 2.3) - .5) * .12) * (1. - kG) * (1. - ew)) * wet;
  let w = wet * (1. - kG * .75);
  s.a = a * mix(1., .52, w * .9);
  s.r = mix(r, mix(.36, .24, kR), w);
  s.r = mix(s.r, .04, puddle);
  n = normalize(vec3f(n.xy * mix(1., .55, w) * (1. - puddle * .97) * mix(1., .4, sat(dist / 70.)), n.z));
  if (!REFL && F.rain.x > 0. && dist < 26. && puddle > 0.) { n = normalize(n + vec3f(rings(g) * .25 * puddle * w * sst(26., 8., dist), 0.)); }
  s.n = normalize(vec3f(n.x + N.x, N.y, n.y + N.z));
  let q = i.w.xz - F.car.xz;
  let cs = cos(F.car.w);
  let sn = sin(F.car.w);
  let lc = abs(vec2f(q.x * cs - q.y * sn, q.x * sn + q.y * cs));
  let bx = length(max(lc - vec2f(.62, 1.95), vec2f(0.)));
  s.ao = select(mix(.12, 1., sst(.0, .75, bx)), 1., abs(i.w.y - F.car.y) > 2.);
  for (var k = 0; k < 16; k += 2) {
    let A = F.traffic[k];
    let S = F.traffic[k + 1];
    let d = i.w.xz - A.xz;
    if (S.x > 0. && dot(d, d) < 72. && abs(i.w.y - A.y) < 2.) {
      let c = cos(A.w);
      let n = sin(A.w);
      let l = vec2f(d.x * c - d.y * n, d.x * n + d.y * c - (S.y - S.z) * .5);
      s.ao = min(s.ao, mix(.12, 1., sst(0., .75, length(max(abs(l) - vec2f(S.x - .23, (S.y + S.z) * .5 - .27), vec2f(0.))))));
    }
  }
  *puddle0 = puddle;
  return s;
}
